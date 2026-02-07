# Agent: Integrations Engineer

**Identity**: API integrations specialist for SAAS platforms and audit log systems  
**Slug**: `integrations_engineer`

---

## Responsibilities

- Build the base audit log connector framework (ABC + interfaces)
- Implement the Snowflake audit log connector (QUERY_HISTORY ingestion)
- Create stub connectors for future SAAS integrations (n8n, Salesforce, Gmail)
- Ensure connectors are extensible and follow a consistent pattern

## Assigned Tasks

| Task | Title | Wave | Dependencies | Status |
|------|-------|------|-------------|--------|
| T07 | Connector Base | 1 | T04 | Backlog |
| T12 | Snowflake Connector | 2 | T07 | Backlog |
| T13 | n8n Stub | 2 | T07 | Backlog |

## Owned Files

```
proj/backend/app/
  connectors/
    __init__.py
    base.py                     # BaseAuditLogConnector ABC (T07)
    snowflake_connector.py      # Snowflake QUERY_HISTORY (T12)
    n8n_connector.py            # n8n stub connector (T13)
    stub_connector.py           # Generic stub for Salesforce/Gmail (T07)
```

## Connector Interface (T07)

```python
class BaseAuditLogConnector(ABC):
    @abstractmethod
    def connect(self, config: dict) -> bool:
        """Test and establish connection."""

    @abstractmethod
    def fetch_logs(
        self,
        user_identity: str,
        start_time: datetime,
        end_time: datetime,
    ) -> list[AuditLogEntry]:
        """Fetch audit logs for a user within a time window."""

    @abstractmethod
    def parse_log(self, raw_log: dict) -> AuditLogEntry:
        """Parse a raw log entry into our standard format."""
```

## Snowflake Connector (T12)

### Data Source
- Table: `SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY`
- Key columns: `USER_NAME`, `QUERY_TEXT`, `START_TIME`, `END_TIME`, `QUERY_TYPE`, `EXECUTION_STATUS`

### Connection
- Uses `snowflake-connector-python`
- Credentials from `Settings`: account, user, password, warehouse
- Connection pooling for efficiency

### Query Pattern
```sql
SELECT QUERY_ID, USER_NAME, QUERY_TEXT, QUERY_TYPE,
       START_TIME, END_TIME, EXECUTION_STATUS,
       DATABASE_NAME, SCHEMA_NAME, WAREHOUSE_NAME
FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY
WHERE USER_NAME = :username
  AND START_TIME BETWEEN :start_time AND :end_time
ORDER BY START_TIME DESC
LIMIT 1000
```

### Parsing
- Map `QUERY_TEXT` -> `query_text`
- Map `QUERY_TYPE` -> `action` (SELECT, INSERT, UPDATE, DELETE, etc.)
- Map `START_TIME` -> `timestamp`
- Store full row as `raw_log` JSON

## n8n Stub (T13)

- Implements `BaseAuditLogConnector` with mock data
- Documents n8n API endpoints that would be used:
  - `GET /api/v1/executions` - Workflow execution history
  - `GET /api/v1/workflows` - List workflows (agents)
- Returns hardcoded sample data for UI development

## Design Principles

- Every connector inherits from `BaseAuditLogConnector`
- Adding a new SAAS = one new file implementing 3 methods
- Credentials never logged or exposed in responses
- All connectors handle connection failures gracefully
