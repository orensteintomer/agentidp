import { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import type { Human, Fingerprint, PolicyRule, CreatePolicyRulePayload } from '../types';

/* ── SaaS colors ── */
const SAAS_COLORS: Record<string, string> = {
  snowflake: '#3b82f6', linear: '#8b5cf6', salesforce: '#0ea5e9',
  slack: '#10b981', gmail: '#ef4444',
};

/* ── Helpers ── */
function riskColor(score: number): { bg: string; text: string; border: string; label: string } {
  if (score <= 0.3) return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', label: 'Low' };
  if (score <= 0.6) return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', label: 'Medium' };
  return { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', label: 'High' };
}

function ruleTypeBadge(type: string) {
  switch (type) {
    case 'deny': return { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' };
    case 'alert': return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' };
    case 'allow': return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };
    default: return { bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-200' };
  }
}

function severityBadge(sev: string) {
  switch (sev) {
    case 'critical': return { bg: 'bg-red-100', text: 'text-red-700' };
    case 'high': return { bg: 'bg-orange-100', text: 'text-orange-700' };
    case 'medium': return { bg: 'bg-yellow-100', text: 'text-yellow-700' };
    case 'low': return { bg: 'bg-blue-100', text: 'text-blue-600' };
    default: return { bg: 'bg-slate-50', text: 'text-slate-500' };
  }
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return ''; }
}

/* ── Add Rule Form ── */
function AddRuleForm({
  humanId,
  onSubmit,
  onCancel,
}: {
  humanId: string | null;
  onSubmit: (rule: CreatePolicyRulePayload) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [ruleType, setRuleType] = useState<'deny' | 'alert' | 'allow'>('alert');
  const [saasType, setSaasType] = useState('all');
  const [condition, setCondition] = useState('');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !condition.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        human_id: humanId,
        name: name.trim(),
        rule_type: ruleType,
        saas_type: saasType === 'all' ? undefined : saasType,
        condition: condition.trim(),
        severity,
      });
    } finally { setSubmitting(false); }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-blue-50/50 border border-blue-200 rounded-xl p-5 mt-3 shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
            placeholder="Rule name"
            required
          />
        </div>
        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Rule Type</label>
          <select
            value={ruleType}
            onChange={e => setRuleType(e.target.value as 'deny' | 'alert' | 'allow')}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          >
            <option value="deny">Deny</option>
            <option value="alert">Alert</option>
            <option value="allow">Allow</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">SaaS Tool</label>
          <select
            value={saasType}
            onChange={e => setSaasType(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          >
            <option value="all">All</option>
            <option value="snowflake">Snowflake</option>
            <option value="linear">Linear</option>
            <option value="slack">Slack</option>
            <option value="salesforce">Salesforce</option>
            <option value="gmail">Gmail</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Severity</label>
          <select
            value={severity}
            onChange={e => setSeverity(e.target.value as 'low' | 'medium' | 'high' | 'critical')}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>
      <div className="mb-3">
        <label className="block text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Condition</label>
        <input
          type="text"
          value={condition}
          onChange={e => setCondition(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
          placeholder='e.g. "query_count > 100 per hour"'
          required
        />
      </div>
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
        >
          {submitting ? 'Creating...' : 'Create Rule'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

/* ── Main Page ── */
export default function PoliciesPage() {
  const [tab, setTab] = useState<'fingerprints' | 'rules'>('fingerprints');
  const [fingerprints, setFingerprints] = useState<Fingerprint[]>([]);
  const [rules, setRules] = useState<PolicyRule[]>([]);
  const [orgRules, setOrgRules] = useState<PolicyRule[]>([]);
  const [humans, setHumans] = useState<Human[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOrgForm, setShowOrgForm] = useState(false);
  const [showPersonForm, setShowPersonForm] = useState<string | null>(null);

  const humanMap = new Map(humans.map(h => [h.id, h]));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [fp, rl, org, hm] = await Promise.all([
        api.getFingerprints().catch(() => [] as Fingerprint[]),
        api.getRules().catch(() => [] as PolicyRule[]),
        api.getOrgRules().catch(() => [] as PolicyRule[]),
        api.getHumans().catch(() => [] as Human[]),
      ]);
      setFingerprints(fp); setRules(rl); setOrgRules(org); setHumans(hm);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  async function handleCreateRule(payload: CreatePolicyRulePayload) {
    await api.createRule(payload);
    setShowOrgForm(false);
    setShowPersonForm(null);
    await loadData();
  }

  async function handleDeleteRule(ruleId: string) {
    await api.deleteRule(ruleId);
    await loadData();
  }

  /* Group per-person rules by human_id */
  const personRules = rules.filter(r => r.human_id !== null);
  const grouped = new Map<string, PolicyRule[]>();
  for (const r of personRules) {
    const key = r.human_id!;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(r);
  }

  return (
    <div>
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-1">Policies</h1>
        <p className="text-sm text-slate-400">Behavioral fingerprints and access policies for your organization</p>
      </div>

      {/* Tab navigation */}
      <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 w-fit mb-8">
        <button
          onClick={() => setTab('fingerprints')}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'fingerprints'
              ? 'bg-white text-blue-700 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Behavioral Fingerprints
        </button>
        <button
          onClick={() => setTab('rules')}
          className={`px-5 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'rules'
              ? 'bg-white text-blue-700 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Policy Rules
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* ═══ Behavioral Fingerprints Tab ═══ */}
          {tab === 'fingerprints' && (
            <div>
              {fingerprints.length === 0 ? (
                <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl shadow-sm">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-300 mx-auto mb-3">
                    <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
                  </svg>
                  <p className="text-slate-400">No behavioral fingerprints generated yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {fingerprints.map(fp => {
                    const human = humanMap.get(fp.human_id);
                    const risk = riskColor(fp.risk_score);
                    const usage = fp.saas_usage_summary || {};
                    // Extract a numeric "per day" value from each SaaS detail object
                    const usageEntries = Object.entries(usage).map(([tool, detail]) => {
                      const perDay = detail?.queries_per_day ?? detail?.issues_per_day ?? 0;
                      return { tool, perDay, detail };
                    });
                    const maxUsage = Math.max(...usageEntries.map(e => e.perDay), 1);
                    return (
                      <div key={fp.id} className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between mb-4">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900">{human?.name || fp.human_id.slice(0, 12)}</h3>
                            {human?.email && <p className="text-xs text-slate-400">{human.email}</p>}
                          </div>
                          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${risk.bg} ${risk.text} ${risk.border}`}>
                            Risk: {(fp.risk_score * 10).toFixed(1)} &middot; {risk.label}
                          </span>
                        </div>

                        {/* SaaS usage mini-bars */}
                        {usageEntries.length > 0 && (
                          <div className="mb-4">
                            <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-2">SaaS Usage</p>
                            <div className="space-y-1.5">
                              {usageEntries.map(({ tool, perDay }) => {
                                const color = SAAS_COLORS[tool.toLowerCase()] || '#64748b';
                                const pct = Math.max(8, (perDay / maxUsage) * 100);
                                return (
                                  <div key={tool} className="flex items-center gap-2">
                                    <span className="text-xs text-slate-600 w-20 capitalize truncate">{tool}</span>
                                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
                                    </div>
                                    <span className="text-xs text-slate-500 w-12 text-right">{perDay}/day</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Active hours */}
                        {fp.active_hours && (
                          <div className="mb-3">
                            <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1">Active Hours</p>
                            <span className="text-xs text-slate-600 bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                              {fp.active_hours.start} – {fp.active_hours.end} {fp.active_hours.timezone ? `(${fp.active_hours.timezone})` : ''}
                            </span>
                          </div>
                        )}

                        {/* Common actions */}
                        {fp.common_actions && fp.common_actions.length > 0 && (
                          <div className="mb-3">
                            <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-1.5">Common Actions</p>
                            <div className="flex flex-wrap gap-1.5">
                              {fp.common_actions.map(action => (
                                <span key={action} className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 font-medium">
                                  {action}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Last updated */}
                        <p className="text-[10px] text-slate-300 mt-3">Updated {formatDate(fp.last_updated)}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══ Policy Rules Tab ═══ */}
          {tab === 'rules' && (
            <div className="space-y-8">
              {/* ── Organization Policies ── */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">Organization Policies</h2>
                    <p className="text-xs text-slate-400">Rules applied across all users</p>
                  </div>
                  {!showOrgForm && (
                    <button
                      onClick={() => setShowOrgForm(true)}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors flex items-center gap-1.5"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                      Add Organization Rule
                    </button>
                  )}
                </div>

                {showOrgForm && (
                  <AddRuleForm humanId={null} onSubmit={handleCreateRule} onCancel={() => setShowOrgForm(false)} />
                )}

                {orgRules.length === 0 && !showOrgForm ? (
                  <div className="text-center py-12 bg-white border border-slate-200 rounded-2xl shadow-sm">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-300 mx-auto mb-3">
                      <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
                      <rect x="10" y="10" width="4" height="5" rx="1" /><circle cx="12" cy="9" r="1" />
                    </svg>
                    <p className="text-slate-400 text-sm">No organization-wide rules defined yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                    {orgRules.map(rule => {
                      const typeBadge = ruleTypeBadge(rule.rule_type);
                      const sevBadge = severityBadge(rule.severity);
                      return (
                        <div key={rule.id} className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-sm font-semibold text-slate-800">{rule.name}</h3>
                            <button
                              onClick={() => handleDeleteRule(rule.id)}
                              className="text-slate-300 hover:text-red-500 transition-colors p-1"
                              title="Delete rule"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>
                            </button>
                          </div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase border ${typeBadge.bg} ${typeBadge.text} ${typeBadge.border}`}>
                              {rule.rule_type}
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase ${sevBadge.bg} ${sevBadge.text}`}>
                              {rule.severity}
                            </span>
                            {rule.saas_type && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-50 text-slate-500 border border-slate-100 capitalize">
                                {rule.saas_type}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-100 font-mono">
                            {rule.condition}
                          </p>
                          {rule.description && (
                            <p className="text-xs text-slate-400 mt-2">{rule.description}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Per-Person Policies ── */}
              <div>
                <h2 className="text-lg font-semibold text-slate-900 mb-1">Per-Person Policies</h2>
                <p className="text-xs text-slate-400 mb-4">Rules scoped to individual users</p>

                {grouped.size === 0 && humans.length === 0 ? (
                  <div className="text-center py-12 bg-white border border-slate-200 rounded-2xl shadow-sm">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-300 mx-auto mb-3">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    <p className="text-slate-400 text-sm">No per-person rules defined yet.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {humans.map(human => {
                      const humanRules = grouped.get(human.id) || [];
                      return (
                        <div key={human.id} className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
                          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                            <div>
                              <h3 className="text-sm font-semibold text-slate-800">{human.name}</h3>
                              <p className="text-[11px] text-slate-400">{human.email}</p>
                            </div>
                            {showPersonForm !== human.id && (
                              <button
                                onClick={() => setShowPersonForm(human.id)}
                                className="px-3 py-1 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 text-xs font-medium hover:bg-blue-100 transition-colors flex items-center gap-1"
                              >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                Add Rule
                              </button>
                            )}
                          </div>

                          {showPersonForm === human.id && (
                            <div className="px-5 py-3">
                              <AddRuleForm humanId={human.id} onSubmit={handleCreateRule} onCancel={() => setShowPersonForm(null)} />
                            </div>
                          )}

                          {humanRules.length > 0 ? (
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-slate-100">
                                  <th className="text-left px-5 py-2 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Name</th>
                                  <th className="text-left px-3 py-2 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Type</th>
                                  <th className="text-left px-3 py-2 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Severity</th>
                                  <th className="text-left px-3 py-2 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Condition</th>
                                  <th className="text-center px-3 py-2 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Enabled</th>
                                  <th className="w-10" />
                                </tr>
                              </thead>
                              <tbody>
                                {humanRules.map(rule => {
                                  const typeBadge = ruleTypeBadge(rule.rule_type);
                                  const sevBadge = severityBadge(rule.severity);
                                  return (
                                    <tr key={rule.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                                      <td className="px-5 py-2.5 font-medium text-slate-800">{rule.name}</td>
                                      <td className="px-3 py-2.5">
                                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase border ${typeBadge.bg} ${typeBadge.text} ${typeBadge.border}`}>
                                          {rule.rule_type}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold uppercase ${sevBadge.bg} ${sevBadge.text}`}>
                                          {rule.severity}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2.5 text-xs text-slate-500 font-mono max-w-xs truncate">{rule.condition}</td>
                                      <td className="px-3 py-2.5 text-center">
                                        <span className={`inline-block w-2.5 h-2.5 rounded-full ${rule.is_enabled ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <button
                                          onClick={() => handleDeleteRule(rule.id)}
                                          className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                          title="Delete rule"
                                        >
                                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></svg>
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          ) : (
                            <div className="px-5 py-4 text-xs text-slate-400">No rules for this person yet.</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
