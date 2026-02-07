#!/usr/bin/env bash
# -------------------------------------------------------------------
# agentidp-prompt.sh  —  Cursor beforeSubmitPrompt hook
#
# Captures the first user prompt as the agent's "purpose."
# Only the first prompt is saved — subsequent prompts are ignored.
# Must always allow the prompt through (never block).
# -------------------------------------------------------------------

AGENTIDP_URL="${AGENTIDP_URL:-http://localhost:8000/api/v1}"

# Read the full JSON payload from stdin
INPUT=$(cat)

CONVERSATION_ID=$(echo "$INPUT" | jq -r '.conversation_id // empty')
PROMPT=$(echo "$INPUT" | jq -r '.prompt // empty')

if [[ -z "$CONVERSATION_ID" || -z "$PROMPT" ]]; then
  echo '{"continue": true}'
  exit 0
fi

# Send prompt to AgentIDP (only first one is saved as purpose)
curl -s -o /dev/null \
  -X POST \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg cid "$CONVERSATION_ID" --arg p "$PROMPT" '{conversation_id: $cid, prompt: $p}')" \
  "${AGENTIDP_URL}/hooks/prompt-capture" 2>/dev/null || true

# Always allow the prompt through
echo '{"continue": true}'
exit 0
