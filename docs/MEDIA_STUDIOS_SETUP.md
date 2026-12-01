# Media Studios – deployment setup

The Dashboard includes dedicated AI Video, AI Image and AI Voice workspaces. The UI checks the provider status before enabling generation.

## Cloudflare Pages bindings

1. Keep the existing D1 database binding named `DB`. The media endpoint uses it for privacy-preserving per-IP daily quotas; the usage table is created automatically on first use.
2. Configure the Cloudflare Workers AI binding named `AI`. The repository's `wrangler.jsonc` declares this binding. If the Pages project is not applying Wrangler bindings, add it in **Cloudflare Pages → Settings → Functions → Bindings → Workers AI**, with variable name `AI`, then redeploy.
3. For Gemini Voice and Video, add `GEMINI_API_KEY` as a **Cloudflare secret** in the Pages project's production and preview environments. Never put the key in frontend code or commit it to GitHub.

## Current provider limits

- **AI Image Studio:** Cloudflare Workers AI `@cf/black-forest-labs/flux-1-schnell`; square 1K images; 5 requests per IP per day. Cloudflare's free Workers AI allowance is 10,000 neurons per account per day. Free-plan requests stop when the allowance is exhausted; paid-plan overages may be billable.
- **AI Voice Studio:** Gemini 3.8 Flash-Lite TTS; 5 requests per IP per day. Free-tier availability and rate limits are controlled by Google. Raw PCM is wrapped in WAV so browsers can play/download it.
- **AI Video Studio:** Gemini Omni 1.2 Flash; six-second clips; 1 request per IP per day. This requires eligible paid Gemini API access and may incur charges. Video rendering is submitted as a background interaction and polled so a single Pages request does not need to stay open during the render.

The per-IP limits are initial safety caps, not subscription entitlements. They can be revised after real account authentication, abuse monitoring and provider costs are measured.

## Premium checkout

Creator and Pro plan cards are comparison/planning UI only. Checkout remains disabled. Do not enable paid subscriptions until the owner selects a gateway, supplies its credentials through Cloudflare secrets, and server-side order verification, signed webhooks, refunds and end-to-end tests are implemented.
