# JOURNAL: StudySprint

> random notes on decisions, pivots, bugs, and whatever else is worth remembering later.
> newest stuff at the top.

## 2026-12-09: pulled the hardcoded demo password out of git #security #e2e

the two live e2e demo accounts had `demo123` hardcoded right inside the feature files, bootstrap script, and `CONTRIBUTING.md` :/ rotated both accounts to a new random password and switched scripts/tests to read `E2E_DEMO_PASSWORD` from `.env` (`bootstrap-demo.ts` refuses to run without it). also resynced `package-lock.json` after a Dependabot bump broke `npm ci` on redux.

## 2026-12-08: filtered dashboard queries to own data and fixed timezone mismatch #bug #rls

since the Oct 24 RLS update, reading `study_goals` and `study_sessions` also returns public profiles' and room members' rows, and the client was blindly counting everyone's goals and sessions toward your own XP and charge! filtered every "my data" query by owner.

also caught `analytics_summary` SQL counting in UTC days while the charge page counted in browser local days, moved analytics calculation into the browser off the same charge logic so they agree without a DB migration.

## 2026-12-08: fixed blank production page from circular vendor chunks #incident #build

live site went completely blank throwing `TypeError: r is not a function` because the Dec 3 size-capped vendor chunks created a circular import! enabled `output.strictExecutionOrder` (keeping chunks under 500 kB) and switched CI smoke tests from the dev server (which never chunks!) to `vite preview` of the real prod bundle.

## 2026-11-06: rebuilt the trailer as Closed Circuit #milestone #video #decision

scrapped the old generic `TheInterval` trailer for a Blender circuit-board scene (`trailer/scene/board.py`) that models study charge as electricity: closing a session switch lights current into the bolt, stepping away drains it, arcs jump gaps, and the board crashes at 36s (keeping the seeded 173h / 93 sessions / 52 days readouts).

first long Blender pass stalled when my Mac went to sleep and got wiped when `/private/tmp` cleared :( renders run under `caffeinate`, resume from the last frame, and write outside the repo now.

## 2026-10-28: positioned StudySprint as the timer that knows your syllabus #product #roadmap

market check showed syllabus planners don't have focus timers/rooms and focus apps (Forest, Flora, Focusmate) ignore course deadlines, so tying logged study time directly to parsed deadlines is our real hook.

## 2026-10-25: fixed trailer scrolling stripes and retired persistent staging #incident #decision

fixed a black void creeping across the trailer from 0:03 (`translateX` was sliding a finite phosphor-stripe layer right off-screen instead of scrolling `background-position`!). also retired the persistent `staging` branch since `main` alone fits this repo with no seperate QA DB (`?easter-eggs=1` stays local).

## 2026-10-24: hardened Supabase RLS policies and built account email templates #security #design

pushed four Supabase security/perf migrations: added explicit deny on `oauth_states`, converted 8 social RPCs from `SECURITY DEFINER` to `SECURITY INVOKER`, dropped an unmanaged `true` UPDATE policy on `subjects` (`always-true` lint), and wrapped 13 RLS policies in `(SELECT auth.uid())` InitPlans with missing FK indexes.

also built and uploaded confirmation/recovery/magic-link templates to Supabase Auth (keeping `#52525b` secondary text since `#717182` failed AA, and dropping the side bolt so phones don't squeeze text).

## 2026-10-19: switched Tier 2 demo back to 16:9 and retold trailers with BatteryBolt #decision #milestone

9:16 vertical cuts chopped off two-thirds of our desktop-first 2560x1600 tour, so `ui-demo/` is 16:9 again (49s). paired neon lime text with `text-brand-lime-ink` (`#3d5200`) on light backgrounds after noticing 1.2:1 contrast on white, and updated the demo seeder to leave today empty (72% -> 87% crossing the 80% pulse threshold on camera; the old `password123` registration demo had been broken since May).

## 2026-09-29: locked down Vite/runtime warnings, contrast audits, and lazy routes #policy #fix

made Vite warnings, Node warnings, and `console.warn` fail builds/tests (allowing only Motion's reduced-motion note and Chromium's WebGL readback advisory), split `/guest` and dashboard/study-room routes to lazy imports (cutting warm landing loads from 77 scripts down to 46, ~0.9s paint), and moved `@lizenz/checker` to a temp dir so scanner deps stay out of our inventory.

## 2026-09-27: turned the landing bolt into a live study timer with ignition motion #decision

made clicking the 3D bolt start/pause a 30/60/90-min study timer right on the landing page (saving guest progress to versioned localStorage and signed-in sessions to the API, starting uncharged at 0% with no daily cap on the public sample), plus a separate `/guest` study route and four decorative Easter eggs.

replaced the generic fade/double-turn entrance with a Three.js-matched WebP poster handoff, 2s synchronized bevel spark + procedural electrical arcs, hover tilt, charge terminal weekday marks, and quiet idle float.

## 2026-09-26: exported 68 KB 3D bolt and added Lottie charge feedback #milestone #decision

exported the Blender bolt as a 68 KB GLB (1,932 triangles, fixing inverted front face normals caught in screenshots) rendered on demand with Three.js (falling back cleanly to the static image), and hooked Lottie Creator JSON (`10` shape layers, `2.4s` charge sequence) via Chrome's WebMCP bridge after waiving live reference capture.

## 2026-08-20: replaced virtual plants with BatteryBolt and restored Deno on the VM #decision #milestone

swapped `VirtualPlant` / `FlowerPot` out for `BatteryBolt` (red -> amber -> lime, pulsing >=80%, keeping `/garden` alive as a route alias) and restored Deno 2.9.5 on the build VM (`package-lock.json` stays around for Vercel's Node builder).

## 2026-07-26: built demo videos and hit a missing prod RLS policy #milestone #incident

seeded 96 sessions (45-day streak, 19,438 XP) for the Tier 2/3 videos, fixed Playwright/npm conflicts (`recharts` pinning `playwright@1.59.1` and a transitive postinstall script running `deno` over `node_modules`), and discovered migration `20260505000100_goals_with_stats.sql` (`subjects_insert_authenticated`) had never been applied to prod, making syllabus subject-tagging 403 for real users!

## 2026-05-11: rolled a basic password checker because HIBP needs Supabase Pro #decision

Supabase's leaked-password check is Pro-only, so i added a shared client validator (min 8 chars, no all-numeric, blocks `password*`/`123456*`/`qwerty*`) to catch the obvious 90% on Register and Settings.

## 2026-05-07: fixed space-encoded .env paths, migrated to Deno, and dropped Express for Supabase #pivot #incident

e2e goal-deletion stayed red in CI because `new URL().pathname` left `My Drive (yvaughan@wesleyan.edu)` percent-encoded (`%20`/`%28`/`%29`) so `.env` loading silently bailed! switched to `fileURLToPath`.

moved tasks/deps to `deno.json` (running Playwright via `node` directly since Playwright checks `process.versions.node`, and inlining Edge Function auth helpers since MCP deploy drops `../` imports) and retired `backend/` completely in favor of Supabase PostgREST + RLS + Edge Functions (learning the hard way that Supabase auto-grants new functions to `anon`, so `REVOKE FROM PUBLIC` wasn't enough without `REVOKE FROM anon`).

## 2026-04-29: survived the OpenRouter free-model 429 carousel #incident #decision

spent all day rotating free OpenRouter models on the syllabus parser (`Llama 3.3 70B` 429'd in seconds, `gpt-oss-120b` dumped chain-of-thought prose instead of JSON, and pairing `strict: true` with `require_parameters: true` filtered free providers down to zero -> 404!). settled on `openrouter/free` with `strict: false` hints and a forgiving `extractJsonObject` fallback.

## 2026-04-24: fixed Render SPA 404s, Express route order, and launched 9 features in a day #incident #milestone

`/dashboard` 404'd on prod because `render.yaml` targeted `study-sprint-web` instead of `studysprint-frontend` (shipped `_redirects` inside the build instead), and `/profiles/:username` swallowed `/profiles/me` until `/me` moved first.

shipped the core Pomodoro timer, Web Audio ambient noise, SVG heatmap, syllabus parser, Google Calendar OAuth, gamification, and study rooms in one day by computing XP/levels/streaks on demand straight from `study_sessions` (plus renamed from `StudyQuill` to `StudySprint` on day one :) ). btw keeping dashboard filtering client-side meant zero extra DB roundtrips when the goals list was small.
