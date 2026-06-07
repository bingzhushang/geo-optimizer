# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

GEO Optimizer — a web system for optimizing content visibility in AI search engines (ChatGPT, Google AI Overviews, Perplexity). It scores content across 5 dimensions (authority, structure, citation, statistics, readability), provides optimization suggestions, and tracks keyword visibility over time.

## Commands

```bash
# Build and deploy (on server 119.28.105.18)
docker compose build --no-cache app && docker compose up -d

# View logs
docker logs geo-optimizer -f

# Check health
curl http://localhost/api/health

# Restart
docker compose restart

# Upload changed files to server (run from project root)
sshpass -p 'PASSWORD' scp -o StrictHostKeyChecking=no backend/src/index.js root@119.28.105.18:/opt/geo-optimizer/backend/src/index.js
```

No build step for frontend — it's a single `frontend/dist/index.html` using CDN-loaded Vue 3, Tailwind, Chart.js, and Supabase JS SDK.

No test suite currently exists.

## Architecture

```
docker-compose.yml
├── app (Node.js Express)  ← builds from Dockerfile
├── nginx (reverse proxy)  ← serves frontend + proxies /api/*
└── geo-data (Docker volume for SQLite persistence)
```

### Backend: `backend/src/`

- **`index.js`** — Express entry point. Public routes: `/api/health`, `/api/auth/config`, `/api/knowledge`. Auth-required routes: `/api/analysis`, `/api/keywords`, `/api/dashboard`, `/api/optimization`. All auth routes use `verifyToken` middleware.
- **`middleware/auth.js`** — JWT verification against Supabase, quota checking via `ACTION_MAP` table-driven dispatch. `supabaseAdmin` client initialized once at module load. Quota limits defined in `QUOTA_LIMITS` constant.
- **`services/geo-analyzer.js`** — Core scoring engine. Scores HTML (via cheerio) or plain text across 5 weighted dimensions. Returns score + recommendations.
- **`services/rule-optimizer.js`** — Rule-based optimizer that works without LLM. Runs 5 sequential steps via loop over methods array.
- **`services/llm-optimizer.js`** — OpenAI-compatible LLM integration for content optimization, outline generation, competitor analysis. All 3 methods share `_callLLM()` + JSON extraction pattern.
- **`services/geo-knowledge.js`** — Static data served as Express routes: GEO principles, content templates, checklists. Data and routes in same file.
- **`services/report-renderer.js`** — Generates standalone HTML reports from analysis data.
- **`models/db.js`** — SQLite via better-sqlite3, WAL mode. Tables: analyses, keywords, keyword_snapshots, optimizations.
- **`models/helpers.js`** — Shared `saveAnalysis()` and `saveOptimization()` to avoid duplicate INSERT statements.
- **`routes/`** — Express routers. Analysis and optimization routes use `checkQuota()` middleware for rate limiting.

### Frontend: `frontend/dist/index.html`

Single-file Vue 3 SPA. Sections:
- Auth screen (login/register + OAuth buttons) — shown when Supabase is configured and user not logged in
- Dashboard, Analyze, Knowledge, History, Keywords tabs
- All API calls go through `api()` helper that attaches Supabase JWT from session

### Supabase Integration

- Auth: email+password (email verification required), GitHub/Google OAuth (optional)
- Database: PostgreSQL for `user_quotas` and `usage_logs` tables
- Quota: per-user daily limits, reset via `reset_and_get_quota` SQL function, increment via `increment_usage` SQL function
- Schema: `supabase-schema.sql` — must be run in Supabase SQL Editor after project creation

## Environment Variables

See `.env.example` for all variables. Actual `.env` lives on server at `/opt/geo-optimizer/.env` and is NOT tracked in git. Required for full functionality:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`, `SUPABASE_JWT_SECRET` — auth + quota
- `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL` — AI features (optional)

## Key Patterns

- All mutating API routes require `verifyToken` + `checkQuota('action_type')` middleware chain
- Knowledge routes are public (no auth)
- Frontend fetches Supabase config from `/api/auth/config` to initialize client
- When Supabase is not configured (`auth_enabled: false`), the app still works without auth
- Analysis data stored in local SQLite; user/quota data in Supabase PostgreSQL
