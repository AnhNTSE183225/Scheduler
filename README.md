# PulsePlan Scheduler

Local-first personal calendar, bill/reminder scheduler, and Web Push PWA built with a **Rust (Axum + Tokio + SQLx SQLite WAL)** backend and a **SolidJS + Vite + Tailwind CSS v4** frontend.

## Repository Structure

```text
Scheduler/
├── backend/     # Rust Axum API, SQLite WAL persistence, SSE & Web Push scheduler
├── frontend/    # SolidJS + Tailwind CSS PWA client
└── GEMINI.md    # Links this repo to C:\GIT\TECHSTACK\VIBE_CODING_RULES.md
```

## Centralized Lifecycle (`C:\GIT\TECHSTACK`)

All build, runtime, observability (VictoriaLogs), and Cloudflare Pages deployment commands are managed centrally via `C:\GIT\TECHSTACK` (`projects.json` entry: `scheduler`, aliases: `sched`, `pulseplan`):

```powershell
# Build production frontend bundle (dist/) and Rust --release binary
build scheduler

# Launch detached backend, frontend, and VictoriaLogs (or `start sched`)
start scheduler

# Stop full project or a single service cleanly by PID
stop scheduler
stop scheduler frontend

# Deploy frontend/dist to Cloudflare Pages
deploy scheduler
```
