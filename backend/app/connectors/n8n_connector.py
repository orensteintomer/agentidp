from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from app.connectors.base import AuditLogRecord, BaseAuditLogConnector

# ---------------------------------------------------------------------------
# Deterministic mock data definitions
# ---------------------------------------------------------------------------

_MOCK_WORKFLOWS: list[dict[str, Any]] = [
    {
        "id": "wf-2001",
        "name": "Sync Salesforce Contacts to Snowflake",
        "active": True,
        "createdAt": "2025-06-15T08:00:00Z",
        "updatedAt": "2026-01-20T14:30:00Z",
        "tags": ["salesforce", "snowflake", "sync", "crm"],
    },
    {
        "id": "wf-2002",
        "name": "Slack Alert on Critical Incidents",
        "active": True,
        "createdAt": "2025-07-01T10:00:00Z",
        "updatedAt": "2026-02-01T09:15:00Z",
        "tags": ["slack", "alerting", "incident-response"],
    },
    {
        "id": "wf-2003",
        "name": "Weekly Sales Report via Gmail",
        "active": True,
        "createdAt": "2025-08-10T12:00:00Z",
        "updatedAt": "2026-01-28T16:45:00Z",
        "tags": ["gmail", "reporting", "sales"],
    },
    {
        "id": "wf-2004",
        "name": "Customer Onboarding Automation",
        "active": True,
        "createdAt": "2025-09-05T09:00:00Z",
        "updatedAt": "2026-02-03T11:00:00Z",
        "tags": ["onboarding", "automation", "webhook"],
    },
    {
        "id": "wf-2005",
        "name": "Data Quality Check Pipeline",
        "active": False,
        "createdAt": "2025-10-20T15:00:00Z",
        "updatedAt": "2025-12-01T10:00:00Z",
        "tags": ["data-quality", "pipeline", "validation"],
    },
]

# Each workflow ID maps to its execution trigger mode and the sequence of
# nodes that run during an execution.
_WORKFLOW_EXECUTION_PROFILES: dict[str, dict[str, Any]] = {
    "wf-2001": {
        "mode": "cron",
        "nodes": ["Cron Trigger", "Salesforce", "Set", "IF", "Snowflake"],
    },
    "wf-2002": {
        "mode": "webhook",
        "nodes": ["Webhook", "IF", "HTTP Request", "Slack"],
    },
    "wf-2003": {
        "mode": "cron",
        "nodes": ["Cron Trigger", "Snowflake", "Set", "Merge", "Gmail"],
    },
    "wf-2004": {
        "mode": "webhook",
        "nodes": ["Webhook", "HTTP Request", "Set", "Slack", "Gmail"],
    },
    "wf-2005": {
        "mode": "manual",
        "nodes": ["Manual Trigger", "Snowflake", "IF", "Set"],
    },
}


_NODE_PAYLOADS: dict[str, dict[str, Any]] = {
    # ── Triggers ──
    "Cron Trigger": {
        "input": {},
        "output": {"timestamp": "2026-02-01T06:00:00Z", "trigger": "cron", "schedule": "0 6 * * *"},
    },
    "Webhook": {
        "input": {"headers": {"content-type": "application/json"}, "method": "POST"},
        "output": {"body": {"event_type": "incident.triggered", "severity": "critical", "source": "PagerDuty"}},
    },
    "Manual Trigger": {
        "input": {},
        "output": {"triggered_by": "bob.martinez@acme.com", "timestamp": "2026-02-01T10:00:00Z"},
    },
    # ── SaaS nodes ──
    "Snowflake": {
        "input": {"operation": "executeQuery", "query": "SELECT id, name, email, company, last_modified FROM contacts WHERE sync_status = 'pending' LIMIT 500"},
        "output": {"rows_returned": 142, "execution_time_ms": 230, "warehouse": "COMPUTE_WH", "database": "PROD_DB", "schema": "PUBLIC"},
    },
    "Salesforce": {
        "input": {"operation": "getAll", "resource": "contact", "soql": "SELECT Id, FirstName, LastName, Email, Account.Name FROM Contact WHERE LastModifiedDate = TODAY"},
        "output": {"records_fetched": 87, "api_version": "v58.0", "total_api_calls": 1},
    },
    "Slack": {
        "input": {"channel": "#incidents-critical", "message": "🚨 *Critical Incident Detected*\nSource: PagerDuty\nSeverity: Critical\nTime: 2026-02-01T06:02:15Z\nDetails: Database connection pool exhausted on prod-db-03"},
        "output": {"ok": True, "channel": "C04ABCDEF", "ts": "1706770935.001200", "message_sent": True},
    },
    "Gmail": {
        "input": {"to": "sales-team@acme.com", "subject": "Weekly Sales Report - Feb 1, 2026", "body": "Hi team,\n\nPlease find this week's sales summary attached.\n\nTotal Revenue: $1,247,500\nNew Deals: 23\nWin Rate: 34%\nTop Region: EMEA ($412K)\n\nBest,\nn8n Automation"},
        "output": {"messageId": "msg-20260201-0001", "threadId": "thread-20260201-0001", "labelIds": ["SENT"]},
    },
    "HTTP Request": {
        "input": {"method": "GET", "url": "https://api.pagerduty.com/incidents?statuses[]=triggered&sort_by=created_at", "headers": {"Authorization": "Token token=***"}},
        "output": {"status_code": 200, "incidents_count": 3, "response_time_ms": 145},
    },
    # ── Transform nodes ──
    "Set": {
        "input": {"operation": "set", "fields": ["full_name", "company", "sync_date", "source_system"]},
        "output": {"items_processed": 87, "fields_set": 4, "mode": "manual_mapping"},
    },
    "IF": {
        "input": {"condition": "severity == 'critical' AND status == 'triggered'", "mode": "expression"},
        "output": {"true_branch": 3, "false_branch": 12, "evaluated_items": 15},
    },
    "Merge": {
        "input": {"mode": "mergeByKey", "join_key": "email", "left_source": "Salesforce", "right_source": "Snowflake"},
        "output": {"matched": 72, "left_only": 15, "right_only": 70, "total_output": 157},
    },
    "Spreadsheet": {
        "input": {"operation": "generateFromData", "format": "xlsx", "columns": ["Name", "Email", "Company", "Revenue", "Region"]},
        "output": {"rows": 142, "file_size_kb": 48, "filename": "sales_report_2026_02_01.xlsx"},
    },
    "Linear": {
        "input": {"operation": "createIssue", "team": "Engineering", "title": "Snowflake pipeline latency exceeded SLA", "priority": "High"},
        "output": {"issue_id": "ENG-247", "status": "Todo", "url": "https://linear.app/acme/issue/ENG-247"},
    },
}


def _build_node_run_data(
    nodes: list[str],
) -> dict[str, dict[str, Any]]:
    """Build realistic ``resultData.runData`` mapping for a list of nodes.

    Each node gets its specific payload from ``_NODE_PAYLOADS`` so the
    timeline shows what actually happened at each step.
    """
    run_data: dict[str, dict[str, Any]] = {}
    for idx, node in enumerate(nodes):
        payload = _NODE_PAYLOADS.get(node, {})
        run_data[node] = {
            "startTime": idx * 150,  # ms offset within execution
            "executionTime": 80 + idx * 20,
            "input": {"main": [[{"json": payload.get("input", {})}]]},
            "output": {"main": [[{"json": payload.get("output", {})}]]},
        }
    return run_data


def _build_mock_executions(
    workflow_id: str,
    limit: int,
) -> list[dict[str, Any]]:
    """Generate deterministic mock executions for a given workflow.

    Produces up to ``limit`` executions with consistent IDs and timestamps
    so that results are identical across calls.
    """
    profile = _WORKFLOW_EXECUTION_PROFILES.get(workflow_id)
    if profile is None:
        return []

    workflow_name_map = {wf["id"]: wf["name"] for wf in _MOCK_WORKFLOWS}
    workflow_name = workflow_name_map.get(workflow_id, "Unknown Workflow")

    # Deterministic base time: 2026-02-01 00:00 UTC
    base_time = datetime(2026, 2, 1, 0, 0, 0, tzinfo=timezone.utc)

    executions: list[dict[str, Any]] = []
    # Generate 3 deterministic executions per workflow (capped by limit)
    statuses = ["success", "success", "error"]
    for i in range(min(3, limit)):
        exec_id = f"exec-{workflow_id}-{i + 1:04d}"
        started_at = base_time + timedelta(hours=i * 6)
        duration = timedelta(seconds=5 + i * 3)
        stopped_at = started_at + duration

        status = statuses[i % len(statuses)]
        finished = status != "waiting"

        nodes = profile["nodes"]
        executions.append(
            {
                "id": exec_id,
                "workflowId": workflow_id,
                "finished": finished,
                "mode": profile["mode"],
                "startedAt": started_at.isoformat(),
                "stoppedAt": stopped_at.isoformat(),
                "status": status,
                "data": {
                    "executionData": {
                        "nodeExecutionOrder": list(nodes),
                    },
                    "resultData": {
                        "runData": _build_node_run_data(nodes),
                    },
                },
                # Extra context for backward-compat log generation
                "_workflowName": workflow_name,
            },
        )

    return executions


class N8nStubConnector(BaseAuditLogConnector):
    """Mock connector for the n8n workflow automation REST API.

    Simulates n8n's REST API (``/api/v1/workflows``, ``/api/v1/executions``)
    with deterministic mock data. In production this would issue real HTTP
    requests authenticated via the ``X-N8N-API-KEY`` header.

    Backward-compatible: the original ``fetch_logs`` / ``_parse_log`` interface
    is preserved alongside the new ``fetch_workflows`` / ``fetch_executions``
    methods.
    """

    def __init__(self) -> None:
        self._connected: bool = False
        self._instance_url: str | None = None
        self._api_key: str | None = None

    @property
    def saas_type(self) -> str:
        return "n8n"

    # ------------------------------------------------------------------
    # Connection lifecycle
    # ------------------------------------------------------------------

    def connect(self, credentials: dict[str, str]) -> None:
        """Store n8n instance URL and API key, then mark as connected.

        Expected credential keys:
            - ``instance_url``: Base URL of the n8n instance.
            - ``api_key``: API key for authentication.

        In production this would validate the API key by calling
        ``GET /api/v1/workflows?limit=1``.
        """
        self._instance_url = credentials.get("instance_url")
        self._api_key = credentials.get("api_key")
        self._connected = True

    def disconnect(self) -> None:
        """Simulate closing the n8n API session."""
        self._connected = False

    # ------------------------------------------------------------------
    # New n8n-specific API methods
    # ------------------------------------------------------------------

    def _ensure_connected(self) -> None:
        """Raise if the connector has not been connected yet."""
        if not self._connected:
            raise RuntimeError("Connector is not connected. Call connect() first.")

    def fetch_workflows(self) -> list[dict[str, Any]]:
        """Return all workflows from the n8n instance.

        Each dict contains: ``id``, ``name``, ``active``, ``createdAt``,
        ``updatedAt``, and ``tags``.

        Raises:
            RuntimeError: If the connector is not connected.
        """
        self._ensure_connected()
        # Return copies so callers cannot mutate the module-level data.
        return [dict(wf) for wf in _MOCK_WORKFLOWS]

    def fetch_executions(
        self,
        workflow_id: str,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """Return executions for a specific workflow.

        Each dict contains: ``id``, ``workflowId``, ``finished``, ``mode``,
        ``startedAt``, ``stoppedAt``, ``status``, and ``data`` with the
        node execution order and simplified run data.

        Args:
            workflow_id: The workflow ID to fetch executions for.
            limit: Maximum number of executions to return.

        Raises:
            RuntimeError: If the connector is not connected.
        """
        self._ensure_connected()
        return _build_mock_executions(workflow_id, limit)

    # ------------------------------------------------------------------
    # Legacy audit-log interface (backward compatible)
    # ------------------------------------------------------------------

    def fetch_logs(
        self,
        username: str,
        start_time: datetime,
        end_time: datetime,
    ) -> list[AuditLogRecord]:
        """Return mock audit log records representing n8n workflow executions.

        This is the legacy interface kept for backward compatibility. It
        delegates to ``fetch_workflows`` / ``fetch_executions`` internally and
        converts the results to ``AuditLogRecord`` entries.

        Raises:
            RuntimeError: If the connector is not connected.
        """
        self._ensure_connected()

        span = end_time - start_time
        mock_executions = self._build_legacy_mock_executions(
            username, start_time, span
        )
        return [self._parse_log(entry) for entry in mock_executions]

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _build_legacy_mock_executions(
        username: str,
        start_time: datetime,
        span: timedelta,
    ) -> list[dict[str, str]]:
        """Build legacy-format mock execution records.

        These feed into ``_parse_log`` for the old ``fetch_logs`` path.
        """
        return [
            {
                "execution_id": "exec-legacy-0001",
                "workflow_id": "wf-2002",
                "workflow_name": "Slack Alert on Critical Incidents",
                "started_at": (start_time + span * 0.1).isoformat(),
                "finished_at": (
                    start_time + span * 0.1 + timedelta(seconds=3)
                ).isoformat(),
                "status": "success",
                "mode": "webhook",
                "triggered_by": username,
            },
            {
                "execution_id": "exec-legacy-0002",
                "workflow_id": "wf-2001",
                "workflow_name": "Sync Salesforce Contacts to Snowflake",
                "started_at": (start_time + span * 0.3).isoformat(),
                "finished_at": (
                    start_time + span * 0.3 + timedelta(seconds=12)
                ).isoformat(),
                "status": "success",
                "mode": "cron",
                "triggered_by": username,
            },
            {
                "execution_id": "exec-legacy-0003",
                "workflow_id": "wf-2003",
                "workflow_name": "Weekly Sales Report via Gmail",
                "started_at": (start_time + span * 0.5).isoformat(),
                "finished_at": (
                    start_time + span * 0.5 + timedelta(seconds=45)
                ).isoformat(),
                "status": "error",
                "mode": "cron",
                "triggered_by": username,
            },
            {
                "execution_id": "exec-legacy-0004",
                "workflow_id": "wf-2002",
                "workflow_name": "Slack Alert on Critical Incidents",
                "started_at": (start_time + span * 0.7).isoformat(),
                "finished_at": (
                    start_time + span * 0.7 + timedelta(seconds=2)
                ).isoformat(),
                "status": "success",
                "mode": "webhook",
                "triggered_by": username,
            },
            {
                "execution_id": "exec-legacy-0005",
                "workflow_id": "wf-2004",
                "workflow_name": "Customer Onboarding Automation",
                "started_at": (start_time + span * 0.9).isoformat(),
                "finished_at": (
                    start_time + span * 0.9 + timedelta(seconds=8)
                ).isoformat(),
                "status": "success",
                "mode": "webhook",
                "triggered_by": username,
            },
        ]

    @staticmethod
    def _parse_log(raw: dict[str, str]) -> AuditLogRecord:
        """Convert a mock n8n execution record to an AuditLogRecord.

        Mapping:
            user_identity  <-  triggered_by
            action         <-  workflow_name (the workflow that was executed)
            query_text     <-  human-readable summary of the execution
            timestamp      <-  started_at
            raw_log        <-  the full mock record dict
        """
        workflow = raw.get("workflow_name", "unknown")
        mode = raw.get("mode", "unknown")
        status = raw.get("status", "unknown")

        return AuditLogRecord(
            user_identity=raw.get("triggered_by", "unknown"),
            action=workflow,
            query_text=f"Workflow '{workflow}' (mode={mode}, status={status})",
            timestamp=datetime.fromisoformat(raw["started_at"]),
            raw_log=raw,
        )
