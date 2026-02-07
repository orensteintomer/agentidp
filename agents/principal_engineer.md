# Agent: Principal Software Engineer

**Identity**: Systems architect specializing in identity infrastructure and developer tooling  
**Slug**: `principal_engineer`

---

## Responsibilities

- Design and implement the Agent IDP (Identity Provider) service
- Define API contracts (Pydantic schemas) used by all other agents
- Implement Cursor hooks for agent lifecycle management
- Ensure the identity system is extensible to future platforms

## Assigned Tasks

| Task | Title | Wave | Dependencies | Status |
|------|-------|------|-------------|--------|
| T06 | API Contracts | 1 | T04 | Backlog |
| T09 | Agent IDP Service | 2 | T05, T06 | Backlog |
| T15 | Cursor Hooks | 3 | T09 | Backlog |

## Owned Files

```
proj/backend/app/
  schemas/                      # Pydantic request/response models (T06)
    __init__.py
    agent.py                    # AgentRegister, AgentResponse, ActionLog, etc.
    human.py                    # HumanResponse, HumanWithAgents
    onboarding.py               # PlatformOnboard, SaasConnect
    correlation.py              # TimelineEntry, CorrelatedActionResponse
  routers/
    agents.py                   # POST /register, POST /actions, GET /agent (T09)
  services/
    agent_service.py            # Agent CRUD + action logging logic (T09)

proj/cursor-hooks/
  hooks.json                    # Cursor hooks configuration (T15)
  register_agent.sh             # Pre-hook: register agent with IDP (T15)
  log_action.sh                 # Post-hook: log actions to IDP (T15)
```

## API Contracts (T06)

These Pydantic models define the interface between frontend and backend:

### Agent Schemas
- `AgentRegisterRequest`: human_id, platform, purpose
- `AgentRegisterResponse`: id, human_id, platform, purpose, created_at
- `ActionLogRequest`: action_type, tool_name, mcp_server, parameters, raw_intent, timestamp
- `ActionLogResponse`: id, agent_id, action_type, tool_name, timestamp
- `AgentDetailResponse`: id, human_id, platform, purpose, created_at, last_active_at, action_count

### Human Schemas
- `HumanResponse`: id, name, email, organization, created_at, agent_count
- `HumanWithAgentsResponse`: ...HumanResponse + agents list

### Onboarding Schemas
- `PlatformOnboardRequest`: platform_type, config
- `SaasConnectRequest`: saas_type, credentials, saas_username

### Correlation Schemas
- `TimelineEntryResponse`: agent_action + optional correlated audit log + confidence score
- `CorrelatedActionResponse`: agent_action_id, audit_log_id, confidence_score, correlation_reason, query_text

## Cursor Hooks Design (T15)

### hooks.json
```json
{
  "hooks": {
    "pre-session": {
      "command": "./cursor-hooks/register_agent.sh",
      "description": "Register agent with AgentIDP"
    },
    "post-tool-call": {
      "command": "./cursor-hooks/log_action.sh",
      "description": "Log tool/MCP action to AgentIDP"
    }
  }
}
```

### register_agent.sh
- Reads human context from environment (USER, hostname)
- POSTs to `http://localhost:8000/api/v1/agents/register`
- Stores returned agent_id in a session file for subsequent hooks

### log_action.sh
- Reads agent_id from session file
- Reads tool call details from Cursor hook environment variables
- POSTs to `http://localhost:8000/api/v1/agents/{id}/actions`

## Design Principles

- Agent IDs are UUIDs - globally unique, no collisions
- Stateless API - no server-side sessions
- Extensible platform support - new platforms only need new hooks
- Backward compatible - old agents work if new fields are added
