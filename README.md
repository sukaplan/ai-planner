# Yougently

Use Node.js 24. Run these commands from the repository root.

```sh
npm ci
npm run build
npm run local
```

Open http://127.0.0.1:3000. Rebuild after editing the UI. `npm start` listens on all interfaces for a private cloud preview. The single-user server has no built-in login. Keep it behind private access.

## Project layout

| Path | What belongs here |
| --- | --- |
| `src/main.jsx` | React startup and runtime error reporting |
| `src/App.jsx` | Shared planner state, navigation, and screen composition |
| `src/features/` | Today, calendar, goals, progress, profile, and support, with styles beside the components |
| `src/components/` | Shared UI such as the dialog sheet and illustrations |
| `src/lib/` | Planning, dates, scheduling, routines, and rewards |
| `src/services/` | Browser storage, API calls, and client diagnostics |
| `src/styles/` | Global styles and theme |
| `server/` | Node server, local launcher, push notifications, and diagnostics |
| `public/` | Icons, artwork, manifest, and push service worker |
| `tests/` | Node tests and the Playwright suite in `e2e/` |

Keep `.env`, `.planner-logs/`, and `.push-data/` in the repository root. They are ignored by Git. Vite generates `dist/` when you build.

## Planning your day

Today shows only the selected day’s tasks and appointments. Quick start shows your profile choices in selection order. Show all reveals the other presets and My picks restores your selection. Skipping setup shows all six. Select one to open setup immediately. For a custom goal, type it in the capture field. By default, new undated multi-step goals spread across consecutive days. Use Plan ahead to pick a date, a whole month or a range. For a long range, actions are spaced up to a week apart. The setup page also offers the option to do all the steps on one day.

Week shows Monday through Sunday. Tap a day to open it, check off a step in place or use the plus button for an appointment. Calendar offers a month view. Open Progress to see all goals, including ones with no activity due today. Tap a goal to review its full plan, edit it or set workout reminders.

Use the pencil beside a task in Today or its plan checklist to set a start time, clear it, or delete it with confirmation. The start time and duration define the slot. Today groups subtasks under their main task in the same order as Progress. Each group shows the steps scheduled for the selected day, with timed steps first. Checking off a step updates the count and keeps it in place. Tap the heading to open the full plan.

Deleting the last task removes its nonrecurring goal. Weekly time edits and deletions affect only the selected date. If you enabled workout reminders, moving a session changes its alert and clearing its time or deleting it skips the alert. Ordinary tasks do not send notifications.

## Goals and progress

Each step earns 10 XP. Finishing a goal or a seven-day workout cycle adds 25 XP. Levels take 100 XP each. The six badges recognize progress including adapting a difficult step. A brief popup announces new badges and levels, with animation disabled under Reduce Motion. There is no streak penalty for time away. Undoing a check reverses its rewards, and deleting a goal removes its XP. Workout cycles begin on the date chosen when setting up the routine, so a cycle may span two calendar weeks.

Enter a goal or choose Weekly workouts on Today. Review the mix of strength sessions, walks and yoga. Choose any days you’d prefer to keep free and set a local time. The scheduler favors open days and avoids events within 45 minutes of the session when possible. Change a day to move or swap sessions before saving. The week repeats from its start date. A plan with an end date stops there.

Each goal has checkable steps and a progress meter. Check off in any order and uncheck to undo. Use the three support pages to find a smaller action, return after a disruption, or take a break. Applying an adjustment stores the new action and cue. The answers to the support questions stay out of the AI request.

Plans and checkmarks stay in this browser. The planner considers up to 24 recent check-offs by step size and time of day for adaptive suggestions. Me offers profile edits, memory reset and data removal. Browser voice recognition may use the browser vendor's speech service.

## Deploy AI with GitHub Actions and Render

This deployment serves both the planner and its API from a new Render URL. It leaves the ChatGPT Sites beta unchanged. Existing browser data stays on the original origin. Every push to main, including a merged pull request, runs tests and builds the client before Actions deploys that commit. Production environment approval rules still apply.

1. Merge the deployment files into main. In [Render](https://dashboard.render.com/), select **New → Blueprint**. Connect GitHub and choose **sukaplan/ai-planner**, branch **main**. Apply the root `render.yaml`. Wait for the first deploy. Local planning works before connecting the key. Use the Node web service, not a static site.
2. In [Actions secrets](https://github.com/sukaplan/ai-planner/settings/secrets/actions), save the existing OpenAI key as **OPENAI_API_KEY** if missing. Save a [Render API key](https://dashboard.render.com/u/settings#api-keys) as **RENDER_API_KEY**. Use trusted account credentials with access only to the intended resources where possible. A Render API key can manage other services available to that account.
3. In [Actions variables](https://github.com/sukaplan/ai-planner/settings/variables/actions), set **RENDER_SERVICE_ID** to the service ID starting with `srv-` from its dashboard URL. Optionally set **PLANNER_MODEL**. Never store either API key under Variables. The workflow also accepts secrets and variables scoped to the GitHub environment named **production**. Environment secrets override repository secrets. Restrict that environment to main and enable required reviews where available.
4. Open [Actions → Planner AI](https://github.com/sukaplan/ai-planner/actions/workflows/planner-ai.yml), select **Run workflow** on **main**. Leave the checkbox clear to test model visibility only. Select **Sync the key** to send the OpenAI key and model to the specified Render service and deploy the checked commit. Use this manual option after key rotation. Keep Render’s own deploy trigger off to avoid a duplicate build. The workflow updates only those two service settings. If deployment fails, check Render events before retrying because settings may already have changed.
5. Open the Render service URL. Check that `/api/config` reports `{"available":true}`. Try **Job applications → Generate with AI** using a sample goal. This last step consumes API credits. A model lookup requires model read permission and cannot verify generation permission or billing.

### Before sharing the Render URL

The server has no sign-in or invite gate. Anyone who can reach the endpoint can spend the owner's credits. The existing shared limits are five attempts per minute and 40 per rolling day per process, including failures. Restarts reset them. They do not guarantee a dollar cap. Use a single instance, monitor OpenAI usage, and add persistent abuse controls before a broad launch. Free instances can sleep and lose local server logs and reminder subscriptions on restart. Browser plans stay on the device.

The production service worker stores the static planner interface on the first successful load. Returning users can open it while Render wakes up or offline. API calls always use the network. Updates download in the background and appear on the next navigation after installation. First visits, cleared caches and server requests can still incur a cold start. An always-on instance removes idle spin-down.

## Optional AI

For the local version, place OPENAI_API_KEY in a private .env file alongside package.json on your own computer. For a hosted preview set it as a server secret. Restart the server and enable AI planning under Settings. Never upload the .env file or share your key. Model selection uses PLANNER_MODEL with gpt-6-luna as the default. Model access, pricing and credits depend on the connected project.

Use Generate with AI in a quick start to review and edit up to four daily sessions. Language setup lets you enter a language and level. With AI planning enabled, the planner also requests sessions automatically for custom multi-step goals. A single generation covers the plan. Opening Today and checking off steps never makes a model request. Explicit sequences and simple tasks stay local.

For a saved goal use Plan with AI. Only the title, optional note, step size and number of requested sessions go to the model. Review the result before applying it. This replaces up to four unfinished, unadapted sessions, keeping dates and completed steps. The planner upgrades matching old generic hobby and language steps locally, preserving completion history. It never sends stored goals automatically.

New plans send the goal text or selected workout types, a step size preference and, when relevant, language, level and session count. The scheduling calendar, profile, events and goal history stay local. Each request allows up to 800 input characters and 640 output tokens, with store disabled. Limits are five calls per minute and 40 per day per server process. A failed call uses local planning rules. Recorded tokens cover successful responses only. Configure provider billing limits separately. A quota warning means the API project needs available credits or billing capacity. A missing-key warning means the server process cannot access the key. Some cloud preview launchers omit environment variables after waking. In that case restart the server from an environment with the key configured. Keep the key out of browser code, preview commands and downloads.

## Application logs

Open **Settings → Application logs** or **Me → Application logs** for up to 30 recent events in this browser tab. Clear logs removes that tab’s diagnostic history. Entries stay in session storage, with a memory fallback when storage is blocked. The separate usage total in Settings is part of the local planner data.

On the private Cloud computer or local server, run `npm run logs` in the project directory for the latest 50 server events. Match the browser’s **Ref** with the server’s **requestId**. Use only that reference and the error code when reporting problems. Browser times use the local time zone. Server timestamps use UTC. Browser-only network and storage failures may have no matching server event.

The server writes `.planner-logs/events.jsonl` and rotates to `.planner-logs/previous.jsonl`, each capped at 128 KiB. This directory is outside the web root and excluded from the downloads. Logs survive server restarts on the same storage. There is no public log endpoint. Failures to write diagnostic files do not interrupt requests.

The diagnostic schema permits a timestamp, an event and outcome code, HTTP statuses, elapsed milliseconds and a randomly generated request reference. It omits credentials, token counts, headers, IPs, URLs, prompts, responses, planner content and exception details. This covers the planner’s own logs. Hosting and API providers may have separate logging policies.

- `ready` means the running server has a key. It does not verify billing or model access.
- `output-truncated` means the provider ended generation at the response limit. The default model now runs with reasoning effort set to none and a 640-token completion cap. A rejected or incomplete response is never saved as an AI plan.
- `session-count`, `invalid-plan` and `invalid-response` identify responses that did not meet the requested format.
- `insufficient-quota` means the API project needs billing capacity. `provider-limit` means the provider is throttling requests and `limit` indicates the planner’s own usage cap.
- `provider-timeout` or `provider-network` identifies a server-to-provider connection problem. `timeout` or `network` identifies a browser connection problem.

## Security boundary

The server sends the API credential only to the fixed HTTPS model endpoint. The client receives a configuration flag. Requests do not follow provider redirects. Responses use a same-origin content security policy and API responses disable caching. Keep the app on an owner-only preview or behind authenticated access. Browser origin checks and process-local usage limits do not provide user authentication. Restarting the server resets its request counters. Configure a project-specific key and service-side spending limits before making the app available to others.

## Optional reminders

Choose Workout reminders on a saved plan. Use HTTPS or localhost and grant browser notification permission. On a compatible iPhone add the HTTPS planner to the Home Screen and launch from there. Delivery requires the server to be awake at the scheduled minute. Cloud previews can sleep. For continuous delivery use an always-on private server with persistent disk and set VAPID_SUBJECT to a valid contact mailto URI.

The server keeps subscription details, delivery time zone, recurring dates, local time and completed dates to skip in .push-data. Keep this private folder outside the public directory and downloads. Push alerts are generic and scheduled 15 minutes early. Turn off a reminder in its goal or Me. Appointment alerts are in-app only.

## Verification

Run `npm test` and, with the app running and Playwright for Python and Chromium installed, `python tests/e2e/qa.py`. Run `python tests/e2e/offline.py` with the production build running to verify offline reopening and reconnection. The browser suite uses temporary profiles and simulates external services.
