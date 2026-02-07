#!/usr/bin/env bash
# -------------------------------------------------------------------
# agentidp-register.sh  —  Cursor sessionStart hook
#
# Fired when a new conversation starts. Reads the Cursor hook payload
# from stdin, registers the agent with AgentIDP, and injects the
# agent identity back into the conversation as context.
#
# Cursor provides:  conversation_id, user_email, model, workspace_roots
# We POST these to AgentIDP which auto-creates the human if needed.
# -------------------------------------------------------------------

AGENTIDP_URL="${AGENTIDP_URL:-http://localhost:8000/api/v1}"

# Read the full JSON payload from stdin
INPUT=$(cat)

# Extract fields from Cursor's hook payload
CONVERSATION_ID=$(echo "$INPUT" | jq -r '.conversation_id // empty')
USER_EMAIL=$(echo "$INPUT" | jq -r '.user_email // empty')
MODEL=$(echo "$INPUT" | jq -r '.model // empty')
WORKSPACE=$(echo "$INPUT" | jq -r '.workspace_roots[0] // empty')

# If we don't have conversation_id or user_email, nothing to do
if [[ -z "$CONVERSATION_ID" || -z "$USER_EMAIL" ]]; then
  echo '{}' # Return empty JSON, don't block
  exit 0
fi

# Build the registration payload
PAYLOAD=$(jq -n \
  --arg conversation_id "$CONVERSATION_ID" \
  --arg user_email      "$USER_EMAIL" \
  --arg model           "$MODEL" \
  --arg workspace       "$WORKSPACE" \
  --arg platform        "cursor" \
  '{
    conversation_id: $conversation_id,
    user_email:      $user_email,
    model:           $model,
    workspace:       $workspace,
    platform:        $platform
  }')

# POST to AgentIDP — register the agent (idempotent)
RESPONSE=$(curl -s -w "\n%{http_code}" \
  -X POST \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD" \
  "${AGENTIDP_URL}/hooks/session-start" 2>/dev/null) || {
    echo '{}' # Fail open — never block the user
    exit 0
  }

HTTP_BODY=$(echo "$RESPONSE" | sed '$d')
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)

# Extract the agent_id from response
AGENT_ID=$(echo "$HTTP_BODY" | jq -r '.agent_id // empty')

if [[ -n "$AGENT_ID" ]]; then
  # Inject agent identity as context into the conversation
  jq -n --arg agent_id "$AGENT_ID" '{
    "context_items": [
      {
        "title": "AgentIDP Identity",
        "content": ("You are a tracked AI agent. Your Agent ID is " + $agent_id + ". All your actions are being logged to AgentIDP for audit and compliance.")
      }
    ]
  }'
else
  echo '{}'
fi

exit 0
