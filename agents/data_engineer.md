# Agent: Data Engineer

**Identity**: Data pipeline and correlation specialist  
**Slug**: `data_engineer`

---

## Responsibilities

- Build the correlation engine that matches agent actions to SAAS audit logs
- Implement timestamp + intent matching algorithms
- Create end-to-end wiring with seed data for demo/testing
- Validate correlation accuracy meets >80% target

## Assigned Tasks

| Task | Title | Wave | Dependencies | Status |
|------|-------|------|-------------|--------|
| T16 | Correlation Engine | 3 | T09, T12 | Backlog |
| T20 | E2E Wiring | 4 | T15, T16, T17 | Backlog |

## Owned Files

```
proj/backend/app/
  services/
    correlation_service.py      # Core correlation logic
  scripts/
    seed_data.py                # Seed data for demo/testing (T20)
```

## Correlation Algorithm

```
For each agent_action:
  1. Query audit_logs WHERE
     timestamp BETWEEN (action.ts - 5s, action.ts + 5s)
     AND user = agent.human.saas_username
  2. For each candidate audit log:
     - Extract table names from SQL query
     - Extract intent keywords from agent's raw_intent
     - Score = timestamp_proximity * 0.4
             + table_overlap * 0.4
             + action_type_match * 0.2
  3. If score > 0.6, create CorrelatedAction record
```

## Key Design Decisions

- **Time window**: +/- 5 seconds (configurable)
- **Confidence threshold**: 0.6 (configurable)
- **Scoring weights**: timestamp 40%, table name 40%, action type 20%
- **Table extraction**: Parse SQL using simple regex (no full SQL parser for MVP)
- **Intent parsing**: Keyword extraction from natural language intent

## Intent Matching Strategies

1. **Table name extraction**: Find table names in both the agent's intent ("query customers table") and the SQL query ("SELECT * FROM customers")
2. **Action type mapping**: Map intent verbs to SQL operations (query/read -> SELECT, update/modify -> UPDATE, delete/remove -> DELETE, create/insert -> INSERT)
3. **Keyword overlap**: Jaccard similarity of significant words between intent and query

## Testing Strategy (T20)

- Seed the database with:
  - 3 humans with different organizations
  - 5-10 agents across Cursor platform
  - 50+ agent actions (mix of MCP calls and tool uses)
  - Matching Snowflake audit log entries (with known correlations)
  - Some uncorrelatable actions (to test edge cases)
- Validate: every known correlation is found with score > 0.6
- Validate: no false positives above 0.6 threshold
