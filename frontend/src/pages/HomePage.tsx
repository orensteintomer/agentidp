import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { mockHumans, mockAgents } from '../api/mockData';
import type { Human, Agent } from '../types';

/* ── Color palettes ── */
const HUMAN_COLORS = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#2563eb', '#0284c7', '#6d28d9'];
const AGENT_COLORS = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#6366f1', '#0284c7', '#7c3aed', '#2563eb', '#4f46e5'];

/* ── Person appearance variants ── */
const SKIN_TONES = ['#FFDBB4', '#F5C7A1', '#E8B48A', '#D4956B', '#C68642', '#8D5524'];
const HAIR_COLORS = ['#2C1B0E', '#4A3222', '#8B6914', '#C9753D', '#D4A76A', '#1A1A2E'];
const SHIRT_COLORS = ['#3b82f6', '#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#ec4899'];

interface PersonVariant {
  skin: string; hair: string; shirt: string;
  hairStyle: 'short' | 'medium' | 'long' | 'curly' | 'bun' | 'bob';
}

function getPersonVariant(name: string): PersonVariant {
  const h = hashStr(name);
  return {
    skin: SKIN_TONES[h % SKIN_TONES.length],
    hair: HAIR_COLORS[(h >> 3) % HAIR_COLORS.length],
    shirt: SHIRT_COLORS[(h >> 6) % SHIRT_COLORS.length],
    hairStyle: (['short', 'medium', 'long', 'curly', 'bun', 'bob'] as const)[(h >> 9) % 6],
  };
}

function hashStr(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/* ── Hair path by style ── */
function HairPath({ style, color }: { style: string; color: string }) {
  switch (style) {
    case 'short':
      return <>
        <ellipse cx="24" cy="13" rx="9.5" ry="8" fill={color} />
        <rect x="14.5" y="13" width="19" height="4" rx="2" fill={color} />
      </>;
    case 'medium':
      return <>
        <ellipse cx="24" cy="12.5" rx="10" ry="8.5" fill={color} />
        <path d="M14 15c0 0-1 8 0 12h3c-1-4-1-9 0-12z" fill={color} opacity="0.9" />
        <path d="M34 15c0 0 1 8 0 12h-3c1-4 1-9 0-12z" fill={color} opacity="0.9" />
      </>;
    case 'long':
      return <>
        <ellipse cx="24" cy="12" rx="10.5" ry="9" fill={color} />
        <path d="M13.5 14c-1 4-1.5 10-0.5 16h3.5c-1.5-6-1-12 0-16z" fill={color} opacity="0.85" />
        <path d="M34.5 14c1 4 1.5 10 0.5 16h-3.5c1.5-6 1-12 0-16z" fill={color} opacity="0.85" />
      </>;
    case 'curly':
      return <>
        <ellipse cx="24" cy="12" rx="11" ry="9" fill={color} />
        <circle cx="14" cy="16" r="3" fill={color} opacity="0.7" />
        <circle cx="34" cy="16" r="3" fill={color} opacity="0.7" />
        <circle cx="15" cy="12" r="2.5" fill={color} opacity="0.5" />
        <circle cx="33" cy="12" r="2.5" fill={color} opacity="0.5" />
      </>;
    case 'bun':
      return <>
        <ellipse cx="24" cy="13" rx="9.5" ry="8" fill={color} />
        <circle cx="24" cy="5" r="5" fill={color} />
      </>;
    case 'bob':
      return <>
        <ellipse cx="24" cy="12.5" rx="10.5" ry="8.5" fill={color} />
        <path d="M13.5 14c0 0-1 5-0.5 10h4c-1-5 0-10 0-10z" fill={color} opacity="0.85" />
        <path d="M34.5 14c0 0 1 5 0.5 10h-4c1-5 0-10 0-10z" fill={color} opacity="0.85" />
      </>;
    default:
      return <ellipse cx="24" cy="13" rx="9.5" ry="8" fill={color} />;
  }
}

/* ── Circular person avatar with illustrated face ── */
function PersonCircle({ name, size = 76 }: { name: string; size?: number }) {
  const color = HUMAN_COLORS[hashStr(name) % HUMAN_COLORS.length];
  const v = getPersonVariant(name);
  return (
    <div
      className="rounded-full flex items-center justify-center shadow-md overflow-hidden"
      style={{ width: size, height: size, border: `3px solid ${color}`, background: '#f0f5ff' }}
    >
      <svg width={size * 0.85} height={size * 0.85} viewBox="0 0 48 48" fill="none">
        {/* Body / shirt */}
        <ellipse cx="24" cy="46" rx="16" ry="12" fill={v.shirt} />
        <ellipse cx="24" cy="46" rx="16" ry="12" fill="white" opacity="0.15" />
        {/* Neck */}
        <rect x="20" y="28" width="8" height="6" rx="3" fill={v.skin} />
        {/* Head */}
        <ellipse cx="24" cy="20" rx="10" ry="11" fill={v.skin} />
        {/* Hair */}
        <HairPath style={v.hairStyle} color={v.hair} />
        {/* Eyes */}
        <ellipse cx="20" cy="21" rx="1.5" ry="1.8" fill="#2d2d2d" />
        <ellipse cx="28" cy="21" rx="1.5" ry="1.8" fill="#2d2d2d" />
        <circle cx="20.5" cy="20.5" r="0.5" fill="white" />
        <circle cx="28.5" cy="20.5" r="0.5" fill="white" />
        {/* Eyebrows */}
        <path d="M17.5 18.5c1-1.2 3-1.5 4.5-0.8" stroke="#3d3d3d" strokeWidth="0.7" strokeLinecap="round" fill="none" />
        <path d="M26 17.7c1.5-0.7 3.5-0.4 4.5 0.8" stroke="#3d3d3d" strokeWidth="0.7" strokeLinecap="round" fill="none" />
        {/* Nose */}
        <path d="M23 23.5c0.5 0.5 1.5 0.5 2 0" stroke={v.skin} strokeWidth="0.8" fill="none" filter="brightness(0.85)" />
        {/* Smile */}
        <path d="M20.5 26c1.5 2 5.5 2 7 0" stroke="#c97070" strokeWidth="0.8" strokeLinecap="round" fill="none" />
        {/* Ears */}
        <ellipse cx="14" cy="21" rx="1.5" ry="2.5" fill={v.skin} />
        <ellipse cx="34" cy="21" rx="1.5" ry="2.5" fill={v.skin} />
      </svg>
    </div>
  );
}

/* ── Platform-specific agent icon SVGs (official brand logos) ── */
function PlatformIcon({ platform, color, size }: { platform: string; color: string; size: number }) {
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
  const s = size * 0.55;
  return (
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

/* ── Circular agent/bot avatar ── */
function AgentCircle({ agentId, size = 56, isDead = false, platform = '' }: { agentId: string; size?: number; isDead?: boolean; platform?: string }) {
  const color = isDead ? '#94a3b8' : AGENT_COLORS[hashStr(agentId) % AGENT_COLORS.length];
  const bgLight = isDead ? '#f1f5f9' : color + '12';
  return (
    <div
      className="rounded-full flex items-center justify-center shadow-sm relative"
      style={{ width: size, height: size, border: `2.5px solid ${color}`, background: bgLight }}
    >
      <PlatformIcon platform={platform} color={color} size={size} />
    </div>
  );
}

/* ── Org chart tree ── */
const AGENT_COL_WIDTH = 110;
const AGENT_GAP = 12;

function HumanTree({ human, agents }: { human: Human; agents: Agent[] }) {
  const color = HUMAN_COLORS[hashStr(human.name) % HUMAN_COLORS.length];
  const n = agents.length;
  const totalWidth = n > 1 ? (n - 1) * (AGENT_COL_WIDTH + AGENT_GAP) : 0;

  return (
    <div className="flex flex-col items-center" style={{ minWidth: Math.max(AGENT_COL_WIDTH, totalWidth + AGENT_COL_WIDTH) }}>
      {/* Human node */}
      <Link to={`/humans/${human.id}`} className="flex flex-col items-center group cursor-pointer">
        <PersonCircle name={human.name} size={80} />
        <p className="mt-2.5 text-sm font-semibold text-slate-800 group-hover:text-blue-600 transition-colors text-center">
          {human.name}
        </p>
        <p className="text-xs text-slate-400 text-center">{human.email.split('@')[0]}</p>
      </Link>

      {/* Connectors + agents */}
      {n > 0 && (
        <div className="flex flex-col items-center w-full">
          {/* Vertical stem */}
          <div className="w-[2px] h-8" style={{ background: color, opacity: 0.25 }} />

          {n === 1 ? (
            <AgentNode agent={agents[0]} parentColor={color} />
          ) : (
            <>
              {/* Horizontal bar */}
              <div style={{ width: totalWidth, height: 2, background: color, opacity: 0.25, borderRadius: 1 }} />

              {/* Agent columns */}
              <div className="flex justify-center" style={{ gap: AGENT_GAP }}>
                {agents.map((agent) => (
                  <div key={agent.id} className="flex flex-col items-center" style={{ width: AGENT_COL_WIDTH }}>
                    <div className="w-[2px] h-6" style={{ background: color, opacity: 0.25 }} />
                    <AgentNode agent={agent} parentColor={color} />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AgentNode({ agent, parentColor: _parentColor }: { agent: Agent; parentColor: string }) {
  const isDead = agent.status === 'inactive';
  return (
    <Link
      to={`/agents/${agent.id}`}
      className={`flex flex-col items-center group cursor-pointer ${isDead ? 'opacity-55' : ''}`}
      style={{ width: AGENT_COL_WIDTH }}
    >
      <AgentCircle agentId={agent.id} size={52} isDead={isDead} platform={agent.platform} />
      <p className={`mt-1.5 text-[11px] font-medium transition-colors text-center leading-tight line-clamp-2 px-1 ${
        isDead ? 'text-slate-400 line-through decoration-slate-300' : 'text-slate-600 group-hover:text-blue-600'
      }`}>
        {agent.purpose || agent.platform}
      </p>
      <div className="flex items-center gap-1.5 mt-1">
        <span className="text-[10px] text-slate-400">{agent.action_count} actions</span>
        <span className={`w-2 h-2 rounded-full ${
          isDead
            ? 'bg-red-400 shadow-sm shadow-red-400/40'
            : 'bg-emerald-400 shadow-sm shadow-emerald-400/40'
        }`} />
      </div>
      {isDead && (
        <span className="text-[9px] text-red-400/80 font-semibold mt-0.5 uppercase tracking-wider">ended</span>
      )}
    </Link>
  );
}

/* ── Stat card ── */
function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number | string; color: string }) {
  return (
    <div className={`flex items-center gap-3.5 px-5 py-4 rounded-xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow`}>
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-800 leading-tight">{value}</p>
        <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">{label}</p>
      </div>
    </div>
  );
}

/* ── Main page ── */
export default function HomePage() {
  const [humans, setHumans] = useState<Human[]>([]);
  const [agentsByHuman, setAgentsByHuman] = useState<Record<string, Agent[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [usingMock, setUsingMock] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      try {
        setLoading(true);
        setError(null);
        const data = await api.getHumans();
        if (cancelled) return;
        setHumans(data.map(h => ({ ...h, platforms: h.platforms ?? [] })));
        setUsingMock(false);

        const agentMap: Record<string, Agent[]> = {};
        await Promise.all(
          data.map(async (h) => {
            try {
              agentMap[h.id] = await api.getHumanAgents(h.id);
            } catch {
              agentMap[h.id] = [];
            }
          }),
        );
        if (!cancelled) setAgentsByHuman(agentMap);
      } catch (err) {
        if (!cancelled) {
          console.warn('API unavailable, falling back to mock data:', err);
          setHumans(mockHumans);
          const mockMap: Record<string, Agent[]> = {};
          mockHumans.forEach(h => {
            mockMap[h.id] = mockAgents.filter(a => a.human_id === h.id);
          });
          setAgentsByHuman(mockMap);
          setUsingMock(true);
          setError(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => { cancelled = true; };
  }, []);

  const allAgents = useMemo(() => Object.values(agentsByHuman).flat(), [agentsByHuman]);
  const totalAgents = allAgents.length;
  const activeAgents = allAgents.filter(a => a.status === 'active').length;
  const deadAgents = totalAgents - activeAgents;
  const totalActions = allAgents.reduce((s, a) => s + a.action_count, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-400">Loading organization...</p>
        </div>
      </div>
    );
  }

  if (error && humans.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-red-500 mb-2">Failed to load data</p>
        <p className="text-sm text-slate-500">{error}</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Organization Overview</h1>
            <p className="text-sm text-slate-400 mt-1">Humans and their AI agents across all platforms</p>
          </div>
          {usingMock && (
            <span className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg font-medium">
              Demo Data
            </span>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-600">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          }
          label="People"
          value={humans.length}
          color="bg-blue-50"
        />
        <StatCard
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-600">
              <rect x="3" y="8" width="18" height="12" rx="2" /><circle cx="9" cy="14" r="1.5" fill="currentColor" /><circle cx="15" cy="14" r="1.5" fill="currentColor" /><path d="M12 2v6" /><path d="M9 2h6" />
            </svg>
          }
          label="Active Agents"
          value={activeAgents}
          color="bg-indigo-50"
        />
        <StatCard
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-500">
              <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          }
          label="Ended Agents"
          value={deadAgents}
          color="bg-red-50"
        />
        <StatCard
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          }
          label="Total Actions"
          value={totalActions}
          color="bg-emerald-50"
        />
      </div>

      {humans.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-slate-500 mb-2">No humans registered yet</p>
          <p className="text-sm text-slate-400">
            Start by <Link to="/onboard" className="text-blue-600 hover:underline font-medium">onboarding a platform</Link>.
          </p>
        </div>
      ) : (
        /* ── Org chart tree ── */
        <div className="bg-white border border-slate-200/80 rounded-2xl p-8 pt-6 shadow-sm overflow-x-auto">
          {/* Legend */}
          <div className="flex items-center justify-end gap-5 mb-6 text-[11px] text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block shadow-sm shadow-emerald-400/40" />
              Active
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block shadow-sm shadow-red-400/40" />
              Ended
            </span>
          </div>

          <div className="flex justify-center items-start gap-16 min-w-fit pb-4">
            {humans.map((human) => (
              <HumanTree
                key={human.id}
                human={human}
                agents={agentsByHuman[human.id] ?? []}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
