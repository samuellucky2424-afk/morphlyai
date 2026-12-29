# Morphly

Morphly is a local, credit-based AI workspace demo. The mobile home opens on the cream composer and mode pills. A fresh desktop session opens on a three-column Build example with a conversation and an interactive local HTML preview.

## Run the demo

From this directory, run `npm ci` and `npm start` with Node.js 24 or later, then open [Morphly on localhost](http://127.0.0.1:4173/). The local demo uses SQLite and requires no provider credentials. Run `npm test` to check guest access, accounts, wallet settlement, Bachs signatures, and final-answer filtering.

For the standalone public web and Tor research service, see the [local setup and API guide](research/README.md) and [test report](research/TEST-REPORT.md).

## Hosted workspace

Open the [live Morphly workspace](https://ai.morphly.fun/) or the [admin dashboard](https://ai.morphly.fun/admin). The hosted API uses Supabase Auth and PostgreSQL. Guest demo runs are available only with live mode off.

Vercel runs `npm run build:site` to create the public pages, `robots.txt`, and `sitemap.xml`. The sitemap lists only the public landing pages. Set `MORPHLY_GOOGLE_SITE_VERIFICATION` and `MORPHLY_BING_SITE_VERIFICATION` to the respective verification tag values, redeploy, and submit the sitemap in the two webmaster dashboards. Set `MORPHLY_CLARITY_PROJECT_ID` to enable opt-in Clarity analytics on the public site. The workspace and payment routes do not load Clarity. Set `MORPHLY_TRUSTPILOT_URL` to the claimed business profile’s review URL to expose it in the public footer.

The Git repository uses its root as the Vercel build directory. Pushes to the production branch (`main`) trigger production deployments. Keep credentials in the existing Vercel project settings.

### Admin dashboard

Apply the admin reporting migration before deploying the workspace. The dashboard at `/admin` requires a signed-in account with a matching UUID in `morphly_workspace.admin_accounts`. Only a database administrator can add or remove those entries. Reports cover confirmed Bachs payments, live wallet activity, account registrations, referred sign-ups, and workspace feedback. Gross revenue is shown per currency. Returned credits are wallet releases.

The RunPod report reads actual billed charges for `RUNPOD_ENDPOINT_ID`. Set the server-only `RUNPOD_BILLING_API_KEY` to a key with billing read access if the existing endpoint key cannot read billing. The report shows the connection status when billing data is unavailable. Referrals are tracked when a new user signs up through an invite link. 

After applying the admin credit grants migration, use **Users → Grant credits** to add whole credits to a user's live wallet. The credit ledger records the administrator, amount, and reason. Grants do not count toward purchases or revenue.

Set `MORPHLY_LIVE=1` after applying the live wallet and growth safeguards migrations. Eligible verified accounts receive 100 credits once. The local and sandbox balances are separate. Set `MORPHLY_ACTIVATION_CREDITS` to the number of live credits held when the user clicks **Start model**. The full hold settles only after the configured model returns a readiness reply. A confirmed model run refreshes the 15-minute idle countdown.

**Admin → RunPod costs** sets the rolling daily GPU admission limit, which starts at $10. The model runs on a 24 GB card at $0.75 per hour, or on an RTX 4090 at $1.34 when none is free. The reservation uses the higher price, a 14-minute job TTL, 15 minutes of idle time, and one minute of margin. Update the reservation cost before changing those endpoint settings. The limit covers jobs submitted through Morphly. RunPod storage and jobs submitted directly through RunPod are billed separately.

After deploying the signup update, enable the `ledger_require_live_signup_claim` trigger on the live ledger. Configure the live Bachs webhook to send `collection.succeeded`, `refund.paid`, `dispute.created`, `dispute.updated`, and `dispute.lost`, then enable `referral_rewards_enabled` in the private growth settings. The first qualifying live purchase awards the inviter 300 credits once when Bachs provides a verifiable payment source. A reported refund or actual dispute reverses the reward.

Live Chat, Deep Reasoning and Build use the configured Runpod worker. Build asks the worker for a short page outline. `public/artifact.js` turns it into a multi-page site with an isolated preview, and the Code tab shows its project files (HTML pages, `css/`, `js/`, `images/`), which download as a ZIP. A one-page request stays on one page. Web Research uses Brave when configured. Templates fill the same live composer. Runpod replies have a fixed per-request charge defined in `public/modes.js`. Deep Reasoning returns the final answer and records numeric timing and token totals in worker logs.

Each Build reply suggests up to four additions with a question for the owner. Choosing one fills the composer. The model writes three of them for the business, and `buildSuggestions` adds common gaps. Requests for logins, saved data or payments get a note that the exported site is static.

Build adds photos after `supabase/migrations/20261228100000_morphly_site_pictures.sql` is applied. The model describes each photo in its outline. RunPod's hosted [Z-Image Turbo](https://docs.runpod.io/model-apis/models/z-image-turbo) endpoint makes them for $0.005 each, up to 8 per website, with its safety checker on. RunPod deletes its copies after 7 days, so `server/site-pictures.js` saves them in the database, about 1.3 MB for a website with five photos. A revision reuses every photo whose description did not change. A photo that fails or takes over 60 seconds is replaced by drawn artwork, and the Build price stays the same. The RunPod API key needs access to public endpoints.

Every mode uses the same endpoint and table for pictures. When the user asks for an image, the model replies with an `<image>` description and the server makes one picture. Build, Code and Research recognise such a request first and skip their usual work, for the price of a Chat message. A failed picture returns the credits.

Z-Image Turbo only accepts text, so changes to a photo go to RunPod's hosted [Qwen Image Edit 2511](https://docs.runpod.io/model-apis/models/qwen-image-edit-2511) for $0.02 each. The model replies with `<image size="same">` and an instruction. The server sends the attached images with it, or the last picture in the conversation when none is attached. It keeps attached images in the run's `result` column until the edit starts or the run finishes, which replaces them. That endpoint documents no safety checker, so `allowsEdit` rejects nude and sexual edits first.

With live mode enabled, set `MORPHLY_TEXT_PROVIDER=experiential` and store `EXPLABS_API_KEY` as a server-side secret. Apply the Experiential metering migration before deploying. Signed-in testers pick Quick, Balanced, High, or Max. The server selects the corresponding configured model and output budget for Chat, Deep Reasoning, Web Research, or Build. The server requests one provider attempt, disables response caching and requests no prompt storage. Keep the Experiential key restricted to these models and configure provider-side spend controls.

Experiential usage is charged at three times the provider-reported USD cost. One credit represents USD 0.01 during testing. The ledger supports fractional credits and settles the charge and release in one transaction. An ambiguous completion is never resubmitted. A response whose usage is delayed remains pending while Morphly looks up the settled cost.

The wallet supports one-time Bachs top-ups from 500 through 250,000 whole credits. In production, set `BACHS_TOPUP_CURRENCY=NGN` and `BACHS_TOPUP_MINOR_PER_CREDIT=1400` for ₦14 per credit, starting at ₦7,000 for 500 credits. Once `20261229180000_morphly_credit_price.sql` has been run, the price set in the admin app replaces `BACHS_TOPUP_MINOR_PER_CREDIT` for NGN. Every credit cost follows it, so requests and videos keep the same naira price: the amounts in `public/modes.js`, `MORPHLY_ACTIVATION_CREDITS` and the token rate are for ₦14 per credit, and the server converts them. Each request is charged at the price when it started. The public pricing page loads the current prices from `/api/prices`. NGN checkout requests Nigerian card and bank transfer.

### Creative Studio: Video Edit

Needs `VIDU_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`, like the rest of Creative Studio.

- **Upload video** edits an MP4 or MOV of up to 5 minutes and 200 MB, at 2x Vidu's cost. The browser uploads it straight to the private `studio-uploads` bucket, which is created on first use. The gateway measures the video itself, holds the credits, and removes the source after the edit. The Supabase project's own upload limit also applies (50 MB on the free plan; change it under Storage settings).
- **Live camera** edits a camera in real time, at 3x Vidu's cost for each second of edited video. `/api/live` (`api/live.js`) creates the session and holds enough credits for an hour, or everything in the wallet if that's less. A session runs until it's ended, the credits run out, or it reaches an hour, which is how long Vidu's session credentials last. `/api/live` keeps running for the first minutes and `/api/live-check` runs every minute after that, to end sessions that are out of credits and charge for the time Vidu billed, even if the page closes. That needs a Vercel plan that allows 800-second functions and per-minute cron jobs. Vidu needs at least 30 of its credits in the account to start a session. Recordings are made in the browser and aren't stored.

`public/vendor-aliyun-rtc.js` is `aliyun-rtc-sdk` 7.1.9 from npm, the version Vidu's own demo uses. `public/vendor-aliyun-rts.js` (`aliyun-rts-sdk` 2.13.4) and `public/vendor-eventemitter3.js` are its dependencies. They load only for live edits. When a live edit ends without a picture, the runtime logs list how far the connection got.

Set `BACHS_API_KEY` and `BACHS_WEBHOOK_SECRET` as server secrets, and set `BACHS_ORGANIZATION_ID` to the matching Bachs account. Register `https://morphly-ai-demo.vercel.app/api/payments/webhook` on the production Bachs account for `collection.succeeded` and set `BACHS_WEBHOOK_ORIGIN=https://morphly-ai-demo.vercel.app` on Vercel. That origin is accepted only for webhook delivery. Morphly credits an order once, after verifying the signature and matching the charge currency and amount with the stored order.

For sandbox tests on Vercel, set `BACHS_SANDBOX_API_KEY`, `BACHS_SANDBOX_WEBHOOK_SECRET`, and `BACHS_SANDBOX_ORGANIZATION_ID`. Register `/api/payments/webhook/sandbox` on the same public origin. The sandbox webhook uses only the sandbox signing secret and can credit only sandbox orders. Bachs may add a processing fee to the amount paid by the customer. Morphly subtracts a customer-paid fee reported in the payment currency before comparing the payment with the stored order.

Use `sk_live_` credentials only in the live workspace. Set `MORPHLY_BACHS_CHECKOUT=1` after checkout and webhook delivery are verified. Setting it back to `0` pauses new orders while continuing to accept valid payments for existing orders. Every signed-in account in the live workspace can use the configured model with its available credits. The RunPod tester allowlist applies to the preview workspace.

In **Vercel → Settings → Environment Variables**, add credentials as server-side variables for the demo environment:

| Setting | What it does |
| --- | --- |
| `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` | Connects sign-up and login to the new Supabase project. Enable email confirmation and allow the demo URL in Supabase Auth. |
| `SUPABASE_DATABASE_URL` | The Supabase TLS transaction-pooler connection string. The database user must be authorized to switch to `service_role`. This is a server secret. |
| `SUPABASE_DB_CA` | The public Supabase root certificate in PEM format. It lets the server verify the pooler's certificate and hostname. |
| `MORPHLY_ORIGIN` | Optional exact HTTPS origin for a stable demo alias. The unique Vercel deployment origin is allowed automatically. |
| `MORPHLY_CUSTOM_ORIGIN` | Optional exact HTTPS workspace origin for an additional domain verified on the Vercel project. |
| `RUNPOD_API_KEY`, `RUNPOD_ENDPOINT_ID`, and `RUNPOD_MODEL` | Connects to the private Serverless worker described below. Use a fresh restricted key. |
| `RUNPOD_LIVE_API_KEY` | Optional endpoint-scoped server secret for `MORPHLY_TEXT_PROVIDER=runpod`. It takes priority over `RUNPOD_API_KEY` in live mode. |
| `MORPHLY_TESTER_USER_ID` and `MORPHLY_RUNPOD_PREVIEW` | One confirmed Supabase user UUID and an explicit `1` switch. Leave off until the worker is verified. `MORPHLY_RUNPOD_TEST_LIMIT` defaults to three total Runpod attempts for that tester. Set it to `unlimited` to remove the total-attempt cap for that account. |
| `BRAVE_SEARCH_API_KEY` | Lets Web Research retrieve current snippets and link to the sources. Live Web Research requires this key. |

Redeploy after changing variables. No secrets are required for the protected guest demo. The Supabase URL and model name are configuration values. Never commit keys or use client-visible variables for credentials.

The local demo uses scripted examples, a sample HTML preview, a landscape drawing and curated research links. The SQLite database is kept under `.data/` by default. `MORPHLY_DB_PATH` overrides the database location and `PORT` defaults to `4173`.

## Code mode

Code lets the model write files, run Bash commands and search the web, then read the results before its next step. Each conversation has its own [Vercel Sandbox](https://vercel.com/docs/sandbox), a separate Linux machine. Commands never run on the RunPod worker or in the Vercel function. Code is off by default and only the accounts in `MORPHLY_TESTER_USER_ID` and `MORPHLY_TESTER_USER_IDS` can use it.

To turn it on, in this order:

1. Apply `supabase/migrations/20261228080000_morphly_code_mode.sql`.
2. Deploy the workspace with `MORPHLY_CODE` unset.
3. Deploy the RunPod worker from `runpod/`, including `code_tool.py`, with `MORPHLY_TOOL_ORIGIN` set to the workspace's exact HTTPS origin. Test it on a staging endpoint first. See the [worker setup](runpod/README.md#code-mode).
4. Set `MORPHLY_CODE=1` on Vercel and redeploy.

Set `MORPHLY_CODE=0` and redeploy to turn it off. A worker without Code support returns the reserved credits.

| Limit | Value |
| --- | --- |
| Steps per message | 12 |
| Time per command | 40 seconds |
| Tool time per message | About 8 minutes, inside the existing GPU job limit |
| Output the model reads per command | 8,000 characters |
| Sandbox | 1 vCPU, 2 GB memory, stopped after each message and after 10 minutes at most |
| Saved files | Kept between messages, and expire 7 days after the last one |

Sandboxes get no environment variables or credentials. They have full internet access so commands can install packages and download data. Set `MORPHLY_CODE_ALLOWED_HOSTS` to a comma-separated list of host names (each may start with `*.`) to restrict egress to those hosts, or to `none` to block the internet. Each run gets a random token that works for that run only, stops at the step limit, and is revoked when the run ends.

A completed Code message costs the fixed amount in `public/modes.js`, currently 60 credits from a 78-credit hold. Vercel bills sandbox time separately from the RunPod budget in the admin dashboard, so set a spend limit in Vercel. Each GPU worker handles one message at a time, so the endpoint's maximum worker count limits how many people can use Morphly at once. Before opening Code to every account, set that count for the expected traffic and compare the price with measured costs. The [privacy policy](public/privacy.html) describes the sandbox. Update it when the allowed hosts or file retention change.

## Accounts

Use **Sign up** with an email and a password of at least 12 characters. Local sign-up opens the account immediately. Hosted sign-up requires email confirmation. **Log in** restores the account's wallet and conversation history. Open the account avatar to sign out or manage saved memories in the hosted preview. Guests have a separate browser workspace.

Local passwords use salted [scrypt](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options) hashes. Supabase handles hosted passwords. Hosted preview sessions use Secure, HttpOnly, host-only cookies, expire after one hour, and are revoked at sign-out. The model receives up to four completed turns from the current conversation and six explicitly saved memories belonging to the current account, within the worker's input limit.

For hosted Google sign-in and password recovery, set the Supabase Site URL to `MORPHLY_CUSTOM_ORIGIN` and allow that origin's exact `/api/auth/google/callback` and `/api/auth/recover/callback` URLs. Enable the Google provider in Supabase with a web OAuth client whose redirect URI is the Supabase project's `/auth/v1/callback` URL. Configure custom SMTP for public confirmation and recovery emails. Recovery links must be opened in the browser that requested them. A successful reset revokes existing Morphly sessions.

## Demo credits

Each account and browser guest wallet starts with 8,000 demo credits. The wallet displays available, reserved, and spent credits as well as the latest 50 ledger entries. For example, a Build run reserves 52 credits. On success, Morphly records a 40-credit charge and returns the remaining 12. A cancelled, failed, or interrupted demo run returns the full reservation.

The server selects the tariff and guards each job by the wallet derived from an opaque HttpOnly cookie. It validates the origin of write requests and serves only on loopback. A transaction checks the available balance, creates the job, and appends the reservation together. Wallet-scoped request IDs make retries safe and reject reuse with a different input. Charges, refunds, and terminal job status settle in one transaction. Only available-balance movements affect the available balance. A charge records how much of the hold was consumed.

## Supabase and Bachs

The database is set up in the new [Morphly AI Supabase project](https://supabase.com/dashboard/project/hciwyfbmslmqfdmtwcwj). The migration under `supabase/migrations` creates a private `morphly_workspace` schema linked to Supabase Auth users. It stores wallet balances, inference reservations, ledger entries and credit purchases. The web client has no access to the schema. A trusted backend must verify the user's Supabase session and use the verified user ID for each operation. Sandbox and live balances are separate. The local demo still uses SQLite.

The wallet schema was applied through the project's SQL Editor. The second migration adds account sessions, authentication rate limits, conversation history and editable memories. When first linking the project to the migration CLI, reconcile any migration run through the dashboard with the migration history before pushing.

The server-side Bachs adapter creates hosted sandbox or live checkouts for one-time NGN credit packs and checks signed payment webhooks. Checkout terms come from the stored server order. The confirmation handler matches the payment amount and currency to that order and credits it once in a single PostgreSQL transaction. Browser redirects display purchase status. [Bachs sandbox](https://docs.bachs.io/integrate/sandbox) · [Webhook signatures](https://docs.bachs.io/guides/webhooks/overview)

Test success, failure, underpayment and repeat delivery with a sandbox checkout before launching. Store database and Bachs credentials in server-side environment variables. Checkout creation uses the Bachs API. [Bachs account connector](https://docs.bachs.io/build/ai/mcp)

## Runpod Serverless

The 27B worker in `runpod/` pins [Huihui Qwen3.8 27B Abliterated GGUF](https://huggingface.co/huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF) in Q4_K format. Stage its single 16.81 GB file on a mounted RunPod volume and test it on a queue-based Serverless endpoint with **0 active workers** and **1 max worker**. The [worker setup](runpod/README.md) documents staging, smoke testing and the server environment for cutover. The August 2026 base model has no published training cutoff. Web Research uses live sources for recent claims. [RunPod endpoint settings](https://docs.runpod.io/serverless/endpoints/endpoint-configurations)

Deep Reasoning gets a larger token allowance and asks the model to think internally. The worker and Vercel adapter pass final content to the UI and history. Web Research includes up to five verified HTTPS result links. The server uses fixed provider endpoints and renders generated Build responses from a restricted data format.

### Before using paid inference

- Require an authenticated account for paid runs. Use HTTPS, secure cookies, account-level quotas, and verified email with account recovery. Grant purchased credits in an idempotent transaction keyed to a verified payment event.
- The demo records a dispatch before submission and the provider job ID before polling. Ambiguous submissions are put under review without automatic resubmission or refund. Define the operator recovery procedure and durable background reconciliation before enabling paid public inference.
- Define the worker’s output schema and authenticated usage measurement, then price against measured compute and search costs. Apply provider-side execution and output limits and version the tariff locked to each reservation. Validate and normalize provider output server-side. Settle only confirmed outcomes and isolate generated artifacts. Handle terminal failures and any cancellation costs as defined by the billing policy.
