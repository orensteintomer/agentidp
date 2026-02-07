export interface Human {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  created_at: string;
  agent_count: number;
  /** May be absent from the API response; default to [] when missing. */
  platforms?: string[];
}

export interface Agent {
  id: string;
  human_id: string;
  platform: string;
  purpose: string | null;
  model: string | null;
  workspace: string | null;
  status: string;
  created_at: string;
  last_active_at: string | null;
  action_count: number;
}

export interface AgentAction {
  id: string;
  agent_id: string;
  action_type: string;
  tool_name: string | null;
  mcp_server: string | null;
  parameters: string | null;
  raw_intent: string | null;
  timestamp: string;
  correlation: CorrelatedAction | null;
}

export interface CorrelatedAction {
  id: string;
  agent_action_id: string;
  audit_log_id: string;
  confidence_score: number;
  correlation_reason: string | null;
  audit_log: AuditLogEntry | null;
}

export interface AuditLogEntry {
  id: string;
  connection_id: string;
  user_identity: string;
  action: string | null;
  query_text: string | null;
  timestamp: string;
}

export interface SaasConnection {
  id: string;
  human_id: string;
  saas_type: string;
  saas_username: string | null;
  connected_at: string;
  is_active: boolean;
}

export interface TimelineEntry {
  action: AgentAction;
  correlation: CorrelatedAction | null;
  audit_log: AuditLogEntry | null;
}

export interface SaasUsageDetail {
  queries_per_day?: number;
  issues_per_day?: number;
  common_tables?: string[];
  common_actions?: string[];
  [key: string]: unknown;
}

export interface ActiveHours {
  start: string;
  end: string;
  timezone?: string;
}

export interface Fingerprint {
  id: string;
  human_id: string;
  saas_usage_summary: Record<string, SaasUsageDetail> | null;
  active_hours: ActiveHours | null;
  common_actions: string[] | null;
  risk_score: number;
  last_updated: string;
}

export interface PolicyRule {
  id: string;
  human_id: string | null;
  name: string;
  description: string | null;
  rule_type: 'deny' | 'alert' | 'allow';
  saas_type: string | null;
  condition: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  is_enabled: boolean;
  created_at: string;
}

export interface CreatePolicyRulePayload {
  human_id?: string | null;
  name: string;
  description?: string;
  rule_type: 'deny' | 'alert' | 'allow';
  saas_type?: string;
  condition: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export type PlatformType = 'cursor' | 'n8n' | 'make' | 'claude_code' | 'snowflake_agent' | 'salesforce_agent' | 'slack_agent';
export type SaasType = 'snowflake' | 'salesforce' | 'gmail' | 'linear';

/** @deprecated Use PlatformType instead */
export type Platform = PlatformType;

/* ── Find & Fix (Scenarios) ── */

export interface Scenario {
  id: string;
  human_id: string;
  agent_id: string;
  saas_type: string;
  title: string;
  description: string;
  attack_vector: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  likelihood: string;
  impact_score: number;
  attack_steps: string;       // JSON string of string[]
  affected_resources: string;  // JSON string of string[]
  suggested_fix: string;
  fix_complexity: 'easy' | 'moderate' | 'complex';
  is_mitigated: boolean;
  created_at: string;
}

export interface ScenarioStats {
  total: number;
  by_severity: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  by_vector: Record<string, number>;
  by_saas: Record<string, number>;
  mitigated_count: number;
}
