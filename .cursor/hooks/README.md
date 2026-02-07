# AgentIDP — Cursor Hooks

Drop these files into any customer's project to start tracking AI agent identities and actions.

## What's in here

```
.cursor/
  hooks.json                  ← Hook configuration (Cursor reads this)
  hooks/
    agentidp-register.sh      ← sessionStart: registers agent + human
    agentidp-log.sh           ← postToolUse / afterMCPExecution: logs actions
    agentidp-end.sh           ← sessionEnd: marks agent inactive
```

## How it works

1. **User opens a new conversation** in Cursor
2. Cursor fires `sessionStart` → `agentidp-register.sh` runs
   - Reads `user_email` and `conversation_id` from Cursor's payload
   - POSTs to AgentIDP → auto-creates the human (if new) and registers the agent
   - Injects the agent's ID back into the conversation as context
3. **Every tool call** (Shell, Read, Write, MCP, etc.) fires `postToolUse` → `agentidp-log.sh`
   - Logs `tool_name`, `tool_input`, `tool_output`, `duration` to AgentIDP
4. **Every MCP call** (Snowflake, etc.) fires `afterMCPExecution` → `agentidp-log.sh`
   - Same script, captures MCP-specific fields (`result_json`)
5. **Conversation ends** → `agentidp-end.sh` marks the agent as inactive

## Deployment (for customers)

### Step 1: Copy the hooks into the project

```bash
cp -r .cursor/ <customer-project>/.cursor/
```

Or for organization-wide deployment, place in `~/.cursor/`:

```bash
cp hooks.json ~/.cursor/hooks.json
cp -r hooks/ ~/.cursor/hooks/
```

### Step 2: Point to your AgentIDP backend

Set the `AGENTIDP_URL` environment variable (defaults to `http://localhost:8000/api/v1`):

```bash
export AGENTIDP_URL="https://agentidp.yourcompany.com/api/v1"
```

### Step 3: Connect Snowflake (optional)

Open the AgentIDP web UI → Onboard → Enter Snowflake credentials.
The backend will pull `SNOWFLAKE.ACCOUNT_USAGE.QUERY_HISTORY` and correlate
agent MCP actions with actual Snowflake queries.

## Prerequisites

- **jq** — for JSON parsing
- **curl** — for HTTP requests
- **Cursor** — with hooks support (v1.7+)

## No configuration needed

- **Human identity**: Automatically derived from Cursor's `user_email`
- **Agent ID**: Cursor's `conversation_id` (stable per conversation)
- **No env vars required** (except `AGENTIDP_URL` if not running locally)

## Testing manually

```bash
# Simulate a sessionStart
echo '{"conversation_id":"test-123","user_email":"dev@acme.com","model":"claude-sonnet","workspace_roots":["/home/dev/project"]}' \
  | .cursor/hooks/agentidp-register.sh

# Simulate a tool use
echo '{"conversation_id":"test-123","tool_name":"Shell","tool_input":"{\"command\":\"ls\"}","tool_output":"file1.txt\nfile2.txt","duration":150,"hook_event_name":"postToolUse"}' \
  | .cursor/hooks/agentidp-log.sh
```
