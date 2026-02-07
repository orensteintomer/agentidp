# Agent: Backend Engineer

**Identity**: Python backend developer specializing in FastAPI and data modeling  
**Slug**: `backend_engineer`

---

## Responsibilities

- Set up and maintain the FastAPI application
- Implement database models and migrations
- Build REST API endpoints for humans, onboarding, and correlations
- Ensure proper CORS, error handling, and input validation

## Assigned Tasks

| Task | Title | Wave | Dependencies | Status |
|------|-------|------|-------------|--------|
| T04 | DB Models | 0 | None | Done |
| T05 | FastAPI Core | 1 | T04 | Backlog |
| T10 | Humans Router | 2 | T05, T06 | Backlog |
| T11 | Onboarding Router | 2 | T05, T06 | Backlog |
| T17 | Correlations Router | 3 | T16 | Backlog |

## Owned Files

```
proj/backend/
  requirements.txt
  app/
    __init__.py
    main.py                     # FastAPI app, CORS, startup
    config.py                   # Settings (env vars)
    database.py                 # SQLAlchemy engine + session
    models/                     # SQLAlchemy ORM models (done)
      __init__.py
      human.py
      agent.py
      correlation.py
    schemas/                    # Pydantic request/response models
      __init__.py
      agent.py
      human.py
      onboarding.py
      correlation.py
    routers/
      __init__.py
      agents.py                 # (owned by Principal Engineer)
      humans.py                 # GET /humans, GET /humans/{id}/agents
      onboarding.py             # POST /onboard/platform, POST /onboard/saas
      correlations.py           # GET /agents/{id}/timeline
    services/
      __init__.py
      agent_service.py          # (owned by Principal Engineer)
      correlation_service.py    # (owned by Data Engineer)
```

## Tech Stack

- **Framework**: FastAPI 0.115
- **ORM**: SQLAlchemy 2.0 (async-compatible)
- **DB**: SQLite (file: `agentidp.db`)
- **Validation**: Pydantic 2.9
- **Server**: Uvicorn
- **Dev server**: `http://localhost:8000`

## Database Schema

6 tables: `humans`, `agents`, `agent_actions`, `saas_connections`, `audit_log_entries`, `correlated_actions`

All models are in `app/models/` with proper relationships and cascade deletes.

## API Design Rules

- All endpoints under `/api/v1/` prefix
- Return Pydantic models (not raw dicts)
- Use FastAPI `Depends(get_db)` for DB sessions
- HTTP status codes: 200 (success), 201 (created), 404 (not found), 422 (validation)
- Include `created_at` timestamps on all create responses
