from __future__ import annotations

from datetime import datetime

from app.connectors.base import AuditLogRecord, BaseAuditLogConnector


class StubConnector(BaseAuditLogConnector):
    """Stub connector that returns mock audit log data.

    Used as a placeholder for SaaS integrations that are not yet implemented
    (e.g., Salesforce, Gmail). Returns realistic-looking mock data for
    development and testing purposes.
    """

    def __init__(self, saas_type_name: str = "stub") -> None:
        self._saas_type = saas_type_name
        self._connected = False

    @property
    def saas_type(self) -> str:
        return self._saas_type

    def connect(self, credentials: dict[str, str]) -> None:
        """Simulate establishing a connection."""
        self._connected = True

    def fetch_logs(
        self,
        username: str,
        start_time: datetime,
        end_time: datetime,
    ) -> list[AuditLogRecord]:
        """Return mock audit log records for testing."""
        if not self._connected:
            raise RuntimeError("Connector is not connected. Call connect() first.")

        # Return a few mock records within the time window
        mid_time = start_time + (end_time - start_time) / 2
        return [
            AuditLogRecord(
                user_identity=username,
                action="SELECT",
                query_text=f"SELECT * FROM mock_table -- stub {self._saas_type}",
                timestamp=mid_time,
                raw_log={"source": self._saas_type, "mock": True},
            ),
        ]

    def disconnect(self) -> None:
        """Simulate closing the connection."""
        self._connected = False
