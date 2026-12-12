from types import SimpleNamespace
from unittest.mock import AsyncMock
from urllib.parse import parse_qs, urlsplit

import pytest
from sqlalchemy import select

from test_team_members import env, auth, PASSWORD
from app.core.auth import create_access_token
from app.core.config import settings
from app.models.repository import Repository
from app.models.review_run import ReviewRun
from app.models.user import User
from app.schemas.review import ReviewResult
from app.services.gemini_service import record_gemini_usage
from app.services.repository_service import automatic_review_enabled


async def oauth_fixture(env, monkeypatch):
    uid = env.users["owner"].id
    async with env.db() as db:
        (await db.get(User, uid)).github_id = 987654
        await db.commit()
    monkeypatch.setattr(settings, "SUPERADMIN_GITHUB_IDS", frozenset({987654}))
    token = create_access_token({"uid": uid, "sub": str(uid), "oauth_github_id": 987654})
    return {"Authorization": "Bearer " + token}


@pytest.mark.asyncio
async def test_admin_sign_in_and_sign_out_without_workspace(env):
    path = "/api/auth/superadmin/login"
    admin = env.users["newcomer"]
    async with env.db() as db:
        (await db.get(User, admin.id)).password_superadmin = True
        await db.commit()

    denied = await env.client.post(path, json={"email": env.users["owner"].email,
                                              "password": PASSWORD, "password_superadmin": True})
    assert denied.status_code == 403 and "set-cookie" not in denied.headers
    assert (await env.client.get("/api/auth/me")).status_code == 401
    signed_in = await env.client.post(path, json={"email": admin.email, "password": PASSWORD})
    assert signed_in.status_code == 200 and signed_in.json()["is_superadmin"] is True
    assert (await env.client.get("/api/auth/me")).json()["is_superadmin"] is True
    for section in ("overview", "users", "workspaces", "events"):
        assert (await env.client.get("/api/superadmin/" + section)).status_code == 200
    assert (await env.client.post("/api/auth/logout")).status_code == 403
    csrf = (await env.client.get("/api/auth/csrf")).json()["csrf_token"]
    assert (await env.client.post("/api/auth/logout", headers={"X-CSRF-Token": csrf})).status_code == 204
    assert (await env.client.get("/api/superadmin/overview")).status_code == 401


@pytest.mark.asyncio
@pytest.mark.parametrize("invitation", [True, False])
async def test_allowlisted_github_admin_skips_onboarding_and_respects_invites(env, monkeypatch, invitation):
    monkeypatch.setattr(settings, "SUPERADMIN_GITHUB_IDS", frozenset({12345}))
    monkeypatch.setattr("app.api.auth._github_identity", AsyncMock(
        return_value=({"id": 12345, "login": "test-admin"}, env.users["newcomer"].email)
    ))
    start = await env.client.get("/api/auth/github", params={"return_to": "/invite"} if invitation else {})
    state = parse_qs(urlsplit(start.headers["location"]).query)["state"][0]
    callback = await env.client.get("/api/auth/github/callback", params={"code": "test", "state": state})
    assert urlsplit(callback.headers["location"]).path == ("/invite" if invitation else "/superadmin")
    assert (await env.client.get("/api/auth/me")).json()["is_superadmin"] is True


@pytest.mark.asyncio
async def test_admin_requires_explicit_access_and_github_session(env, monkeypatch):
    url = "/api/superadmin/overview"
    assert (await env.client.get(url)).status_code == 401
    headers = await oauth_fixture(env, monkeypatch)
    for actor in ("owner", "admin", "member", "outsider"):
        assert (await env.client.get(url, headers=auth(env, actor))).status_code == 403
        assert (await env.client.get("/api/auth/me", headers=auth(env, actor))).json()["is_superadmin"] is False
    assert (await env.client.get("/api/auth/me", headers=headers)).json()["is_superadmin"] is True
    monkeypatch.setattr(settings, "SUPERADMIN_GITHUB_IDS", frozenset())
    for tab in ("users", "workspaces", "events", "overview"):
        assert (await env.client.get("/api/superadmin/" + tab, headers=headers)).status_code == 403
    assert (await env.client.put(f"/api/superadmin/workspaces/{env.team}/reviews", headers=headers,
                                 json={"paused": True})).status_code == 403


@pytest.mark.asyncio
async def test_password_admin_requires_explicit_grant_and_fresh_login(env, monkeypatch):
    monkeypatch.setattr(settings, "SUPERADMIN_GITHUB_IDS", frozenset())
    user = env.users["owner"]
    credentials = {"email": user.email, "password": PASSWORD}
    url = "/api/superadmin/overview"
    first = await env.client.post("/api/auth/login", json={**credentials, "password_superadmin": True})
    assert first.json()["is_superadmin"] is False
    assert (await env.client.get(url)).status_code == 403
    async with env.db() as db:
        (await db.get(User, user.id)).password_superadmin = True
        await db.commit()
    assert (await env.client.get(url)).status_code == 403
    fresh = await env.client.post("/api/auth/login", json=credentials)
    assert fresh.json()["is_superadmin"] is True
    assert (await env.client.get("/api/auth/me")).json()["is_superadmin"] is True
    assert (await env.client.get(url)).status_code == 200
    users = (await env.client.get("/api/superadmin/users?q=owner")).json()
    assert users["items"][0]["protected"] is True
    async with env.db() as db:
        (await db.get(User, user.id)).password_superadmin = False
        await db.commit()
    assert (await env.client.get(url)).status_code == 403


@pytest.mark.asyncio
async def test_aggregate_only_and_team_isolation(env, monkeypatch):
    headers = await oauth_fixture(env, monkeypatch)
    async with env.db() as db:
        review = await db.get(ReviewRun, env.resources[1][1])
        review.ai_model, review.ai_tokens, review.ai_cost_usd = "fixture", 456, 0.001
        await db.commit()
    overview = (await env.client.get("/api/superadmin/overview", headers=headers)).json()
    assert overview["totals"]["workspaces"] == overview["totals"]["repositories"] == 2
    assert overview["reviews"]["completed"] == 2
    assert overview["usage"] == [{"model": "fixture", "tokens": 456, "cost": 0.001, "priced": 1, "reviews": 1}]
    assert (await env.client.get(f"/api/tenants/{env.other}/repositories", headers=headers)).status_code == 403
    users = await env.client.get("/api/superadmin/users?q=owner&size=1", headers=headers)
    assert users.json()["total"] == 1 and users.json()["items"][0]["protected"]
    assert "password" not in users.text and "token" not in users.text
    teams = (await env.client.get("/api/superadmin/workspaces?q=other", headers=headers)).json()
    assert teams["total"] == 1 and teams["items"][0]["repositories"] == 1
    assert "other/repo" not in str(teams)


@pytest.mark.asyncio
async def test_suspension_revokes_sessions_and_audits_changes(env, monkeypatch):
    headers = await oauth_fixture(env, monkeypatch)
    target = env.users["member"]
    path = f"/api/superadmin/users/{target.id}/suspension"
    body = {"suspended": True}
    owner = env.users["owner"].id
    assert (await env.client.put(f"/api/superadmin/users/{owner}/suspension", headers=headers, json=body)).status_code == 409
    assert (await env.client.put(path, headers=auth(env, "admin"), json=body)).status_code == 403
    assert (await env.client.put(path, headers=headers, json={**body, "is_superadmin": True})).status_code == 422
    env.client.cookies.set(settings.AUTH_COOKIE_NAME, headers["Authorization"].split()[1])
    assert (await env.client.put(path, json=body)).status_code == 403
    env.client.cookies.clear()
    for _ in range(2):
        assert (await env.client.put(path, headers=headers, json=body)).status_code == 200
    assert (await env.client.get("/api/auth/me", headers=auth(env, "member"))).status_code == 401
    login = {"email": target.email, "password": PASSWORD}
    assert (await env.client.post("/api/auth/login", json=login)).status_code == 403
    assert (await env.client.put(path, headers=headers, json={"suspended": False})).status_code == 200
    assert (await env.client.get("/api/auth/me", headers=auth(env, "member"))).status_code == 401
    assert (await env.client.post("/api/auth/login", json=login)).status_code == 200
    assert (await env.client.get("/api/auth/me")).status_code == 200
    events = (await env.client.get("/api/superadmin/events", headers=headers)).json()
    assert [item["action"] for item in events["items"]] == ["user_reactivated", "user_suspended"]


@pytest.mark.asyncio
async def test_pause_workspace_reviews(env, monkeypatch):
    headers = await oauth_fixture(env, monkeypatch)
    path = f"/api/superadmin/workspaces/{env.other}/reviews"
    for paused in (True, False):
        assert (await env.client.put(path, headers=headers, json={"paused": paused})).status_code == 200
        async with env.db() as db:
            repo = await db.scalar(select(Repository).where(Repository.tenant_id == env.other))
            assert await automatic_review_enabled(db, repo) is not paused


def test_usage_omits_unknown_cost_and_stays_private(monkeypatch):
    result = ReviewResult(files_reviewed=1, lines_reviewed=2)
    usage = SimpleNamespace(total_token_count=150, prompt_token_count=100)
    monkeypatch.setattr(settings, "GEMINI_INPUT_USD_PER_MILLION", "")
    record_gemini_usage(result, usage)
    assert result._ai_cost_usd is None and result._ai_tokens == 150
    monkeypatch.setattr(settings, "GEMINI_INPUT_USD_PER_MILLION", "1")
    monkeypatch.setattr(settings, "GEMINI_OUTPUT_USD_PER_MILLION", "2")
    record_gemini_usage(result, usage)
    assert result._ai_cost_usd == pytest.approx(0.0002)
    assert "_ai_" not in result.model_dump_json()
