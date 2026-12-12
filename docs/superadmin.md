# Platform administration

The panel is at `/superadmin`. It ships locked. Migrations create no accounts and grant no privileges. An empty or unset backend `SUPERADMIN_GITHUB_IDS` disables GitHub administrator access. A separate database flag, `users.password_superadmin`, defaults to false for every account. No user, invitation or workspace role can enable it from the UI.

## Deployment

Run `alembic upgrade head` from the backend before deploying the updated API and workers. Deploy the frontend after the API. Keep `SUPERADMIN_GITHUB_IDS` empty for a locked installation. This backend-only setting accepts comma-separated numeric GitHub account IDs if access is explicitly authorized in the future. Restart API processes after configuration changes. Never expose this setting through frontend environment variables.

The API checks the current account on every request. GitHub access requires the matching OAuth identity. Password access requires both the database flag and a new password sign-in while that flag is enabled. Clearing the flag immediately removes password-based access. The dashboard sidebar displays the link only to eligible users.

## Controls

- **Overview** shows platform totals and PR review activity over the last 30 days. The system configuration view contains model names, GitHub App slug and session duration.
- **Users** supports search, suspension and reactivation. Suspending an account invalidates its sessions and blocks sign-in. Reactivation requires another sign-in. The panel protects administrator accounts. A user suspension leaves workspace automation intact.
- **Workspaces** lets an administrator pause and resume new PR reviews without disconnecting GitHub, changing the repository selection or cancelling work in progress.
- **Audit log** records the administrator, target ID, action and time for each state change. The API commits each change and its audit record together.

The panel exposes repository counts without repository names, code, individual findings or credentials. Normal workspace permissions still apply on workspace routes.

## Usage accounting

PR review responses with usage metadata can contribute token totals. Configure both `GEMINI_INPUT_USD_PER_MILLION` and `GEMINI_OUTPUT_USD_PER_MILLION` to estimate Gemini costs at review time. The estimate uses prompt tokens at the input rate and all remaining reported tokens at the output rate. OpenRouter cost is recorded when returned by the provider. Missing prices stay unavailable. Earlier reviews have no retroactive estimates. The usage panel excludes assistant chat, fix jobs and provider calls without a recorded review result.
