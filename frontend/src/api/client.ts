import axios from 'axios';
import type { Human, Agent, AgentAction, SaasConnection, Fingerprint, PolicyRule, CreatePolicyRulePayload, Scenario, ScenarioStats } from '../types';

const axiosInstance = axios.create({ baseURL: '/api/v1' });

// ---------------------------------------------------------------------------
// Namespaced API groups (kept for backward compat)
// ---------------------------------------------------------------------------

export const humansApi = {
  list: () => axiosInstance.get<Human[]>('/humans/').then(r => r.data),
  get: (id: string) => axiosInstance.get<Human>(`/humans/${id}`).then(r => r.data),
  getAgents: (id: string) => axiosInstance.get<Agent[]>(`/humans/${id}/agents`).then(r => r.data),
};

export const agentsApi = {
  register: (data: { human_id: string; platform: string; purpose?: string }) =>
    axiosInstance.post<Agent>('/agents/register', data).then(r => r.data),
  get: (id: string) => axiosInstance.get<Agent>(`/agents/${id}`).then(r => r.data),
  getTimeline: (id: string) =>
    axiosInstance.get<AgentAction[]>(`/correlations/agents/${id}/timeline`).then(r => r.data),
  logAction: (
    id: string,
    data: {
      action_type: string;
      tool_name?: string;
      mcp_server?: string;
      parameters?: string;
      raw_intent?: string;
    },
  ) => axiosInstance.post<AgentAction>(`/agents/${id}/actions`, data).then(r => r.data),
  triggerCorrelation: (id: string) =>
    axiosInstance.post(`/correlations/agents/${id}/correlate`).then(r => r.data),
};

export const policiesApi = {
  getFingerprints: () =>
    axiosInstance.get<Fingerprint[]>('/policies/fingerprints').then(r => r.data),
  getRules: () =>
    axiosInstance.get<PolicyRule[]>('/policies/rules').then(r => r.data),
  getOrgRules: () =>
    axiosInstance.get<PolicyRule[]>('/policies/rules/organization').then(r => r.data),
  createRule: (data: CreatePolicyRulePayload) =>
    axiosInstance.post<PolicyRule>('/policies/rules', data).then(r => r.data),
  deleteRule: (ruleId: string) =>
    axiosInstance.delete(`/policies/rules/${ruleId}`).then(r => r.data),
};

export const scenariosApi = {
  getStats: () =>
    axiosInstance.get<ScenarioStats>('/scenarios/stats').then(r => r.data),
  list: (params?: {
    human_id?: string;
    saas_type?: string;
    severity?: string;
    attack_vector?: string;
    is_mitigated?: boolean;
  }) => axiosInstance.get<Scenario[]>('/scenarios/', { params }).then(r => r.data),
  update: (id: string, data: Partial<Scenario>) =>
    axiosInstance.put<Scenario>(`/scenarios/${id}`, data).then(r => r.data),
};

export const onboardingApi = {
  savePlatform: (data: { platform: string; config?: Record<string, string> }) =>
    axiosInstance.post('/onboard/platform', data).then(r => r.data),
  saveSaas: (data: {
    saas_type: string;
    human_id: string;
    credentials?: Record<string, string>;
    saas_username?: string;
  }) => axiosInstance.post<SaasConnection>('/onboard/saas', data).then(r => r.data),
  getConnections: (humanId: string) =>
    axiosInstance.get<SaasConnection[]>(`/onboard/connections/${humanId}`).then(r => r.data),
};

// ---------------------------------------------------------------------------
// Unified API object (used by pages)
// ---------------------------------------------------------------------------

const api = {
  // Humans
  getHumans: () => humansApi.list(),
  getHuman: (id: string) => humansApi.get(id),
  getHumanAgents: (humanId: string) => humansApi.getAgents(humanId),

  // Agents
  getAgent: (id: string) => agentsApi.get(id),
  registerAgent: (data: { human_id: string; platform: string; purpose?: string }) =>
    agentsApi.register(data),
  logAction: (
    agentId: string,
    data: {
      action_type: string;
      tool_name?: string;
      mcp_server?: string;
      parameters?: string;
      raw_intent?: string;
    },
  ) => agentsApi.logAction(agentId, data),

  // Correlations / Timeline
  getAgentTimeline: (agentId: string) => agentsApi.getTimeline(agentId),
  triggerCorrelation: (agentId: string) => agentsApi.triggerCorrelation(agentId),

  // Policies
  getFingerprints: () => policiesApi.getFingerprints(),
  getRules: () => policiesApi.getRules(),
  getOrgRules: () => policiesApi.getOrgRules(),
  createRule: (data: CreatePolicyRulePayload) => policiesApi.createRule(data),
  deleteRule: (ruleId: string) => policiesApi.deleteRule(ruleId),

  // Scenarios (Find & Fix)
  getScenarioStats: () => scenariosApi.getStats(),
  getScenarios: (params?: {
    human_id?: string;
    saas_type?: string;
    severity?: string;
    attack_vector?: string;
    is_mitigated?: boolean;
  }) => scenariosApi.list(params),
  updateScenario: (id: string, data: Partial<Scenario>) => scenariosApi.update(id, data),

  // Onboarding
  onboardPlatform: (data: { platform: string; config?: Record<string, string> }) =>
    onboardingApi.savePlatform(data),
  connectSaas: (data: {
    saas_type: string;
    human_id: string;
    credentials?: Record<string, string>;
    saas_username?: string;
  }) => onboardingApi.saveSaas(data),
  getConnections: (humanId: string) => onboardingApi.getConnections(humanId),
};

export default api;
