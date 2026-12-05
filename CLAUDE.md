# Khanesh — LabMate

<sub>Condensed from the 2623-line version (full text: `git show 87ba305:CLAUDE.md`). Structure, commands and
the Lab Notebook were last verified against the tree in 2026-10/11. Counts and baselines below are
**not** quotable — re-measure.</sub>

## Project Overview

Patient-facing web app that interprets medical lab reports in Persian/Farsi. A React frontend collects lab
values (typed or photographed); an Express backend runs them through a deterministic clinical rules engine,
then an LLM (AvalAI, OpenAI-compatible gateway) rewrites the engine's findings into plain Persian.

## Your Role

1. **Locate** — `khanesh/` (frontend) or `khanesh-server/` (backend). No shared `package.json`; `cd` into the right one.
2. **Respect the engine boundary** — clinical judgment (abnormal, severity, patterns) lives in `khanesh-server/rules/`,
   never in a prompt. See [architecture.md](.claude/rules/architecture.md).
3. **Edit** — new lab test: touch the five rules files together ([rules-engine.md](.claude/rules/rules-engine.md)).
   UI/API change: keep `ResultView.jsx`'s expectations in sync with `server.js` ([frontend.md](.claude/rules/frontend.md)).
4. **Verify** — `npm test` in `khanesh-server/`, `npm run lint` in `khanesh/` (no frontend tests; trace UI by reading).
   The pre-commit hook runs both on the **index**.

**Baselines are measured, never quoted.** Every number in this file's history (186/185/1, "12 red", 213/213) was true of
one tree on one day. Say which tree you measured (working tree ≠ committed `HEAD` ≠ hook output). To measure a commit:
`git archive HEAD khanesh-server | tar -x -C <tmp>`, **link `node_modules` in** (junction on Windows), `node --test`.
Without the link `api-contract.test.js` dies on `ERR_MODULE_NOT_FOUND` and T1–T10 fail falsely. A whole test file going
red at once has several possible causes (missing deps, a hang, a `before` hook TypeError) — read the *first* error.
`khanesh-server/database.sqlite` is gitignored; `npm test` creates it.

**IMPORTANT**
- The analysis LLM never decides what's abnormal. Prompts only format text.
- All backend user-facing strings and prompts are Persian.
- No raw engine key (`HGB`, `LDH`) reaches the patient — go through `faName()` in `rules/names.js`.
- Eight subagents live in `.claude/agents/` ([Agents](#agents)). Read the [Lab Notebook](docs/lab-notebook.md) before any clinical change.

## Tech Stack

- **Frontend:** React 19, Vite 8, react-router-dom 7, plain CSS (`index.css`/`site.css`/`ui.css`). Content routes are `lazy()`; `/` is not.
- **Backend:** Node + Express 4, proxies to AvalAI; `express-rate-limit` on analyze endpoints.
- **Rules engine:** plain deterministic JS in `khanesh-server/rules/` — no ML, no external calls.
- **Agent graph:** `@langchain/langgraph`, 12 nodes, **default off**.
- **Lint:** oxlint, frontend only (warnings don't fail the gate).
- **External data:** NLM MedlinePlus (cached 20h). **MCP:** Playwright. **Submodule:** `.impeccable`.
- **Tests:** backend only. `npm test` = bare `node --test`, so it runs **every** `*.test.js`:
  `rules/engine.test.js` (one test per real fixed bug, Persian comments), `geriatric.test.js`, `api-contract.test.js`,
  `avalaiClient.test.js` (injected fetch), `metamorphic.test.js` (worse value ⇒ urgency never lower; added test ⇒ urgency
  never lower; format/alias/order invariance; exceptions only in `ALLOWED_DROPS` with a clinical reason), plus
  `specimen/serology/score/expert/lis1005/review*.test.js`. **Never name a manual probe script `test-*.js` or `*.test.js`.**
- **Mobile:** `mobile/` — Expo SDK 58, React Native 0.88, React 19, expo-router. Client only: no thresholds, no clinical
  judgment; it renders `khanesh-server` output. `prestart`/`pretsc` run `scripts/sync-content.mjs`, which copies the
  encyclopaedia from `khanesh/src` into `mobile/src/content/khanesh/` and throws on score-threshold drift.
- No npm workspace — three independent `package.json`s (`khanesh`, `khanesh-server`, `mobile`).

## File Structure (map, not inventory)

```
khanesh-project/
├── khanesh/src/            App.jsx (routes) · Landing.jsx · Tafsir.jsx (the tool) · labRefs.js (client REF/CATS/statusOf)
│                           LocalPreview.jsx · analyzeJob.js (async job client) · imageIntake.js · pdfIntake.js (lazy)
│                           ResultView.jsx · ResultErrorBoundary.jsx · EntryGrid/UploadCard · onboarding/ · content/ (encyclopaedia)
├── khanesh-server/         server.js (pipeline + safety nets) · avalaiClient.js · jobStore.js · auth.js/database.js (off by default)
│                           labmat-agents/ (graph) · historyRoutes.js · plans.js · zarinpal.js
│   └── rules/              adapter.js (NAME_MAP, units, channels) · refs.js/refs_ped.js · grade.js · ctcae.js · interpret.js
│                           units.js · preanalytical.js · biovar.js · guidelines.js · names.js (FA_NAMES) · prompt.js · coverage.js
│                           patterns.js (aggregator) + ~21 patterns_<system>.js · patterns_utils.js · minor.js · neonatal.js
│                           expert.js · pro_text.js · inpatient.js · score.js · serology.js · specimen.js · prenatal.js
├── mobile/                 Expo app (expo-router): src/app/ (screens) · src/lib/ (api, engine, history, challenges,
│                           token-store, theme) · src/content/khanesh/ (generated — never hand-edit) · src/components/
├── .claude/                agents/ · rules/ · skills/ · eval-gate/ · settings.local.json
├── .githooks/pre-commit    test/lint gate (core.hooksPath)
├── MEDICAL_RULES.md        ⭐ clinical decision register (P-numbers) — physician sign-off 2026-12-05 up to P228 (top of file); later entries need their own
├── skills-lock.json · .agents/skills/ · .impeccable/ (submodule) · deploy/ (nginx.conf)
└── CLAUDE.md
```

- **`MEDICAL_RULES.md`**: every threshold/range/rule change that needs a human reviewer is recorded there (proposal,
  reasoning, patient impact). Read it before changing a number in `refs.js` or a pattern threshold. Nothing there
  reaches code until a reviewer approves. A `MEDICAL_RULES` entry lands in the **same commit** as its behaviour (N37).
- **"In `.gitignore`" proves nothing about what's tracked** — `git ls-files` answers that.
- **`labmat-prototype/` is deleted; an old `AVALAI_API_KEY` is still in git history** (`763c73d`, `3416d63`). The owner
  revoked it at AvalAI (2026-12-05). It is in no current file; removing it from history means a rewrite + force push.

### Routes (`App.jsx`)
`/`, `/landing` → Landing · `/app` → AppEntry (first unfinished step) · `/app/intake/:step` → Intake · `/app/start` → StartChoice ·
`/app/:mode` (`photo`|`manual`) → Tafsir (one route so data survives a mode switch) · `/tafsir` → `/app` ·
`/tests`, `/tests/:cat`, `/test/:key` → encyclopaedia · `*` → `/`. `/app`, `/tafsir`, `/profile` sit behind `AuthGuard`.
**nginx `try_files` is a whitelist** (`deploy/nginx.conf`) — a new SPA route 404s on refresh until added there (N43).

### Where a pattern lives
`patterns.js` only aggregates `RULES_*` from the `patterns_<system>.js` files and owns `runPatterns()`, `SUGGEST_TESTS`,
suppression/dedup. Rule count is not quotable — `node -e "import('./rules/patterns.js').then(m=>console.log(m.RULES.length))"`.
- **New rule** → the right `patterns_<system>.js`, and confirm its `RULES_*` is spread into `RULES`. A rule in an un-imported
  file fails silently into `unmatched_abnormal` (N1).
- **Shape to prefer:** when rules partition one input space, use one classifier returning one label (`mineralAxis`, `castAxis`,
  `smearAxis`) and let each rule ask "is that my label?". Two rules then *cannot* contradict.
- **Migrations:** `patterns_anemia.js` was a dead file nobody imported; it was *deleted*, not finished. A migration nobody
  can finish is deleted. If you add a `_new` file, decide up front what deletes the old one.
- **Deleted rules have no artefact.** Rewrites must diff the rule-id set (N16).

## Commands

```bash
# khanesh/                          # khanesh-server/
npm run dev | build | lint | preview  npm install; node server.js | npm start; npm run dev (nodemon)
                                      npm test        # node --test, all *.test.js
                                      npm run test:coverage   # lines 85 / branches 70 / functions 85

# mobile/ (needs no server running; talks to EXPO_PUBLIC_API_URL)
npm install; npx expo start           npx expo lint; npm run tsc   # `npm run tsc` re-runs the content sync first (pretsc); `npx tsc` does not
node src/lib/selfcheck.ts             # pure history/challenge logic; npm run sync:check = content drift, no writes
```
One file: `node --test rules/engine.test.js`. Needs `khanesh-server/.env` with `AVALAI_API_KEY`
([environment.md](.claude/rules/environment.md)). The hook's output is **not** a baseline for `HEAD`.

## The LabMat Agent Graph (`USE_GRAPH`)

12-node `StateGraph` in `labmat-agents/`. **Off by default, as a clinical decision**: patient text comes from two LLM agents
whose output skips every `server.js` safety net (emergency `must_say` coverage, `key_number`, `forbid`). N13 came from here.
`GET /health` reports `graph: on|off`. It is fed `safeEngineOut` (`note`/`patient` deleted) but still gets `rawData` — the N13
shape. Making it default requires routing its output through the step-8 nets; a flag flip is not that.

## Async Analyze Endpoints

`POST /api/analyze` (sync, the one the nets are written around; tests/local only, not registered in production because it has no payment or plan gate) · `POST /api/analyze/start` · `GET /api/analyze/job/:id`
(owner-scoped, N24) · `POST /api/labmat/analyze` (graph, 503 when off) · `GET /health`. Async exists because a 3-page sheet
takes 90–150 s. `jobStore.js` is in-memory with TTL: restart drops jobs; behind a load balancer a poll can miss the instance.
Client: `analyzeJob.js` keeps the job id in `localStorage`.

## Mobile Client (`mobile/`)

Expo app for Android/iOS (`ir.azmayarapp.app`) — same service, same engine, zero clinical logic. `src/lib/api.ts` is the
only network client (`startJob` → job id in AsyncStorage → `pollJob` every 2 s; a network drop is `degraded`, not a
failed analysis). Every clinical string and number comes from the server's `_engine`; raw engine keys never render.
RTL is forced by the `expo-localization` plugin (`I18nManager.forceRTL` is ignored in Expo Go on SDK 58); on web
`document.dir` does it. Release builds refuse any `EXPO_PUBLIC_API_URL` that is not `https://` — build with
`https://azmayarapp.ir`. History and challenges live on the device only (`/api/history` is a paid server feature).
Details: `mobile/README.md`.

## Git Hooks

`core.hooksPath=.githooks`. Pre-commit, only for the sub-project with staged files: backend `.js/.mjs/.json` → `npm test`;
frontend `.js/.jsx/.mjs/.json` → `npm run lint`; mobile `.ts/.tsx/.js/.mjs/.json` → content drift (`sync-content --check`) and,
when `mobile/node_modules` is installed, `npm run tsc` + `npm run lint` (the skip is printed and counted, never silent).
It gates the **index** (`git write-tree` + `git archive` into a temp dir,
`node_modules` linked via `mklink /J`, `.env` deliberately not). If the index tree can't be built, the commit is blocked.
`SKIP_HOOKS=1` bypasses — **never** use it to get past a clinical contract test. Fresh clone: `git config core.hooksPath .githooks`.

## Agents

`research` (facts, read-only) · `code-reviewer` (diff review, read-only) · `qa` (runs tests, writes regression tests) · and the
gate stages `eval-planner`, `eval-builder`, `eval-medical-reviewer`, `eval-trajectory-reviewer`, `eval-judge` (driven by the
`eval-gate` skill; three stages are deterministic code in `.claude/eval-gate/lib/`). Typical: `research` → edit → `qa` → `code-reviewer`.

## Skills

- `professional-interpretation` — depth comes from richer `must_say`/`warnings`/`suggest`, never a model upgrade.
- `impeccable` — frontend design; installed **three times** (`.claude/`, `.agents/`, `.github/`), each with its own `scripts/`.
  Drift check: `node .claude/skills/impeccable/scripts/doctor.mjs`.
- `eval-gate` — 8-stage merge gate; `node .claude/eval-gate/selftest.mjs` checks the gate.
- `clinical-knowledge-extraction` (Persian) — raw medical text → rule specs; writes no code. First step:
  `node .claude/skills/clinical-knowledge-extraction/scripts/engine-inventory.mjs` (search Latin analyte names, not Persian disease names).
- `add-medical-rule` (`.agents/skills/`) — predates the `patterns_*.js` split; the repo's rules files win on conflict.
- Vendored skills are version-pinned in `skills-lock.json`; re-vendor, don't hand-edit. Same skill in two dirs = two copies.

---

## Lab Notebook → [docs/lab-notebook.md](docs/lab-notebook.md)

Real mistakes made in this repo (N1–N63), each with the rule it taught. **Read it before any clinical change**
(`khanesh-server/rules/`, `server.js` nets or text, any patient-facing string). Grep it by analyte, rule id or N-number.
**Keeping it current:** when a change of yours (or a review of it) corrects something you got wrong, append an entry
there in the same session before reporting done: title, commit, what was tried, what it did to the patient-facing
output, the generalizing rule. Log wrong *output*, not wrong turns. A repeat goes under the existing entry.

Rules from it that apply to almost every task:
- N7/N9 — Fix clinical wrongness in the engine, never with a prompt or a bigger model.
- N8 — No raw engine key reaches the patient: everything through `faName()`, suggest strings via `SUGGEST_TESTS`.
- N10 — A regression test must fail on the pre-fix tree. Never `SKIP_HOOKS=1` past a red clinical test.
- N15 — Never move Persian through PowerShell 5.1 `Get-Content`/`Add-Content`/`Set-Content`; use Write/Edit, Bash or `fs`.
- N16 — Before restoring code that looks dead, grep the tests: a deletion locked by a test is a decision.
- N37 — Allocate the `P` number from `MEDICAL_RULES.md` first; the entry lands in the same commit as the behaviour.
- N40 — "It didn't work" may be a stale server: `curl` the route (404 = old process) before debugging.
- N42 — Several sessions share one dirty tree: `git show HEAD:<file> | grep -c <marker>` before promising a commit.

Detailed instructions are split across `.claude/rules/`: [architecture.md](.claude/rules/architecture.md) (engine vs LLM, 9-step request flow, legacy path),
[rules-engine.md](.claude/rules/rules-engine.md) (grading modes, adding a test, guideline layer), [frontend.md](.claude/rules/frontend.md) (routes, `_engine` shape),
[environment.md](.claude/rules/environment.md) (`.env`, auth, `TRUST_PROXY`), [notes.md](.claude/rules/notes.md) (privacy, Persian-only, proxying).

## Working Agreement, Token Economy, Orientation

Same as the global `~/.claude/CLAUDE.md` (plan-first for 3+ files, verify with real commands, finish before reporting, read with offset/limit, batch calls).
Project-specific: this file contains ZWNJ (U+200C) characters — orthographically required in Persian, never strip or "normalize" them; read the file with the file tool.
