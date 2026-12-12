import base64
from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import pytest
from sqlalchemy import select
from test_team_members import auth, env
from test_repository_access import extra

from app.models.review_run import ReviewRun
from app.models.tenant import Tenant
from app.schemas.review import ReviewResult
from app.services import manual_review as manual
from app.services import repository_snapshot as source


def setup_review(env, monkeypatch):
    monkeypatch.setattr(manual, "AsyncSessionLocal", env.db)
    fetch = AsyncMock(return_value=source.Snapshot("d"*40, {"app.py": ["print(1)"]}, False))
    monkeypatch.setattr(manual, "fetch_snapshot", fetch)
    result = ReviewResult(files_reviewed=1, lines_reviewed=1, findings=[
        dict(filename="app.py", line=1, severity="low", category="quality", message="Example")
    ])
    result._ai_tokens = 20
    ai = AsyncMock(return_value=result)
    monkeypatch.setattr(manual, "review_code_with_gemini", ai)
    return fetch, ai


async def post(env, mode, ids, actor="owner"):
    return await env.client.post(f"/api/tenants/{env.team}/reviews/run",
        headers=auth(env, actor), json={"mode": mode, "repository_ids": ids})


@pytest.mark.asyncio
async def test_single_private_snapshot_independent_of_automatic_settings(env, extra, monkeypatch):
    fetch, ai = setup_review(env, monkeypatch)
    async with env.db() as db:
        team = await db.get(Tenant, env.team)
        team.review_repository_ids = []
        await db.commit()
    response = await post(env, "single", [extra[0]], "admin")
    assert response.status_code == 202, response.text
    run, = response.json()
    assert run["status"] == "PENDING"
    assert fetch.await_args.args[0].id == extra[0]
    assert "File: app.py" in ai.await_args.args[0]
    root = f"/api/tenants/{env.team}"
    detail = (await env.client.get(f"{root}/reviews/{run['id']}", headers=auth(env))).json()
    assert detail["status"] == "COMPLETED" and detail["commit_sha"] == "d"*40
    assert detail["pull_request_number"] == 0 and detail["findings_count"] == 1
    assert detail["findings"][0]["github_url"] is None
    dashboard = (await env.client.get(root+"/dashboard", headers=auth(env))).json()
    assert dashboard["pull_requests_count"] == 2 and dashboard["active_manual_reviews"] == 0
    async with env.db() as db:
        assert await db.scalar(select(Tenant.review_repository_ids).where(Tenant.id == env.team)) == []
        assert (await db.get(ReviewRun, run["id"])).ai_tokens == 20


@pytest.mark.asyncio
@pytest.mark.parametrize("mode", ["all", "selected"])
async def test_batch_isolation_and_partial_status(env, extra, monkeypatch, mode):
    fetch, ai = setup_review(env, monkeypatch)
    fetch.side_effect = [ValueError("private"), source.Snapshot("b"*40, {"app.py": ["pass"]}, True)]
    ids = [env.resources[0][0], extra[0]]
    response = await post(env, mode, [] if mode == "all" else ids)
    assert response.status_code == 202
    assert [r["repository_id"] for r in response.json()] == ids
    async with env.db() as db:
        rows = (await db.scalars(select(ReviewRun).where(ReviewRun.pull_request_number == 0).order_by(ReviewRun.id))).all()
        assert [r.status for r in rows] == ["FAILED", "PARTIAL"]
    ai.assert_awaited_once()


@pytest.mark.asyncio
async def test_permissions_scopes_and_paused_workspace(env, monkeypatch):
    fetch, _ = setup_review(env, monkeypatch)
    first, other = [r[0] for r in env.resources]
    assert (await post(env, "all", [], "member")).status_code == 403
    assert (await post(env, "all", [], "outsider")).status_code == 403
    assert (await post(env, "selected", [first, other])).status_code == 404
    for mode, ids in [("selected", []), ("single", [first, other]), ("all", [first]), ("selected", [first, first])]:
        assert (await post(env, mode, ids)).status_code == 422
    async with env.db() as db:
        team = await db.get(Tenant, env.team)
        team.reviews_paused = True
        await db.commit()
    assert (await post(env, "all", [])).status_code == 409
    fetch.assert_not_called()


@pytest.mark.asyncio
async def test_duplicate_requests_reuse_active_runs(env, monkeypatch):
    fetch, _ = setup_review(env, monkeypatch)
    batch = AsyncMock()
    monkeypatch.setattr(manual, "process_batch", batch)
    a = await post(env, "all", [])
    b = await post(env, "single", [env.resources[0][0]])
    assert a.status_code == b.status_code == 202
    assert a.json() == b.json()
    batch.assert_awaited_once()
    fetch.assert_not_called()


@pytest.mark.asyncio
async def test_snapshot_uses_default_head_and_skips_unsupported_files(monkeypatch):
    sha = "f"*40
    raw = b'password = "private"\nprint(1)'
    def respond(request):
        assert request.headers["Authorization"] == "Bearer fixture"
        path = request.url.path.removeprefix("/repos/team/code")
        if path == "":
            return httpx.Response(200, json={"id": 17})
        if path == "/commits":
            assert dict(request.url.params) == {"per_page": "1"}
            return httpx.Response(200, json=[{"sha": "a"*40, "commit": {"tree": {"sha": "b"*40}}}])
        if path == "/git/trees/"+"b"*40:
            assert request.url.params["recursive"] == "1"
            return httpx.Response(200, json={"tree": [
                dict(mode="100644", path=name, size=size, sha=sha) for name, size in [
                    ("app.py", len(raw)), ("vendor/lib.ts", 10), (".env", 10), ("too-big.js", 61000)
                ]
            ]})
        assert path == "/git/blobs/"+sha
        return httpx.Response(200, json={"sha": sha, "encoding": "base64", "content": base64.b64encode(raw).decode()})

    client = httpx.AsyncClient
    monkeypatch.setattr(source, "get_installation_access_token", AsyncMock(return_value="fixture"))
    monkeypatch.setattr(source.httpx, "AsyncClient", lambda **kw: client(transport=httpx.MockTransport(respond), **kw))
    data = await source.fetch_snapshot(SimpleNamespace(full_name="team/code", github_repository_id=17), 5)
    assert data.commit == "a"*40 and data.partial
    assert list(data.files) == ["app.py"]
    assert "private" not in data.files["app.py"][0] and data.files["app.py"][1] == "print(1)"
