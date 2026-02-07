#!/usr/bin/env bash
# -------------------------------------------------------------------
# agentidp-end.sh  —  Cursor sessionEnd hook
#
# Fired when a conversation ends. Marks the agent session as inactive.
# -------------------------------------------------------------------

AGENTIDP_URL="${AGENTIDP_URL:-http://localhost:8000/api/v1}"

# Read the full JSON payload from stdin
INPUT=$(cat)

CONVERSATION_ID=$(echo "$INPUT" | jq -r '.conversation_id // empty')

if [[ -z "$CONVERSATION_ID" ]]; then
  echo '{}'
  exit 0
fi

# Notify AgentIDP that the session ended
curl -s -o /dev/null \
  -X POST \
  -H "Content-Type: application/json" \
  -d "{\"conversation_id\": \"$CONVERSATION_ID\"}" \
  "${AGENTIDP_URL}/hooks/session-end" 2>/dev/null || true

echo '{}'
exit 0
