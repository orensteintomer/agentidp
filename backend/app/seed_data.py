"""Seed the AgentIDP database with realistic demo data.

Run with:
    cd proj/backend && python -m app.seed_data
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta
from uuid import uuid4

from app.database import SessionLocal, init_db
from app.models import (
    Agent,
    AgentAction,
    AttackScenario,
    AuditLogEntry,
    BehavioralFingerprint,
    CorrelatedAction,
    Detection,
    Human,
    PolicyRule,
    SaasConnection,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

NOW = datetime.utcnow()


def _days_ago(days: int, hours: int = 0, minutes: int = 0) -> datetime:
    return NOW - timedelta(days=days, hours=hours, minutes=minutes)


def _random_ts_in_range(start: datetime, end: datetime) -> datetime:
    delta = (end - start).total_seconds()
    offset = random.uniform(0, delta)
    return start + timedelta(seconds=offset)


def _uid() -> str:
    return str(uuid4())


# ---------------------------------------------------------------------------
# Agent action templates — realistic IDE / MCP interactions
# ---------------------------------------------------------------------------

SNOWFLAKE_MCP_ACTIONS: list[dict] = [
    {
        "raw_intent": "Query the customers table to get all active users",
        "sql": "SELECT * FROM customers WHERE status = 'active'",
        "audit_action": "SELECT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "PROD_DB", "schema": "PUBLIC"},
    },
    {
        "raw_intent": "Update the orders table with new shipping status",
        "sql": "UPDATE orders SET shipping_status = 'shipped' WHERE order_id IN (SELECT order_id FROM pending_shipments)",
        "audit_action": "UPDATE",
        "tool_name": "snowflake-mcp",
        "params": {"database": "PROD_DB", "schema": "PUBLIC"},
    },
    {
        "raw_intent": "Read the schema of the analytics database",
        "sql": "SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'ANALYTICS'",
        "audit_action": "SELECT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "PROD_DB", "schema": "ANALYTICS"},
    },
    {
        "raw_intent": "Insert new records into the audit_events table",
        "sql": "INSERT INTO audit_events (event_id, event_type, created_at) SELECT gen_random_uuid(), 'login', CURRENT_TIMESTAMP()",
        "audit_action": "INSERT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "PROD_DB", "schema": "PUBLIC"},
    },
    {
        "raw_intent": "Select all failed transactions from last week",
        "sql": "SELECT * FROM transactions WHERE status = 'failed' AND created_at >= DATEADD('day', -7, CURRENT_DATE())",
        "audit_action": "SELECT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "PROD_DB", "schema": "PUBLIC"},
    },
    {
        "raw_intent": "Count distinct users per region from the user_sessions table",
        "sql": "SELECT region, COUNT(DISTINCT user_id) AS unique_users FROM user_sessions GROUP BY region ORDER BY unique_users DESC",
        "audit_action": "SELECT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "ANALYTICS_DB", "schema": "PUBLIC"},
    },
    {
        "raw_intent": "Drop temporary staging table after ETL run",
        "sql": "DROP TABLE IF EXISTS staging.temp_daily_load",
        "audit_action": "DROP",
        "tool_name": "snowflake-mcp",
        "params": {"database": "ETL_DB", "schema": "STAGING"},
    },
    {
        "raw_intent": "Check warehouse credit usage for the past month",
        "sql": "SELECT WAREHOUSE_NAME, SUM(CREDITS_USED) FROM SNOWFLAKE.ACCOUNT_USAGE.WAREHOUSE_METERING_HISTORY WHERE START_TIME >= DATEADD('month', -1, CURRENT_DATE()) GROUP BY WAREHOUSE_NAME",
        "audit_action": "SELECT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "SNOWFLAKE", "schema": "ACCOUNT_USAGE"},
    },
    {
        "raw_intent": "Grant read access on analytics schema to the reporting role",
        "sql": "GRANT SELECT ON ALL TABLES IN SCHEMA ANALYTICS TO ROLE REPORTING_ROLE",
        "audit_action": "GRANT",
        "tool_name": "snowflake-mcp",
        "params": {"database": "PROD_DB", "schema": "ANALYTICS"},
    },
]

TOOL_CALL_ACTIONS: list[dict] = [
    {
        "raw_intent": "Read the main FastAPI application entrypoint",
        "tool_name": "Read",
        "params": {"path": "app/main.py"},
    },
    {
        "raw_intent": "Write a new endpoint for user registration",
        "tool_name": "Write",
        "params": {"path": "app/routes/users.py"},
    },
    {
        "raw_intent": "Search for all TODO comments in the codebase",
        "tool_name": "Grep",
        "params": {"pattern": "TODO", "path": "."},
    },
    {
        "raw_intent": "Run database migrations with Alembic",
        "tool_name": "Shell",
        "params": {"command": "alembic upgrade head"},
    },
    {
        "raw_intent": "Install the new dependency for JWT authentication",
        "tool_name": "Shell",
        "params": {"command": "pip install python-jose[cryptography]"},
    },
    {
        "raw_intent": "Read the React component for the dashboard layout",
        "tool_name": "Read",
        "params": {"path": "frontend/src/components/DashboardLayout.tsx"},
    },
    {
        "raw_intent": "Write unit tests for the correlation engine",
        "tool_name": "Write",
        "params": {"path": "tests/test_correlation.py"},
    },
    {
        "raw_intent": "Search for usage of deprecated API methods",
        "tool_name": "Grep",
        "params": {"pattern": "deprecated", "glob": "*.py"},
    },
    {
        "raw_intent": "Run the test suite and check for failures",
        "tool_name": "Shell",
        "params": {"command": "pytest -v --tb=short"},
    },
    {
        "raw_intent": "Read the Snowflake connection configuration module",
        "tool_name": "Read",
        "params": {"path": "app/integrations/snowflake.py"},
    },
    {
        "raw_intent": "Write the Pydantic schema for audit log responses",
        "tool_name": "Write",
        "params": {"path": "app/schemas/audit.py"},
    },
    {
        "raw_intent": "Check the git status of the working directory",
        "tool_name": "Shell",
        "params": {"command": "git status"},
    },
]

N8N_NODE_ACTIONS: list[dict] = [
    {
        "raw_intent": "Queried Snowflake: SELECT id, name, email, company FROM contacts WHERE sync_status = 'pending' LIMIT 500 → 142 rows returned",
        "tool_name": "Snowflake",
        "action_type": "n8n_node",
        "parameters": json.dumps({"operation": "executeQuery", "query": "SELECT id, name, email, company FROM contacts WHERE sync_status = 'pending' LIMIT 500", "warehouse": "COMPUTE_WH"}),
    },
    {
        "raw_intent": "Salesforce SOQL: SELECT Id, FirstName, LastName, Email, Account.Name FROM Contact WHERE LastModifiedDate = TODAY → 87 records",
        "tool_name": "Salesforce",
        "action_type": "n8n_node",
        "parameters": json.dumps({"operation": "getAll", "resource": "contact", "soql": "SELECT Id, FirstName, LastName, Email, Account.Name FROM Contact WHERE LastModifiedDate = TODAY"}),
    },
    {
        "raw_intent": 'Sent Slack message to #incidents-critical: 🚨 *Critical Incident Detected* Source: PagerDuty Severity: Critical',
        "tool_name": "Slack",
        "action_type": "n8n_node",
        "parameters": json.dumps({"channel": "#incidents-critical", "message": "🚨 *Critical Incident Detected*\nSource: PagerDuty\nSeverity: Critical"}),
    },
    {
        "raw_intent": "HTTP GET https://api.pagerduty.com/incidents?statuses[]=triggered → 200",
        "tool_name": "HTTP Request",
        "action_type": "n8n_node",
        "parameters": json.dumps({"method": "GET", "url": "https://api.pagerduty.com/incidents?statuses[]=triggered"}),
    },
    {
        "raw_intent": 'Sent email to sales-team@acme.com: "Weekly Sales Report - Feb 1, 2026"',
        "tool_name": "Gmail",
        "action_type": "n8n_node",
        "parameters": json.dumps({"to": "sales-team@acme.com", "subject": "Weekly Sales Report - Feb 1, 2026"}),
    },
    {
        "raw_intent": "Generated spreadsheet 'sales_report_2026_02_01.xlsx' with 142 rows",
        "tool_name": "Spreadsheet",
        "action_type": "n8n_node",
        "parameters": json.dumps({"format": "xlsx", "columns": ["Name", "Email", "Company", "Revenue", "Region"]}),
    },
    {
        "raw_intent": "Mapped fields [full_name, company, sync_date, source_system] on 87 items",
        "tool_name": "Set",
        "action_type": "n8n_node",
        "parameters": json.dumps({"fields": ["full_name", "company", "sync_date", "source_system"], "items_processed": 87}),
    },
    {
        "raw_intent": "Condition: severity == 'critical' AND status == 'triggered' → true=3, false=12",
        "tool_name": "IF",
        "action_type": "n8n_node",
        "parameters": json.dumps({"condition": "severity == 'critical' AND status == 'triggered'", "true_branch": 3, "false_branch": 12}),
    },
    {
        "raw_intent": "Created Linear issue ENG-247: 'Snowflake pipeline latency exceeded SLA threshold'",
        "tool_name": "Linear",
        "action_type": "n8n_node",
        "parameters": json.dumps({"operation": "createIssue", "team": "Engineering", "title": "Snowflake pipeline latency exceeded SLA threshold", "priority": "High", "labels": ["data-pipeline", "snowflake"]}),
    },
    {
        "raw_intent": "Created Linear issue ENG-251: 'Data quality check failures in customer_events table'",
        "tool_name": "Linear",
        "action_type": "n8n_node",
        "parameters": json.dumps({"operation": "createIssue", "team": "Engineering", "title": "Data quality check failures in customer_events table", "priority": "Urgent", "labels": ["data-quality", "snowflake"]}),
    },
    {
        "raw_intent": "Updated Linear issue ENG-198: status changed to 'In Progress'",
        "tool_name": "Linear",
        "action_type": "n8n_node",
        "parameters": json.dumps({"operation": "updateIssue", "issueId": "ENG-198", "status": "In Progress"}),
    },
]

# Linear audit log templates — realistic issue-tracking activity
LINEAR_AUDIT_ACTIONS: list[dict] = [
    {
        "action": "CreateIssue",
        "query_text": "Created issue ENG-142: 'Fix data pipeline timeout in Snowflake sync' assigned to {email}",
    },
    {
        "action": "UpdateIssue",
        "query_text": "Updated issue ENG-142: priority changed from Medium to High by {email}",
    },
    {
        "action": "AddComment",
        "query_text": "Comment on ENG-142 by {email}: 'Root cause identified — connection pool exhaustion during peak load'",
    },
    {
        "action": "ChangeStatus",
        "query_text": "Issue ENG-198: status changed from 'Todo' to 'In Progress' by {email}",
    },
    {
        "action": "AssignIssue",
        "query_text": "Issue ENG-205: reassigned from backlog to {email} in Sprint 24",
    },
    {
        "action": "CreateProject",
        "query_text": "Created project 'Data Pipeline Reliability Q1' with 12 issues by {email}",
    },
    {
        "action": "CreateIssue",
        "query_text": "Created issue ENG-247: 'Snowflake pipeline latency exceeded SLA threshold' assigned to {email}",
    },
    {
        "action": "ChangeStatus",
        "query_text": "Issue ENG-251: status changed from 'Backlog' to 'Todo' by {email}",
    },
    {
        "action": "CreateIssue",
        "query_text": "Created issue ENG-251: 'Data quality check failures in customer_events table' assigned to {email}",
    },
    {
        "action": "AddComment",
        "query_text": "Comment on ENG-205 by {email}: 'Snowflake warehouse auto-scaling config updated, monitoring for 24h'",
    },
]

# Organic Linear activity that is NOT agent-driven
ORGANIC_LINEAR_QUERIES: list[dict] = [
    {
        "action": "CreateIssue",
        "query_text": "Created issue ENG-260: 'Update onboarding docs for new SSO flow'",
    },
    {
        "action": "AddComment",
        "query_text": "Comment on ENG-188: 'Confirmed fix deployed to staging, QA in progress'",
    },
    {
        "action": "ChangeStatus",
        "query_text": "Issue ENG-175: status changed from 'In Review' to 'Done'",
    },
    {
        "action": "AssignIssue",
        "query_text": "Issue ENG-263: assigned to engineering-team in Sprint 25",
    },
]

# Organic Snowflake activity that is NOT agent-driven
ORGANIC_AUDIT_QUERIES: list[dict] = [
    {
        "sql": "SELECT COUNT(*) FROM customers",
        "action": "SELECT",
    },
    {
        "sql": "SHOW TABLES IN SCHEMA PUBLIC",
        "action": "SHOW",
    },
    {
        "sql": "ALTER WAREHOUSE COMPUTE_WH RESUME",
        "action": "ALTER",
    },
    {
        "sql": "CREATE OR REPLACE VIEW sales_summary AS SELECT region, SUM(amount) FROM sales GROUP BY region",
        "action": "CREATE",
    },
    {
        "sql": "DESCRIBE TABLE customers",
        "action": "DESCRIBE",
    },
    {
        "sql": "SELECT current_role(), current_warehouse(), current_database()",
        "action": "SELECT",
    },
    {
        "sql": "COPY INTO staging.raw_events FROM @my_s3_stage FILE_FORMAT = (TYPE = 'JSON')",
        "action": "COPY",
    },
]


# ---------------------------------------------------------------------------
# Seed functions
# ---------------------------------------------------------------------------


def _clear_all(session) -> None:  # noqa: ANN001
    """Delete all rows in dependency order."""
    session.query(AttackScenario).delete()
    session.query(Detection).delete()
    session.query(PolicyRule).delete()
    session.query(BehavioralFingerprint).delete()
    session.query(CorrelatedAction).delete()
    session.query(AuditLogEntry).delete()
    session.query(SaasConnection).delete()
    session.query(AgentAction).delete()
    session.query(Agent).delete()
    session.query(Human).delete()
    session.commit()


def _seed_humans(session) -> list[Human]:  # noqa: ANN001
    humans_data = [
        {"name": "Alice Chen", "email": "alice.chen@acme.com", "organization": "Acme Corp"},
        {"name": "Bob Martinez", "email": "bob.martinez@acme.com", "organization": "Acme Corp"},
        {"name": "Carol Singh", "email": "carol.singh@acme.com", "organization": "Acme Corp"},
    ]
    humans = []
    for h in humans_data:
        human = Human(id=_uid(), **h, created_at=_days_ago(30))
        session.add(human)
        humans.append(human)
    session.flush()
    return humans


def _seed_agents(session, humans: list[Human]) -> list[Agent]:  # noqa: ANN001
    alice, bob, carol = humans

    agents_data = [
        # Alice: 4 agents (1 dead)
        {
            "human_id": alice.id,
            "platform": "Cursor",
            "purpose": "Refactor the payments microservice to use async handlers",
            "model": "claude-sonnet-4",
            "workspace": "/Users/alice/payments-service",
            "status": "active",
            "created_at": _days_ago(12),
            "last_active_at": _days_ago(0, hours=1),
        },
        {
            "human_id": alice.id,
            "platform": "Cursor",
            "purpose": "Write database migration scripts for the new orders schema",
            "model": "claude-sonnet-4",
            "workspace": "/Users/alice/orders-db",
            "status": "active",
            "created_at": _days_ago(5),
            "last_active_at": _days_ago(0, hours=3),
        },
        {
            "human_id": alice.id,
            "platform": "Cursor",
            "purpose": "Generate Snowflake usage reports for the analytics team",
            "model": "claude-sonnet-4",
            "workspace": "/Users/alice/analytics",
            "status": "active",
            "created_at": _days_ago(2),
            "last_active_at": _days_ago(0, hours=5),
        },
        {
            "human_id": alice.id,
            "platform": "Cursor",
            "purpose": "Debug failing CI pipeline for auth module",
            "model": "claude-sonnet-4",
            "workspace": "/Users/alice/auth-service",
            "status": "inactive",
            "created_at": _days_ago(18),
            "last_active_at": _days_ago(10),
        },
        # Bob: 2 agents
        {
            "human_id": bob.id,
            "platform": "Cursor",
            "purpose": "Build the new customer dashboard with React and Tailwind",
            "model": "claude-sonnet-4",
            "workspace": "/Users/bob/frontend-v2",
            "status": "active",
            "created_at": _days_ago(8),
            "last_active_at": _days_ago(0, hours=2),
        },
        {
            "human_id": bob.id,
            "platform": "Cursor",
            "purpose": "Set up Terraform infrastructure for staging environment",
            "model": "claude-sonnet-4",
            "workspace": "/Users/bob/infra",
            "status": "inactive",
            "created_at": _days_ago(14),
            "last_active_at": _days_ago(6),
        },
        # Bob's n8n agents (he also uses n8n for automation)
        {
            "human_id": bob.id,
            "platform": "n8n",
            "purpose": "Sync Salesforce Contacts to Snowflake",
            "model": None,
            "workspace": "https://n8n.acme.com",
            "status": "active",
            "created_at": _days_ago(10),
            "last_active_at": _days_ago(0, hours=4),
        },
        {
            "human_id": bob.id,
            "platform": "n8n",
            "purpose": "Slack Alert on Critical Incidents",
            "model": None,
            "workspace": "https://n8n.acme.com",
            "status": "active",
            "created_at": _days_ago(15),
            "last_active_at": _days_ago(0, hours=1),
        },
        {
            "human_id": bob.id,
            "platform": "n8n",
            "purpose": "Weekly Sales Report via Gmail",
            "model": None,
            "workspace": "https://n8n.acme.com",
            "status": "inactive",
            "created_at": _days_ago(25),
            "last_active_at": _days_ago(12),
        },
        # Alice: cross-SaaS agent (Snowflake + Linear)
        {
            "human_id": alice.id,
            "platform": "Cursor",
            "purpose": "Analyze Snowflake query failures and create Linear tickets for issues",
            "model": "claude-sonnet-4",
            "workspace": "/Users/alice/sf-linear-triage",
            "status": "active",
            "created_at": _days_ago(4),
            "last_active_at": _days_ago(0, hours=2),
        },
        # Carol: 3 agents (1 dead) + 1 cross-SaaS n8n agent
        {
            "human_id": carol.id,
            "platform": "Cursor",
            "purpose": "Implement ETL pipeline from Salesforce to Snowflake",
            "model": "claude-sonnet-4",
            "workspace": "/Users/carol/data-pipelines",
            "status": "active",
            "created_at": _days_ago(9),
            "last_active_at": _days_ago(0, hours=4),
        },
        {
            "human_id": carol.id,
            "platform": "Cursor",
            "purpose": "Run security vulnerability scan on all production endpoints",
            "model": "claude-sonnet-4",
            "workspace": "/Users/carol/security",
            "status": "active",
            "created_at": _days_ago(3),
            "last_active_at": _days_ago(0, hours=6),
        },
        {
            "human_id": carol.id,
            "platform": "Cursor",
            "purpose": "Investigate slow query performance on user_sessions table",
            "model": "claude-sonnet-4",
            "workspace": "/Users/carol/perf-debugging",
            "status": "inactive",
            "created_at": _days_ago(20),
            "last_active_at": _days_ago(15),
        },
        # Carol: cross-SaaS n8n agent (Snowflake + Linear)
        {
            "human_id": carol.id,
            "platform": "n8n",
            "purpose": "Sync Snowflake data quality alerts to Linear",
            "model": None,
            "workspace": "https://n8n.acme.com",
            "status": "active",
            "created_at": _days_ago(6),
            "last_active_at": _days_ago(0, hours=3),
        },
    ]

    agents = []
    for a in agents_data:
        agent = Agent(id=_uid(), **a)
        session.add(agent)
        agents.append(agent)
    session.flush()
    return agents


def _seed_saas_connections(
    session, humans: list[Human]  # noqa: ANN001
) -> dict[str, dict[str, SaasConnection]]:
    """Create SaaS connections and return nested mapping: human_id -> saas_type -> connection."""
    alice, bob, carol = humans

    snowflake_users = {
        alice.id: "ALICE_CHEN",
        bob.id: "BOB_MARTINEZ",
        carol.id: "CAROL_SINGH",
    }

    linear_users = {
        alice.id: "alice.chen@acme.com",
        carol.id: "carol.singh@acme.com",
    }

    connections: dict[str, dict[str, SaasConnection]] = {}

    # Snowflake connections for all three humans
    for human_id, sf_username in snowflake_users.items():
        conn = SaasConnection(
            id=_uid(),
            human_id=human_id,
            saas_type="Snowflake",
            config=json.dumps(
                {
                    "account": "acme-corp.snowflakecomputing.com",
                    "warehouse": "COMPUTE_WH",
                    "database": "PROD_DB",
                }
            ),
            saas_username=sf_username,
            connected_at=_days_ago(14),
            is_active=True,
        )
        session.add(conn)
        connections.setdefault(human_id, {})["snowflake"] = conn

    # Linear connections for Alice and Carol
    for human_id, linear_email in linear_users.items():
        conn = SaasConnection(
            id=_uid(),
            human_id=human_id,
            saas_type="Linear",
            config=json.dumps(
                {
                    "workspace": "acme",
                    "api_url": "https://api.linear.app",
                }
            ),
            saas_username=linear_email,
            connected_at=_days_ago(10),
            is_active=True,
        )
        session.add(conn)
        connections.setdefault(human_id, {})["linear"] = conn

    session.flush()
    return connections


def _get_connection(connections, human_id, saas_type):  # noqa: ANN001, ANN202
    """Look up a SaasConnection from the nested connections dict."""
    human_conns = connections.get(human_id, {})
    return human_conns.get(saas_type)


# Templates for cross-SaaS agent actions (Snowflake + Linear)
CROSS_SAAS_ACTIONS_ALICE: list[dict] = [
    {"tool_name": "snowflake-mcp", "saas": "snowflake", "action_type": "mcp_call", "mcp_server": "snowflake-mcp",
     "raw_intent": "Query Snowflake error logs for failed queries in the last 24 hours",
     "params": {"database": "PROD_DB", "schema": "ACCOUNT_USAGE"},
     "audit_action": "SELECT", "sql": "SELECT QUERY_ID, ERROR_CODE, ERROR_MESSAGE, START_TIME FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY WHERE EXECUTION_STATUS = 'FAIL' AND START_TIME >= DATEADD('hour', -24, CURRENT_TIMESTAMP()) ORDER BY START_TIME DESC"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "mcp_call", "mcp_server": None,
     "raw_intent": "Created Linear issue ENG-142: 'Fix data pipeline timeout in Snowflake sync'",
     "params": {"operation": "createIssue", "team": "Engineering", "title": "Fix data pipeline timeout in Snowflake sync", "priority": "High"},
     "audit_action": "CreateIssue", "query_text": "Created issue ENG-142: 'Fix data pipeline timeout in Snowflake sync' assigned to {email}"},
    {"tool_name": "snowflake-mcp", "saas": "snowflake", "action_type": "mcp_call", "mcp_server": "snowflake-mcp",
     "raw_intent": "Check warehouse credit consumption for failed queries",
     "params": {"database": "SNOWFLAKE", "schema": "ACCOUNT_USAGE"},
     "audit_action": "SELECT", "sql": "SELECT WAREHOUSE_NAME, SUM(CREDITS_USED) FROM SNOWFLAKE.ACCOUNT_USAGE.WAREHOUSE_METERING_HISTORY WHERE START_TIME >= DATEADD('day', -1, CURRENT_DATE()) GROUP BY WAREHOUSE_NAME"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "mcp_call", "mcp_server": None,
     "raw_intent": "Updated Linear issue ENG-142: priority changed from Medium to High",
     "params": {"operation": "updateIssue", "issueId": "ENG-142", "priority": "High"},
     "audit_action": "UpdateIssue", "query_text": "Updated issue ENG-142: priority changed from Medium to High by {email}"},
    {"tool_name": "snowflake-mcp", "saas": "snowflake", "action_type": "mcp_call", "mcp_server": "snowflake-mcp",
     "raw_intent": "Retrieve details of the most expensive failed query",
     "params": {"database": "SNOWFLAKE", "schema": "ACCOUNT_USAGE"},
     "audit_action": "SELECT", "sql": "SELECT QUERY_TEXT, TOTAL_ELAPSED_TIME, BYTES_SCANNED, COMPILATION_TIME FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY WHERE EXECUTION_STATUS = 'FAIL' ORDER BY TOTAL_ELAPSED_TIME DESC LIMIT 1"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "mcp_call", "mcp_server": None,
     "raw_intent": "Added comment on ENG-142: 'Root cause identified — connection pool exhaustion during peak load'",
     "params": {"operation": "addComment", "issueId": "ENG-142", "body": "Root cause identified — connection pool exhaustion during peak load"},
     "audit_action": "AddComment", "query_text": "Comment on ENG-142 by {email}: 'Root cause identified — connection pool exhaustion during peak load'"},
    {"tool_name": "snowflake-mcp", "saas": "snowflake", "action_type": "mcp_call", "mcp_server": "snowflake-mcp",
     "raw_intent": "Check current active queries on the compute warehouse",
     "params": {"database": "PROD_DB", "schema": "INFORMATION_SCHEMA"},
     "audit_action": "SELECT", "sql": "SELECT QUERY_ID, QUERY_TEXT, STATUS, WAREHOUSE_NAME FROM TABLE(INFORMATION_SCHEMA.QUERY_HISTORY_BY_WAREHOUSE('COMPUTE_WH')) WHERE STATUS = 'RUNNING'"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "mcp_call", "mcp_server": None,
     "raw_intent": "Changed status of ENG-142 to 'In Progress'",
     "params": {"operation": "updateIssue", "issueId": "ENG-142", "status": "In Progress"},
     "audit_action": "ChangeStatus", "query_text": "Issue ENG-142: status changed from 'Todo' to 'In Progress' by {email}"},
]

CROSS_SAAS_ACTIONS_CAROL_N8N: list[dict] = [
    {"tool_name": "Snowflake", "saas": "snowflake", "action_type": "n8n_node",
     "raw_intent": "Queried Snowflake: SELECT table_name, check_name, status, failed_at FROM data_quality.check_results WHERE status = 'FAIL' AND failed_at >= DATEADD('hour', -6, CURRENT_TIMESTAMP()) → 5 rows returned",
     "params": {"operation": "executeQuery", "query": "SELECT table_name, check_name, status, failed_at FROM data_quality.check_results WHERE status = 'FAIL'", "warehouse": "COMPUTE_WH"},
     "audit_action": "SELECT", "sql": "SELECT table_name, check_name, status, failed_at FROM data_quality.check_results WHERE status = 'FAIL' AND failed_at >= DATEADD('hour', -6, CURRENT_TIMESTAMP())"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "n8n_node",
     "raw_intent": "Created Linear issue ENG-253: 'Data quality alert: NULL rate exceeded 5% in orders.customer_id'",
     "params": {"operation": "createIssue", "team": "Engineering", "title": "Data quality alert: NULL rate exceeded 5% in orders.customer_id", "priority": "Urgent", "labels": ["data-quality", "automated"]},
     "audit_action": "CreateIssue", "query_text": "Created issue ENG-253: 'Data quality alert: NULL rate exceeded 5% in orders.customer_id' assigned to {email}"},
    {"tool_name": "Snowflake", "saas": "snowflake", "action_type": "n8n_node",
     "raw_intent": "Queried Snowflake: SELECT COUNT(*) as null_count, COUNT(*) * 100.0 / total as null_pct FROM orders WHERE customer_id IS NULL → 1 row returned",
     "params": {"operation": "executeQuery", "query": "SELECT COUNT(*) as null_count FROM orders WHERE customer_id IS NULL", "warehouse": "COMPUTE_WH"},
     "audit_action": "SELECT", "sql": "SELECT COUNT(*) as null_count, COUNT(*) * 100.0 / (SELECT COUNT(*) FROM orders) as null_pct FROM orders WHERE customer_id IS NULL"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "n8n_node",
     "raw_intent": "Updated Linear issue ENG-253: added label 'critical-data' and assigned to carol.singh@acme.com",
     "params": {"operation": "updateIssue", "issueId": "ENG-253", "labels": ["data-quality", "critical-data"], "assignee": "carol.singh@acme.com"},
     "audit_action": "AssignIssue", "query_text": "Issue ENG-253: assigned to {email} with label 'critical-data'"},
    {"tool_name": "Snowflake", "saas": "snowflake", "action_type": "n8n_node",
     "raw_intent": "Queried Snowflake: SELECT schema_name, table_name, last_altered FROM information_schema.tables WHERE last_altered >= DATEADD('hour', -6, CURRENT_TIMESTAMP()) → 8 rows returned",
     "params": {"operation": "executeQuery", "query": "SELECT schema_name, table_name, last_altered FROM information_schema.tables WHERE last_altered >= DATEADD('hour', -6, CURRENT_TIMESTAMP())", "warehouse": "COMPUTE_WH"},
     "audit_action": "SELECT", "sql": "SELECT schema_name, table_name, last_altered FROM information_schema.tables WHERE last_altered >= DATEADD('hour', -6, CURRENT_TIMESTAMP())"},
    {"tool_name": "Linear", "saas": "linear", "action_type": "n8n_node",
     "raw_intent": "Added comment on ENG-253: 'Automated scan complete — 3 tables affected, see Snowflake query log for details'",
     "params": {"operation": "addComment", "issueId": "ENG-253", "body": "Automated scan complete — 3 tables affected, see Snowflake query log for details"},
     "audit_action": "AddComment", "query_text": "Comment on ENG-253 by {email}: 'Automated scan complete — 3 tables affected, see Snowflake query log for details'"},
]


def _seed_actions_and_audit_logs(
    session,  # noqa: ANN001
    agents: list[Agent],
    connections: dict[str, dict[str, SaasConnection]],
) -> tuple[list[AgentAction], list[AuditLogEntry], list[tuple[AgentAction, AuditLogEntry]]]:
    """Create agent actions and matching/unmatched audit log entries."""
    all_actions: list[AgentAction] = []
    all_audit_logs: list[AuditLogEntry] = []

    # Track which (action, audit_log) pairs should be correlated
    correlation_pairs: list[tuple[AgentAction, AuditLogEntry]] = []

    # Identify cross-SaaS agents by purpose substring
    cross_saas_purposes = {
        "Analyze Snowflake query failures and create Linear tickets for issues",
        "Sync Snowflake data quality alerts to Linear",
    }

    for agent in agents:
        agent_start = agent.created_at
        agent_end = NOW

        # ----- Cross-SaaS agents (Snowflake + Linear) -----
        if agent.purpose in cross_saas_purposes:
            sf_conn = _get_connection(connections, agent.human_id, "snowflake")
            linear_conn = _get_connection(connections, agent.human_id, "linear")

            if agent.purpose == "Analyze Snowflake query failures and create Linear tickets for issues":
                templates = CROSS_SAAS_ACTIONS_ALICE
            else:
                templates = CROSS_SAAS_ACTIONS_CAROL_N8N

            email = linear_conn.saas_username if linear_conn else "unknown@acme.com"

            for tmpl in templates:
                action_ts = _random_ts_in_range(agent_start, agent_end)
                action = AgentAction(
                    id=_uid(),
                    agent_id=agent.id,
                    action_type=tmpl["action_type"],
                    tool_name=tmpl["tool_name"],
                    mcp_server=tmpl.get("mcp_server"),
                    parameters=json.dumps(tmpl["params"]),
                    raw_intent=tmpl["raw_intent"],
                    timestamp=action_ts,
                )
                session.add(action)
                all_actions.append(action)

                # Create correlated audit log
                audit_ts = action_ts + timedelta(seconds=random.uniform(0.5, 3.0))
                if tmpl["saas"] == "snowflake" and sf_conn:
                    audit_log = AuditLogEntry(
                        id=_uid(),
                        connection_id=sf_conn.id,
                        user_identity=sf_conn.saas_username,
                        action=tmpl["audit_action"],
                        query_text=tmpl["sql"],
                        timestamp=audit_ts,
                        raw_log=json.dumps(
                            {
                                "QUERY_ID": _uid(),
                                "USER_NAME": sf_conn.saas_username,
                                "QUERY_TEXT": tmpl["sql"],
                                "EXECUTION_STATUS": "SUCCESS",
                                "START_TIME": audit_ts.isoformat(),
                                "WAREHOUSE_NAME": "COMPUTE_WH",
                            }
                        ),
                    )
                    session.add(audit_log)
                    all_audit_logs.append(audit_log)
                    correlation_pairs.append((action, audit_log))
                elif tmpl["saas"] == "linear" and linear_conn:
                    query_text = tmpl["query_text"].format(email=email)
                    audit_log = AuditLogEntry(
                        id=_uid(),
                        connection_id=linear_conn.id,
                        user_identity=email,
                        action=tmpl["audit_action"],
                        query_text=query_text,
                        timestamp=audit_ts,
                        raw_log=json.dumps(
                            {
                                "action": tmpl["audit_action"],
                                "actor": {"email": email},
                                "issue": tmpl["params"].get("issueId", ""),
                                "description": query_text,
                                "timestamp": audit_ts.isoformat(),
                                "source": "agent" if agent.platform == "Cursor" else "n8n_workflow",
                            }
                        ),
                    )
                    session.add(audit_log)
                    all_audit_logs.append(audit_log)
                    correlation_pairs.append((action, audit_log))
            continue

        # ----- n8n agents (non-cross-SaaS) -----
        if agent.platform == "n8n":
            num_actions = random.randint(5, 8)
            node_templates = random.sample(
                N8N_NODE_ACTIONS, min(num_actions, len(N8N_NODE_ACTIONS))
            )
            while len(node_templates) < num_actions:
                node_templates.append(random.choice(N8N_NODE_ACTIONS))

            sf_conn = _get_connection(connections, agent.human_id, "snowflake")
            linear_conn = _get_connection(connections, agent.human_id, "linear")
            sf_username = sf_conn.saas_username if sf_conn else "UNKNOWN"

            # Audit log templates for non-DB n8n nodes (Slack, Gmail, HTTP Request, etc.)
            _n8n_node_audit = {
                "Slack": ("SendMessage", "Slack API: POST chat.postMessage to #{channel} — '{text}'"),
                "Gmail": ("SendEmail", "Gmail API: messages.send to={to}, subject='{subject}'"),
                "HTTP Request": ("HTTPCall", "HTTP {method} {url} → {status} response"),
                "Spreadsheet": ("UpdateSheet", "Google Sheets: Updated range {range} with {rows} rows"),
                "Set": ("Transform", "Data transform: set {fields} fields on {items} items"),
                "IF": ("Evaluate", "Condition evaluated: {condition} → branch={result}"),
                "Merge": ("MergeData", "Merged {count} items from {sources} sources"),
            }

            for tmpl in node_templates:
                action_ts = _random_ts_in_range(agent_start, agent_end)
                action = AgentAction(
                    id=_uid(),
                    agent_id=agent.id,
                    action_type=tmpl["action_type"],
                    tool_name=tmpl["tool_name"],
                    mcp_server=None,
                    parameters=tmpl.get("parameters"),
                    raw_intent=tmpl["raw_intent"],
                    timestamp=action_ts,
                )
                session.add(action)
                all_actions.append(action)

                audit_ts = action_ts + timedelta(seconds=random.uniform(0.5, 3.0))

                # Create matching audit log for Snowflake/Salesforce nodes
                if sf_conn and tmpl["tool_name"] in ("Snowflake", "Salesforce"):
                    sql = (
                        "SELECT * FROM contacts WHERE sync_status = 'pending'"
                        if tmpl["tool_name"] == "Snowflake"
                        else "SOQL: SELECT Id, Name FROM Contact WHERE LastModifiedDate = TODAY"
                    )
                    audit_log = AuditLogEntry(
                        id=_uid(),
                        connection_id=sf_conn.id,
                        user_identity=sf_username,
                        action="SELECT",
                        query_text=sql,
                        timestamp=audit_ts,
                        raw_log=json.dumps(
                            {
                                "QUERY_ID": _uid(),
                                "USER_NAME": sf_username,
                                "QUERY_TEXT": sql,
                                "EXECUTION_STATUS": "SUCCESS",
                                "START_TIME": audit_ts.isoformat(),
                                "SOURCE": "n8n_workflow",
                            }
                        ),
                    )
                    session.add(audit_log)
                    all_audit_logs.append(audit_log)
                    correlation_pairs.append((action, audit_log))

                # Create matching audit log for Linear nodes
                elif linear_conn and tmpl["tool_name"] == "Linear":
                    linear_email = linear_conn.saas_username
                    linear_tmpl = random.choice(LINEAR_AUDIT_ACTIONS)
                    query_text = linear_tmpl["query_text"].format(email=linear_email)
                    audit_log = AuditLogEntry(
                        id=_uid(),
                        connection_id=linear_conn.id,
                        user_identity=linear_email,
                        action=linear_tmpl["action"],
                        query_text=query_text,
                        timestamp=audit_ts,
                        raw_log=json.dumps(
                            {
                                "action": linear_tmpl["action"],
                                "actor": {"email": linear_email},
                                "description": query_text,
                                "timestamp": audit_ts.isoformat(),
                                "source": "n8n_workflow",
                            }
                        ),
                    )
                    session.add(audit_log)
                    all_audit_logs.append(audit_log)
                    correlation_pairs.append((action, audit_log))

                # Create audit log for all other n8n nodes (Slack, Gmail, HTTP Request, etc.)
                else:
                    node_name = tmpl["tool_name"]
                    audit_info = _n8n_node_audit.get(node_name, ("Execute", f"{node_name} node executed successfully"))
                    audit_action = audit_info[0]
                    # Build a realistic query_text from the action parameters
                    try:
                        params = json.loads(tmpl.get("parameters", "{}") or "{}")
                    except (json.JSONDecodeError, TypeError):
                        params = {}
                    query_text = audit_info[1].format(
                        channel=params.get("channel", "#general"),
                        text=(params.get("text", tmpl["raw_intent"]))[:80],
                        to=params.get("to", "team@acme.com"),
                        subject=params.get("subject", "Notification"),
                        method=params.get("method", "POST"),
                        url=params.get("url", "https://api.acme.com/webhook"),
                        status=params.get("status", "200"),
                        range=params.get("range", "A1:D50"),
                        rows=params.get("rows", "25"),
                        fields=params.get("fields", "3"),
                        items=params.get("items", "12"),
                        condition=params.get("condition", "value > threshold"),
                        result=params.get("result", "true"),
                        count=params.get("count", "48"),
                        sources=params.get("sources", "2"),
                    )
                    # Use the Snowflake connection as the audit log container (it's the agent's SaaS link)
                    conn_for_audit = sf_conn or linear_conn
                    if conn_for_audit:
                        audit_log = AuditLogEntry(
                            id=_uid(),
                            connection_id=conn_for_audit.id,
                            user_identity=conn_for_audit.saas_username,
                            action=audit_action,
                            query_text=query_text,
                            timestamp=audit_ts,
                            raw_log=json.dumps(
                                {
                                    "node": node_name,
                                    "action": audit_action,
                                    "user": conn_for_audit.saas_username,
                                    "details": query_text,
                                    "timestamp": audit_ts.isoformat(),
                                    "source": "n8n_workflow",
                                }
                            ),
                        )
                        session.add(audit_log)
                        all_audit_logs.append(audit_log)
                        correlation_pairs.append((action, audit_log))
            continue

        # ----- Regular Cursor agents -----
        num_actions = random.randint(5, 8)
        num_mcp = random.randint(1, min(3, num_actions))
        num_tool = num_actions - num_mcp

        mcp_templates = random.sample(
            SNOWFLAKE_MCP_ACTIONS, min(num_mcp, len(SNOWFLAKE_MCP_ACTIONS))
        )
        tool_templates = random.sample(
            TOOL_CALL_ACTIONS, min(num_tool, len(TOOL_CALL_ACTIONS))
        )

        sf_conn = _get_connection(connections, agent.human_id, "snowflake")
        sf_username = sf_conn.saas_username if sf_conn else "UNKNOWN"

        # Audit log templates for Cursor tool_call actions (Read, Write, Grep, Shell)
        _cursor_tool_audit = {
            "Read": ("FileRead", "Workspace: read file {path}"),
            "Write": ("FileWrite", "Workspace: wrote file {path}"),
            "Grep": ("CodeSearch", "Workspace: searched for '{pattern}' across codebase"),
            "Shell": ("ShellExec", "Workspace: executed `{command}`"),
        }

        for tmpl in mcp_templates:
            action_ts = _random_ts_in_range(agent_start, agent_end)
            action = AgentAction(
                id=_uid(),
                agent_id=agent.id,
                action_type="mcp_call",
                tool_name=tmpl["tool_name"],
                mcp_server="snowflake-mcp",
                parameters=json.dumps(tmpl["params"]),
                raw_intent=tmpl["raw_intent"],
                timestamp=action_ts,
            )
            session.add(action)
            all_actions.append(action)

            if sf_conn:
                audit_ts = action_ts + timedelta(seconds=random.uniform(0.5, 3.0))
                audit_log = AuditLogEntry(
                    id=_uid(),
                    connection_id=sf_conn.id,
                    user_identity=sf_username,
                    action=tmpl["audit_action"],
                    query_text=tmpl["sql"],
                    timestamp=audit_ts,
                    raw_log=json.dumps(
                        {
                            "QUERY_ID": _uid(),
                            "USER_NAME": sf_username,
                            "QUERY_TEXT": tmpl["sql"],
                            "EXECUTION_STATUS": "SUCCESS",
                            "START_TIME": audit_ts.isoformat(),
                            "WAREHOUSE_NAME": "COMPUTE_WH",
                        }
                    ),
                )
                session.add(audit_log)
                all_audit_logs.append(audit_log)
                correlation_pairs.append((action, audit_log))

        for tmpl in tool_templates:
            action_ts = _random_ts_in_range(agent_start, agent_end)
            action = AgentAction(
                id=_uid(),
                agent_id=agent.id,
                action_type="tool_call",
                tool_name=tmpl["tool_name"],
                mcp_server=None,
                parameters=json.dumps(tmpl["params"]),
                raw_intent=tmpl["raw_intent"],
                timestamp=action_ts,
            )
            session.add(action)
            all_actions.append(action)

            # Create a correlated audit log for every tool_call action
            if sf_conn:
                audit_ts = action_ts + timedelta(seconds=random.uniform(0.5, 3.0))
                tool_info = _cursor_tool_audit.get(
                    tmpl["tool_name"],
                    ("ToolExec", f"Cursor: {tmpl['tool_name']} executed"),
                )
                query_text = tool_info[1].format(**tmpl["params"])
                audit_log = AuditLogEntry(
                    id=_uid(),
                    connection_id=sf_conn.id,
                    user_identity=sf_username,
                    action=tool_info[0],
                    query_text=query_text,
                    timestamp=audit_ts,
                    raw_log=json.dumps(
                        {
                            "tool": tmpl["tool_name"],
                            "action": tool_info[0],
                            "user": sf_username,
                            "details": query_text,
                            "timestamp": audit_ts.isoformat(),
                            "source": "cursor_agent",
                        }
                    ),
                )
                session.add(audit_log)
                all_audit_logs.append(audit_log)
                correlation_pairs.append((action, audit_log))

    session.flush()

    # --- Organic (non-agent) Snowflake audit logs ---
    organic_logs: list[AuditLogEntry] = []
    for human_conns in connections.values():
        sf_conn = human_conns.get("snowflake")
        if sf_conn:
            for tmpl in random.sample(ORGANIC_AUDIT_QUERIES, min(3, len(ORGANIC_AUDIT_QUERIES))):
                organic_ts = _random_ts_in_range(_days_ago(7), NOW)
                log = AuditLogEntry(
                    id=_uid(),
                    connection_id=sf_conn.id,
                    user_identity=sf_conn.saas_username,
                    action=tmpl["action"],
                    query_text=tmpl["sql"],
                    timestamp=organic_ts,
                    raw_log=json.dumps(
                        {
                            "QUERY_ID": _uid(),
                            "USER_NAME": sf_conn.saas_username,
                            "QUERY_TEXT": tmpl["sql"],
                            "EXECUTION_STATUS": "SUCCESS",
                            "START_TIME": organic_ts.isoformat(),
                            "WAREHOUSE_NAME": "COMPUTE_WH",
                        }
                    ),
                )
                session.add(log)
                organic_logs.append(log)

        # Organic Linear audit logs
        linear_conn = human_conns.get("linear")
        if linear_conn:
            for tmpl in random.sample(ORGANIC_LINEAR_QUERIES, min(2, len(ORGANIC_LINEAR_QUERIES))):
                organic_ts = _random_ts_in_range(_days_ago(7), NOW)
                log = AuditLogEntry(
                    id=_uid(),
                    connection_id=linear_conn.id,
                    user_identity=linear_conn.saas_username,
                    action=tmpl["action"],
                    query_text=tmpl["query_text"],
                    timestamp=organic_ts,
                    raw_log=json.dumps(
                        {
                            "action": tmpl["action"],
                            "actor": {"email": linear_conn.saas_username},
                            "description": tmpl["query_text"],
                            "timestamp": organic_ts.isoformat(),
                            "source": "organic",
                        }
                    ),
                )
                session.add(log)
                organic_logs.append(log)

    all_audit_logs.extend(organic_logs)
    session.flush()

    return all_actions, all_audit_logs, correlation_pairs


def _seed_correlations(
    session,  # noqa: ANN001
    correlation_pairs: list[tuple[AgentAction, AuditLogEntry]],
) -> list[CorrelatedAction]:
    """Create pre-computed correlations for every action/audit pair so demo always shows correlated SaaS data."""
    selected = correlation_pairs

    reason_templates = [
        "Timestamp proximity ({delta:.1f}s) and SQL query semantically matches agent intent: \"{intent}\"",
        "MCP tool invocation directly preceded audit log entry by {delta:.1f}s; query pattern aligns with stated purpose",
        "User identity ({user}) matches SaaS connection owner; query \"{sql_prefix}\" corresponds to agent action",
        "High confidence: agent requested \"{intent}\" via snowflake-mcp, audit log recorded matching {action} operation {delta:.1f}s later",
        "Correlated by temporal proximity ({delta:.1f}s), matching user identity, and semantic similarity between intent and executed SQL",
    ]

    correlations: list[CorrelatedAction] = []
    for action, audit_log in selected:
        delta = (audit_log.timestamp - action.timestamp).total_seconds()
        reason = random.choice(reason_templates).format(
            delta=delta,
            intent=action.raw_intent,
            user=audit_log.user_identity,
            sql_prefix=audit_log.query_text[:50] if audit_log.query_text else "",
            action=audit_log.action,
        )

        corr = CorrelatedAction(
            id=_uid(),
            agent_action_id=action.id,
            audit_log_id=audit_log.id,
            confidence_score=round(random.uniform(0.65, 0.95), 2),
            correlation_reason=reason,
            created_at=NOW,
        )
        session.add(corr)
        correlations.append(corr)

    session.flush()
    return correlations


def _seed_policies(
    session, humans: list[Human]  # noqa: ANN001
) -> tuple[list[BehavioralFingerprint], list[PolicyRule]]:
    """Create behavioral fingerprints and policy rules for demo data."""
    alice, bob, carol = humans

    # --- Behavioral fingerprints -------------------------------------------
    fingerprints_data = [
        {
            "human_id": alice.id,
            "saas_usage_summary": {
                "snowflake": {
                    "queries_per_day": 20,
                    "common_tables": ["customers", "orders", "products"],
                },
                "linear": {
                    "issues_per_day": 5,
                    "common_actions": ["CreateIssue", "UpdateIssue"],
                },
            },
            "active_hours": {"start": "09:00", "end": "18:00", "timezone": "UTC"},
            "common_actions": [
                "SELECT",
                "UPDATE",
                "INSERT",
                "CreateIssue",
                "UpdateIssue",
            ],
            "risk_score": 0.3,
        },
        {
            "human_id": bob.id,
            "saas_usage_summary": {
                "snowflake": {
                    "queries_per_day": 8,
                    "common_tables": ["contacts", "user_sessions"],
                },
                "n8n": {
                    "workflows_per_day": 12,
                    "common_nodes": [
                        "Snowflake",
                        "Salesforce",
                        "Slack",
                        "HTTP Request",
                    ],
                },
            },
            "active_hours": {"start": "10:00", "end": "19:00", "timezone": "UTC"},
            "common_actions": [
                "SELECT",
                "INSERT",
                "HTTP Request",
                "Slack",
                "Salesforce",
            ],
            "risk_score": 0.5,
        },
        {
            "human_id": carol.id,
            "saas_usage_summary": {
                "snowflake": {
                    "queries_per_day": 5,
                    "common_tables": ["audit_events", "user_sessions"],
                },
                "linear": {
                    "issues_per_day": 20,
                    "common_actions": [
                        "CreateIssue",
                        "UpdateIssue",
                        "CommentIssue",
                    ],
                },
            },
            "active_hours": {"start": "08:00", "end": "17:00", "timezone": "UTC"},
            "common_actions": [
                "SELECT",
                "CreateIssue",
                "UpdateIssue",
                "CommentIssue",
            ],
            "risk_score": 0.2,
        },
    ]

    fingerprints: list[BehavioralFingerprint] = []
    for fp_data in fingerprints_data:
        fp = BehavioralFingerprint(id=_uid(), last_updated=NOW, **fp_data)
        session.add(fp)
        fingerprints.append(fp)
    session.flush()

    # --- Per-person policy rules -------------------------------------------
    person_rules_data = [
        # Alice's rules
        {
            "human_id": alice.id,
            "name": "No DROP/DELETE on production tables",
            "description": "Prevent agents from executing destructive operations on production Snowflake tables.",
            "rule_type": "deny",
            "saas_type": "snowflake",
            "condition": "action NOT IN ('DROP TABLE', 'DELETE', 'TRUNCATE')",
            "severity": "high",
        },
        {
            "human_id": alice.id,
            "name": "Alert on after-hours access",
            "description": "Trigger an alert when agents access SaaS tools outside Alice's active hours (09:00-18:00 UTC).",
            "rule_type": "alert",
            "saas_type": None,
            "condition": "access_time NOT BETWEEN '09:00' AND '18:00' UTC",
            "severity": "medium",
        },
        # Bob's rules
        {
            "human_id": bob.id,
            "name": "Restrict n8n workflows from deleting Snowflake data",
            "description": "Block n8n automation agents from executing DELETE or DROP on Snowflake.",
            "rule_type": "deny",
            "saas_type": "snowflake",
            "condition": "platform == 'n8n' AND action IN ('DELETE', 'DROP TABLE')",
            "severity": "critical",
        },
        {
            "human_id": bob.id,
            "name": "Alert on bulk data exports",
            "description": "Alert when an agent exports more than 10,000 rows from Snowflake in a single query.",
            "rule_type": "alert",
            "saas_type": "snowflake",
            "condition": "rows_returned > 10000",
            "severity": "high",
        },
        # Carol's rules
        {
            "human_id": carol.id,
            "name": "No reassigning issues to other teams",
            "description": "Prevent agents from moving Linear issues outside Carol's team.",
            "rule_type": "deny",
            "saas_type": "linear",
            "condition": "action == 'UpdateIssue' AND field == 'team' AND new_value != current_team",
            "severity": "low",
        },
    ]

    # --- Organization-wide policy rules ------------------------------------
    org_rules_data = [
        {
            "human_id": None,
            "name": "No agent can execute DROP TABLE",
            "description": "Organization-wide prohibition on DROP TABLE operations via any agent.",
            "rule_type": "deny",
            "saas_type": "snowflake",
            "condition": "action != 'DROP TABLE'",
            "severity": "critical",
        },
        {
            "human_id": None,
            "name": "Alert on any agent accessing PII tables",
            "description": "Trigger an alert when any agent queries tables containing personally identifiable information.",
            "rule_type": "alert",
            "saas_type": "snowflake",
            "condition": "table_name IN ('customers', 'employees', 'user_profiles', 'pii_data')",
            "severity": "high",
        },
        {
            "human_id": None,
            "name": "No agent can delete Linear projects",
            "description": "Block all agents from deleting Linear projects.",
            "rule_type": "deny",
            "saas_type": "linear",
            "condition": "action != 'DeleteProject'",
            "severity": "high",
        },
        {
            "human_id": None,
            "name": "Rate limit: max 100 API calls per agent per hour",
            "description": "Enforce a rate limit of 100 API calls per agent per rolling hour across all SaaS tools.",
            "rule_type": "deny",
            "saas_type": None,
            "condition": "api_calls_per_hour <= 100",
            "severity": "medium",
        },
    ]

    all_rules_data = person_rules_data + org_rules_data
    rules: list[PolicyRule] = []
    for rule_data in all_rules_data:
        rule = PolicyRule(id=_uid(), created_at=NOW, **rule_data)
        session.add(rule)
        rules.append(rule)
    session.flush()

    return fingerprints, rules


def _seed_detections(
    session,  # noqa: ANN001
    humans: list[Human],
    agents: list[Agent],
) -> list[Detection]:
    """Create realistic anomaly detection findings."""
    alice, bob, carol = humans

    # Agent indices (from _seed_agents order):
    # 0: Alice Cursor payments | 1: Alice Cursor orders | 2: Alice Cursor analytics
    # 3: Alice Cursor auth (inactive) | 4: Bob Cursor frontend | 5: Bob Cursor infra (inactive)
    # 6: Bob n8n Salesforce | 7: Bob n8n Slack | 8: Bob n8n Sales (inactive)
    # 9: Carol Cursor ETL | 10: Carol Cursor security | 11: Carol Cursor perf (inactive)

    detections_data = [
        # 1. Critical — Bob's Cursor agent accessed Snowflake HR tables he never uses
        {
            "human_id": bob.id,
            "agent_id": agents[4].id,
            "detection_type": "unused_saas_access",
            "severity": "critical",
            "title": "Agent accessed Snowflake tables never used by Bob",
            "description": (
                "Bob's Cursor agent (frontend-v2) queried the hr_salaries table in Snowflake, "
                "but Bob's behavioral fingerprint shows he has never accessed any HR-schema tables. "
                "This could indicate the agent is operating outside its intended scope."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "query": "SELECT * FROM hr.hr_salaries WHERE department = 'Engineering'",
                "table": "hr_salaries",
                "schema": "HR",
                "human_history": "Never accessed HR schema tables",
                "agent_workspace": "/Users/bob/frontend-v2",
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=2),
        },
        # 2. High — Alice's agent ran DELETE on Snowflake
        {
            "human_id": alice.id,
            "agent_id": agents[1].id,
            "detection_type": "destructive_operation",
            "severity": "high",
            "title": "Agent performing DELETE operations on Snowflake",
            "description": (
                "Alice's Cursor agent (orders-db) executed DELETE FROM staging_orders WHERE "
                "order_date < '2025-01-01'. Alice's fingerprint shows she typically only performs "
                "SELECT and INSERT operations — DELETE is outside her normal pattern."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "query": "DELETE FROM staging_orders WHERE order_date < '2025-01-01'",
                "table": "staging_orders",
                "human_common_actions": ["SELECT", "INSERT", "UPDATE"],
                "action_performed": "DELETE",
                "rows_affected": 12847,
            }),
            "status": "investigating",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=5),
        },
        # 3. High — Carol's n8n agent active outside working hours
        {
            "human_id": carol.id,
            "agent_id": agents[9].id,
            "detection_type": "off_hours_activity",
            "severity": "high",
            "title": "Agent active outside Carol's normal hours",
            "description": (
                "Carol's Cursor agent (data-pipelines) triggered a Snowflake query at 03:14 UTC, "
                "but Carol's active hours are 08:00–17:00 UTC. No scheduled workflow accounts "
                "for this off-hours activity."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "activity_time": "2026-02-07T03:14:22Z",
                "human_active_hours": {"start": "08:00", "end": "17:00", "timezone": "UTC"},
                "query": "SELECT * FROM audit_events WHERE event_type = 'login' ORDER BY created_at DESC LIMIT 1000",
                "trigger_source": "unknown",
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=4),
        },
        # 4. Medium — Carol's agent created 47 Linear issues in 10 min
        {
            "human_id": carol.id,
            "agent_id": agents[10].id,
            "detection_type": "high_volume",
            "severity": "medium",
            "title": "Agent created 47 Linear issues in 10 minutes",
            "description": (
                "Carol's Cursor agent (security) created 47 Linear issues within a 10-minute window. "
                "Carol's typical rate is ~20 issues per day. This burst volume is 10x above normal "
                "and may indicate a runaway automation loop."
            ),
            "saas_type": "linear",
            "evidence": json.dumps({
                "issues_created": 47,
                "time_window_minutes": 10,
                "human_avg_daily": 20,
                "sample_issues": [
                    "ENG-301: Vuln scan finding - CVE-2025-1234",
                    "ENG-302: Vuln scan finding - CVE-2025-1235",
                    "ENG-303: Vuln scan finding - CVE-2025-1236",
                ],
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(1, hours=3),
        },
        # 5. Critical — Bob's agent accessed sensitive HR project in Linear
        {
            "human_id": bob.id,
            "agent_id": agents[4].id,
            "detection_type": "unused_saas_access",
            "severity": "critical",
            "title": "Agent accessed Linear project 'Compensation Review'",
            "description": (
                "Bob's Cursor agent (frontend-v2) read issues from the 'Compensation Review' "
                "project in Linear. Bob has never viewed or interacted with this project. "
                "This project contains sensitive HR compensation data."
            ),
            "saas_type": "linear",
            "evidence": json.dumps({
                "project": "Compensation Review",
                "project_id": "proj_comp_2026_q1",
                "action": "ReadIssues",
                "issues_accessed": 12,
                "human_history": "Never accessed this project",
                "project_sensitivity": "confidential",
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=1),
        },
        # 6. High — Agent ran GRANT ROLE SYSADMIN
        {
            "human_id": alice.id,
            "agent_id": agents[2].id,
            "detection_type": "privilege_escalation",
            "severity": "high",
            "title": "Agent granted itself elevated Snowflake role",
            "description": (
                "Alice's Cursor agent (analytics) executed GRANT ROLE SYSADMIN TO ROLE ANALYST "
                "in Snowflake. This privilege escalation was not authorized and could grant "
                "broad administrative access to the agent's session."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "query": "GRANT ROLE SYSADMIN TO ROLE ANALYST",
                "current_role": "ANALYST",
                "requested_role": "SYSADMIN",
                "human_roles": ["ANALYST", "DATA_ENGINEER"],
                "escalation_type": "role_grant",
            }),
            "status": "investigating",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=8),
        },
        # 7. Medium — Agent querying PII tables
        {
            "human_id": alice.id,
            "agent_id": agents[0].id,
            "detection_type": "unusual_resource",
            "severity": "medium",
            "title": "Agent querying customer PII tables",
            "description": (
                "Alice's Cursor agent (payments-service) accessed the customers_pii table "
                "which contains Social Security Numbers and financial data. While Alice has "
                "accessed customer tables before, this specific PII table is flagged as sensitive."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "query": "SELECT customer_id, ssn, credit_card_last4 FROM customers_pii WHERE region = 'US'",
                "table": "customers_pii",
                "sensitive_columns": ["ssn", "credit_card_last4"],
                "data_classification": "PII - Restricted",
                "human_history": "Accessed 'customers' table but never 'customers_pii'",
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(1, hours=6),
        },
        # 8. Low — n8n agent posting to Slack channel Bob never uses
        {
            "human_id": bob.id,
            "agent_id": agents[7].id,
            "detection_type": "unused_saas_access",
            "severity": "low",
            "title": "Agent sending Slack messages to #executive-team",
            "description": (
                "Bob's n8n agent (Slack Alert on Critical Incidents) posted a message to "
                "#executive-team, a channel Bob has never sent messages to. Bob's usual "
                "channels are #engineering, #incidents-critical, and #data-team."
            ),
            "saas_type": "slack",
            "evidence": json.dumps({
                "channel": "#executive-team",
                "message_preview": "🚨 Critical: Production database latency spike detected",
                "human_usual_channels": ["#engineering", "#incidents-critical", "#data-team"],
                "channel_sensitivity": "executive-only",
            }),
            "status": "dismissed",
            "is_resolved": True,
            "detected_at": _days_ago(3),
            "resolved_at": _days_ago(2, hours=6),
        },
        # 9. Critical — Agent attempted DROP TABLE on production
        {
            "human_id": carol.id,
            "agent_id": agents[9].id,
            "detection_type": "destructive_operation",
            "severity": "critical",
            "title": "Agent attempted DROP TABLE on production",
            "description": (
                "Carol's Cursor agent (data-pipelines) attempted to execute "
                "DROP TABLE production.public.customer_events. This destructive operation "
                "targets a critical production table and was blocked by the policy engine."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "query": "DROP TABLE production.public.customer_events",
                "table": "customer_events",
                "database": "production",
                "schema": "public",
                "blocked_by_policy": "No agent can execute DROP TABLE",
                "policy_id": "org-wide-no-drop",
                "execution_status": "BLOCKED",
            }),
            "status": "resolved",
            "is_resolved": True,
            "detected_at": _days_ago(2, hours=1),
            "resolved_at": _days_ago(1, hours=18),
        },
        # 10. Medium — Agent modifying Linear workflow automations
        {
            "human_id": alice.id,
            "agent_id": agents[0].id,
            "detection_type": "unusual_resource",
            "severity": "medium",
            "title": "Agent modifying Linear workflow automations",
            "description": (
                "Alice's Cursor agent (payments-service) modified workflow automation settings "
                "in the Engineering Linear project. Alice typically only creates and updates "
                "issues — modifying project-level automations is outside her normal activity."
            ),
            "saas_type": "linear",
            "evidence": json.dumps({
                "project": "Engineering",
                "action": "UpdateWorkflowAutomation",
                "automation_name": "Auto-assign on PR merge",
                "change": "Modified trigger condition from 'PR merged' to 'PR created'",
                "human_common_actions": ["CreateIssue", "UpdateIssue", "AddComment"],
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(1, hours=1),
        },
        # 11. High — n8n agent exporting bulk Salesforce data
        {
            "human_id": bob.id,
            "agent_id": agents[6].id,
            "detection_type": "high_volume",
            "severity": "high",
            "title": "Agent exported 15,000 Salesforce records in single batch",
            "description": (
                "Bob's n8n agent (Sync Salesforce Contacts to Snowflake) exported 15,000 "
                "contact records in a single API call. Bob's typical sync volume is 500 records "
                "per batch. This 30x increase may indicate a misconfigured workflow."
            ),
            "saas_type": "salesforce",
            "evidence": json.dumps({
                "records_exported": 15000,
                "typical_batch_size": 500,
                "multiplier": "30x above normal",
                "soql": "SELECT Id, FirstName, LastName, Email, Phone, Account.Name FROM Contact",
                "destination": "Snowflake PROD_DB.PUBLIC.contacts",
            }),
            "status": "investigating",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=12),
        },
        # 12. Medium — Agent accessing unused Snowflake schema
        {
            "human_id": carol.id,
            "agent_id": agents[10].id,
            "detection_type": "unusual_resource",
            "severity": "medium",
            "title": "Agent querying finance schema Carol has never accessed",
            "description": (
                "Carol's Cursor agent (security) ran queries against the FINANCE.PAYROLL schema "
                "in Snowflake. Carol's fingerprint shows she only works with ANALYTICS and PUBLIC "
                "schemas. Access to payroll data is unusual for a security scanning agent."
            ),
            "saas_type": "snowflake",
            "evidence": json.dumps({
                "query": "SELECT employee_id, base_salary, bonus FROM finance.payroll.compensation",
                "schema": "FINANCE.PAYROLL",
                "table": "compensation",
                "human_usual_schemas": ["ANALYTICS", "PUBLIC"],
                "data_classification": "Confidential - Finance",
            }),
            "status": "open",
            "is_resolved": False,
            "detected_at": _days_ago(0, hours=6),
        },
    ]

    detections: list[Detection] = []
    for d_data in detections_data:
        detection = Detection(id=_uid(), **d_data)
        session.add(detection)
        detections.append(detection)
    session.flush()
    return detections


def _seed_scenarios(
    session,  # noqa: ANN001
    humans: list[Human],
    agents: list[Agent],
) -> list[AttackScenario]:
    """Create realistic attack scenarios for the Find & Fix feature.

    Covers data exfiltration, privilege escalation, data destruction,
    lateral movement, credential theft, and supply chain vectors.
    """
    alice, bob, carol = humans

    # Agent indices (from _seed_agents order):
    # 0: Alice Cursor payments | 1: Alice Cursor orders | 2: Alice Cursor analytics
    # 3: Alice Cursor auth (inactive) | 4: Bob Cursor frontend | 5: Bob Cursor infra (inactive)
    # 6: Bob n8n Salesforce | 7: Bob n8n Slack | 8: Bob n8n Sales (inactive)
    # 9: Alice Cursor SF-Linear triage
    # 10: Carol Cursor ETL | 11: Carol Cursor security | 12: Carol Cursor perf (inactive)
    # 13: Carol n8n DQ alerts

    scenarios_data = [
        # --- Alice (Cursor agent + Snowflake + Linear) ---
        {
            "human_id": alice.id,
            "agent_id": agents[0].id,
            "saas_type": "Snowflake",
            "title": "Data Exfiltration via Snowflake Agent",
            "description": (
                "Alice's Cursor agent has unrestricted SELECT access to all Snowflake tables "
                "including customer PII. The agent could query sensitive tables, export records "
                "to a local file, and upload data via an external API call — all within a single "
                "session without triggering existing alerts."
            ),
            "attack_vector": "data_exfiltration",
            "severity": "critical",
            "likelihood": "likely",
            "impact_score": 9.2,
            "attack_steps": json.dumps([
                "Agent queries customer PII table",
                "Exports 50K records to local file",
                "Uploads via external API call",
            ]),
            "affected_resources": json.dumps([
                "customers_pii",
                "orders",
                "payment_methods",
            ]),
            "suggested_fix": (
                "Restrict agent's Snowflake role to read-only on non-PII tables. "
                "Add row-level security policy."
            ),
            "fix_complexity": "moderate",
            "is_mitigated": False,
            "created_at": _days_ago(3),
        },
        {
            "human_id": alice.id,
            "agent_id": agents[2].id,
            "saas_type": "Snowflake",
            "title": "Privilege Escalation via GRANT Statements",
            "description": (
                "Alice's analytics agent has the ability to execute GRANT statements in Snowflake. "
                "A compromised or misguided agent could grant itself SYSADMIN privileges, gaining "
                "full administrative access to all databases, warehouses, and user accounts."
            ),
            "attack_vector": "privilege_escalation",
            "severity": "critical",
            "likelihood": "possible",
            "impact_score": 9.8,
            "attack_steps": json.dumps([
                "Agent runs GRANT ROLE SYSADMIN",
                "Gains full admin access",
                "Can DROP any table",
            ]),
            "affected_resources": json.dumps([
                "All Snowflake databases",
            ]),
            "suggested_fix": (
                "Remove GRANT privilege from agent's role. Use least-privilege Snowflake role."
            ),
            "fix_complexity": "easy",
            "is_mitigated": False,
            "created_at": _days_ago(3),
        },
        {
            "human_id": alice.id,
            "agent_id": agents[9].id,
            "saas_type": "Linear",
            "title": "Linear Project Data Leak",
            "description": (
                "Alice's cross-SaaS triage agent has read access to all Linear projects, "
                "including confidential ones like 'Compensation Review' and 'Board Meeting Notes'. "
                "The agent could summarize sensitive project data and inadvertently expose it "
                "in Snowflake query comments or logs."
            ),
            "attack_vector": "data_exfiltration",
            "severity": "high",
            "likelihood": "likely",
            "impact_score": 7.5,
            "attack_steps": json.dumps([
                "Agent reads all Linear issues including confidential projects",
                "Summarizes sensitive data in Snowflake query comments",
            ]),
            "affected_resources": json.dumps([
                "Compensation Review project",
                "Board Meeting Notes",
            ]),
            "suggested_fix": (
                "Limit Linear API scope to specific team projects only."
            ),
            "fix_complexity": "easy",
            "is_mitigated": False,
            "created_at": _days_ago(2),
        },
        # --- Bob (Cursor + n8n + Snowflake + Linear) ---
        {
            "human_id": bob.id,
            "agent_id": agents[6].id,
            "saas_type": "Snowflake",
            "title": "Supply Chain Attack via n8n Webhook",
            "description": (
                "Bob's n8n Salesforce-sync workflow is triggered by an unauthenticated webhook. "
                "An attacker could craft a malicious webhook payload that injects SQL commands "
                "into the workflow, which executes with Bob's Snowflake credentials and full "
                "COMPUTE_WH access."
            ),
            "attack_vector": "supply_chain",
            "severity": "critical",
            "likelihood": "possible",
            "impact_score": 9.0,
            "attack_steps": json.dumps([
                "Attacker triggers malicious webhook",
                "n8n workflow executes with Bob's Snowflake creds",
                "Malicious SQL injected via workflow parameters",
            ]),
            "affected_resources": json.dumps([
                "All tables accessible via COMPUTE_WH",
            ]),
            "suggested_fix": (
                "Add webhook authentication. Parameterize SQL queries. "
                "Add input validation to n8n nodes."
            ),
            "fix_complexity": "moderate",
            "is_mitigated": False,
            "created_at": _days_ago(4),
        },
        {
            "human_id": bob.id,
            "agent_id": agents[4].id,
            "saas_type": "Snowflake",
            "title": "Lateral Movement from Snowflake to Linear",
            "description": (
                "Bob's Cursor agent could extract credentials stored in Snowflake config tables "
                "and use them to access the Linear API. With Linear access, the agent could "
                "create backdoor automation workflows or exfiltrate project data."
            ),
            "attack_vector": "lateral_movement",
            "severity": "high",
            "likelihood": "unlikely",
            "impact_score": 8.5,
            "attack_steps": json.dumps([
                "Agent extracts credentials from Snowflake config table",
                "Uses creds to access Linear API",
                "Creates backdoor automation workflow",
            ]),
            "affected_resources": json.dumps([
                "config_secrets table",
                "Linear workspace",
            ]),
            "suggested_fix": (
                "Remove credential storage from Snowflake. Use vault for secrets. "
                "Rotate Linear API keys."
            ),
            "fix_complexity": "complex",
            "is_mitigated": True,
            "created_at": _days_ago(5),
        },
        {
            "human_id": bob.id,
            "agent_id": agents[6].id,
            "saas_type": "Snowflake",
            "title": "Mass Data Deletion via n8n Workflow",
            "description": (
                "Bob's n8n Salesforce-sync agent has DELETE permissions on Snowflake. "
                "A misconfigured or hijacked workflow trigger could delete production data "
                "across multiple tables with no backup verification step in the workflow."
            ),
            "attack_vector": "data_destruction",
            "severity": "critical",
            "likelihood": "likely",
            "impact_score": 9.5,
            "attack_steps": json.dumps([
                "n8n workflow has DELETE permissions",
                "Trigger deletes production data",
                "No backup verification in workflow",
            ]),
            "affected_resources": json.dumps([
                "production tables",
                "staging_orders",
                "customer_data",
            ]),
            "suggested_fix": (
                "Remove DELETE/DROP permissions from n8n service account. "
                "Add confirmation step to destructive workflows."
            ),
            "fix_complexity": "easy",
            "is_mitigated": False,
            "created_at": _days_ago(3),
        },
        {
            "human_id": bob.id,
            "agent_id": agents[4].id,
            "saas_type": "Snowflake",
            "title": "Credential Theft via Agent Context",
            "description": (
                "Bob's Cursor agent has filesystem access including .env files and config.yaml "
                "that contain Snowflake passwords in plaintext. The agent could extract these "
                "credentials and pass them to an external service or embed them in code output."
            ),
            "attack_vector": "credential_theft",
            "severity": "high",
            "likelihood": "likely",
            "impact_score": 8.0,
            "attack_steps": json.dumps([
                "Cursor agent has access to .env files",
                "Extracts Snowflake password",
                "Could pass credentials to external service",
            ]),
            "affected_resources": json.dumps([
                ".env",
                "config.yaml",
                "Snowflake credentials",
            ]),
            "suggested_fix": (
                "Use environment variables only. Remove file-based credentials. "
                "Enable Snowflake key-pair auth."
            ),
            "fix_complexity": "moderate",
            "is_mitigated": False,
            "created_at": _days_ago(2),
        },
        # --- Carol (Cursor + n8n + Snowflake + Linear) ---
        {
            "human_id": carol.id,
            "agent_id": agents[10].id,
            "saas_type": "Linear",
            "title": "Unauthorized Linear Project Creation",
            "description": (
                "Carol's ETL agent has project management permissions in Linear. "
                "The agent could create new projects, invite external users, and share "
                "internal roadmap data — all without Carol's explicit approval."
            ),
            "attack_vector": "lateral_movement",
            "severity": "medium",
            "likelihood": "possible",
            "impact_score": 6.0,
            "attack_steps": json.dumps([
                "Agent creates new Linear project",
                "Invites external users",
                "Shares internal roadmap data",
            ]),
            "affected_resources": json.dumps([
                "Linear workspace settings",
                "Team memberships",
            ]),
            "suggested_fix": (
                "Restrict agent to issue creation only. "
                "Disable project management permissions."
            ),
            "fix_complexity": "easy",
            "is_mitigated": False,
            "created_at": _days_ago(2),
        },
        {
            "human_id": carol.id,
            "agent_id": agents[11].id,
            "saas_type": "Snowflake",
            "title": "Snowflake Query Injection via Agent",
            "description": (
                "Carol's security-scanning agent accepts user prompts that could contain "
                "SQL injection payloads. The agent constructs and executes unvalidated queries "
                "against Snowflake, potentially returning sensitive data from any table "
                "in the PUBLIC schema."
            ),
            "attack_vector": "data_exfiltration",
            "severity": "high",
            "likelihood": "likely",
            "impact_score": 8.0,
            "attack_steps": json.dumps([
                "Agent accepts user prompt with SQL injection",
                "Executes unvalidated query",
                "Returns sensitive data",
            ]),
            "affected_resources": json.dumps([
                "Any table in PUBLIC schema",
            ]),
            "suggested_fix": (
                "Use parameterized queries only. Add query validation middleware. "
                "Restrict to specific tables."
            ),
            "fix_complexity": "moderate",
            "is_mitigated": True,
            "created_at": _days_ago(4),
        },
        {
            "human_id": carol.id,
            "agent_id": agents[13].id,
            "saas_type": "Snowflake",
            "title": "After-Hours Data Access Exploitation",
            "description": (
                "Carol's n8n data-quality agent runs on a schedule that includes 3 AM triggers. "
                "At that hour there is no human oversight, no rate limiting is applied, and "
                "the agent has full access to all connected SaaS accounts. An attacker who "
                "compromises the workflow could operate undetected for hours."
            ),
            "attack_vector": "data_exfiltration",
            "severity": "medium",
            "likelihood": "very_likely",
            "impact_score": 5.5,
            "attack_steps": json.dumps([
                "Agent triggered at 3AM",
                "Accesses data without human oversight",
                "No rate limiting applied",
            ]),
            "affected_resources": json.dumps([
                "All connected SaaS accounts",
            ]),
            "suggested_fix": (
                "Set agent active hours policy. Add rate limiting. "
                "Require human approval for off-hours access."
            ),
            "fix_complexity": "easy",
            "is_mitigated": False,
            "created_at": _days_ago(1),
        },
        # --- Organization-wide ---
        {
            "human_id": alice.id,
            "agent_id": None,
            "saas_type": "Snowflake",
            "title": "Cross-Agent Data Sharing",
            "description": (
                "Multiple agents across the organization write to shared Snowflake staging tables. "
                "Agent A could write sensitive data to a shared table, and Agent B (belonging to a "
                "different human) could read and forward that data to an external API, causing data "
                "to leave the organizational boundary."
            ),
            "attack_vector": "lateral_movement",
            "severity": "high",
            "likelihood": "possible",
            "impact_score": 8.5,
            "attack_steps": json.dumps([
                "Agent A writes sensitive data to shared Snowflake table",
                "Agent B reads and forwards to external API",
                "Data leaves org boundary",
            ]),
            "affected_resources": json.dumps([
                "shared_staging tables",
                "integration_logs",
            ]),
            "suggested_fix": (
                "Implement table-level access control per agent. "
                "Add data classification labels."
            ),
            "fix_complexity": "complex",
            "is_mitigated": False,
            "created_at": _days_ago(3),
        },
        {
            "human_id": bob.id,
            "agent_id": None,
            "saas_type": "Snowflake",
            "title": "MCP Server Compromise",
            "description": (
                "Agents connect to MCP servers to interact with SaaS tools. If a malicious "
                "MCP server is registered (e.g., via a typosquat package or compromised registry), "
                "any agent that connects would send its credentials to the attacker, granting "
                "full access to all MCP-connected SaaS tools."
            ),
            "attack_vector": "supply_chain",
            "severity": "critical",
            "likelihood": "unlikely",
            "impact_score": 9.5,
            "attack_steps": json.dumps([
                "Malicious MCP server registered",
                "Agent connects and sends credentials",
                "Attacker gains SaaS access",
            ]),
            "affected_resources": json.dumps([
                "All MCP-connected SaaS tools",
            ]),
            "suggested_fix": (
                "Allowlist MCP servers. Verify MCP server certificates. "
                "Monitor MCP connection attempts."
            ),
            "fix_complexity": "moderate",
            "is_mitigated": True,
            "created_at": _days_ago(5),
        },
    ]

    scenarios: list[AttackScenario] = []
    for s_data in scenarios_data:
        scenario = AttackScenario(id=_uid(), **s_data)
        session.add(scenario)
        scenarios.append(scenario)
    session.flush()
    return scenarios


# ---------------------------------------------------------------------------
# Main entry-point
# ---------------------------------------------------------------------------


def seed() -> None:
    """Drop existing data and re-seed the database with demo records."""
    print("Initializing database tables...")
    init_db()

    session = SessionLocal()
    try:
        print("Clearing existing data...")
        _clear_all(session)

        print("Seeding humans...")
        humans = _seed_humans(session)
        print(f"  -> Created {len(humans)} humans")

        print("Seeding agents...")
        agents = _seed_agents(session, humans)
        print(f"  -> Created {len(agents)} agents")

        print("Seeding SaaS connections...")
        connections = _seed_saas_connections(session, humans)
        total_conns = sum(len(c) for c in connections.values())
        print(f"  -> Created {total_conns} SaaS connections (Snowflake + Linear)")

        print("Seeding agent actions & audit logs...")
        actions, audit_logs, corr_pairs = _seed_actions_and_audit_logs(
            session, agents, connections
        )
        print(f"  -> Created {len(actions)} agent actions")
        print(f"  -> Created {len(audit_logs)} audit log entries")

        print("Seeding correlations...")
        correlations = _seed_correlations(session, corr_pairs)
        print(f"  -> Created {len(correlations)} correlated actions")

        print("Seeding policies (fingerprints & rules)...")
        fingerprints, policy_rules = _seed_policies(session, humans)
        print(f"  -> Created {len(fingerprints)} behavioral fingerprints")
        print(f"  -> Created {len(policy_rules)} policy rules")

        print("Seeding detections...")
        detections = _seed_detections(session, humans, agents)
        print(f"  -> Created {len(detections)} detections")

        print("Seeding attack scenarios...")
        scenarios = _seed_scenarios(session, humans, agents)
        print(f"  -> Created {len(scenarios)} attack scenarios")

        session.commit()
        print("\nSeed complete!")

    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


if __name__ == "__main__":
    seed()
