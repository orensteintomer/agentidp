from __future__ import annotations

"""Correlation engine service.

Matches agent actions with SaaS audit log entries using timestamp proximity,
table-name overlap (SQL vs. natural-language intent), and action-type mapping.
Persists successful correlations as ``CorrelatedAction`` rows.
"""

import re
from datetime import timedelta

from sqlalchemy.orm import Session

from app.models.agent import Agent, AgentAction
from app.models.correlation import AuditLogEntry, CorrelatedAction, SaasConnection

# ---------------------------------------------------------------------------
# Configurable thresholds
# ---------------------------------------------------------------------------
DEFAULT_TIME_WINDOW_SECONDS = 5
CONFIDENCE_THRESHOLD = 0.6

# Common English stop-words filtered out when extracting table names from intent
_INTENT_STOP_WORDS: set[str] = frozenset(
    {
        "the",
        "a",
        "an",
        "in",
        "on",
        "at",
        "to",
        "for",
        "of",
        "with",
        "from",
        "query",
        "select",
        "get",
        "fetch",
        "read",
        "update",
        "delete",
        "insert",
        "table",
        "data",
        "all",
        "show",
        "me",
        "please",
        "can",
        "you",
        "i",
        "want",
        "and",
        "or",
        "is",
        "are",
        "was",
        "were",
        "be",
        "been",
        "being",
        "have",
        "has",
        "had",
        "do",
        "does",
        "did",
        "will",
        "would",
        "could",
        "should",
        "may",
        "might",
        "shall",
        "it",
        "its",
        "this",
        "that",
        "these",
        "those",
        "my",
        "your",
        "his",
        "her",
        "our",
        "their",
        "what",
        "which",
        "who",
        "whom",
        "how",
        "where",
        "when",
        "why",
        "not",
        "no",
        "but",
        "if",
        "then",
        "so",
        "up",
        "about",
        "into",
    }
)

# Maps SQL operation types to natural-language intent verbs
_SQL_VERB_MAPPING: dict[str, list[str]] = {
    "SELECT": ["query", "read", "get", "fetch", "show", "list", "find", "search", "select"],
    "INSERT": ["create", "insert", "add", "new"],
    "UPDATE": ["update", "modify", "change", "edit", "set"],
    "DELETE": ["delete", "remove", "drop"],
}


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


def correlate_agent_actions(db: Session, agent_id: str) -> list[dict]:
    """Correlate an agent's actions with audit log entries.

    For each MCP/tool action the agent performed, searches for audit log
    entries that fall within a configurable time window and belong to one of
    the human's SaaS usernames.  The best-scoring candidate above
    ``CONFIDENCE_THRESHOLD`` is persisted as a ``CorrelatedAction``.

    Returns a list of timeline dicts (action, correlation, audit_log).
    Returns *None* when the agent does not exist.
    """
    agent = db.get(Agent, agent_id)
    if agent is None:
        return None  # type: ignore[return-value]

    actions: list[AgentAction] = (
        db.query(AgentAction)
        .filter(AgentAction.agent_id == agent_id)
        .order_by(AgentAction.timestamp.asc())
        .all()
    )

    if not actions:
        return []

    # Collect the human's SaaS usernames from their active connections
    saas_usernames: set[str] = set()
    connections: list[SaasConnection] = (
        db.query(SaasConnection)
        .filter(
            SaasConnection.human_id == agent.human_id,
            SaasConnection.is_active.is_(True),
        )
        .all()
    )
    for conn in connections:
        if conn.saas_username:
            saas_usernames.add(conn.saas_username)

    time_delta = timedelta(seconds=DEFAULT_TIME_WINDOW_SECONDS)
    timeline: list[dict] = []

    for action in actions:
        entry: dict = {"action": action, "correlation": None, "audit_log": None}

        # Only attempt correlation for tool/MCP actions
        if action.tool_name or action.mcp_server:
            best_score = 0.0
            best_reason = ""
            best_audit_log: AuditLogEntry | None = None

            # Find candidate audit log entries within the time window
            window_start = action.timestamp - time_delta
            window_end = action.timestamp + time_delta

            candidates: list[AuditLogEntry] = (
                db.query(AuditLogEntry)
                .join(SaasConnection, AuditLogEntry.connection_id == SaasConnection.id)
                .filter(
                    AuditLogEntry.timestamp >= window_start,
                    AuditLogEntry.timestamp <= window_end,
                    AuditLogEntry.user_identity.in_(saas_usernames) if saas_usernames else False,
                )
                .all()
            )

            for audit_log in candidates:
                # Skip audit logs already correlated to another action
                if audit_log.correlation is not None:
                    continue

                score, reason = compute_correlation_score(action, audit_log)
                if score > best_score:
                    best_score = score
                    best_reason = reason
                    best_audit_log = audit_log

            if best_score >= CONFIDENCE_THRESHOLD and best_audit_log is not None:
                # Check if this action already has a correlation
                existing = (
                    db.query(CorrelatedAction)
                    .filter(CorrelatedAction.agent_action_id == action.id)
                    .first()
                )
                if existing:
                    # Update if the new score is higher
                    if best_score > existing.confidence_score:
                        existing.audit_log_id = best_audit_log.id
                        existing.confidence_score = best_score
                        existing.correlation_reason = best_reason
                    correlation = existing
                else:
                    correlation = CorrelatedAction(
                        agent_action_id=action.id,
                        audit_log_id=best_audit_log.id,
                        confidence_score=best_score,
                        correlation_reason=best_reason,
                    )
                    db.add(correlation)

                entry["correlation"] = correlation
                entry["audit_log"] = best_audit_log

        timeline.append(entry)

    db.commit()

    # Refresh all correlations so they have DB-generated fields
    for entry in timeline:
        if entry["correlation"] is not None:
            db.refresh(entry["correlation"])

    return timeline


def get_agent_timeline(db: Session, agent_id: str) -> list[dict] | None:
    """Return the full correlated timeline for an agent.

    Each entry is a dict with keys ``action``, ``correlation`` (may be
    *None*), and ``audit_log`` (may be *None*).  Actions are ordered by
    timestamp descending (newest first).

    Returns *None* when the agent does not exist.
    """
    agent = db.get(Agent, agent_id)
    if agent is None:
        return None

    actions: list[AgentAction] = (
        db.query(AgentAction)
        .filter(AgentAction.agent_id == agent_id)
        .order_by(AgentAction.timestamp.desc())
        .all()
    )

    timeline: list[dict] = []
    for action in actions:
        correlation = action.correlation
        audit_log = correlation.audit_log if correlation else None
        timeline.append(
            {
                "action": action,
                "correlation": correlation,
                "audit_log": audit_log,
            }
        )

    return timeline


# ---------------------------------------------------------------------------
# Scoring helpers
# ---------------------------------------------------------------------------


def compute_correlation_score(
    action: AgentAction, audit_log: AuditLogEntry
) -> tuple[float, str]:
    """Score how likely *audit_log* was caused by *action*.

    Returns ``(score, reason_text)`` where score is in ``[0, 1]``.

    Scoring formula::

        total = timestamp_proximity * 0.4
              + table_overlap       * 0.4
              + action_type_match   * 0.2
    """
    # --- Timestamp proximity (weight 0.4) ---
    time_diff = abs((action.timestamp - audit_log.timestamp).total_seconds())
    timestamp_score = max(0.0, 1.0 - (time_diff / DEFAULT_TIME_WINDOW_SECONDS))

    # --- Table-name overlap (weight 0.4) ---
    intent_tables = extract_table_names_from_intent(action.raw_intent or "")
    sql_tables = extract_table_names_from_sql(audit_log.query_text or "")
    table_score = compute_jaccard_similarity(intent_tables, sql_tables)

    # --- Action-type match (weight 0.2) ---
    action_type_score = compute_action_type_match(
        action.raw_intent or "", audit_log.action or ""
    )

    total = timestamp_score * 0.4 + table_score * 0.4 + action_type_score * 0.2

    # Build a human-readable reason string
    reason_parts: list[str] = []
    if timestamp_score > 0.5:
        reason_parts.append(f"timestamp within {time_diff:.1f}s")
    if table_score > 0:
        overlap = intent_tables & sql_tables
        reason_parts.append(f"table overlap: {overlap}")
    if action_type_score > 0:
        reason_parts.append("action type matches")
    reason = "; ".join(reason_parts) or "weak correlation"

    return total, reason


# ---------------------------------------------------------------------------
# Text extraction helpers
# ---------------------------------------------------------------------------


def extract_table_names_from_sql(sql: str) -> set[str]:
    """Extract table names from a SQL statement using regex.

    Handles ``FROM``, ``JOIN``, ``INTO``, and ``UPDATE`` clauses as well as
    optional ``schema.table`` qualification.
    """
    tables: set[str] = set()
    patterns = [
        r"(?:FROM|JOIN|INTO|UPDATE)\s+(?:[\w]+\.)?(\w+)",
    ]
    for pattern in patterns:
        for match in re.finditer(pattern, sql, re.IGNORECASE):
            tables.add(match.group(1).lower())
    return tables


def extract_table_names_from_intent(intent: str) -> set[str]:
    """Extract candidate table names from a natural-language intent string.

    Strips common English stop-words and SQL verb keywords so that the
    remaining tokens are plausible table / entity names.
    """
    words = set(re.findall(r"\b\w+\b", intent.lower()))
    return words - _INTENT_STOP_WORDS


def compute_jaccard_similarity(set_a: set[str], set_b: set[str]) -> float:
    """Return the Jaccard similarity coefficient for two sets."""
    if not set_a or not set_b:
        return 0.0
    intersection = set_a & set_b
    union = set_a | set_b
    return len(intersection) / len(union) if union else 0.0


def compute_action_type_match(intent: str, sql_action: str) -> float:
    """Score whether the intent verb family matches the SQL operation type.

    Returns ``1.0`` on match, ``0.0`` otherwise.
    """
    intent_lower = intent.lower()
    sql_action_upper = sql_action.upper()

    for sql_type, verbs in _SQL_VERB_MAPPING.items():
        if sql_action_upper == sql_type or sql_action_upper.startswith(sql_type):
            if any(verb in intent_lower for verb in verbs):
                return 1.0
    return 0.0
