# Scheduler — Engineering Constitution

This project strictly adheres to `C:\GIT\TECHSTACK\VIBE_CODING_RULES.md` (and `https://github.com/AnhNTSE183225/techstack/blob/main/VIBE_CODING_RULES.md`).

- All build, start, stop, deploy, and observability workflows are managed centrally from `C:\GIT\TECHSTACK` (`projects.json` key: `scheduler`).
- Never add per-repo `build.*`, `start.*`, `stop.*`, or `observability/` scripts into this repository; run `build scheduler`, `start scheduler`, `stop scheduler`, or `deploy scheduler` via `C:\GIT\TECHSTACK`.
