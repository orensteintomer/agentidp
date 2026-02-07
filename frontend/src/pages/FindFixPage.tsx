import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../api/client';
import type { Scenario, ScenarioStats } from '../types';

/* ═══════════════════════════════════════════════════════════════════════════
   Constants & Labels
   ═══════════════════════════════════════════════════════════════════════════ */

const VECTOR_LABELS: Record<string, { label: string; icon: string }> = {
  data_exfiltration: { label: 'Data Exfiltration', icon: '📤' },
  privilege_escalation: { label: 'Privilege Escalation', icon: '⬆️' },
  data_destruction: { label: 'Data Destruction', icon: '💣' },
  lateral_movement: { label: 'Lateral Movement', icon: '↔️' },
  credential_theft: { label: 'Credential Theft', icon: '🔑' },
  supply_chain: { label: 'Supply Chain', icon: '🔗' },
};

const LIKELIHOOD_COLORS: Record<string, string> = {
  very_likely: 'bg-red-100 text-red-700 border border-red-200',
  likely: 'bg-orange-100 text-orange-700 border border-orange-200',
  possible: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
  unlikely: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
};

const SEVERITY_CONFIG: Record<string, { color: string; bg: string; border: string; bar: string }> = {
  critical: { color: 'text-red-700', bg: 'bg-red-100', border: 'border-red-200', bar: 'bg-red-500' },
  high:     { color: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200', bar: 'bg-orange-500' },
  medium:   { color: 'text-yellow-700', bg: 'bg-yellow-100', border: 'border-yellow-200', bar: 'bg-yellow-500' },
  low:      { color: 'text-blue-600', bg: 'bg-blue-100', border: 'border-blue-200', bar: 'bg-blue-400' },
};

const COMPLEXITY_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  easy:     { label: 'Easy Fix', color: 'text-emerald-700', bg: 'bg-emerald-50' },
  moderate: { label: 'Moderate', color: 'text-yellow-700', bg: 'bg-yellow-50' },
  complex:  { label: 'Complex', color: 'text-red-700', bg: 'bg-red-50' },
};

const SAAS_OPTIONS = ['snowflake', 'linear'];
const SEVERITY_OPTIONS = ['critical', 'high', 'medium', 'low'];
const VECTOR_OPTIONS = [
  'data_exfiltration',
  'privilege_escalation',
  'data_destruction',
  'lateral_movement',
  'credential_theft',
  'supply_chain',
];

/* ═══════════════════════════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════════════════════════ */

function safeParseJson<T>(json: string | null | undefined, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatLikelihood(s: string): string {
  return s
    .split('_')
    .map((w) => capitalize(w))
    .join(' ');
}

/* ═══════════════════════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── Risk Overview Card ── */
function RiskCard({
  label,
  value,
  icon,
  color,
  pulse = false,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;          // tailwind bg class for icon container
  pulse?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-4 px-5 py-4 rounded-xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow ${
        pulse ? 'animate-pulse-ring' : ''
      }`}
    >
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-slate-800 leading-tight truncate">{value}</p>
        <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">{label}</p>
      </div>
    </div>
  );
}

/* ── Filter pill button ── */
function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
        active
          ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-500/25'
          : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600'
      }`}
    >
      {children}
    </button>
  );
}

/* ── Impact bar (mini) ── */
function ImpactBar({ score }: { score: number }) {
  const pct = Math.min(100, Math.max(0, (score / 10) * 100));
  const barColor =
    score >= 8 ? 'bg-red-500' : score >= 5 ? 'bg-orange-400' : score >= 3 ? 'bg-yellow-400' : 'bg-blue-400';
  return (
    <div className="flex items-center gap-2 min-w-[100px]">
      <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[11px] font-semibold text-slate-500 tabular-nums w-8 text-right">
        {score.toFixed(1)}
      </span>
    </div>
  );
}

/* ── Severity badge ── */
function SeverityBadge({ severity }: { severity: string }) {
  const cfg = SEVERITY_CONFIG[severity] ?? SEVERITY_CONFIG.low;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide ${cfg.bg} ${cfg.color}`}>
      {severity}
    </span>
  );
}

/* ── Generic badge ── */
function Badge({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${className}`}
    >
      {children}
    </span>
  );
}

/* ── Chevron icon (animated) ── */
function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Scenario Card
   ═══════════════════════════════════════════════════════════════════════════ */

function ScenarioCard({
  scenario,
  onMitigate,
}: {
  scenario: Scenario;
  onMitigate: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [mitigating, setMitigating] = useState(false);

  const sevCfg = SEVERITY_CONFIG[scenario.severity] ?? SEVERITY_CONFIG.low;
  const vector = VECTOR_LABELS[scenario.attack_vector];
  const likelihoodCls = LIKELIHOOD_COLORS[scenario.likelihood] ?? 'bg-slate-100 text-slate-600';
  const complexityCfg = COMPLEXITY_CONFIG[scenario.fix_complexity] ?? COMPLEXITY_CONFIG.moderate;

  const attackSteps = safeParseJson<string[]>(scenario.attack_steps, []);
  const affectedResources = safeParseJson<string[]>(scenario.affected_resources, []);

  const handleMitigate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setMitigating(true);
    try {
      await api.updateScenario(scenario.id, { is_mitigated: true });
      onMitigate(scenario.id);
    } catch (err) {
      console.error('Failed to mitigate scenario:', err);
    } finally {
      setMitigating(false);
    }
  };

  return (
    <div
      className={`relative rounded-xl bg-white border shadow-sm overflow-hidden transition-shadow duration-200 ${
        scenario.is_mitigated ? 'border-slate-200/60 opacity-75' : 'border-slate-200/80 hover:shadow-md'
      }`}
    >
      {/* Severity color bar (left edge) */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${sevCfg.bar}`} />

      {/* Mitigated overlay */}
      {scenario.is_mitigated && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span className="text-[11px] font-semibold text-emerald-700">Mitigated</span>
        </div>
      )}

      {/* Collapsed header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left pl-5 pr-4 py-4 flex items-center gap-4 cursor-pointer focus:outline-none"
      >
        {/* Title + badges */}
        <div className="flex-1 min-w-0">
          <p
            className={`text-sm font-semibold text-slate-800 leading-snug mb-1.5 ${
              scenario.is_mitigated ? 'line-through text-slate-400' : ''
            }`}
          >
            {scenario.title}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <SeverityBadge severity={scenario.severity} />

            {vector && (
              <Badge className="bg-slate-100 text-slate-600">
                <span>{vector.icon}</span>
                {vector.label}
              </Badge>
            )}

            <Badge className="bg-indigo-50 text-indigo-600">
              {capitalize(scenario.saas_type)}
            </Badge>

            <Badge className={likelihoodCls}>
              {formatLikelihood(scenario.likelihood)}
            </Badge>
          </div>
        </div>

        {/* Impact score */}
        <div className="hidden sm:block w-28 shrink-0">
          <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-0.5 font-medium">Impact</p>
          <ImpactBar score={scenario.impact_score} />
        </div>

        <ChevronIcon open={expanded} />
      </button>

      {/* Expanded content */}
      <div
        className={
          expanded ? 'scenario-expand-active' : 'scenario-expand-enter'
        }
      >
        <div className="pl-5 pr-4 pb-5 pt-1 border-t border-slate-100">
          {/* Description */}
          <p className="text-sm text-slate-600 leading-relaxed mb-5">{scenario.description}</p>

          {/* Impact on mobile */}
          <div className="sm:hidden mb-5">
            <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-medium">Impact Score</p>
            <ImpactBar score={scenario.impact_score} />
          </div>

          {/* Attack Steps */}
          {attackSteps.length > 0 && (
            <div className="mb-5">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
                  <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
                Attack Steps
              </h4>
              <ol className="space-y-1.5 ml-1">
                {attackSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-600">
                    <span className="flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Affected Resources */}
          {affectedResources.length > 0 && (
            <div className="mb-5">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                </svg>
                Affected Resources
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {affectedResources.map((res, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 font-mono"
                  >
                    {res}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Suggested Fix */}
          {scenario.suggested_fix && (
            <div className="mb-5">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
                Suggested Fix
              </h4>
              <div className="rounded-lg bg-blue-50 border border-blue-100 px-4 py-3">
                <p className="text-sm text-blue-800 leading-relaxed">{scenario.suggested_fix}</p>
              </div>
            </div>
          )}

          {/* Footer: complexity badge + mitigate button */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-medium">Fix Complexity:</span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${complexityCfg.bg} ${complexityCfg.color}`}>
                {complexityCfg.label}
              </span>
            </div>

            {!scenario.is_mitigated && (
              <button
                onClick={handleMitigate}
                disabled={mitigating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold shadow-sm shadow-emerald-600/25 hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {mitigating ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Marking...
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    Mark as Mitigated
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Main Page
   ═══════════════════════════════════════════════════════════════════════════ */

export default function FindFixPage() {
  /* ── state ── */
  const [stats, setStats] = useState<ScenarioStats | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [severity, setSeverity] = useState<string>('all');
  const [vector, setVector] = useState<string>('all');
  const [saas, setSaas] = useState<string>('all');
  const [showMitigated, setShowMitigated] = useState(false);

  /* ── data fetching ── */
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [statsData, scenariosData] = await Promise.all([
        api.getScenarioStats(),
        api.getScenarios(),
      ]);
      setStats(statsData);
      setScenarios(scenariosData);
    } catch (err) {
      console.error('Failed to fetch Find & Fix data:', err);
      setError('Unable to load scenarios. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* ── client-side filtering ── */
  const filtered = useMemo(() => {
    return scenarios.filter((s) => {
      if (severity !== 'all' && s.severity !== severity) return false;
      if (vector !== 'all' && s.attack_vector !== vector) return false;
      if (saas !== 'all' && s.saas_type !== saas) return false;
      if (!showMitigated && s.is_mitigated) return false;
      return true;
    });
  }, [scenarios, severity, vector, saas, showMitigated]);

  /* ── handle mitigate (optimistic) ── */
  const handleMitigate = useCallback((id: string) => {
    setScenarios((prev) =>
      prev.map((s) => (s.id === id ? { ...s, is_mitigated: true } : s)),
    );
    setStats((prev) =>
      prev ? { ...prev, mitigated_count: prev.mitigated_count + 1 } : prev,
    );
  }, []);

  /* ── derived stats ── */
  const avgImpact = useMemo(() => {
    if (scenarios.length === 0) return 0;
    return scenarios.reduce((sum, s) => sum + s.impact_score, 0) / scenarios.length;
  }, [scenarios]);

  /* ── loading state ── */
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading scenarios...</p>
        </div>
      </div>
    );
  }

  /* ── error state ── */
  if (error && scenarios.length === 0) {
    return (
      <div>
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Find & Fix</h1>
          <p className="text-sm text-slate-400 mt-1">Identify attack paths and remediate agent security risks</p>
        </div>
        <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <p className="text-slate-500 mb-1 font-medium">Unable to load data</p>
          <p className="text-sm text-slate-400 max-w-md mx-auto">{error}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const criticalCount = stats?.by_severity?.critical ?? 0;
  const mitigatedCount = stats?.mitigated_count ?? 0;
  const totalCount = stats?.total ?? scenarios.length;

  return (
    <div>
      {/* ─── Page Header ─── */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Find & Fix</h1>
        <p className="text-sm text-slate-400 mt-1">Identify attack paths and remediate agent security risks</p>
      </div>

      {/* ─── Risk Overview Bar ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <RiskCard
          label="Total Scenarios"
          value={totalCount}
          color="bg-blue-50"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
            </svg>
          }
        />
        <RiskCard
          label="Critical Risks"
          value={criticalCount}
          color="bg-red-50"
          pulse={criticalCount > 0}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          }
        />
        <RiskCard
          label="Mitigated"
          value={`${mitigatedCount}/${totalCount}`}
          color="bg-emerald-50"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
        <RiskCard
          label="Avg Impact Score"
          value={`${avgImpact.toFixed(1)}/10`}
          color="bg-amber-50"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          }
        />
      </div>

      {/* ─── Filter Bar ─── */}
      <div className="bg-white border border-slate-200/80 rounded-xl px-5 py-4 mb-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {/* Severity */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Severity</span>
            <div className="flex gap-1">
              <FilterPill active={severity === 'all'} onClick={() => setSeverity('all')}>
                All
              </FilterPill>
              {SEVERITY_OPTIONS.map((s) => (
                <FilterPill key={s} active={severity === s} onClick={() => setSeverity(s)}>
                  {capitalize(s)}
                </FilterPill>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="hidden md:block w-px h-6 bg-slate-200" />

          {/* Attack Vector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Vector</span>
            <div className="flex flex-wrap gap-1">
              <FilterPill active={vector === 'all'} onClick={() => setVector('all')}>
                All
              </FilterPill>
              {VECTOR_OPTIONS.map((v) => (
                <FilterPill key={v} active={vector === v} onClick={() => setVector(v)}>
                  {VECTOR_LABELS[v]?.icon} {VECTOR_LABELS[v]?.label ?? v}
                </FilterPill>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="hidden md:block w-px h-6 bg-slate-200" />

          {/* SaaS */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">SaaS</span>
            <div className="flex gap-1">
              <FilterPill active={saas === 'all'} onClick={() => setSaas('all')}>
                All
              </FilterPill>
              {SAAS_OPTIONS.map((s) => (
                <FilterPill key={s} active={saas === s} onClick={() => setSaas(s)}>
                  {capitalize(s)}
                </FilterPill>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="hidden md:block w-px h-6 bg-slate-200" />

          {/* Show Mitigated toggle */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showMitigated}
              onChange={(e) => setShowMitigated(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 accent-blue-600"
            />
            <span className="text-xs text-slate-500 font-medium">Show Mitigated</span>
          </label>
        </div>
      </div>

      {/* ─── Results count ─── */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-slate-500">
          Showing <span className="font-semibold text-slate-700">{filtered.length}</span>{' '}
          scenario{filtered.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* ─── Scenario Cards ─── */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <p className="text-slate-500 font-medium mb-1">No scenarios match your filters</p>
          <p className="text-sm text-slate-400">Try adjusting your filter criteria above.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((scenario) => (
            <ScenarioCard key={scenario.id} scenario={scenario} onMitigate={handleMitigate} />
          ))}
        </div>
      )}
    </div>
  );
}
