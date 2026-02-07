import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const api = axios.create({ baseURL: '/api/v1' });

/* ── Types ── */

interface Detection {
  id: string;
  human_id: string;
  agent_id: string;
  detection_type: string;
  severity: string;
  title: string;
  description: string;
  saas_type: string;
  evidence: string;
  status: string;
  is_resolved: boolean;
  detected_at: string;
  resolved_at: string | null;
}

interface DetectionStats {
  total: number;
  by_severity: { critical: number; high: number; medium: number; low: number };
  by_type: Record<string, number>;
  by_status: { open: number; investigating: number; resolved: number; dismissed: number };
}

/* ── Constants ── */

const DETECTION_TYPE_LABELS: Record<string, string> = {
  unused_saas_access: 'Unused SaaS Access',
  off_hours_activity: 'Off-Hours Activity',
  unusual_resource: 'Unusual Resource Access',
  high_volume: 'High Volume Activity',
  destructive_operation: 'Destructive Operation',
  privilege_escalation: 'Privilege Escalation',
};

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-red-100 text-red-700 border-red-200',
  high: 'bg-orange-100 text-orange-700 border-orange-200',
  medium: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  low: 'bg-blue-100 text-blue-600 border-blue-200',
};

const SEVERITY_BAR_COLORS: Record<string, string> = {
  critical: 'bg-red-600',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-blue-400',
};

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-amber-100 text-amber-700 border-amber-200',
  investigating: 'bg-purple-100 text-purple-700 border-purple-200',
  resolved: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  dismissed: 'bg-slate-100 text-slate-500 border-slate-200',
};

const SAAS_ICONS: Record<string, React.ReactNode> = {
  snowflake: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="2" y1="12" x2="22" y2="12" /><line x1="12" y1="2" x2="12" y2="22" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" /><line x1="19.07" y1="4.93" x2="4.93" y2="19.07" />
    </svg>
  ),
  linear: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20L20 4" /><path d="M4 12L12 4" /><path d="M12 20L20 12" />
    </svg>
  ),
  slack: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="13" y="2" width="3" height="8" rx="1.5" /><rect x="8" y="14" width="3" height="8" rx="1.5" />
      <rect x="2" y="8" width="8" height="3" rx="1.5" /><rect x="14" y="13" width="8" height="3" rx="1.5" />
    </svg>
  ),
  salesforce: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  ),
};

/* ── Helpers ── */

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function parseEvidence(evidence: string): Record<string, unknown> | null {
  try {
    return JSON.parse(evidence);
  } catch {
    return null;
  }
}

function formatEvidenceValue(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

/* ── Stat Card ── */

function StatCard({
  label,
  value,
  icon,
  bgColor,
  textColor,
  pulse = false,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
  pulse?: boolean;
}) {
  return (
    <div className="flex items-center gap-3.5 px-5 py-4 rounded-xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition-shadow">
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${bgColor} relative`}>
        {icon}
        {pulse && value > 0 && (
          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 animate-pulse" />
        )}
      </div>
      <div>
        <p className={`text-2xl font-bold leading-tight ${textColor}`}>{value}</p>
        <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">{label}</p>
      </div>
    </div>
  );
}

/* ── Filter Dropdown ── */

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-700 font-medium hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 cursor-pointer pr-8 transition-colors"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
          backgroundPosition: 'right 0.5rem center',
          backgroundRepeat: 'no-repeat',
          backgroundSize: '1.25em 1.25em',
        }}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

/* ── Evidence Panel ── */

function EvidencePanel({ evidence }: { evidence: string }) {
  const [expanded, setExpanded] = useState(false);
  const parsed = parseEvidence(evidence);

  if (!parsed) return null;

  return (
    <div className="mt-3">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
        Evidence
      </button>
      {expanded && (
        <div className="mt-2 bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-x-auto">
          <div className="space-y-1">
            {Object.entries(parsed).map(([key, val]) => (
              <div key={key} className="flex gap-2 text-xs font-mono">
                <span className="text-blue-600 font-semibold whitespace-nowrap">{key}:</span>
                <span className="text-slate-600 whitespace-pre-wrap break-all">{formatEvidenceValue(val)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Detection Card ── */

function DetectionCard({ detection }: { detection: Detection }) {
  const severityBar = SEVERITY_BAR_COLORS[detection.severity] ?? 'bg-slate-300';
  const severityBadge = SEVERITY_COLORS[detection.severity] ?? 'bg-slate-100 text-slate-500 border-slate-200';
  const statusBadge = STATUS_COLORS[detection.status] ?? 'bg-slate-100 text-slate-500 border-slate-200';
  const typeLabel = DETECTION_TYPE_LABELS[detection.detection_type] ?? detection.detection_type;
  const saasIcon = SAAS_ICONS[detection.saas_type.toLowerCase()];

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl shadow-sm hover:shadow-md transition-shadow overflow-hidden flex">
      {/* Severity color bar */}
      <div className={`w-1 flex-shrink-0 ${severityBar}`} />

      <div className="flex-1 p-5">
        {/* Header row: severity badge + type badge + timestamp */}
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wide border ${severityBadge}`}>
            {detection.severity}
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
            {typeLabel}
          </span>
          <span className="ml-auto text-xs text-slate-400 whitespace-nowrap">
            {formatTimestamp(detection.detected_at)}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-sm font-bold text-slate-800 mb-1">{detection.title}</h3>

        {/* Description */}
        <p className="text-sm text-slate-500 mb-3 leading-relaxed">{detection.description}</p>

        {/* Bottom row: SaaS badge + Status badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-50 text-slate-600 border border-slate-200">
            {saasIcon && <span className="text-slate-400">{saasIcon}</span>}
            {detection.saas_type}
          </span>
          <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium capitalize border ${statusBadge}`}>
            {detection.status}
          </span>
          {detection.is_resolved && detection.resolved_at && (
            <span className="text-[11px] text-slate-400 ml-auto">
              Resolved {formatTimestamp(detection.resolved_at)}
            </span>
          )}
        </div>

        {/* Evidence section */}
        {detection.evidence && <EvidencePanel evidence={detection.evidence} />}
      </div>
    </div>
  );
}

/* ── Main Page ── */

export default function DetectionsPage() {
  const [stats, setStats] = useState<DetectionStats | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [saasType, setSaasType] = useState('');

  const fetchStats = useCallback(async () => {
    try {
      const { data } = await api.get<DetectionStats>('/detections/stats');
      setStats(data);
    } catch (err) {
      console.warn('Failed to fetch detection stats:', err);
    }
  }, []);

  const fetchDetections = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params: Record<string, string> = {};
      if (severity) params.severity = severity;
      if (status) params.status = status;
      if (saasType) params.saas_type = saasType;

      const { data } = await api.get<Detection[]>('/detections/', { params });
      setDetections(data);
    } catch (err) {
      console.error('Failed to fetch detections:', err);
      setError('Failed to load detections. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  }, [severity, status, saasType]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchDetections();
  }, [fetchDetections]);

  return (
    <div>
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mb-1">Detections</h1>
        <p className="text-sm text-slate-400">
          Identity behavior anomalies and unauthorized agent access patterns
        </p>
      </div>

      {/* Summary stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard
          label="Total Detections"
          value={stats?.total ?? 0}
          bgColor="bg-blue-50"
          textColor="text-blue-700"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-600">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          }
        />
        <StatCard
          label="Critical"
          value={stats?.by_severity.critical ?? 0}
          bgColor="bg-red-50"
          textColor="text-red-700"
          pulse
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-600">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          }
        />
        <StatCard
          label="Open"
          value={stats?.by_status.open ?? 0}
          bgColor="bg-amber-50"
          textColor="text-amber-700"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-600">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
          }
        />
        <StatCard
          label="Resolved"
          value={stats?.by_status.resolved ?? 0}
          bgColor="bg-emerald-50"
          textColor="text-emerald-700"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
      </div>

      {/* Filter bar */}
      <div className="bg-white border border-slate-200/80 rounded-xl px-5 py-4 mb-6 shadow-sm">
        <div className="flex items-end gap-4 flex-wrap">
          <FilterSelect
            label="Severity"
            value={severity}
            onChange={setSeverity}
            options={[
              { value: '', label: 'All Severities' },
              { value: 'critical', label: 'Critical' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
          <FilterSelect
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'open', label: 'Open' },
              { value: 'investigating', label: 'Investigating' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'dismissed', label: 'Dismissed' },
            ]}
          />
          <FilterSelect
            label="SaaS Type"
            value={saasType}
            onChange={setSaasType}
            options={[
              { value: '', label: 'All SaaS' },
              { value: 'Snowflake', label: 'Snowflake' },
              { value: 'Linear', label: 'Linear' },
              { value: 'Slack', label: 'Slack' },
              { value: 'Salesforce', label: 'Salesforce' },
            ]}
          />
          {(severity || status || saasType) && (
            <button
              onClick={() => { setSeverity(''); setStatus(''); setSaasType(''); }}
              className="text-xs text-slate-400 hover:text-red-500 font-medium pb-2 transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Detection list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-400">Loading detections...</p>
          </div>
        </div>
      ) : error ? (
        <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-red-400 mx-auto mb-3">
            <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <p className="text-red-500 font-medium mb-1">Unable to load detections</p>
          <p className="text-sm text-slate-400">{error}</p>
          <button
            onClick={fetchDetections}
            className="mt-4 px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            Retry
          </button>
        </div>
      ) : detections.length === 0 ? (
        <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400 mx-auto mb-3">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <p className="text-slate-600 font-medium mb-1">No detections found</p>
          <p className="text-sm text-slate-400">
            {severity || status || saasType
              ? 'Try adjusting your filters.'
              : 'Everything looks clean. No anomalies detected.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {detections.map((detection) => (
            <DetectionCard key={detection.id} detection={detection} />
          ))}
        </div>
      )}
    </div>
  );
}
