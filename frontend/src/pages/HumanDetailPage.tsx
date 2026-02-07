import { useParams, Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import api from '../api/client';
import { mockHumans, mockAgents } from '../api/mockData';
import type { Human, Agent, Fingerprint, TimelineEntry } from '../types';

/* ── Shared hash + color palettes ── */
const HUMAN_COLORS = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#2563eb', '#0284c7', '#6d28d9'];
const SKIN_TONES = ['#FFDBB4', '#F5C7A1', '#E8B48A', '#D4956B', '#C68642', '#8D5524'];
const HAIR_COLORS = ['#2C1B0E', '#4A3222', '#8B6914', '#C9753D', '#D4A76A', '#1A1A2E'];
const SHIRT_COLORS = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899'];
const AGENT_COLORS = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#6366f1', '#0284c7', '#7c3aed', '#2563eb', '#4f46e5'];

const SAAS_COLORS: Record<string, string> = {
  snowflake: '#3b82f6', linear: '#8b5cf6', salesforce: '#0ea5e9',
  slack: '#10b981', gmail: '#ef4444', 'snowflake-mcp': '#3b82f6',
};
const SAAS_ICONS: Record<string, string> = {
  snowflake: '\u2744\uFE0F', 'snowflake-mcp': '\u2744\uFE0F', linear: '\uD83D\uDCCB',
  salesforce: '\u2601\uFE0F', slack: '\uD83D\uDCAC', gmail: '\u2709\uFE0F',
};

function hashStr(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

interface PersonVariant { skin: string; hair: string; shirt: string; hairStyle: string; }
function getPersonVariant(name: string): PersonVariant {
  const h = hashStr(name);
  return {
    skin: SKIN_TONES[h % SKIN_TONES.length],
    hair: HAIR_COLORS[(h >> 3) % HAIR_COLORS.length],
    shirt: SHIRT_COLORS[(h >> 6) % SHIRT_COLORS.length],
    hairStyle: (['short', 'medium', 'long', 'curly', 'bun', 'bob'] as const)[(h >> 9) % 6],
  };
}

function HairPath({ style, color }: { style: string; color: string }) {
  switch (style) {
    case 'short': return <><ellipse cx="24" cy="13" rx="9.5" ry="8" fill={color} /><rect x="14.5" y="13" width="19" height="4" rx="2" fill={color} /></>;
    case 'medium': return <><ellipse cx="24" cy="12.5" rx="10" ry="8.5" fill={color} /><path d="M14 15c0 0-1 8 0 12h3c-1-4-1-9 0-12z" fill={color} opacity="0.9" /><path d="M34 15c0 0 1 8 0 12h-3c1-4 1-9 0-12z" fill={color} opacity="0.9" /></>;
    case 'long': return <><ellipse cx="24" cy="12" rx="10.5" ry="9" fill={color} /><path d="M13.5 14c-1 4-1.5 10-0.5 16h3.5c-1.5-6-1-12 0-16z" fill={color} opacity="0.85" /><path d="M34.5 14c1 4 1.5 10 0.5 16h-3.5c1.5-6 1-12 0-16z" fill={color} opacity="0.85" /></>;
    case 'curly': return <><ellipse cx="24" cy="12" rx="11" ry="9" fill={color} /><circle cx="14" cy="16" r="3" fill={color} opacity="0.7" /><circle cx="34" cy="16" r="3" fill={color} opacity="0.7" /><circle cx="15" cy="12" r="2.5" fill={color} opacity="0.5" /><circle cx="33" cy="12" r="2.5" fill={color} opacity="0.5" /></>;
    case 'bun': return <><ellipse cx="24" cy="13" rx="9.5" ry="8" fill={color} /><circle cx="24" cy="5" r="5" fill={color} /></>;
    case 'bob': return <><ellipse cx="24" cy="12.5" rx="10.5" ry="8.5" fill={color} /><path d="M13.5 14c0 0-1 5-0.5 10h4c-1-5 0-10 0-10z" fill={color} opacity="0.85" /><path d="M34.5 14c0 0 1 5 0.5 10h-4c1-5 0-10 0-10z" fill={color} opacity="0.85" /></>;
    default: return <ellipse cx="24" cy="13" rx="9.5" ry="8" fill={color} />;
  }
}

function PersonCircle({ name, size = 76, onClick, className = '' }: { name: string; size?: number; onClick?: () => void; className?: string }) {
  const color = HUMAN_COLORS[hashStr(name) % HUMAN_COLORS.length];
  const v = getPersonVariant(name);
  return (
    <div
      className={`rounded-full flex items-center justify-center shadow-md overflow-hidden ${onClick ? 'cursor-pointer hover:shadow-xl transition-shadow' : ''} ${className}`}
      style={{ width: size, height: size, border: `3px solid ${color}`, background: '#f0f5ff' }}
      onClick={onClick}
    >
      <svg width={size * 0.85} height={size * 0.85} viewBox="0 0 48 48" fill="none">
        <ellipse cx="24" cy="46" rx="16" ry="12" fill={v.shirt} />
        <ellipse cx="24" cy="46" rx="16" ry="12" fill="white" opacity="0.15" />
        <rect x="20" y="28" width="8" height="6" rx="3" fill={v.skin} />
        <ellipse cx="24" cy="20" rx="10" ry="11" fill={v.skin} />
        <HairPath style={v.hairStyle} color={v.hair} />
        <ellipse cx="20" cy="21" rx="1.5" ry="1.8" fill="#2d2d2d" />
        <ellipse cx="28" cy="21" rx="1.5" ry="1.8" fill="#2d2d2d" />
        <circle cx="20.5" cy="20.5" r="0.5" fill="white" />
        <circle cx="28.5" cy="20.5" r="0.5" fill="white" />
        <path d="M17.5 18.5c1-1.2 3-1.5 4.5-0.8" stroke="#3d3d3d" strokeWidth="0.7" strokeLinecap="round" fill="none" />
        <path d="M26 17.7c1.5-0.7 3.5-0.4 4.5 0.8" stroke="#3d3d3d" strokeWidth="0.7" strokeLinecap="round" fill="none" />
        <path d="M23 23.5c0.5 0.5 1.5 0.5 2 0" stroke={v.skin} strokeWidth="0.8" fill="none" filter="brightness(0.85)" />
        <path d="M20.5 26c1.5 2 5.5 2 7 0" stroke="#c97070" strokeWidth="0.8" strokeLinecap="round" fill="none" />
        <ellipse cx="14" cy="21" rx="1.5" ry="2.5" fill={v.skin} />
        <ellipse cx="34" cy="21" rx="1.5" ry="2.5" fill={v.skin} />
      </svg>
    </div>
  );
}

/* ── Platform-specific agent icon (official brand logos) ── */
function PlatformIconSvg({ platform, color, size }: { platform: string; color: string; size: number }) {
  const p = platform.toLowerCase();
  if (p === 'cursor') {
    /* Cursor official logo — dark hexagonal 3D cube with white cursor arrow */
    const s = size * 0.86;
    return (
      <svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <polygon points="14,1.5 25,7.8 25,20.2 14,26.5 3,20.2 3,7.8" fill="#3a3a3a" />
        <polygon points="14,1.5 25,7.8 14,14 3,7.8" fill="#5c5c5c" />
        <polygon points="3,7.8 14,14 14,26.5 3,20.2" fill="#474747" />
        <polygon points="25,7.8 25,20.2 14,26.5 14,14" fill="#2a2a2a" />
        <polygon points="8.5,20.5 13,5.5 23,14" fill="white" />
      </svg>
    );
  }
  if (p === 'n8n') {
    /* n8n official logo — coral connected donut nodes */
    const s = size * 0.80;
    const nc = '#FF6D5A';
    return (
      <svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <path d="M4.5 19H11" stroke={nc} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M11 19C14 19 16 12 20 8" stroke={nc} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M15.5 13.5C18 16 21 18 24 19" stroke={nc} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <circle cx="4.5" cy="19" r="3.3" fill={nc} />
        <circle cx="4.5" cy="19" r="1.4" fill="white" />
        <circle cx="11" cy="19" r="3.3" fill={nc} />
        <circle cx="11" cy="19" r="1.4" fill="white" />
        <circle cx="20" cy="8" r="3.3" fill={nc} />
        <circle cx="20" cy="8" r="1.4" fill="white" />
        <circle cx="24" cy="19" r="3.3" fill={nc} />
        <circle cx="24" cy="19" r="1.4" fill="white" />
      </svg>
    );
  }
  /* Default: cloud + gear (generic SaaS agent) */
  const s = size * 0.6;
  return (
    <svg width={s} height={s} viewBox="0 0 28 28" fill="none">
      <path d="M8 18h12a5 5 0 0 0 1-9.9 6 6 0 0 0-11.3-1A4.5 4.5 0 0 0 8 18z" fill={color} opacity="0.15" stroke={color} strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="14" cy="13" r="2.5" stroke={color} strokeWidth="1.2" fill="white" />
      <circle cx="14" cy="13" r="1" fill={color} />
    </svg>
  );
}

/* ── Fingerprint Overlay ── */
function FingerprintOverlay({ fingerprint, humanName, onClose }: { fingerprint: Fingerprint; humanName: string; onClose: () => void }) {
  const usage = fingerprint.saas_usage_summary || {};
  const usageEntries = Object.entries(usage).map(([tool, detail]) => ({
    tool,
    perDay: detail?.queries_per_day ?? detail?.issues_per_day ?? 0,
    commonTables: detail?.common_tables ?? [],
    commonActions: detail?.common_actions ?? [],
  }));
  const maxUsage = Math.max(...usageEntries.map(e => e.perDay), 1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg mx-4 overflow-hidden"
        style={{ animation: 'animate-in 0.25s ease-out, scale-in 0.2s ease-out' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 px-6 py-5 border-b border-slate-200/60">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] text-blue-500 uppercase tracking-wider font-bold mb-1">Behavioral Fingerprint</p>
              <h2 className="text-xl font-bold text-slate-900">{humanName}</h2>
              <p className="text-xs text-slate-500 mt-0.5">What this person regularly does across connected SaaS tools</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/80 border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-white transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5 max-h-[60vh] overflow-y-auto">
          {/* Risk score */}
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold w-24">Risk Score</span>
            <div className="flex-1 flex items-center gap-3">
              <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(fingerprint.risk_score * 100, 100)}%`,
                    backgroundColor: fingerprint.risk_score <= 0.3 ? '#10b981' : fingerprint.risk_score <= 0.6 ? '#f59e0b' : '#ef4444',
                  }}
                />
              </div>
              <span className={`text-sm font-bold ${
                fingerprint.risk_score <= 0.3 ? 'text-emerald-600' : fingerprint.risk_score <= 0.6 ? 'text-amber-600' : 'text-red-600'
              }`}>
                {(fingerprint.risk_score * 10).toFixed(1)}/10
              </span>
            </div>
          </div>

          {/* Active hours */}
          {fingerprint.active_hours && (
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold w-24">Active Hours</span>
              <div className="flex items-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-400"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                <span className="text-sm font-medium text-slate-700">
                  {fingerprint.active_hours.start} – {fingerprint.active_hours.end}
                </span>
                {fingerprint.active_hours.timezone && (
                  <span className="text-xs text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">{fingerprint.active_hours.timezone}</span>
                )}
              </div>
            </div>
          )}

          {/* SaaS usage per tool */}
          {usageEntries.length > 0 && (
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-3">Regular SaaS Activity</p>
              <div className="space-y-4">
                {usageEntries.map(({ tool, perDay, commonTables, commonActions }) => {
                  const color = SAAS_COLORS[tool.toLowerCase()] || '#64748b';
                  const icon = SAAS_ICONS[tool.toLowerCase()] || '\uD83D\uDD27';
                  const pct = perDay > 0 ? Math.max(6, (perDay / maxUsage) * 100) : 0;
                  return (
                    <div key={tool} className="bg-slate-50/80 rounded-xl p-4 border border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{icon}</span>
                          <span className="text-sm font-semibold capitalize" style={{ color }}>{tool}</span>
                        </div>
                        <span className="text-sm font-bold" style={{ color }}>{perDay}/day</span>
                      </div>
                      {/* Usage bar */}
                      <div className="h-2 bg-slate-200/60 rounded-full overflow-hidden mb-3">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
                      </div>
                      {/* Common tables */}
                      {commonTables.length > 0 && (
                        <div className="mb-2">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Common tables: </span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {commonTables.map(t => (
                              <span key={t} className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-mono">{t}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {/* Common actions */}
                      {commonActions.length > 0 && (
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Common actions: </span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {commonActions.map(a => (
                              <span key={a} className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 border border-blue-100 text-blue-700 font-medium">{a}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Common actions across all SaaS */}
          {fingerprint.common_actions && fingerprint.common_actions.length > 0 && (
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-2">All Frequent Actions</p>
              <div className="flex flex-wrap gap-1.5">
                {fingerprint.common_actions.map(action => (
                  <span key={action} className="text-[11px] px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 font-medium">{action}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3">
          <p className="text-[10px] text-slate-400">
            Updated {new Date(fingerprint.last_updated).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
          <p className="text-[10px] text-slate-500 italic bg-amber-50/80 border border-amber-100 rounded-md px-2 py-0.5">
            Based on SaaS audit logs, not agent activity
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Radial Agent Layout ── */
interface SaasBreakdown {
  tool: string;
  total: number;
  correlated: number;
  lastActivity: string | null;
}

/** Compute orbit radius & node width based on agent count so nodes don't overlap */
function orbitMetrics(agentCount: number) {
  let radius: number;
  let nodeWidth: number;
  if (agentCount <= 2) { radius = 150; nodeWidth = 120; }
  else if (agentCount <= 3) { radius = 160; nodeWidth = 115; }
  else if (agentCount <= 4) { radius = 175; nodeWidth = 110; }
  else if (agentCount <= 5) { radius = 195; nodeWidth = 105; }
  else { radius = 210; nodeWidth = 100; }
  return { radius, nodeWidth };
}

export default function HumanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [human, setHuman] = useState<Human | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fingerprint, setFingerprint] = useState<Fingerprint | null>(null);
  const [showFingerprint, setShowFingerprint] = useState(false);
  const [saasBreakdown, setSaasBreakdown] = useState<SaasBreakdown[]>([]);
  const [saasLoading, setSaasLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const [humanData, agentsData] = await Promise.all([api.getHuman(id!), api.getHumanAgents(id!)]);
        if (!cancelled) {
          setHuman(humanData ? { ...humanData, platforms: humanData.platforms ?? [] } : null);
          setAgents(agentsData);
        }
        // Fetch fingerprint
        try {
          const fp = await api.getFingerprints();
          const match = fp.find((f: Fingerprint) => f.human_id === id);
          if (match && !cancelled) setFingerprint(match);
        } catch { /* no fingerprint available */ }
      } catch {
        if (!cancelled) {
          const mh = mockHumans.find(h => h.id === id) ?? null;
          setHuman(mh);
          setAgents(mockAgents.filter(a => a.human_id === id));
          if (!mh) setError('Human not found');
        }
      } finally { if (!cancelled) setLoading(false); }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [id]);

  /* Fetch timelines → aggregate by SaaS tool */
  useEffect(() => {
    if (agents.length === 0) return;
    let cancelled = false;
    async function fetchTimelines() {
      setSaasLoading(true);
      try {
        const timelines = await Promise.all(
          agents.map(a => api.getAgentTimeline(a.id).catch(() => [] as TimelineEntry[])),
        );
        if (cancelled) return;
        const map = new Map<string, { total: number; correlated: number; lastActivity: string | null }>();
        for (const tl of timelines) {
          for (const entry of tl as TimelineEntry[]) {
            const tool = (entry.action.tool_name || entry.action.mcp_server || 'unknown').toLowerCase();
            const existing = map.get(tool) || { total: 0, correlated: 0, lastActivity: null };
            existing.total += 1;
            if (entry.correlation) existing.correlated += 1;
            const ts = entry.action.timestamp;
            if (!existing.lastActivity || ts > existing.lastActivity) existing.lastActivity = ts;
            map.set(tool, existing);
          }
        }
        setSaasBreakdown(
          Array.from(map.entries()).map(([tool, v]) => ({ tool, ...v })).sort((a, b) => b.total - a.total),
        );
      } catch { /* ignore */ }
      finally { if (!cancelled) setSaasLoading(false); }
    }
    fetchTimelines();
    return () => { cancelled = true; };
  }, [agents]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !human) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-500">{error || 'Not found'}</p>
        <Link to="/" className="text-sm text-blue-600 hover:underline mt-4 inline-block">&larr; Back</Link>
      </div>
    );
  }

  const activeCount = agents.filter(a => a.status === 'active').length;
  const deadCount = agents.length - activeCount;
  const humanColor = HUMAN_COLORS[hashStr(human.name) % HUMAN_COLORS.length];
  const { radius: ORBIT_RADIUS, nodeWidth: AGENT_NODE_W } = orbitMetrics(agents.length);

  return (
    <div>
      {/* Breadcrumb */}
      <Link to="/" className="text-sm text-slate-400 hover:text-slate-600 mb-6 inline-flex items-center gap-1.5 font-medium">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
        Organization
      </Link>

      {/* ═══ Radial Hub: Human in center, agents orbiting ═══ */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden mb-8">
        {/* Stats bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-100 bg-slate-50/50">
          <div>
            <h1 className="text-lg font-bold text-slate-900">{human.name}</h1>
            <p className="text-xs text-slate-400">{human.email}{human.organization ? ` · ${human.organization}` : ''}</p>
          </div>
          <div className="flex items-center gap-3 text-center">
            <div className="px-3 py-1.5 bg-white rounded-lg border border-slate-100">
              <p className="text-base font-bold text-slate-800">{agents.length}</p>
              <p className="text-[9px] text-slate-400 font-medium uppercase tracking-wider">Agents</p>
            </div>
            <div className="px-3 py-1.5 bg-emerald-50 rounded-lg border border-emerald-100">
              <p className="text-base font-bold text-emerald-700">{activeCount}</p>
              <p className="text-[9px] text-emerald-500 font-medium uppercase tracking-wider">Active</p>
            </div>
            {deadCount > 0 && (
              <div className="px-3 py-1.5 bg-red-50 rounded-lg border border-red-100">
                <p className="text-base font-bold text-red-600">{deadCount}</p>
                <p className="text-[9px] text-red-400 font-medium uppercase tracking-wider">Ended</p>
              </div>
            )}
          </div>
        </div>

        {/* Radial orbit area */}
        <div className="flex items-center justify-center py-10 px-6 overflow-x-auto">
          <div className="relative flex-shrink-0" style={{ width: ORBIT_RADIUS * 2 + 140, height: ORBIT_RADIUS * 2 + 140, minWidth: ORBIT_RADIUS * 2 + 140 }}>
            {/* Orbit ring */}
            <div
              className="absolute rounded-full border border-dashed border-slate-200/50"
              style={{
                width: ORBIT_RADIUS * 2,
                height: ORBIT_RADIUS * 2,
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
              }}
            />

            {/* Center: Human avatar */}
            <div className="absolute" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 10 }}>
              <div className="flex flex-col items-center">
                <div className="relative" style={{ filter: 'drop-shadow(0 0 12px rgba(59, 130, 246, 0.18))' }}>
                  <PersonCircle
                    name={human.name}
                    size={100}
                    onClick={fingerprint ? () => setShowFingerprint(true) : undefined}
                    className={fingerprint ? 'ring-4 ring-blue-100 hover:ring-blue-200 transition-all' : ''}
                  />
                  {fingerprint && (
                    <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 border-2 border-white flex items-center justify-center shadow-md">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                        <path d="M12 18c-3.3 0-6-2.7-6-6s2.7-6 6-6" />
                        <path d="M12 14c-1.1 0-2-.9-2-2s.9-2 2-2" />
                        <path d="M12 22c-5.5 0-10-4.5-10-10S6.5 2 12 2s10 4.5 10 10" />
                        <path d="M12 10v4" />
                      </svg>
                    </div>
                  )}
                </div>
                {fingerprint && (
                  <button
                    onClick={() => setShowFingerprint(true)}
                    className="mt-2.5 text-[10px] text-blue-600 hover:text-white bg-blue-50 hover:bg-blue-600 border border-blue-200 hover:border-blue-600 font-semibold px-3 py-1 rounded-full transition-all"
                  >
                    View fingerprint
                  </button>
                )}
              </div>
            </div>

            {/* Orbiting agents */}
            {agents.map((agent, i) => {
              const angle = (2 * Math.PI * i) / agents.length - Math.PI / 2; // start from top
              const x = Math.cos(angle) * ORBIT_RADIUS;
              const y = Math.sin(angle) * ORBIT_RADIUS;
              const isDead = agent.status === 'inactive';
              const agentColor = isDead ? '#94a3b8' : AGENT_COLORS[hashStr(agent.id) % AGENT_COLORS.length];
              const bgLight = isDead ? '#f1f5f9' : agentColor + '10';

              return (
                <div key={agent.id} className="absolute" style={{ top: '50%', left: '50%', zIndex: 5 }}>
                  {/* Connector line from center to agent */}
                  <svg
                    className="absolute pointer-events-none"
                    style={{ top: 0, left: 0, overflow: 'visible' }}
                    width="0"
                    height="0"
                  >
                    <line
                      x1={0} y1={0}
                      x2={x} y2={y}
                      stroke={isDead ? '#e2e8f0' : humanColor}
                      strokeWidth="1.5"
                      strokeDasharray={isDead ? '4 3' : 'none'}
                      opacity={isDead ? 0.18 : 0.35}
                    />
                  </svg>

                  {/* Agent node */}
                  <Link
                    to={`/agents/${agent.id}`}
                    className={`absolute flex flex-col items-center group ${isDead ? 'opacity-60' : ''}`}
                    style={{
                      transform: `translate(calc(${x}px - 50%), calc(${y}px - 50%))`,
                      width: AGENT_NODE_W,
                    }}
                  >
                    <div
                      className={`rounded-full flex items-center justify-center shadow-sm transition-all duration-200 ${isDead ? '' : 'group-hover:shadow-md group-hover:scale-110'}`}
                      style={{ width: 52, height: 52, border: `2.5px solid ${agentColor}`, background: bgLight }}
                    >
                      <PlatformIconSvg platform={agent.platform} color={agentColor} size={52} />
                    </div>
                    <p className={`mt-1.5 text-[10px] font-medium text-center leading-tight line-clamp-2 px-1 transition-colors ${
                      isDead ? 'text-slate-400 line-through' : 'text-slate-600 group-hover:text-blue-600'
                    }`}>
                      {agent.purpose || agent.platform}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="text-[9px] text-slate-400">{agent.action_count} actions</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${isDead ? 'bg-red-400' : 'bg-emerald-400'}`} />
                    </div>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-md mt-0.5 font-medium ${
                      agent.platform.toLowerCase() === 'n8n'
                        ? 'bg-orange-50 text-orange-500 border border-orange-200'
                        : agent.platform.toLowerCase() === 'cursor'
                        ? 'bg-violet-50 text-violet-500 border border-violet-200'
                        : 'bg-sky-50 text-sky-500 border border-sky-200'
                    }`}>
                      {agent.platform}
                    </span>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 pb-4 text-[10px] text-slate-400 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /> Active
          </span>
          <span className="w-px h-3 bg-slate-200" />
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-400" /> Ended
          </span>
          {fingerprint && (
            <>
              <span className="w-px h-3 bg-slate-200" />
              <span className="flex items-center gap-1.5 text-blue-400">
                <span className="w-2 h-2 rounded-full bg-blue-400 ring-2 ring-blue-200" />
                Click avatar for fingerprint
              </span>
            </>
          )}
        </div>
      </div>

      {/* ── SaaS Activity Overview ── */}
      {agents.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-slate-900 mb-4">SaaS Activity Overview</h2>

          {saasLoading ? (
            <div className="flex items-center justify-center py-12 bg-white border border-slate-200 rounded-2xl shadow-sm">
              <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="ml-3 text-sm text-slate-400">Loading activity data...</span>
            </div>
          ) : saasBreakdown.length === 0 ? (
            <div className="text-center py-12 bg-white border border-slate-200 rounded-2xl shadow-sm">
              <p className="text-slate-400 text-sm">No SaaS activity recorded yet.</p>
            </div>
          ) : (
            <>
              {/* Summary cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
                {saasBreakdown.map(item => {
                  const color = SAAS_COLORS[item.tool] || '#64748b';
                  const icon = SAAS_ICONS[item.tool] || '\uD83D\uDD27';
                  return (
                    <div key={item.tool} className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow" style={{ borderLeft: `4px solid ${color}` }}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-lg">{icon}</span>
                        <span className="text-sm font-semibold text-slate-800 capitalize">{item.tool.replace('-mcp', '')}</span>
                      </div>
                      <div className="flex items-baseline gap-3">
                        <div>
                          <p className="text-xl font-bold" style={{ color }}>{item.total}</p>
                          <p className="text-[10px] text-slate-400 uppercase tracking-wider font-medium">Actions</p>
                        </div>
                        <div>
                          <p className="text-lg font-bold text-emerald-600">{item.correlated}</p>
                          <p className="text-[10px] text-slate-400 uppercase tracking-wider font-medium">Correlated</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Breakdown table */}
              <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/60">
                      <th className="text-left px-5 py-3 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">SaaS Tool</th>
                      <th className="text-right px-5 py-3 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Actions</th>
                      <th className="text-right px-5 py-3 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Correlated</th>
                      <th className="text-right px-5 py-3 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Last Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saasBreakdown.map(item => {
                      const color = SAAS_COLORS[item.tool] || '#64748b';
                      const icon = SAAS_ICONS[item.tool] || '\uD83D\uDD27';
                      return (
                        <tr key={item.tool} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2 h-2 rounded-full" style={{ background: color }} />
                              <span className="text-base">{icon}</span>
                              <span className="font-medium text-slate-800 capitalize">{item.tool.replace('-mcp', '')}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-slate-700">{item.total}</td>
                          <td className="px-5 py-3 text-right">
                            <span className={`font-semibold ${item.correlated > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>{item.correlated}</span>
                          </td>
                          <td className="px-5 py-3 text-right text-slate-400 text-xs">
                            {item.lastActivity ? new Date(item.lastActivity).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '\u2014'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Fingerprint Overlay ── */}
      {showFingerprint && fingerprint && (
        <FingerprintOverlay
          fingerprint={fingerprint}
          humanName={human.name}
          onClose={() => setShowFingerprint(false)}
        />
      )}
    </div>
  );
}
