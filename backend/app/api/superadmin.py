"""Platform controls. Cross-workspace repository data is limited to aggregates."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_superadmin
from app.core.config import settings
from app.db.session import get_db
from app.models.admin_event import AdminEvent
from app.models.repository import Repository
from app.models.review_run import ReviewRun
from app.models.tenant import Tenant
from app.models.tenant_member import TenantMember
from app.models.user import User

router = APIRouter(prefix="/api/superadmin", tags=["Superadmin"], dependencies=[Depends(require_superadmin)])


class Suspension(BaseModel):
    model_config = ConfigDict(extra="forbid")
    suspended: StrictBool


class ReviewPause(BaseModel):
    model_config = ConfigDict(extra="forbid")
    paused: StrictBool


@router.get("/overview")
async def overview(db: AsyncSession = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    # Count across workspaces without widening repository access on the request session.
    repo = Repository.__table__.c
    run = ReviewRun.__table__.c
    totals = (await db.execute(select(
        select(func.count(User.id)).scalar_subquery().label("users"),
        select(func.count(User.id)).where(User.is_suspended).scalar_subquery().label("suspended"),
        select(func.count(Tenant.id)).scalar_subquery().label("workspaces"),
        select(func.count(Tenant.id)).where(Tenant.reviews_paused).scalar_subquery().label("paused"),
        select(func.count(repo.id)).where(repo.is_active).scalar_subquery().label("repositories"),
        select(func.count(repo.id)).where(repo.is_active, repo.private).scalar_subquery().label("private"),
    ))).mappings().one()
    reviews = (await db.execute(select(
        func.count(run.id).label("total"),
        func.count(run.id).filter(run.status == "COMPLETED").label("completed"),
        func.count(run.id).filter(run.status == "PARTIAL").label("partial"),
        func.count(run.id).filter(run.status.in_(["PENDING", "RUNNING"])).label("active"),
        func.count(run.id).filter(run.status == "FAILED").label("failed"),
        func.coalesce(func.sum(run.findings_count), 0).label("findings"),
    ).where(run.created_at >= since))).mappings().one()
    usage = (await db.execute(select(
        run.ai_model.label("model"), func.count(run.id).label("reviews"),
        func.sum(run.ai_tokens).label("tokens"), func.sum(run.ai_cost_usd).label("cost"),
        func.count(run.ai_cost_usd).label("priced"),
    ).where(run.created_at >= since, run.ai_model.is_not(None))
        .group_by(run.ai_model).order_by(run.ai_model))).mappings().all()
    return {
        "totals": dict(totals), "reviews": dict(reviews), "usage": [dict(row) for row in usage],
        "configuration": {
            "review_model": settings.GEMINI_MODEL, "fallback_model": settings.OPENROUTER_MODEL,
            "github_app": settings.GITHUB_APP_SLUG, "session_minutes": settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        },
    }


async def _page(db, statement, page, size):
    total = await db.scalar(select(func.count()).select_from(statement.order_by(None).subquery()))
    rows = (await db.execute(statement.offset((page - 1) * size).limit(size))).mappings().all()
    return {"total": total, "items": [dict(row) for row in rows]}


@router.get("/users")
async def users(q: str = Query("", max_length=100), page: int = Query(1, ge=1),
                size: int = Query(20, ge=1, le=100), db: AsyncSession = Depends(get_db)):
    statement = select(
        User.id, User.full_name, User.email, User.github_login, User.created_at,
        User.is_verified, User.is_suspended,
        (User.password_superadmin | func.coalesce(User.github_id.in_(settings.SUPERADMIN_GITHUB_IDS), False)).label("protected"),
        select(func.count(TenantMember.id)).where(TenantMember.user_id == User.id).scalar_subquery().label("workspaces"),
    ).order_by(User.id.desc())
    if q.strip():
        statement = statement.where(
            User.full_name.icontains(q.strip(), autoescape=True) |
            User.email.icontains(q.strip(), autoescape=True) |
            User.github_login.icontains(q.strip(), autoescape=True)
        )
    return await _page(db, statement, page, size)


@router.get("/workspaces")
async def workspaces(q: str = Query("", max_length=100), page: int = Query(1, ge=1),
                     size: int = Query(20, ge=1, le=100), db: AsyncSession = Depends(get_db)):
    repo = Repository.__table__.c
    statement = select(
        Tenant.id, Tenant.name, Tenant.slug, Tenant.workspace_type, Tenant.created_at, Tenant.reviews_paused,
        select(func.count(TenantMember.id)).where(TenantMember.tenant_id == Tenant.id).scalar_subquery().label("members"),
        select(func.count(repo.id)).where(repo.tenant_id == Tenant.id, repo.is_active).scalar_subquery().label("repositories"),
    ).order_by(Tenant.id.desc())
    if q.strip():
        statement = statement.where(Tenant.name.icontains(q.strip(), autoescape=True)
                                    | Tenant.slug.icontains(q.strip(), autoescape=True))
    return await _page(db, statement, page, size)


@router.get("/events")
async def events(page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100),
                 db: AsyncSession = Depends(get_db)):
    return await _page(db, select(
        AdminEvent.id, AdminEvent.actor_id, AdminEvent.action, AdminEvent.target_id, AdminEvent.created_at,
        User.full_name.label("actor"),
    ).outerjoin(User, User.id == AdminEvent.actor_id).order_by(AdminEvent.id.desc()), page, size)


@router.put("/users/{user_id}/suspension")
async def suspend(user_id: int, body: Suspension, actor: User = Depends(require_superadmin),
                  db: AsyncSession = Depends(get_db)):
    target = await db.get(User, user_id, with_for_update=True)
    if not target:
        raise HTTPException(404, "User not found.")
    if target.id == actor.id or target.password_superadmin or target.github_id in settings.SUPERADMIN_GITHUB_IDS:
        raise HTTPException(409, "Platform administrators are protected.")
    if target.is_suspended != body.suspended:
        target.is_suspended = body.suspended
        target.session_version += 1
        db.add(AdminEvent(actor_id=actor.id, target_id=user_id,
                          action="user_suspended" if body.suspended else "user_reactivated"))
        await db.commit()
    return {"suspended": body.suspended}


@router.put("/workspaces/{tenant_id}/reviews")
async def pause_reviews(tenant_id: int, body: ReviewPause, actor: User = Depends(require_superadmin),
                        db: AsyncSession = Depends(get_db)):
    workspace = await db.get(Tenant, tenant_id, with_for_update=True)
    if not workspace:
        raise HTTPException(404, "Workspace not found.")
    if workspace.reviews_paused != body.paused:
        workspace.reviews_paused = body.paused
        db.add(AdminEvent(actor_id=actor.id, target_id=tenant_id,
                          action="reviews_paused" if body.paused else "reviews_resumed"))
        await db.commit()
    return {"paused": body.paused}
