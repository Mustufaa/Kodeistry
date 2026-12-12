"""One-off default branch reviews. Never write to GitHub or change PR settings."""
import asyncio
from datetime import datetime, timedelta, timezone
import logging

from fastapi import HTTPException
from sqlalchemy import select

from app.core.membership import lock_team
from app.db.session import AsyncSessionLocal
from app.models.github_installation import GitHubInstallation
from app.models.repository import Repository
from app.models.review_finding import ReviewFinding
from app.models.review_run import MANUAL_REVIEW, ReviewRun
from app.models.tenant import Tenant
from app.models.tenant_member import TenantMember
from app.models.user import User
from app.services.fix_queue import attach_observations
from app.services.gemini_service import review_code_with_gemini
from app.services.repository_snapshot import Snapshot, fetch_snapshot

log = logging.getLogger(__name__)
slots = asyncio.Semaphore(2)
ACTIVE = ("PENDING", "RUNNING")


def available(tenant_id):
    return (
        select(Repository, GitHubInstallation.installation_id)
        .join(GitHubInstallation, Repository.github_installation_id == GitHubInstallation.id)
        .where(
            Repository.tenant_id == tenant_id, Repository.is_active.is_(True),
            GitHubInstallation.tenant_id == tenant_id, GitHubInstallation.is_active.is_(True),
        )
    )


async def queue_reviews(db, tenant_id, request, actor_id, background):
    team = await lock_team(db, tenant_id)
    if team.reviews_paused:
        raise HTTPException(409, "Reviews are paused for this workspace.")
    query = available(tenant_id)
    if request.mode != "all":
        query = query.where(Repository.id.in_(request.repository_ids))
    repos = (await db.scalars(query.order_by(Repository.id))).all()
    if request.mode != "all" and len(repos) != len(request.repository_ids):
        raise HTTPException(404, "A selected repository is unavailable. Sync GitHub and try again.")
    if not repos:
        raise HTTPException(409, "Connect a repository before running a review.")

    # Serialize concurrent submissions with the workspace lock. Reuse active runs.
    existing = (await db.scalars(select(ReviewRun).where(
        ReviewRun.tenant_id == tenant_id,
        ReviewRun.repository_id.in_([repo.id for repo in repos]),
        ReviewRun.pull_request_number == MANUAL_REVIEW, ReviewRun.status.in_(ACTIVE),
    ).with_for_update())).all()
    active = {}
    now = datetime.now(timezone.utc)
    for run in existing:
        if run.created_at.replace(tzinfo=timezone.utc) < now - timedelta(hours=1):
            run.status, run.completed_at = "FAILED", now
        else:
            active[run.repository_id] = run
    new = []
    for repo in repos:
        if repo.id not in active:
            run = ReviewRun(tenant_id=tenant_id, repository_id=repo.id,
                            pull_request_number=MANUAL_REVIEW, commit_sha="", status="PENDING")
            new.append(run)
            active[repo.id] = run
    db.add_all(new)
    await db.commit()
    if new:
        background.add_task(process_batch, [r.id for r in new], actor_id)
    return list(active.values())


def batches(snapshot: Snapshot):
    batch = {}
    length = 0
    for name, lines in snapshot.files.items():
        size = sum(len(line) + 10 for line in lines)
        if batch and length + size > 90_000:
            yield batch
            batch, length = {}, 0
        batch[name] = lines
        length += size
    if batch:
        yield batch


async def analyze(snapshot):
    findings, usage = [], []
    for batch in batches(snapshot):
        sections = ["Default branch source snapshot"]
        for name, lines in batch.items():
            sections.append(f"File: {name}")
            sections.extend(f"Line {n}: {line}" for n, line in enumerate(lines, 1))
        result = await review_code_with_gemini("\n".join(sections))
        usage.append(result)
        for finding in result.findings:
            if finding.filename not in batch or finding.line > len(batch[finding.filename]):
                snapshot.partial = True
                continue
            findings.append(ReviewFinding(**finding.model_dump(mode="json")))
    return findings, usage


async def process_one(run_id, actor_id):
    async with AsyncSessionLocal() as db:
        run = await db.get(ReviewRun, run_id, with_for_update=True)
        if not run or run.status != "PENDING" or run.pull_request_number != MANUAL_REVIEW:
            return
        # Recheck live access before fetching code, even when a batch waited in line.
        row = (await db.execute(available(run.tenant_id)
            .join(Tenant, Tenant.id == Repository.tenant_id)
            .join(TenantMember, TenantMember.tenant_id == Tenant.id)
            .join(User, User.id == TenantMember.user_id)
            .where(Repository.id == run.repository_id, Tenant.reviews_paused.is_(False),
                   User.id == actor_id, User.is_suspended.is_(False), User.is_verified.is_(True),
                   TenantMember.role.in_(["OWNER", "ADMIN"]))
        )).one()
        repo, installation = row
        run.status = "RUNNING"
        await db.commit()

    snapshot = await fetch_snapshot(repo, installation)
    findings, usage = await analyze(snapshot)

    async with AsyncSessionLocal() as db:
        run = await db.get(ReviewRun, run_id, with_for_update=True)
        if not run or run.status != "RUNNING":
            return
        run.commit_sha = snapshot.commit
        run.ai_model = ", ".join(sorted({r._ai_model for r in usage if r._ai_model}))[:255] or None
        if all(r._ai_tokens is not None for r in usage):
            run.ai_tokens = sum(r._ai_tokens for r in usage)
        if all(r._ai_cost_usd is not None for r in usage):
            run.ai_cost_usd = sum(r._ai_cost_usd for r in usage)
        for finding in findings:
            finding.review_run_id = run_id
        await attach_observations(db, run, findings)
        db.add_all(findings)
        run.findings_count = len(findings)
        run.status = "PARTIAL" if snapshot.partial else "COMPLETED"
        run.completed_at = datetime.now(timezone.utc)
        await db.commit()


async def process_batch(run_ids, actor_id):
    for run_id in run_ids:
        try:
            async with slots, asyncio.timeout(600):
                await process_one(run_id, actor_id)
        except Exception as exc:
            # Provider errors can contain private code or credentials.
            log.warning("Manual review %s failed (%s)", run_id, type(exc).__name__)
            try:
                async with AsyncSessionLocal() as db:
                    run = await db.get(ReviewRun, run_id, with_for_update=True)
                    if run and run.status in ACTIVE:
                        run.status = "FAILED"
                        run.completed_at = datetime.now(timezone.utc)
                        await db.commit()
            except Exception:
                log.error("Could not save failure for review %s", run_id)
