from __future__ import annotations

"""n8n sync service.

Connects to an n8n instance (via the mock connector), pulls all workflows
and their executions, and upserts corresponding Agent / AgentAction records
into the local database so the correlation engine can process them.
"""

import json
import logging
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.connectors.n8n_connector import N8nStubConnector
from app.models.agent import Agent, AgentAction

logger = logging.getLogger(__name__)


def _parse_datetime(value: str) -> datetime:
    """Parse an ISO-8601 string to a naive UTC datetime."""
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    # Strip timezone info so we store naive UTC (matching the model column).
    return dt.replace(tzinfo=None)


def _unwrap_node_json(node_info: dict, key: str) -> dict:
    """Extract the inner JSON payload from n8n's main/items structure."""
    try:
        raw = node_info.get(key, {})
        if isinstance(raw, dict) and "main" in raw:
            items = raw["main"]
            if items and items[0] and isinstance(items[0][0], dict):
                return items[0][0].get("json", {})
        return raw if isinstance(raw, dict) else {}
    except (IndexError, KeyError, TypeError):
        return {}


def _build_node_intent(node_name: str, node_info: dict, workflow_name: str) -> str:
    """Build a human-readable description of what a node actually did.

    Reads the node's input/output payloads to produce a meaningful intent
    string, e.g. "Queried Snowflake: SELECT id, name FROM contacts ...".
    """
    inp = _unwrap_node_json(node_info, "input")
    out = _unwrap_node_json(node_info, "output")

    if node_name == "Snowflake":
        query = inp.get("query", "")
        rows = out.get("rows_returned", "?")
        if query:
            return f"Queried Snowflake: {query[:120]} → {rows} rows returned"
        return f"Executed Snowflake operation in '{workflow_name}'"

    if node_name == "Salesforce":
        soql = inp.get("soql", "")
        records = out.get("records_fetched", "?")
        if soql:
            return f"Salesforce SOQL: {soql[:120]} → {records} records"
        resource = inp.get("resource", "object")
        return f"Fetched Salesforce {resource}s → {records} records"

    if node_name == "Slack":
        channel = inp.get("channel", "#unknown")
        msg = inp.get("message", "")
        preview = msg[:80].replace("\n", " ") if msg else "notification"
        return f"Sent Slack message to {channel}: {preview}"

    if node_name == "Gmail":
        to = inp.get("to", "?")
        subject = inp.get("subject", "?")
        return f"Sent email to {to}: \"{subject}\""

    if node_name == "HTTP Request":
        method = inp.get("method", "GET")
        url = inp.get("url", "?")
        status = out.get("status_code", "?")
        return f"HTTP {method} {url[:80]} → {status}"

    if node_name == "Set":
        fields = inp.get("fields", [])
        items = out.get("items_processed", "?")
        if fields:
            return f"Mapped fields [{', '.join(fields[:5])}] on {items} items"
        return f"Set fields on {items} items in '{workflow_name}'"

    if node_name == "IF":
        condition = inp.get("condition", "?")
        t = out.get("true_branch", 0)
        f = out.get("false_branch", 0)
        return f"Condition: {condition[:80]} → true={t}, false={f}"

    if node_name == "Merge":
        key = inp.get("join_key", "?")
        matched = out.get("matched", "?")
        return f"Merged on '{key}': {matched} matches"

    if node_name == "Spreadsheet":
        filename = out.get("filename", "report.xlsx")
        rows = out.get("rows", "?")
        return f"Generated spreadsheet '{filename}' with {rows} rows"

    if node_name == "Linear":
        title = inp.get("title", "?")
        issue_id = out.get("issue_id", "?")
        return f"Created Linear issue {issue_id}: '{title[:80]}'"

    if node_name in ("Cron Trigger", "Manual Trigger", "Webhook"):
        return f"Triggered workflow '{workflow_name}' via {node_name.lower()}"

    return f"Executed node '{node_name}' in workflow '{workflow_name}'"


def _upsert_agent(
    db: Session,
    *,
    agent_id: str,
    human_id: str,
    workflow: dict,
    instance_url: str,
) -> Agent:
    """Create or update an Agent record for an n8n workflow."""
    existing = db.get(Agent, agent_id)

    if existing is not None:
        # Update mutable fields that may have changed.
        existing.purpose = workflow["name"]
        existing.status = "active" if workflow["active"] else "inactive"
        existing.workspace = instance_url
        return existing

    agent = Agent(
        id=agent_id,
        human_id=human_id,
        platform="n8n",
        purpose=workflow["name"],
        model=None,
        workspace=instance_url,
        status="active" if workflow["active"] else "inactive",
        created_at=_parse_datetime(workflow["createdAt"]),
    )
    db.add(agent)
    return agent


def _action_exists(db: Session, action_id: str) -> bool:
    """Return True if an AgentAction with this ID already exists."""
    return db.get(AgentAction, action_id) is not None


def _create_node_actions(
    db: Session,
    *,
    agent_id: str,
    execution: dict,
    workflow_name: str,
) -> int:
    """Create AgentAction entries for each node in an execution.

    Returns the number of actions created (skipping duplicates).
    """
    exec_id = execution["id"]
    started_at = _parse_datetime(execution["startedAt"])

    node_order: list[str] = (
        execution.get("data", {})
        .get("executionData", {})
        .get("nodeExecutionOrder", [])
    )
    run_data: dict = (
        execution.get("data", {})
        .get("resultData", {})
        .get("runData", {})
    )

    created = 0
    for idx, node_name in enumerate(node_order):
        # Deterministic action ID: <exec_id>-node-<index>
        action_id = f"{exec_id}-node-{idx:03d}"

        if _action_exists(db, action_id):
            continue

        # Extract node input/output data to show what actually happened.
        node_info = run_data.get(node_name, {})

        # Parameters: the node's input payload (e.g. SQL query, API call)
        parameters_json: str | None = None
        node_input_raw = node_info.get("input")
        if node_input_raw is not None:
            # Unwrap the n8n main/items structure to get the actual payload
            try:
                inner = node_input_raw
                if isinstance(inner, dict) and "main" in inner:
                    items = inner["main"]
                    if items and items[0] and isinstance(items[0][0], dict):
                        inner = items[0][0].get("json", inner)
                parameters_json = json.dumps(inner)
            except (IndexError, KeyError, TypeError):
                parameters_json = json.dumps(node_input_raw)

        # Build a human-readable intent from the node's actual data
        raw_intent = _build_node_intent(node_name, node_info, workflow_name)

        action = AgentAction(
            id=action_id,
            agent_id=agent_id,
            action_type="n8n_node",
            tool_name=node_name,
            mcp_server=None,
            parameters=parameters_json,
            raw_intent=raw_intent,
            timestamp=started_at + timedelta(seconds=idx),
        )
        db.add(action)
        created += 1

    return created


def sync_n8n_agents(
    db: Session,
    human_id: str,
    instance_url: str,
    api_key: str,
) -> dict:
    """Pull workflows and executions from n8n and upsert into the database.

    Connects to the n8n instance identified by *instance_url* using the
    provided *api_key*, fetches all workflows (treating each as an agent)
    and their executions (treating each executed node as an action), then
    persists the results.

    Args:
        db: Active SQLAlchemy session.
        human_id: The owning human's ID (foreign key into ``humans``).
        instance_url: Base URL of the n8n instance.
        api_key: n8n API key.

    Returns:
        Summary dict with ``workflows_synced``, ``executions_imported``,
        and ``actions_created`` counts.
    """
    connector = N8nStubConnector()
    connector.connect({"instance_url": instance_url, "api_key": api_key})

    workflows = connector.fetch_workflows()

    total_executions = 0
    total_actions = 0

    for workflow in workflows:
        agent_id = f"n8n-{workflow['id']}"

        _upsert_agent(
            db,
            agent_id=agent_id,
            human_id=human_id,
            workflow=workflow,
            instance_url=instance_url,
        )

        executions = connector.fetch_executions(workflow["id"])
        total_executions += len(executions)

        for execution in executions:
            actions_created = _create_node_actions(
                db,
                agent_id=agent_id,
                execution=execution,
                workflow_name=workflow["name"],
            )
            total_actions += actions_created

            # Update agent's last_active_at to the most recent execution.
            if execution.get("stoppedAt"):
                stopped = _parse_datetime(execution["stoppedAt"])
                agent = db.get(Agent, agent_id)
                if agent and (
                    agent.last_active_at is None or stopped > agent.last_active_at
                ):
                    agent.last_active_at = stopped

    db.commit()

    connector.disconnect()

    summary = {
        "workflows_synced": len(workflows),
        "executions_imported": total_executions,
        "actions_created": total_actions,
    }
    logger.info("n8n sync complete: %s", summary)
    return summary
