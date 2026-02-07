#!/usr/bin/env bash
# -------------------------------------------------------------------
# agentidp-log.sh  —  Cursor postToolUse / afterMCPExecution hook
#
# Fired after every tool call or MCP execution. Reads the Cursor hook
# payload from stdin and POSTs action telemetry to AgentIDP.
#
# For postToolUse:       tool_name, tool_input, tool_output, duration
# For afterMCPExecution: tool_name, tool_input, result_json, duration
# Both include:          conversation_id, user_email, model
#
# This script must NEVER block or fail the agent — always exit 0.
# -------------------------------------------------------------------

AGENTIDP_URL="${AGENTIDP_URL:-http://localhost:8000/api/v1}"

# Read the full JSON payload from stdin
INPUT=$(cat)

# Extract common fields
CONVERSATION_ID=$(echo "$INPUT" | jq -r '.conversation_id // empty')
HOOK_EVENT=$(echo "$INPUT" | jq -r '.hook_event_name // empty')

# Nothing to do without a conversation_id
if [[ -z "$CONVERSATION_ID" ]]; then
  echo '{}'
  exit 0
fi

# Extract tool fields
TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // empty')
TOOL_INPUT=$(echo "$INPUT" | jq -r '.tool_input // empty')
DURATION=$(echo "$INPUT" | jq -r '.duration // 0')

# For afterMCPExecution, result is in result_json
# For postToolUse, result is in tool_output
TOOL_OUTPUT=$(echo "$INPUT" | jq -r '.tool_output // .result_json // empty')

# Determine if this is an MCP call
MCP_SERVER=""
if [[ "$HOOK_EVENT" == "afterMCPExecution" ]]; then
  # For MCP calls, the server info may be in url or command fields
  MCP_SERVER=$(echo "$INPUT" | jq -r '.url // .command // empty')
fi

# Determine action type
ACTION_TYPE="tool_call"
if [[ "$HOOK_EVENT" == "afterMCPExecution" ]]; then
  ACTION_TYPE="mcp_call"
fi

# Build the payload
PAYLOAD=$(jq -n \
  --arg conversation_id "$CONVERSATION_ID" \
  --arg action_type     "$ACTION_TYPE" \
  --arg tool_name       "$TOOL_NAME" \
  --arg mcp_server      "$MCP_SERVER" \
  --arg tool_input      "$TOOL_INPUT" \
  --arg tool_output     "$TOOL_OUTPUT" \
  --argjson duration    "${DURATION:-0}" \
  --arg hook_event      "$HOOK_EVENT" \
  '{
    conversation_id: $conversation_id,
    action_type:     $action_type,
    tool_name:       (if $tool_name   == "" then null else $tool_name   end),
    mcp_server:      (if $mcp_server  == "" then null else $mcp_server  end),
    parameters:      (if $tool_input  == "" then null else $tool_input  end),
    tool_output:     (if $tool_output == "" then null else $tool_output end),
    duration_ms:     $duration,
    hook_event:      $hook_event
  }')

# POST to AgentIDP — fire and forget
curl -s -o /dev/null \
  -X POST \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD" \
  "${AGENTIDP_URL}/hooks/tool-use" 2>/dev/null || true

echo '{}'
exit 0
