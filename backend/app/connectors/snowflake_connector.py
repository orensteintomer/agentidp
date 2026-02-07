from __future__ import annotations

import json
import logging
from datetime import datetime
from typing import Any

import snowflake.connector
from snowflake.connector import SnowflakeConnection
from snowflake.connector.errors import DatabaseError, OperationalError

from app.connectors.base import AuditLogRecord, BaseAuditLogConnector

logger = logging.getLogger(__name__)

_QUERY_HISTORY_SQL = """\
SELECT QUERY_ID, USER_NAME, QUERY_TEXT, QUERY_TYPE,
       START_TIME, END_TIME, EXECUTION_STATUS,
       DATABASE_NAME, SCHEMA_NAME, WAREHOUSE_NAME
FROM SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY
WHERE USER_NAME = %(username)s
  AND START_TIME BETWEEN %(start_time)s AND %(end_time)s
ORDER BY START_TIME DESC
LIMIT 1000
"""


class SnowflakeAuditLogConnector(BaseAuditLogConnector):
    """Connector that fetches query audit logs from Snowflake Account Usage.

    Uses the ``SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY`` view to retrieve
    queries executed by a specific user within a given time window.
    """

    def __init__(self) -> None:
        self._conn: SnowflakeConnection | None = None

    @property
    def saas_type(self) -> str:
        return "snowflake"

    def connect(self, credentials: dict[str, str]) -> None:
        """Connect to Snowflake and verify connectivity.

        Expected credential keys:
            - ``account``: Snowflake account identifier.
            - ``user``: Snowflake username.
            - ``password``: Snowflake password.
            - ``warehouse``: Snowflake warehouse name.

        Raises:
            ConnectionError: If the connection or verification query fails.
        """
        try:
            self._conn = snowflake.connector.connect(
                account=credentials["account"],
                user=credentials["user"],
                password=credentials["password"],
                warehouse=credentials.get("warehouse"),
            )
            # Verify that the connection is functional.
            cur = self._conn.cursor()
            try:
                cur.execute("SELECT 1")
            finally:
                cur.close()
            logger.info("Successfully connected to Snowflake account %s", credentials["account"])
        except (DatabaseError, OperationalError, KeyError) as exc:
            logger.error("Failed to connect to Snowflake: %s", exc)
            self._conn = None
            raise ConnectionError(f"Snowflake connection failed: {exc}") from exc

    def fetch_logs(
        self,
        username: str,
        start_time: datetime,
        end_time: datetime,
    ) -> list[AuditLogRecord]:
        """Fetch query history entries for *username* between *start_time* and *end_time*.

        Returns:
            List of ``AuditLogRecord`` objects parsed from query history rows.

        Raises:
            RuntimeError: If the connector is not connected.
        """
        if self._conn is None:
            raise RuntimeError("Connector is not connected. Call connect() first.")

        try:
            cur = self._conn.cursor(snowflake.connector.DictCursor)
            try:
                cur.execute(
                    _QUERY_HISTORY_SQL,
                    {
                        "username": username,
                        "start_time": start_time.isoformat(),
                        "end_time": end_time.isoformat(),
                    },
                )
                rows: list[dict[str, Any]] = cur.fetchall()
            finally:
                cur.close()
        except (DatabaseError, OperationalError) as exc:
            logger.error("Failed to fetch Snowflake query history: %s", exc)
            return []

        return [self._parse_log(row) for row in rows]

    def disconnect(self) -> None:
        """Close the Snowflake connection if open."""
        if self._conn is not None:
            try:
                self._conn.close()
            except Exception:  # noqa: BLE001
                logger.warning("Error while closing Snowflake connection", exc_info=True)
            finally:
                self._conn = None

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _parse_log(raw: dict[str, Any]) -> AuditLogRecord:
        """Map a raw QUERY_HISTORY row to an ``AuditLogRecord``."""
        timestamp = raw.get("START_TIME")
        if isinstance(timestamp, str):
            timestamp = datetime.fromisoformat(timestamp)

        return AuditLogRecord(
            user_identity=raw.get("USER_NAME", "unknown"),
            action=raw.get("QUERY_TYPE"),
            query_text=raw.get("QUERY_TEXT"),
            timestamp=timestamp or datetime.utcnow(),
            raw_log=json.dumps(raw, default=str),
        )
