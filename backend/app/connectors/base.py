from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any


class AuditLogRecord:
    """Represents a single audit log entry fetched from a SaaS tool."""

    def __init__(
        self,
        user_identity: str,
        action: str | None,
        query_text: str | None,
        timestamp: datetime,
        raw_log: dict[str, Any] | None = None,
    ) -> None:
        self.user_identity = user_identity
        self.action = action
        self.query_text = query_text
        self.timestamp = timestamp
        self.raw_log = raw_log

    def __repr__(self) -> str:
        return (
            f"AuditLogRecord(user={self.user_identity!r}, action={self.action!r}, "
            f"ts={self.timestamp.isoformat()})"
        )


class BaseAuditLogConnector(ABC):
    """Abstract base class for SaaS audit log connectors.

    Each connector implements fetching audit logs from a specific SaaS tool
    (e.g., Snowflake, Salesforce, Gmail) and converting them into a
    standardized AuditLogRecord format.
    """

    @property
    @abstractmethod
    def saas_type(self) -> str:
        """Return the SaaS type identifier (e.g., 'snowflake', 'salesforce')."""
        ...

    @abstractmethod
    def connect(self, credentials: dict[str, str]) -> None:
        """Establish a connection to the SaaS tool.

        Args:
            credentials: Dictionary of connection credentials.
        """
        ...

    @abstractmethod
    def fetch_logs(
        self,
        username: str,
        start_time: datetime,
        end_time: datetime,
    ) -> list[AuditLogRecord]:
        """Fetch audit logs for a specific user within a time window.

        Args:
            username: The SaaS username to filter logs for.
            start_time: Start of the time window.
            end_time: End of the time window.

        Returns:
            List of AuditLogRecord entries.
        """
        ...

    @abstractmethod
    def disconnect(self) -> None:
        """Close the connection to the SaaS tool."""
        ...

    def test_connection(self, credentials: dict[str, str]) -> bool:
        """Test if the connection can be established.

        Args:
            credentials: Dictionary of connection credentials.

        Returns:
            True if connection succeeds, False otherwise.
        """
        try:
            self.connect(credentials)
            self.disconnect()
            return True
        except Exception:
            return False
