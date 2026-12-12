# Kodeistry — complete technical walkthrough production script

## A. Project verification report

**Audit date:** October 31, 2026. **Source baseline:** `9a450f0`. **Website:** https://kodeistry.onrender.com/. This document is a recording plan, not evidence that a recording or live integration test has been completed. Application source was not changed for this deliverable. No accounts, production records, GitHub installations, PRs, or external comments were created during this documentation task.

### Evidence and recording gates

**Working (tested scope)** means local automated tests or an observed interaction support the stated behavior; it does not certify the deployed integration. **Partial** means a code path exists with a blocker or missing operational dependency. **Unverified live** means real credentials, provider output, deployment, or authenticated interaction have not been exercised. **Prototype** means illustrative/local-only behavior. **Coming Soon** means the current visible route explicitly says so.

Current backend run: `backend/.venv/Scripts/python.exe -m pytest tests -q -rs` — **98 passed, 7 skipped**, one Starlette/AnyIO deprecation warning. Skips: one PostgreSQL foreign-key enforcement check, four PostgreSQL row-lock cases, and two scanner checks requiring the pinned Gitleaks binary. Passing tests use controlled fixtures/mocks where appropriate; they do not prove GitHub delivery or paid-provider output. Earlier checks in this session passed the frontend suite (34 tests), three greeting tests, lint, TypeScript and production build. They were not repeated for this documentation-only edit.

Read-only HTTP probes previously returned 200 for the public site, login/register, dashboard shell and security-feed route. A 200 dashboard shell does not prove authentication or data loading. This audit could not access a usable browser session; the web reader also could not load the deployment. Authenticated deployed screenshots, OAuth, SMTP, real AI output, GitHub comments and deployed worker behavior remain **unverified**.

Before recording the successful route, the operator must complete these gates in a separately authorized isolated demo environment:

| Gate | Required proof | If it fails |
|---|---|---|
| G1 — real review | Resolve/review the current response-schema mismatch; rehearse a genuine signed PR event; capture successful actual provider validation, matching HEAD SHA, persisted run/findings and actual inline GitHub comments. | Use scene 7's source-walkthrough alternative. Scenes 8–12 may show only genuine available records with their provenance or explain limitations. Never substitute samples for output. |
| G2 — fix worker | Confirm a separately running fix worker, an accepted job, completed suggestion and actual tracking/recheck result. | Show only existing finding suggestions and Copy fix prompt where available; explain queued/unavailable worker-dependent actions. |
| G3 — team | Authorized demo mailboxes, SMTP delivery, invitation acceptance, owner and member sessions, persisted assignment and denied unassigned-resource requests. | Show the existing controls and describe unverified acceptance/permission rehearsal. Do not stage fake teammates. |
| G4 — identity/onboarding | Real sign-in; saved Mustufa display name; correct API URL/cookies; deployed Alembic head; new account eligible once; existing account excluded; concurrent-tab behavior verified. | Use a returning account/manual tour and say so. Never reset an existing user's invitation timestamp for filming. |

**Known review blocker:** [ReviewResult](backend/app/schemas/review.py) types AI findings as `PersistedReviewFinding`, which requires database/run identity fields such as finding ID, review ID, repository identity, PR, commit, status and creation timestamp. The [review prompt](backend/app/services/review_service.py) asks for analysis fields before persistence. This mismatch is an end-to-end risk even though the current test suite passes; live review readiness must not be inferred from those tests. Correcting it is outside this documentation-only authorization.

**Deployment dependencies:** [render.yaml](render.yaml) defines frontend/API services, not a fix worker or scanner worker. [Backend startup](backend/app/server.py) does not automatically apply Alembic migrations. A previous session applied migration `cd53ea42f803` to the configured PostgreSQL database, but that is not proof the public deployment uses that database. Verify the actual demo environment before making the migration claim in scene 5.

### Stack and architecture

- Frontend: Next.js 16.4.3 App Router, React 19.2.4, TypeScript, Tailwind CSS 4, local shadcn-style UI components, Lucide icons, TanStack Query, Recharts, and theme/preferences providers. See [package manifest](frontend/package.json), [app routes](frontend/app), [UI primitives](frontend/components/ui), [API client](frontend/lib/api/client.ts).
- Backend: Python 3.12, FastAPI 0.115, Pydantic 2.9.2, SQLAlchemy 2 async, asyncpg/PostgreSQL, Alembic and Uvicorn; SMTP mail; Gemini through google-genai and a quota-triggered OpenRouter fallback. See [requirements](backend/requirements.txt), [application](backend/app/main.py), [provider](backend/app/services/gemini_service.py).
- Identity: email/password with email verification and password-reset links, or GitHub OAuth with state checking and verified identity. JWT HttpOnly session cookies, CSRF protection for cookie-authenticated writes, and bearer compatibility. Existing full name is preserved; GitHub profile name/login supplies a new identity's display name. See [authentication](backend/app/api/auth.py), [security](backend/app/core/security.py).
- Database: users belong to personal/organization tenants through tenant memberships; installations and repositories belong to tenants; repository memberships scope member access; review runs own findings; invitation records track team entry; separate fix jobs/suggestions/observations and scanner tables support those subsystems. See [models](backend/app/models), [repository access](backend/app/core/repository_access.py), [membership](backend/app/core/membership.py).
- Browser calls the FastAPI API through its configured public base URL. GitHub calls the backend webhook directly. Secrets and installation tokens stay backend-side. The notification feed is a separate Next.js route reading a public advisory source.

```mermaid
flowchart TD
  B[Next.js browser: authenticated demo user] --> A[FastAPI: session, CSRF, tenant and repository access]
  A --> DB[(PostgreSQL: users, memberships, installations, reviews and findings)]
  GH[GitHub pull_request opened / synchronize / reopened] --> H[Webhook: HMAC verification and connected repository]
  H --> SHA[Fetch current HEAD; lock and deduplicate run]
  SHA --> RUN[Commit RUNNING review]
  RUN --> DIFF[Fetch changed files; parse added lines]
  DIFF --> AI[Gemini structured analysis; quota fallback to OpenRouter]
  AI --> V[Validate response; recheck PR HEAD]
  V --> C[Publish inline GitHub comments when eligible]
  C --> P[Persist findings; complete review]
  P --> DB
  DB --> A
  A --> B
  A --> Q[Separate fix-job queue in database]
  Q --> W[Separately deployed fix worker]
  W --> DB
  N[Next.js security-updates route] --> CISA[Public CISA feed]
```

The main PR review executes inside the webhook HTTP request, not in a durable asynchronous review queue. A slow provider may outlast delivery timeouts; do not promise instantaneous or guaranteed completion. Failed processing marks a run failed when handled; interrupted requests warrant inspection. Deduplication uses repository/PR/current SHA and existing running/completed runs, with transaction locking and a head recheck. Actual duplicate-delivery behavior still needs deployment rehearsal.

GitHub comment publication occurs **before** final finding persistence. No findings means no review comments. A changed HEAD can suppress publication while a run still completes. GitHub feedback and persisted success must therefore be verified separately. No separate general-purpose static-rule engine or execution of project tests is demonstrated by this PR pipeline.

### Feature audit

| Feature | Classification and usable evidence | Recording boundary / source |
|---|---|---|
| Landing page, original robot, FAQ/legal/footer | Implemented; public HTTP reachable; live visual state unverified here | Landing preview is illustrative, not account data. [Landing](frontend/app/page.tsx), [robot](frontend/components/landing/RoboticBug.tsx). |
| Email authentication / GitHub OAuth | Implemented; live SMTP/OAuth unverified | Real authorized test account required. [Auth routes](backend/app/api/auth.py). |
| GitHub App setup/sync | Working in tested setup scope; live installation unverified | New owner is routed through GitHub setup before dashboard. [Setup](backend/app/api/github_setup.py), [setup tests](backend/tests/test_github_onboarding.py). |
| One-time Kody invitation | Working in tested scope | Atomic backend claim, fail closed, separate status; deployment migration verification required. [Tour](frontend/components/kody/dashboard-tour.tsx), [API](backend/app/api/onboarding.py), [tests](backend/tests/test_kody_tour.py). |
| Personalized greeting | Working in earlier frontend checks | Browser-local time; saved first name, then GitHub login, then Developer; no extra request. [Greeting](frontend/components/dashboard/dashboard-greeting.tsx), [logic](frontend/lib/dashboard-greeting.ts). |
| Repositories and dashboard | Implemented; access/data tests support scope; live data unverified | Run Review navigates to repositories, not an execution trigger. [Dashboard API](backend/app/api/dashboard.py), [repositories](backend/app/api/repository.py). |
| Signed webhook / AI review / inline comments | Partial; current schema blocker and live flow unverified | G1 required. [Webhook](backend/app/api/github.py), [comment service](backend/app/services/github_review_service.py). |
| Security/bug/performance findings | Implemented schema/UI; live detection unverified | AI findings are probabilistic; show actual returned classifications only. [Review schema](backend/app/schemas/review.py). |
| History / review detail / finding status | Working in tested data-response scope | Show persisted real demo records; distinguish runs from unique PRs. [Detail tests](backend/tests/test_review_detail_response.py), [reviews API](backend/app/api/review.py). |
| Fix Assistant / recheck | Partial, worker-dependent; local tests pass | No autonomous commits, merges or executed regression tests. [Fix docs](docs/fix-workflow.md), [tests](backend/tests/test_fix_workflow.py). |
| Analytics / reports / CSV | Working in tested analytics scope; live export unverified | Report summary CSV and finding-row CSV differ. [Analytics tests](backend/tests/test_analytics.py), [summary CSV](frontend/lib/report-csv.ts). |
| Team roles / repository assignments | Working in tested scope, PostgreSQL cases skipped | OWNER/ADMIN/MEMBER, live membership/access enforced server-side. [Team docs](docs/team-members.md), [access tests](backend/tests/test_repository_access.py). |
| Notification bell | Implemented public security feed | Not PR/team/account activity; read state browser-local. [Bell](frontend/components/layout/notification-bell.tsx), [feed](frontend/lib/security-feed.ts). |
| Team chat | Prototype only | Local sample messages, no persistence API, not mounted in current shell. Exclude working claim. [Prototype](frontend/components/layout/team-chat-drawer.tsx), [shell](frontend/components/layout/app-shell.tsx). |
| Kody chatbot | Working in local mocked-provider test scope; live response unverified | Product knowledge guidance; no private repository/account tools. [Chat API](backend/app/api/chat.py), [tests](backend/tests/test_chat.py), [knowledge](backend/app/knowledge/kodeistry.md). |
| Profile/appearance/security/assistant settings | Implemented controls | Read-only profile, themes, reset flow and browser-local Kody settings; no device manager or notification preference panel. [Settings](frontend/app/(dashboard)/settings). |
| Responsive layout / Kody hide animation | Prior local interactions tested at 375/768/1366 widths | Rehearse deployed behavior and reduced-motion mode; do not claim physical-device certification. [Global styles](frontend/app/globals.css). |
| Secret Scanner | Coming Soon user-facing route | Backend code/hidden active component is not an available launch feature. [Route](frontend/app/(dashboard)/secret-scanner/page.tsx), [scanner docs](docs/secret-scanner.md). |

### Frontend route → backend map

All application routes below are on the frontend origin; API paths are on the configured API origin except the Next.js security-feed route. `{t}` means the current tenant ID, not a user-supplied authorization bypass. Consult the linked API modules for exact method/payload contracts.

| Frontend pages / visible destination | Backend support / behavior | Source |
|---|---|---|
| `/`, `/faq`, `/privacy`, `/terms` | Public rendering; no authenticated review execution | [Public pages](frontend/app) |
| `/register`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password` | `/api/auth/register`, `login`, `verify-email`, `forgot-password`, `reset-password`; `me`, `csrf`, `logout`; OAuth `github`, `github/callback` | [Auth API](backend/app/api/auth.py), [auth pages](frontend/app/(auth)) |
| `/onboarding`, `/onboarding/github`, `/onboarding/setup` | `/api/onboarding/status`, `workspace`; `/api/github/install`; `/api/github/setup/callback` | [Onboarding API](backend/app/api/onboarding.py), [setup API](backend/app/api/github_setup.py) |
| `/dashboard` | Tenant dashboard summary; `/api/onboarding/tour/claim` and `tour/status` | [Dashboard API](backend/app/api/dashboard.py), [overview](frontend/app/(dashboard)/dashboard/page.tsx) |
| `/repositories`, `/repositories/{id}` | `/api/tenants/{t}/repositories`, available/selection/connect and repository review endpoints | [Repository API](backend/app/api/repository.py), [client](frontend/lib/api/repositories.ts) |
| `/dashboard/repositories` | Repository route alias | [Alias](frontend/app/(dashboard)/dashboard/repositories/page.tsx) |
| `/reviews`, `/reviews/{id}` | Tenant review list/detail; `/api/github/webhook` creates runs, not a frontend Run Review command | [Reviews API](backend/app/api/review.py), [client](frontend/lib/api/reviews.ts) |
| `/findings`, `/analytics`, `/analytics/reports` | `/api/tenants/{t}/analytics`, `findings`, `findings/export`, finding status update | [Analytics API](backend/app/api/analytics.py), [client](frontend/lib/api/analytics.ts) |
| Finding detail controls | `/api/tenants/{t}/findings/{id}/fix-assistant`, tracking, recheck and triage endpoints | [Fix API](backend/app/api/fix_workflow.py), [controls](frontend/components/findings/finding-resolution.tsx) |
| `/team`, `/invite` | Tenant members/invitations/access and repository assignments; `/api/invitations/preview`, `accept`, `register` | [Team API](backend/app/api/team.py), [client](frontend/lib/api/team.ts) |
| `/settings`, `/settings/profile` | Existing authenticated identity and tenant context; profile displayed read-only | [Settings pages](frontend/app/(dashboard)/settings), [tenant API](backend/app/api/tenant.py) |
| `/settings/github`, `/settings/integrations/github` | Tenant GitHub installations, sync, URL/install and disconnect endpoints | [Installation API](backend/app/api/github_installation.py), [GitHub client](frontend/lib/api/github.ts) |
| `/settings/appearance`, `/settings/assistant`, `/settings/security` | Browser preferences; password-reset email API | [Preferences](frontend/components/settings/preferences-provider.tsx) |
| `/settings/team` | Legacy redirect to team area | [Redirect](frontend/app/(dashboard)/settings/team/page.tsx) |
| Notification bell | Next.js `GET /api/security-updates` → public security advisory feed | [Route](frontend/app/api/security-updates/route.ts) |
| Kody, globally mounted | `POST /api/chat`; tutorial command invokes local tour action with backend status persistence | [Assistant](frontend/components/kody/kody-assistant.tsx), [chat](backend/app/api/chat.py) |
| `/secret-scanner` | Visible Coming Soon; scanner endpoints exist but are not exposed by this placeholder | [Scanner API](backend/app/api/secret_scans.py) |

### Recording decisions

Scene 4 installs GitHub **before** scene 5's first dashboard because that is the implemented new-owner journey. The requested topics are retained, with this order correction. The example workspace name, teammates, PR IDs, findings and metrics below are preparation specifications, not existing records. There is no verified general-purpose authenticated demo mode or reusable complete end-to-end seed dataset. Test fixtures and landing illustrations must not be passed off as live data.

## B. Video overview

- **Title:** Kodeistry — GitHub Pull Request Review, Dashboard and Team Walkthrough.
- **Objective:** Demonstrate actual user actions, explain the implemented architecture, and distinguish tested functionality from incomplete or unverified integration.
- **Audience:** Developers, technical reviewers, project evaluators and prospective maintainers.
- **Estimated duration:** **16 minutes 10 seconds**, 20 scenes; target range 12–18 minutes.
- **Language:** Professional English.
- **Format:** 1920 × 1080, 16:9, 30 FPS; readable code and UI, natural cursor movement.
- **Type:** Technical product walkthrough; no stock footage, fabricated results or redesigned interface.
- **Narration pace:** Approximately 125–145 words/minute during spoken passages. Leave remaining scene time for clicks, code reading, genuine responses and short pauses.
- **Opening timing:** Keep the logo visual exactly 00:00–00:08. The required opening sentence is too long for natural delivery in eight seconds; start it over the logo and finish it over the first landing-page seconds. Begin scene 2's separate narration afterward.
- **Authenticity:** Cut loading time only with an elapsed-time label. If gates fail, use exact fallback narration; hold source/error evidence to retain planned scene timing. Never hide a failure behind an unlabeled success montage.


### Planned timeline

| Scene | Topic | Timestamp | Duration |
|---|---|---|---|
| 1 | Original logo intro | 00:00–00:08 | 8s |
| 2 | Landing page overview | 00:08–00:50 | 42s |
| 3 | Registration and login | 00:50–01:50 | 60s |
| 4 | Connect GitHub before the first dashboard | 01:50–03:05 | 75s |
| 5 | First-time dashboard and personalized greeting | 03:05–04:00 | 55s |
| 6 | Repository management | 04:00–04:35 | 35s |
| 7 | Complete AI pull request lifecycle | 04:35–07:45 | 190s |
| 8 | Security findings and code context | 07:45–08:50 | 65s |
| 9 | Fix suggestions and verification | 08:50–09:50 | 60s |
| 10 | Review history | 09:50–10:25 | 35s |
| 11 | Analytics dashboard | 10:25–11:15 | 50s |
| 12 | CSV export and reports | 11:15–11:55 | 40s |
| 13 | Team management and repository permissions | 11:55–13:00 | 65s |
| 14 | Notification bell: public security updates | 13:00–13:30 | 30s |
| 15 | Team chat implementation status | 13:30–13:45 | 15s |
| 16 | Kody AI assistant | 13:45–14:30 | 45s |
| 17 | Settings and account | 14:30–15:00 | 30s |
| 18 | Responsive application | 15:00–15:30 | 30s |
| 19 | Coming Soon and unavailable features | 15:30–15:45 | 15s |
| 20 | Architecture recap and original-logo close | 15:45–16:10 | 25s |

## C. Demo data specification

Everything in this section is **fictional planning data** until created in a separately authorized demo environment. Do not seed production, edit counts in browser tools, replace API responses, or use customer repositories. This task creates only documentation.

### Identity, workspace and repository inventory

| Item | Specification |
|---|---|
| Primary account | Mustufa; saved display name Mustufa; workspace OWNER; dedicated demo account. “Demo Account” is a recording label, not a claimed product subscription tier. |
| Workspace | Mustufa Development Team, if provisioned through an authorized supported tenant setup. A workspace rename UI was not verified; if unavailable, use the actual generated workspace name throughout and explain it. Do not rename via an invented screen. |
| Email handling | Fictional labels such as mustufa@example.com are for planning/captions only. Verification requires a controlled mailbox; conceal its real address and token-bearing links while filming. |
| GitHub identity | Separately authorized demo account/organization containing only fictional project material. OAuth must resolve to that account; never overwrite a real user's identity. |
| kodeistry-demo-api | Python, FastAPI, PostgreSQL; primary review-only fixture repository. No running vulnerable server or database is required. |
| kodeistry-demo-frontend | Next.js, TypeScript, Tailwind CSS; secondary repository for filtering and assignment. |
| payment-service-demo | Java, Spring Boot; secondary repository and payment-review example. |
| authentication-service-demo | Python, FastAPI; secondary repository and authorization example. |

For the primary repository, prepare a clean main branch containing README and an explicit warning that intentionally unsafe examples must not execute or deploy. Add the fixture below only on a PR branch, so its lines are newly added and reviewable. No CI execution, hosted endpoint, real database, shell invocation, network call or usable credential should be configured. Do not use the deployed Kodeistry application's own repository as the vulnerable demo.

Create secondary repositories only with separate authorization. Minimal README/manifests and safe baseline code are enough to demonstrate inventory; historical review records require genuine PR events. If only one repository exists, show one and state that accurately.

### Team and repository assignment matrix

| Fictional identity | Narrative responsibility | Actual role | Assigned repositories |
|---|---|---|---|
| Mustufa | Workspace owner | OWNER | All connected workspace repositories |
| Alex Morgan | Developer | MEMBER | kodeistry-demo-api, authentication-service-demo |
| Sarah Khan | Developer | MEMBER | kodeistry-demo-frontend |
| Daniel Lee | Reviewer | MEMBER | kodeistry-demo-api, payment-service-demo |

Only OWNER, ADMIN and MEMBER are actual permission roles. Developer and Reviewer must not appear as fake dropdown choices. Prepare the member session in a separate browser profile; do not show passwords. Verify Daniel cannot retrieve unassigned frontend review details or exports, even with a copied URL. Verify assignment removal takes effect without relying solely on hiding navigation.

### Pull request plan and continuity ledger

| Preferred example | Title | Repository | Preparation |
|---|---|---|---|
| #42 | Add JWT Authentication | kodeistry-demo-api | Primary fixture PR; actual changed files and HEAD drive scene 7 |
| #43 | Improve Database Query Performance | kodeistry-demo-api | Separate authorized safe review-only change |
| #44 | Implement Payment API | payment-service-demo | Fictional payment handling, no financial service connections |
| #45 | Fix User Registration Validation | authentication-service-demo | Validation example, no personal records |
| #46 | Update Dashboard Components | kodeistry-demo-frontend | UI change, no copied production data |

These numbers are a storyboard convention. GitHub assigns numbers; do not create dozens of artificial issues/PRs to force #42. Substitute actual IDs consistently across recording notes, history, comments, narration captions and export inspection. Only mention a historical record that genuinely exists.

Before recording, fill an operator ledger with **actual** repository, PR URL/number, HEAD SHA, review ID, run status, finding IDs/severity/count, comment URL, report filters and recording date. Keep credentials out of the ledger. After a new commit, use a fresh ledger row and match the new SHA rather than silently combining different runs.

### Reusable review-only fixture: 13 intentional issues

Proposed file: `src/demo_review.py` in the dedicated demo repository. The following is a fixture specification, not an application edit or provider output. It contains no executable entry point and must never be imported by a server, test runner or CI workflow. Dependencies referenced by functions need not be installed because the code is only reviewed.

```python
"""INTENTIONALLY UNSAFE REVIEW FIXTURE. Do not execute or deploy."""
import hashlib
import os
import pickle
import random

DEMO_PASSWORD = "DEMO_NOT_A_REAL_PASSWORD"  # Fictional sentinel only.
CACHE = {}

def find_user(connection, username):
    return connection.execute(
        "SELECT id FROM demo_users WHERE username = '" + username + "'"
    ).fetchone()

def read_export(requested_name):
    with open("demo_exports/" + requested_name) as source:
        return source.read()

def run_report(report_name):
    return os.popen("echo report-" + report_name).read()

def load_preferences(blob):
    return pickle.loads(blob)

def decode_identity(token):
    import jwt
    return jwt.decode(token, options={"verify_signature": False})

def fetch_invoice(connection, invoice_id, current_user):
    # current_user is intentionally ignored.
    return connection.execute(
        "SELECT * FROM demo_invoices WHERE id = ?", (invoice_id,)
    ).fetchone()

def calculate_total(quantity, unit_price):
    return quantity * unit_price  # Negative and unbounded values accepted.

def password_digest(password):
    return hashlib.md5(password.encode()).hexdigest()

def reset_code():
    return str(random.randint(100000, 999999))

def checkout(cart, connection):
    try:
        connection.execute("INSERT INTO demo_orders VALUES (?)", (str(cart),))
    except Exception:
        pass
    return {"success": True}

def receipt_error(error, request_body):
    return {"error": str(error), "request": request_body}

def load_users(connection, user_ids):
    return [
        connection.execute("SELECT * FROM demo_users WHERE id = ?", (uid,)).fetchone()
        for uid in user_ids
    ]

def remember_response(key, result):
    CACHE[key] = result  # No eviction or size limit.
    return result
```

| # | Intentional issue / location | Expected review discussion (not a promised finding) | Candidate severity / category |
|---|---|---|---|
| 1 | SQL concatenation in find_user | Parameterized SQL prevents input changing query structure | high / security |
| 2 | Unrestricted requested_name in read_export | Resolve under an allowed directory and enforce containment | high / security |
| 3 | Shell interpolation in run_report | Avoid shell execution; pass validated arguments directly when genuinely needed | high / security |
| 4 | Untrusted deserialization in load_preferences | Parse a constrained data format and validate its schema | high / security |
| 5 | Disabled JWT signature verification | Verify signature, algorithm, expiry and expected claims | critical or high / security |
| 6 | Invoice query ignores ownership | Scope lookup to the authenticated authorized owner | high / security |
| 7 | Missing quantity/price validation | Reject negative, non-finite and excessive values | medium / bug |
| 8 | MD5 password hashing | Use an appropriate salted password-hashing scheme | high / security |
| 9 | Predictable reset-code generator | Use a cryptographically secure source plus expiry and rate limits | medium or high / security |
| 10 | Swallowed exception and false success | Roll back/report failure; keep error handling explicit | medium / bug |
| 11 | Raw error/request disclosure | Return sanitized messages and avoid sensitive request echoes | medium / security |
| 12 | Query per user ID | Batch the lookup and consider bounded inputs | medium / performance |
| 13 | Unbounded global response cache | Bound capacity and define expiry/eviction | low or medium / performance |

The password sentinel is visibly fictional and is **not** a valid secret. It may illustrate the pattern of a hardcoded value, but do not claim a real leaked credential was detected. No exploit payload or live target is necessary. Use fictional values such as user_demo_001 and invoice_demo_001 if illustrating requests on a text slide.

Actual allowed severities: **critical, high, medium, low, info**. Actual finding categories include **security, bug, performance, quality, style, testing**. The model may classify differently, miss examples or find other problems. Record its actual output, including zero findings or failure.

A corrected SQL illustration, explicitly labeled **developer-authored suggestion**, can accompany a real related finding:

```python
# Example parameter syntax for a compatible DB-API driver:
row = connection.execute(
    "SELECT id FROM demo_users WHERE username = ?", (username,)
).fetchone()
```

Driver placeholder syntax varies. Do not label this snippet as tested PostgreSQL code or generated by Kodeistry unless the real output and test evidence say so. The Fix Assistant is the only place to show its actual generated code and regression-test suggestion, with the UI's not-executed qualification.

### Analytics and report data

Requested planning example: **4 repositories, 48 reviewed PRs, 126 findings = 8 critical + 24 high + 57 medium + 37 low**. These numbers are fictional and internally consistent, but no corresponding dataset exists as part of this task. They must not be injected into production or displayed as real metrics. If used in an explanatory slide, visibly label it “Fictional planning example — not application output.”

Prefer actual isolated demo records generated by authorized reviews. A run count can exceed unique PR count; retain the application's real label. Five prepared PRs do not prove 48 PRs. Use actual lower counts or empty states when appropriate.

Summary CSV comes from Reports/analytics and contains report sections. The backend finding CSV has:
**Finding ID, Date, Repository, Pull Request, Commit SHA, Filename, Line, Severity, Category, Message, Suggested Fix, Status, Resolved At, Review ID, GitHub URL.**
Inspect exports as text or import columns as text. CSV quoting is not spreadsheet-formula neutralization; the export has no verified formula-injection mitigation. Do not open untrusted finding text as executable spreadsheet formulas.

### Notifications and chat data

The bell displays **actual public CISA security advisories** with their real titles/dates. Do not insert “Mustufa, your PR review is complete” or invitations as notifications: that event system is not implemented. Mustufa remains the signed-in identity, not a fabricated recipient of the public feed.

The requested chat conversation is a **future fixture specification only**:

- Mustufa: “The latest authentication PR has been reviewed.”
- Alex Morgan: “I can see the SQL injection finding. I'll update the query.”
- Sarah Khan: “Please request another review after the fix.”

Do not mount the prototype, edit its hardcoded messages or show this as live chat. Scene 15 is an honest implementation-status explanation.


## D. Scene-by-scene production script

All actions below are future operator instructions for a separately authorized demo. They were not executed by writing this document. Use the actual deployed labels if the UI revision differs and update the recording notes rather than inventing controls.

### Scene 1 — Original logo intro

**Timestamp:** 00:00–00:08

**Duration:** 8 seconds.

**Purpose:** Establish the original product identity with the requested minimal opening.

**Application URL or route:** Editor title sequence; no application route

**Initial screen state:** Black 1920 × 1080 canvas.

**Screen recording instructions:** Place frontend/public/brand/kodeistry-white.png in the center using its original aspect ratio, 878:996. Fade opacity from 0 to 100% over 12 frames; scale uniformly from 98% to 100% over 24 frames. Add KODEISTRY and AI-Powered GitHub Code Review below. Start the exact opening narration immediately. At 00:07 begin a 1-second dissolve into the actual landing page.

**Exact voiceover narration:**

> Welcome to Kodeistry, an AI-powered code review platform designed to help developers review pull requests, identify potential bugs, detect security vulnerabilities, and understand their code quality.

**On-screen text:** KODEISTRY · AI-Powered GitHub Code Review

**Demo data shown:** Original logo only.

**Camera and cursor instructions:** No cursor. Do not crop, recolor, stretch, trace, or regenerate the logo.

**Transitions:** Logo ends at 00:08. Let the opening sentence continue over the first seconds of Scene 2; do not speed it up to fit eight seconds.

**Technical verification:** [BrandLogo](frontend/components/brand-logo.tsx) selects the original black and white PNG variants.

**Fallback:** If the logo asset cannot be imported, use an unaltered capture of the existing logo; do not generate a replacement.

### Scene 2 — Landing page overview

**Timestamp:** 00:08–00:50

**Duration:** 42 seconds.

**Purpose:** Orient viewers to the real public site and distinguish illustrations from results.

**Application URL or route:** https://kodeistry.onrender.com/

**Initial screen state:** Public landing page, same theme and 100% browser zoom throughout.

**Screen recording instructions:** Allow the intro voiceover to finish. Hold on AI-Powered Code Reviews for GitHub and Get Started. Move slowly through Product, Features, and GitHub integration sections, then the footer. Briefly show the existing robotic bug moving. Return to the hero and hover Get Started. Do not treat the animated preview or landing-page Connected/Review queued labels as live account evidence.

**Exact voiceover narration:**

> This is the public landing page. It introduces the intended workflow: connect a GitHub App installation, open or update a pull request, and review the resulting findings. The animated code preview and robotic bug are part of the website presentation. They are not evidence of a review running on my account. We will use the authenticated application and a dedicated test repository to demonstrate the real workflow.

**On-screen text:** Actual website · Landing-page illustrations are not live review results

**Demo data shown:** No customer data or metrics.

**Camera and cursor instructions:** Slow scroll, brief pauses at feature cards; keep the robot unobstructed. Never modify its animation.

**Transitions:** Click Get Started to open registration.

**Technical verification:** [Landing](frontend/app/page.tsx), [header](frontend/components/marketing/site-header.tsx), [robot loader](frontend/components/landing/robotic-bug-loader.tsx).

**Fallback:** If the deployment is unavailable, show a clearly captioned local build of the same revision; do not label it deployed production.

### Scene 3 — Registration and login

**Timestamp:** 00:50–01:50

**Duration:** 60 seconds.

**Purpose:** Show the supported identity flow without exposing credentials.

**Application URL or route:** /register → /api/auth/github → GitHub → /onboarding/github; returning users may go to /dashboard

**Initial screen state:** Signed out, with an authorized demo GitHub account whose profile name is Mustufa.

**Screen recording instructions:** Show the registration form, then select Continue with GitHub for the main recording. Pause recording for credentials, OTPs, and consent details that reveal personal information. Resume on the actual callback result. For an optional email-path insert, use a separately authorized demo mailbox, register, open its real verification link off-camera, then log in. Do not create accounts during script preparation. Explain that a new owner may first reach GitHub setup rather than the dashboard.

**Exact voiceover narration:**

> I am using Mustufa as the display name on a dedicated demonstration account. Kodeistry supports GitHub sign-in as well as email and password registration. Email accounts must complete verification. With GitHub, the backend checks the authorization response and retrieves a verified identity before creating the application session. I will keep passwords, verification links, and access tokens off-screen. A new owner is directed to GitHub setup when the workspace is not ready; a returning user can proceed to the dashboard.

**On-screen text:** Demo account: Mustufa · Credentials hidden

**Demo data shown:** Mustufa; mask mailbox and GitHub account identifiers as needed.

**Camera and cursor instructions:** Highlight Continue with GitHub. Cut around secrets, not around errors or missing functionality.

**Transitions:** Follow the real first-time redirect into GitHub setup.

**Technical verification:** [Auth API](backend/app/api/auth.py), [auth guard](frontend/components/auth/auth-guard.tsx), [registration](frontend/app/(auth)/register/page.tsx), [auth security](backend/app/core/auth.py).

**Fallback:** If OAuth or email delivery fails, record the real error and use the blocker narration: “Authentication could not be completed in this environment, so the remaining account screens require a separately verified demo session.” Do not imply this take completed sign-in.

### Scene 4 — Connect GitHub before the first dashboard

**Timestamp:** 01:50–03:05

**Duration:** 75 seconds.

**Purpose:** Establish installation scope before entering the new owner's dashboard.

**Application URL or route:** /onboarding/github → GitHub App installation → /api/github/setup/callback → /onboarding/setup

**Initial screen state:** Mustufa authenticated; personal workspace awaiting an installation.

**Screen recording instructions:** Click Install Kodeistry GitHub App. On GitHub, choose the authorized demo account or organization; choose Only select repositories. Select only the prepared demonstration repositories. Review Metadata read, Pull requests read/write, and Contents read permissions. Complete installation. Resume recording after sensitive account selectors if necessary. In Setting up Kodeistry, wait for actual installation and synchronization checks. Click Continue to Dashboard only when enabled. For later management use Settings → GitHub → Manage on GitHub or Sync repositories.

**Exact voiceover narration:**

> Signing in and installing the GitHub App are separate steps. Sign-in identifies Mustufa; installation controls which repositories Kodeistry may access. I choose only the dedicated demonstration repositories. The App needs repository metadata, permission to read pull requests and publish review comments, and read access to contents for source-aware fix guidance. After GitHub redirects back, Kodeistry verifies the installation and synchronizes repositories. I am waiting for the real setup result before continuing. The installation token and private key remain on the backend and must never appear in this recording.

**On-screen text:** Identity authorization ≠ repository installation · Only selected demo repositories

**Demo data shown:** The four prepared demo repositories only; actual installation status.

**Camera and cursor instructions:** Zoom to repository selection and permission names, not account emails or secrets.

**Transitions:** Click Continue to Dashboard; the one-time invitation must be captured now.

**Technical verification:** [GitHub setup](backend/app/api/github_setup.py), [installation API](backend/app/api/github_installation.py), [setup page](frontend/app/(auth)/onboarding/setup/page.tsx), [configuration guide](docs/github-app-setup.md).

**Fallback:** If already installed, show Manage on GitHub and actual sync. Label it “Existing installation”; do not uninstall a working App to simulate a first run.

### Scene 5 — First-time dashboard and personalized greeting

**Timestamp:** 03:05–04:00

**Duration:** 55 seconds.

**Purpose:** Demonstrate the personalized greeting and account-wide one-time tour.

**Application URL or route:** /dashboard

**Initial screen state:** A genuinely new eligible demo account has just completed setup and its first dashboard load.

**Screen recording instructions:** Capture the browser-local greeting for Mustufa and the current date. Record the exact Kody invitation if it appears. Click Yes, show me!, then use Next through the tour and Finish. Briefly explain No, thanks without clicking both paths in the same take. Refresh once to show the automatic invitation is absent. For an existing account use Help → Take a Tour and label it Manual restart. Show the Overview metrics and honest empty states before the PR exists.

**Exact voiceover narration:**

> The Overview greets Mustufa using the browser’s local time and displays the current date. New eligible accounts receive a one-time invitation from Kody. I can accept the tour or decline it. The invitation timestamp is stored on the account in the backend, separately from tutorial progress. Refreshing or signing in again must not create another automatic invitation. Existing accounts were marked as already invited during migration. Help’s Take a Tour action provides a manual restart without resetting that history. An empty review list here is expected before our first test pull request.

**On-screen text:** Use the actual time-based greeting · One-time invitation / Manual restart, as applicable

**Demo data shown:** Mustufa; current local date; actual zero or nonzero account metrics.

**Camera and cursor instructions:** Keep greeting and Kody visible; zoom to the invitation buttons. Never alter the device clock to force Good Morning.

**Transitions:** Open Repositories from navigation.

**Technical verification:** [Greeting](frontend/components/dashboard/dashboard-greeting.tsx), [tour](frontend/components/kody/dashboard-tour.tsx), [claim endpoint](backend/app/api/onboarding.py), [migration](backend/alembic/versions/cd53ea42f803_kody_invitation.py).

**Fallback:** If no invitation appears, do not reset the database timestamp. Use the manual tour and say: “This account has already consumed its one-time invitation.” If the backend cannot verify eligibility, absence of the popup is intentional.

### Scene 6 — Repository management

**Timestamp:** 04:00–04:35

**Duration:** 35 seconds.

**Purpose:** Identify authorized repositories and the actual review trigger.

**Application URL or route:** /repositories → /repositories/{repository_id}

**Initial screen state:** Only authorized demo repositories are connected.

**Screen recording instructions:** Show the Repository, Visibility, Default branch, and Status columns. Search for kodeistry-demo-api. Click Sync repositories if authorized and wait for the returned count. Open its row to show details and Review history. Do not claim that the Overview Run Review button directly calls an AI endpoint: it navigates to repositories. Show the other three repositories only if genuinely connected.

**Exact voiceover narration:**

> The repository list comes from the GitHub App installation. It shows each repository’s visibility, default branch, and connection status. I can search the list, synchronize permitted repositories, and open a repository’s review history. Our primary example is kodeistry-demo-api. The dashboard’s Run Review shortcut leads to this repository area; the actual automated review trigger is a GitHub pull request event, which we will create next.

**On-screen text:** Primary demo repository: kodeistry-demo-api

**Demo data shown:** Actual connected repository list; no invented connected count.

**Camera and cursor instructions:** Highlight one row; keep GitHub owner names masked when necessary.

**Transitions:** Open the primary repository in GitHub.

**Technical verification:** [Repository page](frontend/app/(dashboard)/repositories/page.tsx), [repository API](backend/app/api/repository.py).

**Fallback:** Show the actual No repositories connected state and GitHub connection link if sync failed; stop the live review sequence until access works.

### Scene 7 — Complete AI pull request lifecycle

**Timestamp:** 04:35–07:45

**Duration:** 190 seconds.

**Purpose:** Follow one genuine PR from event through comments and persisted results.

**Application URL or route:** GitHub demo repository → /api/github/webhook → /reviews → /reviews/{review_id}

**Initial screen state:** Recording gate G1 passed: an authorized real review rehearsal has succeeded on this deployment. Main branch contains no vulnerable fixture; the PR branch adds it.

**Screen recording instructions:** 0–35s: Open the demo repository, compare the fixture branch against main, inspect changed Python lines, and create Add JWT Authentication (demo fixture). Use GitHub’s assigned PR number; #42 is only a preferred example. 35–65s: Record PR number, repository, and HEAD SHA; show sanitized GitHub App Recent deliveries for pull_request/opened if available. 65–105s: Show the architecture overlay and real processing status or logs with tokens/body content excluded. Do not generate a synthetic webhook. 105–140s: Open the PR’s Files changed/review conversation and inspect actual bot comments at changed lines. 140–190s: Return to Reviews, refresh or revisit the page if needed, search the PR number, open the corresponding run, and match the SHA, status, and findings count. Show the same review across every screen. A long provider wait may be shortened with an explicit elapsed-time caption.

**Exact voiceover narration:**

> This is the main workflow. The pull request adds deliberately unsafe, review-only examples to our demonstration repository. I am checking the changed files before creating it, and I will use the PR number GitHub actually assigns. Opening the pull request sends a signed event to Kodeistry. The backend verifies the signature, resolves the connected installation and repository, and fetches the current commit. It records a running review and retrieves the changed files. The diff parser supplies added lines and their new-file line numbers to the AI provider. This is changed-code analysis, not execution of the application’s tests or a guaranteed full-repository audit. The provider response is validated against a structured schema. Before publishing feedback, the backend checks whether the PR head has changed. For a matching head, it submits the supported inline review comments to GitHub. It then persists the findings and marks the run completed. I will now open the actual GitHub comments and compare them with the saved Kodeistry review. The repository, PR number, and commit must match. A completed review and successful comment publication are separate observations; we verify both. If the provider fails, a review fails, or no comments are published, we show that outcome rather than replacing it with an animation or prewritten result.

**On-screen text:** Real GitHub event → signature check → changed-line AI review → GitHub publication → persisted findings · Waiting time shortened only if labeled

**Demo data shown:** One real PR, its actual HEAD SHA, actual review ID and actual findings; no predetermined count.

**Camera and cursor instructions:** Code at 125–150% crop, 2-second hold on path/line/severity; hide delivery headers/payload secrets. Use split-screen only for matching real evidence.

**Transitions:** Select one genuine security finding for closer inspection.

**Technical verification:** [Webhook orchestration](backend/app/api/github.py), [diff parser](backend/app/services/diff_service.py), [AI input](backend/app/services/review_service.py), [provider](backend/app/services/gemini_service.py), [GitHub comments](backend/app/services/github_review_service.py), [review schemas](backend/app/schemas/review.py).

**Fallback:** G1 currently requires attention: the source AI schema asks for persisted fields. If a successful real rehearsal is unavailable, use this exact alternative narration: “The webhook and review pipeline are implemented, but I have not verified a successful live review in this deployment. The current response schema requires database fields before persistence. This section explains the code path; it does not demonstrate a completed AI review.” Show source and genuine error evidence, caption UNVERIFIED LIVE WORKFLOW, and do not present sample findings as output.

### Scene 8 — Security findings and code context

**Timestamp:** 07:45–08:50

**Duration:** 65 seconds.

**Purpose:** Explain real findings against their changed-code context.

**Application URL or route:** /reviews/{review_id} and /findings; matching GitHub Files changed tab

**Initial screen state:** G1 passed and at least one genuine security finding is available.

**Screen recording instructions:** Select the actual SQL interpolation finding if detected; otherwise choose an observed security issue. Show file, line, severity, explanation, and suggestion. In the PR show the corresponding added line. Repeat briefly for unsafe shell execution or missing authorization only if detected. Explain that critical/high/medium/low/info exist but the model may not produce every level. Show safe parameter binding as a separately captioned proposed correction; do not execute the fixture.

**Exact voiceover narration:**

> For each finding, I first check that its file and line correspond to the change under review. Severity is the model’s assessment, not a guarantee of exploitability. In the SQL example, untrusted text is joined directly into a query; parameter binding keeps data separate from SQL structure. Unsafe shell construction and missing ownership checks are other deliberate risks in the fixture, but I will only call them detected when they appear in the real result. Suggestions still need human review and relevant tests. False positives and missed issues are possible, and a clean response is not proof that the application is secure.

**On-screen text:** AI finding ≠ proven exploit · Proposed fix requires review and tests

**Demo data shown:** Only observed findings from the same PR; fixture inventory is presenter reference.

**Camera and cursor instructions:** Alternate readable code and finding text; highlight the exact changed line without adding fake GitHub comments.

**Transitions:** Open Fix Assistant & tracking on the selected finding.

**Technical verification:** [Finding schema](backend/app/schemas/review.py), [detail screen](frontend/app/(dashboard)/reviews/[id]/page.tsx), [findings API](backend/app/api/analytics.py).

**Fallback:** If no genuine security finding exists, show the vulnerable snippet as “Review fixture — not AI output” and explain the intended risk without claiming detection.

### Scene 9 — Fix suggestions and verification

**Timestamp:** 08:50–09:50

**Duration:** 60 seconds.

**Purpose:** Separate guidance, developer action, triage and worker verification.

**Application URL or route:** /reviews/{review_id} → Fix Assistant & tracking

**Initial screen state:** An observed finding exists; dedicated fix worker and required provider/source permissions verified.

**Screen recording instructions:** Click Fix Assistant & tracking, then Generate suggestion if available. Wait for the real job. Show Explanation, Practical impact, Suggested fix, and Regression test suggestion when present. Click Copy fix prompt and paste only into a blank local editor; do not send code to another service during recording preparation. Show Fix tracking and Recheck now only for an authorized owner/admin. An optional pre-recorded real fix push must use a new SHA and the same PR; show its verification history. Do not click dismissal to simulate resolution.

**Exact voiceover narration:**

> The initial finding may already contain a suggestion. The separate Fix Assistant can request source-aware guidance through a background worker. It may produce an explanation, a suggested change, and a regression-test suggestion. The interface explicitly says that Kodeistry has not executed those tests. Copy fix prompt prepares material for a developer to review; it does not commit, push, or merge code. Recheck now tracks the current PR commit when the worker is running. Triage is separate from verification, so dismissing a finding does not count as a verified fix.

**On-screen text:** Suggested code · No tests executed by Kodeistry · No automatic commit or merge

**Demo data shown:** Actual generated suggestion and checked SHA, if available.

**Camera and cursor instructions:** Zoom to the no-tests warning and copy action; leave long code readable for 3–4 seconds.

**Transitions:** Close the drawer and return to Reviews.

**Technical verification:** [FindingResolution](frontend/components/findings/finding-resolution.tsx), [fix API](backend/app/api/fix_workflow.py), [worker guide](docs/fix-workflow.md).

**Fallback:** If queued indefinitely or failed, show the real state and say: “This feature requires a running fix worker and source access; generation is not verified here.” Show initial review suggestions only if they actually exist.

### Scene 10 — Review history

**Timestamp:** 09:50–10:25

**Duration:** 35 seconds.

**Purpose:** Revisit real persisted runs and their statuses.

**Application URL or route:** /reviews

**Initial screen state:** Actual demo review records exist, or the honest empty state is visible.

**Screen recording instructions:** Show repository, PR, commit, timestamp, status, and finding count in actual rows. Type the primary PR number into Search repository, PR, or commit. Choose Completed in Filter reviews by status, then All statuses. Open a real row and return. PRs #43–46 may be shown only if those real numbers exist in this test repository.

**Exact voiceover narration:**

> Reviews keeps the saved runs available after the GitHub event has finished. I can search by repository, PR number, or commit and filter by status. Each row links to the corresponding detail page. The counts and timestamps come from stored review data. The prepared PR titles are examples; GitHub assigns the actual numbers, and the history must remain consistent with those numbers throughout the recording.

**On-screen text:** Persistent review history · Actual PR numbers

**Demo data shown:** Actual rows, including genuine Running or Failed states if relevant.

**Camera and cursor instructions:** Highlight search and one matching row.

**Transitions:** Open Analytics.

**Technical verification:** [Reviews page](frontend/app/(dashboard)/reviews/page.tsx), [review API](backend/app/api/review.py), [ReviewRun](backend/app/models/review_run.py).

**Fallback:** Show No code reviews yet if empty. Do not seed fabricated successful runs or paste fake rows into the UI.

### Scene 11 — Analytics dashboard

**Timestamp:** 10:25–11:15

**Duration:** 50 seconds.

**Purpose:** Interpret permission-scoped activity with consistent filters.

**Application URL or route:** /analytics

**Initial screen state:** Demo-only workspace; actual review data is available.

**Screen recording instructions:** Show the current summary and chart labels. Select 7D, then 30D. Use the Repository filter to select kodeistry-demo-api. Inspect severity distribution, findings trend, categories, and repository breakdown where rendered. Keep the same filter period when comparing totals. Hover a real point. Do not narrate the supplied 48/126 example numbers unless they were independently produced in an isolated labeled demo dataset.

**Exact voiceover narration:**

> Analytics summarizes the review records visible to this account. I can change the time window and narrow the results to one repository. The charts help compare finding severity, categories, and activity over time. These are demonstration-account results, not customer usage or a security score. A review run is not necessarily a unique pull request, because a new commit can create another run. I will keep the date range and repository filter consistent when comparing totals, and read only the numbers actually shown.

**On-screen text:** Demo workspace · Actual observed counts · Filter period shown

**Demo data shown:** Actual dataset. Planning-only example: 4 repos, 48 PRs, 126 findings is not injected.

**Camera and cursor instructions:** Focus on one chart at a time; pause on tooltip and active filter.

**Transitions:** Click Reports.

**Technical verification:** [Analytics page](frontend/app/(dashboard)/analytics/page.tsx), [analytics API](backend/app/api/analytics.py), [filters](frontend/components/analytics/analytics-filters.tsx).

**Fallback:** If there is insufficient history, show zeros or a short genuine trend. Do not manufacture weekly history or claim repository count equals repositories reviewed.

### Scene 12 — CSV export and reports

**Timestamp:** 11:15–11:55

**Duration:** 40 seconds.

**Purpose:** Download real exports and explain their contents.

**Application URL or route:** /analytics/reports and /findings

**Initial screen state:** An authorized reporting view with a known repository/date filter.

**Screen recording instructions:** Select Weekly Report, Monthly Report, or Custom Range. Choose the demo repository and valid dates. Click Export CSV; open the downloaded file in a text editor first. Show report metric/value sections. For finding-level columns, open Findings and use its CSV export. Show the header and one sanitized real row. Import spreadsheet cells as text if using a spreadsheet; do not enable formulas or macros from exported content.

**Exact voiceover narration:**

> Reports provides weekly, monthly, and custom reporting views. Export CSV downloads the current report’s summary sections. The findings export is a different file: it includes finding identity, date, repository, PR, commit, file, line, severity, category, message, suggested fix, status, and review reference. I am opening the download as text so we can compare it with the selected filters. This export is real account data and must be restricted to the demonstration workspace before recording.

**On-screen text:** Summary report CSV ≠ detailed findings CSV

**Demo data shown:** Actual downloaded CSV; no real emails or private repository text.

**Camera and cursor instructions:** Highlight Export CSV, filename, header, and one row; hide OS username in file dialogs.

**Transitions:** Return to Team Members.

**Technical verification:** [Reports](frontend/app/(dashboard)/analytics/reports/page.tsx), [summary CSV](frontend/lib/report-csv.ts), [findings export](backend/app/api/analytics.py).

**Fallback:** If the download fails, retain the error and mark export unverified. Never substitute a hand-authored spreadsheet without a conspicuous simulated-data caption.

### Scene 13 — Team management and repository permissions

**Timestamp:** 11:55–13:00

**Duration:** 65 seconds.

**Purpose:** Demonstrate actual roles and server-enforced repository access.

**Application URL or route:** /team, /invite, /repositories; two separately authorized browser profiles

**Initial screen state:** Prepared organization workspace Mustufa Development Team; Mustufa is OWNER, fictional teammates are real authorized demo accounts.

**Screen recording instructions:** Open Team Members. Click Invite member to show Email, Role, and repository assignment checkboxes. Demonstrate sending/accepting only with separately approved controlled mailboxes; otherwise cancel. On an existing demo MEMBER click Repositories (n), adjust assignments only with authorization, then Confirm. Show Alex’s separate session with only assigned repositories. Demonstrate a denied unassigned repository URL using the demo account, without exposing other tenant data. Do not label Developer or Reviewer as application permission roles.

**Exact voiceover narration:**

> Mustufa owns this demonstration workspace. The application’s actual roles are Owner, Admin, and Member. Developer and Reviewer describe our fictional teammates’ responsibilities; they are not additional permission roles. Owners and admins manage the access allowed to their role, while members see explicitly assigned repositories. The invite form supports repository assignments. A separate member session is important because hiding navigation alone does not prove authorization. Backend membership checks and repository-scoped database reads enforce the access boundary, including review details and analytics.

**On-screen text:** OWNER / ADMIN / MEMBER · Developer/Reviewer are job descriptions

**Demo data shown:** Mustufa OWNER; Alex, Sarah, Daniel MEMBER; assignments from section C.

**Camera and cursor instructions:** Mask email cells and invitation tokens. Use a labeled cut between owner and member browser profiles.

**Transitions:** Return to Mustufa’s session and open the notification bell.

**Technical verification:** [Team UI](frontend/app/(dashboard)/team/page.tsx), [team API](backend/app/api/team.py), [membership](backend/app/core/membership.py), [repository scope](backend/app/core/repository_access.py).

**Fallback:** Without a second authorized account, show the form and explain the implementation, captioning MEMBER SESSION NOT VERIFIED. Do not fake another user or send mail to example.com.

### Scene 14 — Notification bell: public security updates

**Timestamp:** 13:00–13:30

**Duration:** 30 seconds.

**Purpose:** Identify the implemented public advisory feed accurately.

**Application URL or route:** Dashboard shell → Notifications → Security updates

**Initial screen state:** Mustufa’s session; CISA feed available or honest error state.

**Screen recording instructions:** Click the bell, show Security updates and its source label. Switch All to Unread. Click Mark as read on a real public advisory or Mark all read if desired. Explain the browser-only read state and 5-minute polling. Do not replace the advisories with fictional PR or team notifications.

**Exact voiceover narration:**

> The bell currently shows public CISA security updates. These are not notifications that Mustufa’s repositories are affected, and they are not review-completed or invitation alerts. The interface offers All and Unread filters and read controls. Read status is saved in this browser, while the feed refreshes periodically. We will preserve the actual advisory titles and dates instead of inventing account activity notifications.

**On-screen text:** Public CISA advisories · Not repository findings · Read state is browser-local

**Demo data shown:** Actual public advisory data, never fictional CVE claims.

**Camera and cursor instructions:** Zoom to the source and explanatory disclaimer.

**Transitions:** Close the modal; show the short team-chat limitation caption.

**Technical verification:** [Notification bell](frontend/components/layout/notification-bell.tsx), [feed](frontend/lib/security-feed.ts), [feed route](frontend/app/api/security-updates/route.ts).

**Fallback:** If upstream is unavailable, show its real unavailable/retry message. Do not use canned advisories as a successful live fetch.

### Scene 15 — Team chat implementation status

**Timestamp:** 13:30–13:45

**Duration:** 15 seconds.

**Purpose:** Disclose the prototype's limits without presenting live messaging.

**Application URL or route:** No mounted team-chat route; documentation/source insert only

**Initial screen state:** Dashboard remains unchanged; no fabricated chat drawer is opened.

**Screen recording instructions:** Show a neutral editor caption over the actual dashboard: Team chat: prototype only. Optionally show the local state declarations in the component with a SOURCE INSPECTION label. Do not mount it or type sample messages into a simulated conversation.

**Exact voiceover narration:**

> Team chat is not ready for a functional demonstration. The repository contains a local-state prototype with sample messages, but it is not mounted in the current shell and has no persistent messaging API. I am excluding it from the working feature claims.

**On-screen text:** Team chat — unmounted prototype; no shared message persistence

**Demo data shown:** No chat messages shown as real communication.

**Camera and cursor instructions:** Static readable caption; no invented chat animation.

**Transitions:** Return to the real Kody launcher.

**Technical verification:** [Prototype](frontend/components/layout/team-chat-drawer.tsx), [app shell](frontend/components/layout/app-shell.tsx); no team-message model or endpoint found.

**Fallback:** This is the truthful fallback scene itself. Do not call it real-time collaboration.

### Scene 16 — Kody AI assistant

**Timestamp:** 13:45–14:30

**Duration:** 45 seconds.

**Purpose:** Demonstrate genuine product-guidance responses and manual tutorial access.

**Application URL or route:** Dashboard → Open Kody assistant; POST /api/chat

**Initial screen state:** Show Kody preference enabled; real chat provider reachable.

**Screen recording instructions:** Observe the robot briefly; open the launcher. Ask What is Kodeistry? Then ask How do I connect GitHub? and Where can I find review history? Keep the actual replies on screen; shorten waits only with a caption. Use Show me the dashboard tutorial to demonstrate the explicit manual action if time allows. Close and reopen to show conversation state remains during the mounted session; do not claim cross-session chat history.

**Exact voiceover narration:**

> Kody is the built-in guidance assistant. I can ask about Kodeistry, connecting GitHub, and navigating to review history. Responses use the product knowledge supplied to the backend. Kody does not inspect private repositories or look up my review results, and it must not claim to have performed account actions. The dashboard tutorial command is a separate supported interface action. I will show the actual response, including an error if the provider is unavailable, and never paste a prepared answer as though it came from the assistant.

**On-screen text:** Product guidance, not private-repository access · AI responses may be inaccurate

**Demo data shown:** Fictional, non-sensitive questions only.

**Camera and cursor instructions:** Keep prompt and response readable; no tokens or code secrets in input.

**Transitions:** Open Settings.

**Technical verification:** [Kody component](frontend/components/kody/kody-assistant.tsx), [chat endpoint](backend/app/api/chat.py), [service](backend/app/services/kody_service.py), [knowledge](backend/app/knowledge/kodeistry.md).

**Fallback:** Show the real unavailable state and Retry control. Tutorial access can still be shown independently; do not label it a successful model response.

### Scene 17 — Settings and account

**Timestamp:** 14:30–15:00

**Duration:** 30 seconds.

**Purpose:** Show the settings that actually exist.

**Application URL or route:** /settings → /settings/profile → /settings/appearance → /settings/assistant

**Initial screen state:** Mustufa demo session; sensitive identity fields masked.

**Screen recording instructions:** Show Profile read-only identity and verified status. In Appearance select Light then Dark or System and restore the preferred theme. Show Show Kody and Show greeting settings with the browser-local notice; do not hide Kody before its scene. Point out GitHub settings and the password-reset link. Keep Sign out until the final capture or an optional insert, so later scenes stay authenticated.

**Exact voiceover narration:**

> Settings shows the account identity, appearance controls, GitHub integration, and Kody preferences. The profile information is read-only in this screen. Theme and assistant preferences apply in the browser; the assistant’s Show greeting toggle is distinct from the account’s one-time tour invitation. Password changes use the reset-email flow. I will not describe a notification-preferences panel or a device-session manager, because those controls are not implemented here.

**On-screen text:** Browser preferences ≠ account onboarding state

**Demo data shown:** Mustufa name; mask email; actual theme controls.

**Camera and cursor instructions:** Short pauses on labels; no rapid theme flashing.

**Transitions:** Resize the viewport for responsive navigation.

**Technical verification:** [Settings routes](frontend/app/(dashboard)/settings), [preferences](frontend/components/settings/preferences-provider.tsx).

**Fallback:** If a settings action is unavailable, show only the controls actually rendered. Do not demonstrate deletion, profile editing, or session revocation.

### Scene 18 — Responsive application

**Timestamp:** 15:00–15:30

**Duration:** 30 seconds.

**Purpose:** Show the existing layout at three viewport sizes.

**Application URL or route:** /dashboard, /repositories, /reviews

**Initial screen state:** Same demo session and data; 1920 × 1080 recording canvas.

**Screen recording instructions:** Record desktop at 1366px or wider, tablet at 768px, and phone at 390px CSS viewport. Label each capture. On tablet/phone click Open navigation, select Overview or Reviews, then close navigation. Show greeting wrapping, cards stacking, and tables scrolling horizontally where implemented. Keep browser device emulation clearly distinguished from physical-device testing.

**Exact voiceover narration:**

> The same application adapts to desktop, tablet, and phone-sized viewports. On smaller screens, the navigation opens from the menu button. The greeting and cards wrap, while wide data tables can scroll horizontally. These shots use browser viewport emulation with the same demo session; they are not a claim that every physical device has been certified.

**On-screen text:** Desktop · Tablet 768px · Phone 390px · Browser viewport emulation

**Demo data shown:** Same Mustufa account and actual records.

**Camera and cursor instructions:** Fit each viewport inside the 16:9 canvas; never stretch the captured UI.

**Transitions:** Restore desktop and open Secret Scanner.

**Technical verification:** [App shell](frontend/components/layout/app-shell.tsx), [Overview](frontend/app/(dashboard)/dashboard/page.tsx), responsive Tailwind classes.

**Fallback:** Show any clipping or broken behavior honestly and omit an unsupported device claim; do not composite a redesigned mobile screen.

### Scene 19 — Coming Soon and unavailable features

**Timestamp:** 15:30–15:45

**Duration:** 15 seconds.

**Purpose:** Disclose the explicitly unfinished scanner.

**Application URL or route:** /secret-scanner

**Initial screen state:** Actual Secret Scanner placeholder page.

**Screen recording instructions:** Open Secret Scanner and hold on Coming Soon. Do not invoke its hidden backend APIs for this recording. Mention no speculative integrations or roadmap dates.

**Exact voiceover narration:**

> Secret Scanner is explicitly marked Coming Soon in the current interface. Backend scanning code exists, but the user-facing route is a placeholder. We are not presenting on-demand scanning as an available feature, and we are not promising a release date.

**On-screen text:** Secret Scanner — Coming Soon

**Demo data shown:** No secrets, scans, or invented results.

**Camera and cursor instructions:** Zoom to the existing Coming Soon badge, then return to full view.

**Transitions:** Dissolve to the architecture recap.

**Technical verification:** [Placeholder](frontend/app/(dashboard)/secret-scanner/page.tsx), [scanner API](backend/app/api/secret_scans.py).

**Fallback:** Use the source-backed limitation caption if the deployed route differs, and label the version mismatch.

### Scene 20 — Architecture recap and original-logo close

**Timestamp:** 15:45–16:10

**Duration:** 25 seconds.

**Purpose:** Recap the implemented flow and close with the original logo.

**Application URL or route:** Architecture overlay → original logo; optional real Sign out insert

**Initial screen state:** All shown successful steps have passed their live recording gates.

**Screen recording instructions:** Show the source-accurate flow from section A, including the conditional GitHub publication before finding persistence and the separate fix worker. Keep it a technical overlay, not a fake UI screen. End with the unchanged original white logo on black, KODEISTRY, AI-Powered GitHub Code Review, and https://kodeistry.onrender.com/. Fade to black over the final second.

**Exact voiceover narration:**

> And that's how Kodeistry brings automated code reviews into the GitHub development workflow. From connecting repositories and reviewing pull requests to analyzing findings and tracking review activity, developers can manage their code review process in one place.

**On-screen text:** GitHub PR → verified webhook → changed-line AI review → GitHub comments when publishable → persisted findings → dashboard and analytics

**Demo data shown:** Same PR and run identifiers only if actually verified.

**Camera and cursor instructions:** No cursor over the diagram; preserve the original logo’s proportions.

**Transitions:** One-second fade to black.

**Technical verification:** [Main API](backend/app/main.py), [webhook](backend/app/api/github.py), [worker](backend/app/services/fix_worker.py), [logo](frontend/components/brand-logo.tsx).

**Fallback:** If G1 failed, replace the recap narration with: “This walkthrough has separated Kodeistry’s implemented interface and code paths from the live workflows that still need verification. The review pipeline and worker-dependent features require a successful rehearsal before they can be presented as working end to end.” Keep the original-logo close.

## E. Complete narration transcript

**Recording instruction (not spoken):** The uninterrupted transcript below is the successful-gates version and exactly repeats each scene's primary narration in order. Record it only after the relevant gates pass. Otherwise substitute the exact alternative passage in that scene's Fallback field; where no successful screen exists, do not describe a click or result as observed. The current audit does not certify G1–G4. Scene 1's sentence continues over the start of scene 2.

Welcome to Kodeistry, an AI-powered code review platform designed to help developers review pull requests, identify potential bugs, detect security vulnerabilities, and understand their code quality.

This is the public landing page. It introduces the intended workflow: connect a GitHub App installation, open or update a pull request, and review the resulting findings. The animated code preview and robotic bug are part of the website presentation. They are not evidence of a review running on my account. We will use the authenticated application and a dedicated test repository to demonstrate the real workflow.

I am using Mustufa as the display name on a dedicated demonstration account. Kodeistry supports GitHub sign-in as well as email and password registration. Email accounts must complete verification. With GitHub, the backend checks the authorization response and retrieves a verified identity before creating the application session. I will keep passwords, verification links, and access tokens off-screen. A new owner is directed to GitHub setup when the workspace is not ready; a returning user can proceed to the dashboard.

Signing in and installing the GitHub App are separate steps. Sign-in identifies Mustufa; installation controls which repositories Kodeistry may access. I choose only the dedicated demonstration repositories. The App needs repository metadata, permission to read pull requests and publish review comments, and read access to contents for source-aware fix guidance. After GitHub redirects back, Kodeistry verifies the installation and synchronizes repositories. I am waiting for the real setup result before continuing. The installation token and private key remain on the backend and must never appear in this recording.

The Overview greets Mustufa using the browser’s local time and displays the current date. New eligible accounts receive a one-time invitation from Kody. I can accept the tour or decline it. The invitation timestamp is stored on the account in the backend, separately from tutorial progress. Refreshing or signing in again must not create another automatic invitation. Existing accounts were marked as already invited during migration. Help’s Take a Tour action provides a manual restart without resetting that history. An empty review list here is expected before our first test pull request.

The repository list comes from the GitHub App installation. It shows each repository’s visibility, default branch, and connection status. I can search the list, synchronize permitted repositories, and open a repository’s review history. Our primary example is kodeistry-demo-api. The dashboard’s Run Review shortcut leads to this repository area; the actual automated review trigger is a GitHub pull request event, which we will create next.

This is the main workflow. The pull request adds deliberately unsafe, review-only examples to our demonstration repository. I am checking the changed files before creating it, and I will use the PR number GitHub actually assigns. Opening the pull request sends a signed event to Kodeistry. The backend verifies the signature, resolves the connected installation and repository, and fetches the current commit. It records a running review and retrieves the changed files. The diff parser supplies added lines and their new-file line numbers to the AI provider. This is changed-code analysis, not execution of the application’s tests or a guaranteed full-repository audit. The provider response is validated against a structured schema. Before publishing feedback, the backend checks whether the PR head has changed. For a matching head, it submits the supported inline review comments to GitHub. It then persists the findings and marks the run completed. I will now open the actual GitHub comments and compare them with the saved Kodeistry review. The repository, PR number, and commit must match. A completed review and successful comment publication are separate observations; we verify both. If the provider fails, a review fails, or no comments are published, we show that outcome rather than replacing it with an animation or prewritten result.

For each finding, I first check that its file and line correspond to the change under review. Severity is the model’s assessment, not a guarantee of exploitability. In the SQL example, untrusted text is joined directly into a query; parameter binding keeps data separate from SQL structure. Unsafe shell construction and missing ownership checks are other deliberate risks in the fixture, but I will only call them detected when they appear in the real result. Suggestions still need human review and relevant tests. False positives and missed issues are possible, and a clean response is not proof that the application is secure.

The initial finding may already contain a suggestion. The separate Fix Assistant can request source-aware guidance through a background worker. It may produce an explanation, a suggested change, and a regression-test suggestion. The interface explicitly says that Kodeistry has not executed those tests. Copy fix prompt prepares material for a developer to review; it does not commit, push, or merge code. Recheck now tracks the current PR commit when the worker is running. Triage is separate from verification, so dismissing a finding does not count as a verified fix.

Reviews keeps the saved runs available after the GitHub event has finished. I can search by repository, PR number, or commit and filter by status. Each row links to the corresponding detail page. The counts and timestamps come from stored review data. The prepared PR titles are examples; GitHub assigns the actual numbers, and the history must remain consistent with those numbers throughout the recording.

Analytics summarizes the review records visible to this account. I can change the time window and narrow the results to one repository. The charts help compare finding severity, categories, and activity over time. These are demonstration-account results, not customer usage or a security score. A review run is not necessarily a unique pull request, because a new commit can create another run. I will keep the date range and repository filter consistent when comparing totals, and read only the numbers actually shown.

Reports provides weekly, monthly, and custom reporting views. Export CSV downloads the current report’s summary sections. The findings export is a different file: it includes finding identity, date, repository, PR, commit, file, line, severity, category, message, suggested fix, status, and review reference. I am opening the download as text so we can compare it with the selected filters. This export is real account data and must be restricted to the demonstration workspace before recording.

Mustufa owns this demonstration workspace. The application’s actual roles are Owner, Admin, and Member. Developer and Reviewer describe our fictional teammates’ responsibilities; they are not additional permission roles. Owners and admins manage the access allowed to their role, while members see explicitly assigned repositories. The invite form supports repository assignments. A separate member session is important because hiding navigation alone does not prove authorization. Backend membership checks and repository-scoped database reads enforce the access boundary, including review details and analytics.

The bell currently shows public CISA security updates. These are not notifications that Mustufa’s repositories are affected, and they are not review-completed or invitation alerts. The interface offers All and Unread filters and read controls. Read status is saved in this browser, while the feed refreshes periodically. We will preserve the actual advisory titles and dates instead of inventing account activity notifications.

Team chat is not ready for a functional demonstration. The repository contains a local-state prototype with sample messages, but it is not mounted in the current shell and has no persistent messaging API. I am excluding it from the working feature claims.

Kody is the built-in guidance assistant. I can ask about Kodeistry, connecting GitHub, and navigating to review history. Responses use the product knowledge supplied to the backend. Kody does not inspect private repositories or look up my review results, and it must not claim to have performed account actions. The dashboard tutorial command is a separate supported interface action. I will show the actual response, including an error if the provider is unavailable, and never paste a prepared answer as though it came from the assistant.

Settings shows the account identity, appearance controls, GitHub integration, and Kody preferences. The profile information is read-only in this screen. Theme and assistant preferences apply in the browser; the assistant’s Show greeting toggle is distinct from the account’s one-time tour invitation. Password changes use the reset-email flow. I will not describe a notification-preferences panel or a device-session manager, because those controls are not implemented here.

The same application adapts to desktop, tablet, and phone-sized viewports. On smaller screens, the navigation opens from the menu button. The greeting and cards wrap, while wide data tables can scroll horizontally. These shots use browser viewport emulation with the same demo session; they are not a claim that every physical device has been certified.

Secret Scanner is explicitly marked Coming Soon in the current interface. Backend scanning code exists, but the user-facing route is a placeholder. We are not presenting on-demand scanning as an available feature, and we are not promising a release date.

And that's how Kodeistry brings automated code reviews into the GitHub development workflow. From connecting repositories and reviewing pull requests to analyzing findings and tracking review activity, developers can manage their code review process in one place.

## F. Recording checklist

### Environment and rehearsal

- [ ] Confirm permission for the separate demo environment and each external action before creating accounts, installing the App, sending invitations or opening PRs. This document itself does not perform or authorize those actions.
- [ ] Record the source/deployment revision and API origin. Confirm frontend build-time API configuration and correct cookie/CORS/CSRF behavior.
- [ ] Verify the demo database is isolated from customers and on the required Alembic head. Do not show connection strings or environment-variable values.
- [ ] Resolve and validate G1's AI response-schema issue before claiming a working live review. Run a genuine rehearsal; the current passing suite alone is insufficient.
- [ ] Confirm provider access and quota without revealing API keys. Confirm outbound GitHub and SMTP access.
- [ ] For G2, run the fix worker as a separate supported process/service and verify it can consume jobs. Do not claim the supplied Render blueprint starts it.
- [ ] Prepare Mustufa's authorized demo identity and verified mailbox; obscure actual addresses, passwords and token-bearing verification/reset URLs.
- [ ] Preserve one fresh eligible account's first dashboard visit for recording. Rehearse onboarding with a different authorized fresh account. Never reset invitation timestamps to replay a “first visit.”
- [ ] Prepare a returning account for refresh/logout/device checks and a member profile for access checks.
- [ ] Install the GitHub App only on approved demo repositories. Verify Metadata read, Pull requests read/write and Contents read; consult [App setup](docs/github-app-setup.md) for identity and callback settings.
- [ ] Confirm webhook URL and secret are correct without exposing the secret. Record sanitized delivery metadata only.
- [ ] Prepare the main branch and isolated review-only PR fixture. Do not execute or deploy the unsafe examples.
- [ ] Rehearse an authorized real PR event. Record repository, PR, HEAD SHA, run ID, persisted findings and actual GitHub comments.
- [ ] Prepare historical records only through genuine authorized workflows. Use real smaller analytics counts if the requested examples do not exist.
- [ ] Confirm an export matches the active demo filters and contains no private data.
- [ ] Confirm SMTP invitation delivery and real member acceptance before demonstrating success.
- [ ] Verify the CISA feed and actual Kody response. Plan honest fallback shots for unavailable providers.
- [ ] Capture errors and timestamps in a private sanitized evidence log; do not narrate them as successful responses.

### Screen and audio preparation

- [ ] Use a clean browser profile, hide bookmarks and unrelated tabs, disable desktop notifications, and keep developer tools closed except in planned technical shots.
- [ ] Keep browser URL visible where helpful, but cut away from OAuth codes, invite/reset tokens and private account URLs.
- [ ] Use the unchanged [white logo](frontend/public/brand/kodeistry-white.png) on black. Retain its proportions; use the existing dark variant on light backgrounds only when needed.
- [ ] Use a 1920 × 1080 canvas at 30 FPS. Set browser zoom for readable UI; inspect narrow viewports separately.
- [ ] Rehearse pointer movement and holds. Leave at least two seconds for file/line/severity details.
- [ ] Confirm all visible identities and repository contents belong to the authorized demo context.
- [ ] Record a short microphone check. Turn off avoidable fan/notification noise and avoid clipping.
- [ ] Start with the eight-second logo shot; let the exact opening narration continue over the landing page naturally.
- [ ] Record each scene as a separate clip with two seconds of handles at both ends.
- [ ] Preserve real loading and failure footage. Label shortened waits; never reverse the order of events to imply a result preceded its trigger.

### Edit and delivery

- [ ] Match the source-accurate pipeline order: conditional GitHub publication before final finding persistence.
- [ ] Match repository, PR, SHA and findings across every relevant shot.
- [ ] Replace gated narration with the supplied fallback when evidence is unavailable. Do not leave the success recap over an unverified workflow.
- [ ] Review every frame for secrets, email addresses, payload contents, private paths and browser notifications.
- [ ] Correct automatic captions for Kodeistry, Kody, Mustufa, OAuth, GitHub, SQL and PostgreSQL.
- [ ] Check the 20-scene timeline, readable exports and code, original-logo outro, audio synchronization and 12–18 minute target.
- [ ] Watch the final rendered file from beginning to end before sharing.

## G. Video editing guide

Use OBS Studio for recording and an available free edition of DaVinci Resolve or CapCut for editing; no paid templates, effects, stock footage or cloud services are required. Verify the chosen editor's export options in the installed edition before beginning.

| Element | Production instruction |
|---|---|
| OBS capture | Window capture for the browser; capture only the intended window. Set base and output resolution to 1920 × 1080, 30 FPS. Disable unnecessary desktop audio. |
| Recording container | Record to MKV to reduce loss if interrupted, then use OBS's remux function for an MP4 editing copy. Keep the source recording. |
| Video quality | Use hardware H.264 when available or software encoding that does not drop frames. Start with a quality setting around CQ/CRF 18–22, then inspect a code sample for readability; encoder controls vary. |
| Audio | Record microphone separately from desktop audio when possible. Use 48 kHz audio, natural speech, light noise reduction only. Aim for speech peaks around −12 to −6 dBFS while recording, with no clipping. |
| Final loudness | A practical target is roughly −16 LUFS integrated with true peak at or below −1 dBTP. Use the editor's meter; intelligibility matters more than heavy compression. |
| Cursor | Subtle visible cursor and brief click rings only. Do not cover table values or code with a large spotlight. Pause before clicking, then move away from the content. |
| Zoom | Prefer readable browser zoom or a crop from a high-resolution source; gentle 100–125% editorial zoom over 250–400 ms. Avoid repeated movement during code reading. |
| Cuts | Straight cuts between tasks; 150–250 ms dissolves only where useful. A cut across real waiting time needs an honest elapsed-time caption. |
| Captions | Two lines maximum, high contrast, approximately 36–44 px at 1080p, inside safe margins; do not overlap buttons or finding lines. |
| Labels | Use “Demo account,” “Review-only fixture,” “Source walkthrough,” “Unverified live,” and “Coming Soon” only where applicable. Never place “Completed” over a failed run. |
| Logo | Use original asset unchanged. Fade opacity 0→1 and scale 98→100% over approximately 600 ms, preserving aspect ratio. Black opening and closing backgrounds; no recoloring or stretching. |
| Music | Prefer none. If used, keep it unobtrusive and properly licensed; no cinematic effects. |
| Pacing | Keep scene 7 the longest segment. Use the scene budgets for reading and operation time, not sped-up narration. Do not artificially slow other footage to hide missing functionality. |
| Export | H.264 MP4, 1920 × 1080, progressive, 30 FPS, approximately 12–20 Mbps as a starting point, AAC 48 kHz audio. Inspect small code text and gradients in the actual export. |
| Archive | Preserve raw clips, audio, editor project, captions and a sanitized continuity ledger. Do not include credentials or private logs in the deliverable package. |

If a failed gate makes a long scene impossible to fill with honest useful evidence, shorten the video and report the revised duration rather than padding it with simulated actions. The planned 16:10 is a production budget, not a claim that an end-to-end recording already exists.

## H. End-to-end verification checklist

Mark a row complete only with actual evidence. “Code exists” is sufficient for a source explanation, never for a live-success claim.

| Scene | Required check before including the planned shot | Evidence / fail handling |
|---|---|---|
| 1 | Original asset, correct proportions, eight-second opening, exact voiceover | Compare against repository asset; continue voiceover into scene 2. |
| 2 | Public page/robot/nav/footer shown as rendered | Do not treat its illustrative preview as review evidence. |
| 3 | Real authenticated Mustufa session; verification/OAuth succeeds | Confirm current-user response without exposing payload; show failure or returning-session alternative if blocked. |
| 4 | Actual installation callback and selected repository sync | Compare selected repo set with backend-connected list; hide keys/tokens. |
| 5 | New account claims once after successful dashboard data; refresh/logouts/device changes do not repeat | Test Yes and No on distinct authorized fresh accounts; returning/existing account remains excluded; concurrent tabs grant at most one; status-load failure stays closed; manual tour never resets timestamp. |
| 6 | Search/detail reflect permitted active repositories | Match installation and repository records; Run Review is navigation. |
| 7 | Valid signed event; invalid signature rejected; actual provider output validates; PR/SHA/run match; comments truly published; findings persist | Verify GitHub delivery and response, sanitized backend status and authorized read-only DB/API evidence. Test duplicate delivery and changed-head behavior in isolated rehearsal. If G1 fails, source explanation only. |
| 8 | Each demonstrated detection exists in saved result at corresponding file/line | Distinguish fixture intent from detected issue; no guaranteed security claims. |
| 9 | Actual suggestion/recheck job consumed by worker; triage persists separately | If G2 fails, no generation-success or verified-fix claim; copied prompt is not a committed fix. |
| 10 | Saved review list/detail/search/status agree | No invented #42–46 rows; preserve actual IDs/timestamps. |
| 11 | Date/repository/severity/category/status filters match aggregates | Counts reconcile under identical filters; no fabricated 48/126 totals. |
| 12 | Real download; correct selected scope and CSV type | Inspect text safely; verify member export excludes unassigned repositories. |
| 13 | Real owner/member identities, invite acceptance, assignment persistence, role restrictions and backend denial | Direct API/detail checks for unassigned IDs; compare both sessions. Record skipped PostgreSQL tests as a limitation until run on a disposable PostgreSQL database. |
| 14 | Actual public feed; All/Unread/read/refresh controls | Read state is browser-local; do not claim cross-device account-event delivery. |
| 15 | No functional chat claim | Show source/status explanation only; prototype messages are not sent or persisted. |
| 16 | Actual Kody provider response and manual tutorial action | No private-data access claim; preserve provider error if unavailable. |
| 17 | Visible profile/theme/assistant/security/integration controls behave as described | Do not invent profile editing, notification preferences or device sessions; do not disconnect the App mid-demo. |
| 18 | Desktop/tablet/mobile-emulated layout, menu and Kody visibility | Rehearse approximately 1366, 768 and 375 CSS-pixel widths, keyboard focus and reduced motion; retain unchanged UI. |
| 19 | Secret Scanner route still visibly Coming Soon | Backend implementation alone does not satisfy a user-facing functional claim. |
| 20 | Diagram matches actual ordering; recap wording matches evidence; original logo closes | Use alternative recap when live pipeline unverified. |

### Final release decision

- [ ] All successful narration statements have supporting evidence, or were replaced with their exact fallback.
- [ ] No tests, static code inspection, sample fixtures or HTTP 200 shell response were portrayed as successful authenticated end-to-end operation.
- [ ] No real credential, private repository, personal address or customer record appears.
- [ ] Public advisories, fictional planning metrics and real demo results remain clearly distinguishable.
- [ ] Application source, branding and UI were not changed to create a more convincing recording.
- [ ] The final result demonstrates what is available and plainly names what still needs work.

