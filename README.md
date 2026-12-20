# Ops Night Crew — 夜间运维值班队

[简体中文版](README.zh-CN.md)

An overnight ops agent team for the WeMakeDevs **Night Shift** hackathon:
**built with Tirion** (Sonar's coding agent), **run on Omega** (Future AGI's
open-source agent framework), with **SonarQube Cloud** as the quality gate.

While you sleep, the crew watches a service's alert stream and codebase,
queues safe-to-fix issues, fixes them one at a time, verifies every fix
against tests and the quality gate, and leaves a morning report.

## The crew

| Agent | Job |
| --- | --- |
| **Watcher** | Scans alert logs and target code; classifies and queues safe fixes (failing tests, `eval()` hotspots, outdated dependencies, code smells). |
| **Fixer** | Takes one queue item at a time and delegates the edit to Tirion headless (`tirion --prompt ...`). A deterministic local fallback exists for offline preparation only and is always labelled `local-fallback-not-tirion` in logs. |
| **Verifier / Reporter** | Runs unit tests + static checks and queries the SonarQube Cloud quality gate; a fix is only accepted when the gate passes. Writes the timestamped run log and the morning report. |

State is checkpointed to disk after every step (atomic JSON writes), so
killing the process and resuming continues from the last checkpoint without
redoing completed fixes — the pull-the-plug test.

## Run it

Requires Node.js >= 22.18.

```bash
npm install
npm test
npm run check-tools     # Node / npm / Ollama / Tirion / Omega availability
npm run run:short       # short validation run (NOT the official 6-hour log)
node src/cli.mjs run --run-id demo --max-steps 2   # interrupt on purpose
node src/cli.mjs resume --run-id demo              # resumes, no duplicate fixes
```

Official unattended run (requires Tirion installed and a model configured):

```bash
npm run run:official    # 13 cycles, 30 min apart (12 intervals = 6.0 h waiting + work time, so >= 6 h), --require-tirion
```

## Layout

- `src/crew.mjs` — durable state machine (Watcher → Fixer → Verifier → Reporter)
- `src/watcher.mjs`, `src/fixer.mjs`, `src/verifier.mjs`, `src/reporter.mjs`
- `src/state.mjs` — atomic checkpoint save/load; `src/log.mjs` — timestamped `runs/<id>/run.log` + `events.jsonl`
- `src/seed.mjs` — generates the deliberately flawed sample service into `runs/<id>/workspace` at runtime (git-ignored, so this repo itself stays gate-clean; no real secrets or employer data)
- `src/omega-adapter.mjs` — Omega package integration point / availability check
- `runs/<id>/morning-report.md` — 晨间报告 (morning report, Chinese)
- `docs/执行清单与排期.md` — execution checklist & schedule (Chinese)
- `docs/demo解说稿-中英双语.md` — demo narration script (Chinese/English)

## Configuration

Copy `.env.example` to `.env` locally (never commit real values):
`SONAR_TOKEN`, `SONAR_PROJECT_KEY`, `TIRION_BIN`, `NIGHT_MODEL`
(e.g. a free local model via Ollama).

## Status

Local preparation build. Omega CLI/packages are installed project-locally and
verified importable; the short validation run and pull-the-plug resume pass.
The official 6-hour unattended run, SonarQube Cloud gate, and demo video are
produced during the hackathon window per `docs/执行清单与排期.md`.
Short validation logs are explicitly labelled and are not the official run log.

## License

MIT — see [LICENSE](LICENSE).
