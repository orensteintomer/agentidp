import { useParams, Link } from 'react-router-dom';
import { useState, useEffect, useMemo } from 'react';
import api from '../api/client';
import { mockAgents, mockActions } from '../api/mockData';
import type { Agent, TimelineEntry } from '../types';

/* ── SaaS / tool icon map ── */
const TOOL_ICONS: Record<string, { icon: string; color: string; bg: string; border: string }> = {
  'snowflake-mcp': { icon: '\u2744\uFE0F', color: 'text-cyan-700', bg: 'bg-cyan-50', border: 'border-cyan-200' },
  snowflake:       { icon: '\u2744\uFE0F', color: 'text-cyan-700', bg: 'bg-cyan-50', border: 'border-cyan-200' },
  gmail:           { icon: '\u2709\uFE0F', color: 'text-red-700',  bg: 'bg-red-50',  border: 'border-red-200' },
  salesforce:      { icon: '\u2601\uFE0F', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  Shell:           { icon: '\u26A1', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  Read:            { icon: '\uD83D\uDCC4', color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200' },
  Write:           { icon: '\u270F\uFE0F', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  Grep:            { icon: '\uD83D\uDD0D', color: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-200' },
  // n8n node types
  Salesforce:      { icon: '☁️', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  Slack:           { icon: '💬', color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
  'HTTP Request':  { icon: '🌐', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  Spreadsheet:     { icon: '📊', color: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200' },
  Set:             { icon: '⚙️', color: 'text-gray-600', bg: 'bg-gray-50', border: 'border-gray-200' },
  IF:              { icon: '🔀', color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
  Merge:           { icon: '🔄', color: 'text-teal-700', bg: 'bg-teal-50', border: 'border-teal-200' },
  Gmail:           { icon: '✉️', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
};

function getToolMeta(entry: TimelineEntry) {
  const name = entry.action.mcp_server || entry.action.tool_name || entry.action.action_type;
  return TOOL_ICONS[name] ?? { icon: '\uD83D\uDD27', color: 'text-slate-500', bg: 'bg-slate-50', border: 'border-slate-200' };
}

function getToolLabel(entry: TimelineEntry) {
  if (entry.action.mcp_server) return entry.action.mcp_server.replace('-mcp', '');
  return entry.action.tool_name || entry.action.action_type;
}

function formatDate(iso: string) {
  try { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  catch { return ''; }
}

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

/* ── Platform-specific agent icon ── */
const AGENT_COLORS_DETAIL = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#6366f1', '#0284c7', '#7c3aed', '#2563eb', '#4f46e5'];
function hashStrDetail(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function AgentPlatformIcon({ agentId, platform, size = 48, isDead = false }: { agentId: string; platform: string; size?: number; isDead?: boolean }) {
  const color = isDead ? '#94a3b8' : AGENT_COLORS_DETAIL[hashStrDetail(agentId) % AGENT_COLORS_DETAIL.length];
  const bgLight = isDead ? '#f1f5f9' : color + '12';
  const p = platform.toLowerCase();

  let svgContent;
  if (p === 'cursor') {
    /* Cursor official logo — dark hexagonal 3D cube with white cursor arrow */
    const s = size * 0.86;
    svgContent = (
      <svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <polygon points="14,1.5 25,7.8 25,20.2 14,26.5 3,20.2 3,7.8" fill="#3a3a3a" />
        <polygon points="14,1.5 25,7.8 14,14 3,7.8" fill="#5c5c5c" />
        <polygon points="3,7.8 14,14 14,26.5 3,20.2" fill="#474747" />
        <polygon points="25,7.8 25,20.2 14,26.5 14,14" fill="#2a2a2a" />
        <polygon points="8.5,20.5 13,5.5 23,14" fill="white" />
      </svg>
    );
  } else if (p === 'n8n') {
    /* n8n official logo — coral connected donut nodes */
    const s = size * 0.80;
    const nc = '#FF6D5A';
    svgContent = (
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
  } else {
    /* Default: cloud + gear (generic SaaS agent) */
    const s = size * 0.55;
    svgContent = (
      <svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <path d="M8 18h12a5 5 0 0 0 1-9.9 6 6 0 0 0-11.3-1A4.5 4.5 0 0 0 8 18z" fill={color} opacity="0.15" stroke={color} strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="14" cy="13" r="2.5" stroke={color} strokeWidth="1.2" fill="white" />
        <circle cx="14" cy="13" r="1" fill={color} />
        <line x1="14" y1="9.5" x2="14" y2="10.5" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="14" y1="15.5" x2="14" y2="16.5" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="10.5" y1="13" x2="11.5" y2="13" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="16.5" y1="13" x2="17.5" y2="13" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <div
      className="rounded-full flex items-center justify-center shadow-sm shrink-0"
      style={{ width: size, height: size, border: `2.5px solid ${color}`, background: bgLight }}
    >
      {svgContent}
    </div>
  );
}

export default function AgentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [correlating, setCorrelating] = useState(false);
  const [correlationMsg, setCorrelationMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        const [agentData, timelineData] = await Promise.all([
          api.getAgent(id!),
          api.getAgentTimeline(id!).catch(() => [] as TimelineEntry[]),
        ]);
        if (!cancelled) {
          setAgent(agentData);
          const sorted = [...(timelineData as TimelineEntry[])].sort(
            (a, b) => new Date(a.action.timestamp).getTime() - new Date(b.action.timestamp).getTime(),
          );
          setTimeline(sorted);
        }
      } catch {
        if (!cancelled) {
          const ma = mockAgents.find(a => a.id === id) ?? null;
          const mt = mockActions.filter(a => a.agent_id === id).map(a => ({ action: a, correlation: a.correlation ?? null, audit_log: a.correlation?.audit_log ?? null }) as TimelineEntry);
          setAgent(ma); setTimeline(mt);
          if (!ma) setError('Agent not found');
        }
      } finally { if (!cancelled) setLoading(false); }
    }
    fetchData();
    return () => { cancelled = true; };
  }, [id]);

  async function handleRefreshCorrelations() {
    if (!id) return;
    try {
      setCorrelating(true); setCorrelationMsg(null);
      await api.triggerCorrelation(id);
      const td = await api.getAgentTimeline(id);
      setTimeline([...(td as TimelineEntry[])].sort((a, b) => new Date(a.action.timestamp).getTime() - new Date(b.action.timestamp).getTime()));
      setCorrelationMsg('Correlations refreshed');
    } catch { setCorrelationMsg('Failed'); }
    finally { setCorrelating(false); setTimeout(() => setCorrelationMsg(null), 4000); }
  }

  const timelineRange = useMemo(() => {
    if (!agent) return { start: 0, end: 0 };
    return { start: new Date(agent.created_at).getTime(), end: Date.now() };
  }, [agent]);

  function getPosition(iso: string) {
    const t = new Date(iso).getTime();
    const { start, end } = timelineRange;
    if (end === start) return 50;
    return Math.max(3, Math.min(97, ((t - start) / (end - start)) * 100));
  }

  const selectedEntry = selectedIdx !== null ? timeline[selectedIdx] : null;
  const mcpActions = timeline.filter(e => e.action.action_type === 'mcp_call').length;
  const toolActions = timeline.length - mcpActions;
  const correlatedCount = timeline.filter(e => !!e.correlation).length;

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (error || !agent) return (
    <div className="text-center py-20">
      <p className="text-slate-500">{error || 'Agent not found'}</p>
      <Link to="/" className="text-sm text-blue-600 hover:underline mt-4 inline-block">&larr; Back</Link>
    </div>
  );

  const isDead = agent.status === 'inactive';

  return (
    <div>
      {/* Back to human */}
      <Link to={`/humans/${agent.human_id}`} className="text-sm text-slate-400 hover:text-slate-600 mb-6 inline-flex items-center gap-1.5 font-medium">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6" /></svg>
        Back to human
      </Link>

      {/* ── Identity Card ── */}
      <div className={`bg-white border rounded-2xl p-6 mb-6 shadow-sm ${isDead ? 'border-red-200/60' : 'border-slate-200/80'}`}>
        {/* Top row: icon + status + purpose */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-4 flex-1">
            <AgentPlatformIcon agentId={agent.id} platform={agent.platform} size={52} isDead={isDead} />
            <div className="flex-1">
              {agent.purpose && (
                <p className="text-base text-slate-700 italic leading-relaxed">&ldquo;{agent.purpose}&rdquo;</p>
              )}
            </div>
          </div>
          <span className={`text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5 ml-4 shrink-0 ${
            isDead
              ? 'bg-red-50 text-red-600 border border-red-200'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isDead ? 'bg-red-400 animate-pulse' : 'bg-emerald-400'}`} />
            {isDead ? 'Ended' : 'Active'}
          </span>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Agent ID</p>
              <p className="font-mono text-sm text-slate-700 truncate" title={agent.id}>{agent.id.slice(0, 12)}...</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Platform</p>
              <p className="text-sm capitalize text-slate-700">{agent.platform}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Model</p>
              <p className="text-sm text-slate-700">{agent.model || '\u2014'}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Date of Birth</p>
              <p className="text-sm text-slate-700">{new Date(agent.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Total Actions</p>
              <p className="text-sm font-semibold text-blue-600">{agent.action_count}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Correlated</p>
              <p className="text-sm font-semibold text-emerald-600">{correlatedCount}/{timeline.length}</p>
            </div>
          </div>
        </div>

        {agent.workspace && (
          <div className="mt-4 pt-3 border-t border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 font-semibold">Workspace</p>
            <p className="font-mono text-xs text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg inline-block border border-slate-100">{agent.workspace}</p>
          </div>
        )}
      </div>

      {/* ── Action breakdown ── */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-white border border-slate-200/80 rounded-xl px-4 py-4 shadow-sm hover:shadow-md transition-shadow text-center">
          <p className="text-2xl font-bold text-cyan-600">{mcpActions}</p>
          <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">MCP Calls</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl px-4 py-4 shadow-sm hover:shadow-md transition-shadow text-center">
          <p className="text-2xl font-bold text-amber-600">{toolActions}</p>
          <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Tool Calls</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-xl px-4 py-4 shadow-sm hover:shadow-md transition-shadow text-center">
          <p className="text-2xl font-bold text-emerald-600">{correlatedCount}</p>
          <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Correlated</p>
        </div>
      </div>

      {/* ── Timeline Header ── */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-semibold text-slate-900">Activity Timeline</h2>
        <div className="flex items-center gap-3">
          {correlationMsg && (
            <span className={`text-xs font-medium ${correlationMsg.includes('refresh') ? 'text-emerald-600' : 'text-red-500'}`}>
              {correlationMsg}
            </span>
          )}
          <button
            onClick={handleRefreshCorrelations}
            disabled={correlating}
            className="px-3.5 py-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 text-xs font-medium hover:bg-blue-100 transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            {correlating ? (
              <><div className="w-3 h-3 border border-blue-500 border-t-transparent rounded-full animate-spin" /> Correlating...</>
            ) : (
              <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
                Refresh Correlations
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── Horizontal Timeline ── */}
      {timeline.length > 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 mb-6 shadow-sm">
          {/* Legend */}
          <div className="flex items-center gap-5 mb-6 text-[11px] text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Correlated
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" /> Uncorrelated
            </span>
          </div>

          <div className="relative" style={{ minHeight: '140px' }}>
            {/* Main line */}
            <div className="absolute left-0 right-0 top-[62px] h-[2px] bg-gradient-to-r from-blue-400 via-blue-300 to-slate-200 rounded-full" />

            {/* Born marker */}
            <div className="absolute left-0 top-[40px] flex flex-col items-center" style={{ transform: 'translateX(-2px)' }}>
              <span className="text-[10px] text-blue-500 font-bold mb-1.5">Born</span>
              <div className="w-5 h-5 rounded-full bg-blue-500 border-[3px] border-white shadow-md shadow-blue-500/30 z-10" />
              <span className="text-[10px] text-slate-400 mt-1.5 font-medium">{formatDate(agent.created_at)}</span>
            </div>

            {/* Now marker */}
            <div className="absolute right-0 top-[40px] flex flex-col items-center" style={{ transform: 'translateX(2px)' }}>
              <span className="text-[10px] text-slate-400 font-bold mb-1.5">Now</span>
              <div className="w-5 h-5 rounded-full bg-slate-300 border-[3px] border-white shadow-md z-10" />
              <span className="text-[10px] text-slate-400 mt-1.5 font-medium">{formatDate(new Date().toISOString())}</span>
            </div>

            {/* Events */}
            {timeline.map((entry, idx) => {
              const pos = getPosition(entry.action.timestamp);
              const meta = getToolMeta(entry);
              const isCorrelated = !!entry.correlation;
              const isSelected = selectedIdx === idx;
              const isAbove = idx % 2 === 0;

              return (
                <div
                  key={entry.action.id}
                  className="absolute flex flex-col items-center cursor-pointer group"
                  style={{
                    left: `${pos}%`,
                    top: isAbove ? '0px' : '68px',
                    transform: 'translateX(-50%)',
                    zIndex: isSelected ? 30 : 10,
                  }}
                  onClick={() => setSelectedIdx(isSelected ? null : idx)}
                >
                  {isAbove ? (
                    <>
                      <span className={`text-[9px] font-bold mb-1 whitespace-nowrap uppercase tracking-wider transition-colors ${isSelected ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'}`}>
                        {getToolLabel(entry)}
                      </span>
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center text-sm transition-all shadow-sm
                        ${isSelected ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white scale-110' : 'group-hover:scale-105 group-hover:shadow-md'}
                        ${meta.bg} ${meta.border}`}>
                        {meta.icon}
                      </div>
                      <div className={`w-[2px] h-[10px] ${isCorrelated ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                      <div className={`w-3 h-3 rounded-full border-2 border-white shadow-sm ${isCorrelated ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    </>
                  ) : (
                    <>
                      <div className={`w-3 h-3 rounded-full border-2 border-white shadow-sm ${isCorrelated ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                      <div className={`w-[2px] h-[10px] ${isCorrelated ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center text-sm transition-all shadow-sm
                        ${isSelected ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white scale-110' : 'group-hover:scale-105 group-hover:shadow-md'}
                        ${meta.bg} ${meta.border}`}>
                        {meta.icon}
                      </div>
                      <span className={`text-[9px] font-bold mt-1 whitespace-nowrap uppercase tracking-wider transition-colors ${isSelected ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'}`}>
                        {getToolLabel(entry)}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center mb-6 shadow-sm">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-slate-300 mx-auto mb-3">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
          <p className="text-slate-400">No actions recorded yet.</p>
        </div>
      )}

      {/* ── Selected Event Detail ── */}
      {selectedEntry && (
        <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm animate-in">
          <div className="p-5 border-b border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className={`w-11 h-11 rounded-xl border flex items-center justify-center text-lg ${getToolMeta(selectedEntry).bg} ${getToolMeta(selectedEntry).border}`}>
                  {getToolMeta(selectedEntry).icon}
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-slate-800">
                    {selectedEntry.action.tool_name || selectedEntry.action.action_type}
                    {selectedEntry.action.mcp_server && (
                      <span className="text-blue-500 ml-2 font-normal text-xs">via {selectedEntry.action.mcp_server}</span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {formatDateTime(selectedEntry.action.timestamp)} &middot;
                    <span className={`ml-1 font-medium ${selectedEntry.action.action_type === 'mcp_call' ? 'text-cyan-600' : 'text-amber-600'}`}>
                      {selectedEntry.action.action_type === 'mcp_call' ? 'MCP Call' : 'Tool Call'}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selectedEntry.correlation && (
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                    {Math.round(selectedEntry.correlation.confidence_score * 100)}% match
                  </span>
                )}
                <button
                  onClick={() => setSelectedIdx(null)}
                  className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              </div>
            </div>
            {selectedEntry.action.raw_intent && (
              <p className="text-sm text-slate-500 italic bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">&ldquo;{selectedEntry.action.raw_intent}&rdquo;</p>
            )}
          </div>

          {selectedEntry.action.parameters && (() => {
            try {
              const params = JSON.parse(selectedEntry.action.parameters!);
              return (
                <div className="px-5 pt-1 pb-3">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-2 font-bold">Node Parameters</p>
                  <pre className="text-xs text-indigo-800 bg-indigo-50 rounded-lg p-3.5 overflow-x-auto font-mono whitespace-pre-wrap border border-indigo-100 leading-relaxed">
                    {JSON.stringify(params, null, 2)}
                  </pre>
                </div>
              );
            } catch { return null; }
          })()}

          {selectedEntry.correlation && selectedEntry.audit_log && (
            <div className="p-5 bg-gradient-to-b from-slate-50 to-white">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-3 font-bold">Correlated SaaS Action</p>
              <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
                <div className="flex items-center gap-4 mb-3 text-xs">
                  <span className="text-slate-400">User: <span className="text-slate-700 font-mono bg-slate-50 px-1.5 py-0.5 rounded">{selectedEntry.audit_log.user_identity}</span></span>
                  <span className="text-slate-400">Type: <span className="text-slate-700 font-medium">{selectedEntry.audit_log.action}</span></span>
                  <span className="text-slate-400">At: <span className="text-slate-700">{formatDateTime(selectedEntry.audit_log.timestamp)}</span></span>
                </div>
                {selectedEntry.audit_log.query_text && (
                  <pre className="text-xs text-blue-800 bg-blue-50 rounded-lg p-3.5 overflow-x-auto font-mono whitespace-pre-wrap border border-blue-100 leading-relaxed">
                    {selectedEntry.audit_log.query_text}
                  </pre>
                )}
              </div>
              {selectedEntry.correlation.correlation_reason && (
                <p className="text-xs text-slate-400 mt-3 italic flex items-center gap-1.5">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-300 shrink-0"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>
                  {selectedEntry.correlation.correlation_reason}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
