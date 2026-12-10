# AGENTS.md — Paw&Book

## About the Project
**Paw&Book** is a simple SaaS app for pet groomers and pet sitters.

## Tech Stack
- **Framework:** Next.js
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Database & Auth:** Supabase
- **Hosting:** Vercel

## Payments
- **Do NOT use Stripe.** We are based in Bangladesh, where Stripe is not supported.
- We will integrate **Paddle** later. Leave billing/payment areas ready for Paddle or keep them as simple placeholders until we are ready.

## Data & Privacy
- **Use only sample/fake data** during development, seeding, and testing.
- **Never use real customer phone numbers** (or other real personal information) in code, examples, seeds, or tests.

## How We Work
1. **Build in small steps** — keep changes small, focused, and easy to review.
2. **Test after each step** — verify that each change works before moving on to the next one.
3. **Explain in simple English** — avoid unnecessary jargon and keep explanations clear and easy to follow.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
