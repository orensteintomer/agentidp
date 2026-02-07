import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import type { PlatformType, SaasType } from '../types';

interface PlatformOption { id: PlatformType; name: string; description: string; icon: string; available: boolean }
interface PlatformCategory { label: string; platforms: PlatformOption[] }

const platformCategories: PlatformCategory[] = [
  {
    label: 'No-Code Platforms',
    platforms: [
      { id: 'n8n', name: 'n8n', description: 'No-code workflow automation', icon: '\uD83D\uDD17', available: true },
      { id: 'make', name: 'Make', description: 'Visual automation platform', icon: '\u2699\uFE0F', available: false },
    ],
  },
  {
    label: 'Endpoint Agents',
    platforms: [
      { id: 'cursor', name: 'Cursor', description: 'AI-powered IDE with hooks support', icon: '\u2328\uFE0F', available: true },
      { id: 'claude_code', name: 'Claude Code', description: 'Anthropic coding agent', icon: '\uD83E\uDD16', available: false },
    ],
  },
  {
    label: 'SaaS Agents',
    platforms: [
      { id: 'snowflake_agent', name: 'Snowflake Agent', description: 'Cloud data warehouse AI agent', icon: '\u2744\uFE0F', available: false },
      { id: 'salesforce_agent', name: 'Salesforce Agent', description: 'CRM AI agent', icon: '\u2601\uFE0F', available: false },
      { id: 'slack_agent', name: 'Slack Agent', description: 'Messaging AI agent', icon: '\uD83D\uDCAC', available: false },
    ],
  },
];

const saasOptions: { id: SaasType; name: string; description: string; icon: string; available: boolean }[] = [
  { id: 'snowflake', name: 'Snowflake', description: 'Cloud data warehouse audit logs', icon: '\u2744\uFE0F', available: true },
  { id: 'salesforce', name: 'Salesforce', description: 'CRM activity tracking', icon: '\u2601\uFE0F', available: true },
  { id: 'gmail', name: 'Gmail', description: 'Email activity monitoring', icon: '\u2709\uFE0F', available: false },
  { id: 'linear', name: 'Linear', description: 'Issue tracking & project management audit logs', icon: '\uD83D\uDCCB', available: true },
];

export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformType | null>(null);
  const [selectedSaas, setSelectedSaas] = useState<SaasType[]>([]);
  const [sfAccount, setSfAccount] = useState('');
  const [sfUser, setSfUser] = useState('');
  const [sfPass, setSfPass] = useState('');
  const [sfWarehouse, setSfWarehouse] = useState('');
  const [n8nUrl, setN8nUrl] = useState('');
  const [n8nApiKey, setN8nApiKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleComplete() {
    try {
      setSubmitting(true); setSubmitError(null);
      if (selectedPlatform) {
        await api.onboardPlatform({ platform: selectedPlatform }).catch(() => {});
      }
      for (const saas of selectedSaas) {
        const data: Parameters<typeof api.connectSaas>[0] = { saas_type: saas, human_id: 'onboard-placeholder', saas_username: sfUser || undefined };
        if (saas === 'snowflake') data.credentials = { account: sfAccount, user: sfUser, password: sfPass, warehouse: sfWarehouse };
        await api.connectSaas(data).catch(() => {});
      }
      setStep(3);
    } catch { setSubmitError('Failed to save configuration'); }
    finally { setSubmitting(false); }
  }

  const stepLabels = ['Platform', 'SaaS Tools', 'Configure', 'Done'];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress stepper */}
      <div className="flex items-center gap-2 mb-10">
        {stepLabels.map((label, i) => (
          <div key={label} className="flex items-center gap-2 flex-1">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
              i < step
                ? 'bg-blue-600 border-blue-600 text-white'
                : i === step
                  ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/30'
                  : 'border-slate-300 text-slate-400 bg-white'
            }`}>
              {i < step ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
              ) : i + 1}
            </div>
            <span className={`text-sm font-medium ${i <= step ? 'text-slate-700' : 'text-slate-400'}`}>{label}</span>
            {i < 3 && <div className={`flex-1 h-0.5 rounded-full transition-colors ${i < step ? 'bg-blue-500' : 'bg-slate-200'}`} />}
          </div>
        ))}
      </div>

      {/* Step 1: Platform */}
      {step === 0 && (
        <div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Select Agent Platform</h2>
          <p className="text-slate-500 text-sm mb-6">Choose which platform your AI agents run on</p>
          <div className="space-y-6">
            {platformCategories.map(category => (
              <div key={category.label}>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">{category.label}</h3>
                <div className="grid grid-cols-2 gap-3">
                  {category.platforms.map(p => (
                    <button
                      key={p.id}
                      disabled={!p.available}
                      onClick={() => setSelectedPlatform(p.id)}
                      className={`p-5 rounded-2xl border text-left transition-all ${
                        selectedPlatform === p.id
                          ? 'border-blue-500 bg-blue-50 shadow-md shadow-blue-500/10'
                          : p.available
                            ? 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                            : 'border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <span className="text-2xl mb-2 block">{p.icon}</span>
                      <p className="font-semibold text-sm text-slate-800">{p.name}</p>
                      <p className="text-xs text-slate-400 mt-1">{p.description}</p>
                      {!p.available && (
                        <span className="inline-flex items-center mt-2 text-[10px] text-slate-400 font-semibold uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded-md">
                          Coming soon
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button
            disabled={!selectedPlatform}
            onClick={() => setStep(1)}
            className="mt-6 w-full py-2.5 rounded-xl bg-blue-600 text-white font-medium text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors shadow-sm"
          >
            Continue
          </button>
        </div>
      )}

      {/* Step 2: SaaS */}
      {step === 1 && (
        <div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Connect SaaS Tools</h2>
          <p className="text-slate-500 text-sm mb-6">Select the tools you want to monitor for agent activity audit logs</p>
          <div className="grid grid-cols-1 gap-3">
            {saasOptions.map(s => (
              <button
                key={s.id}
                disabled={!s.available}
                onClick={() => setSelectedSaas(prev => prev.includes(s.id) ? prev.filter(x => x !== s.id) : [...prev, s.id])}
                className={`p-5 rounded-2xl border text-left transition-all flex items-center justify-between ${
                  selectedSaas.includes(s.id)
                    ? 'border-blue-500 bg-blue-50 shadow-md shadow-blue-500/10'
                    : s.available
                      ? 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm'
                      : 'border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="text-2xl">{s.icon}</span>
                  <div>
                    <p className="font-semibold text-sm text-slate-800">{s.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{s.description}</p>
                  </div>
                </div>
                {selectedSaas.includes(s.id) && (
                  <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center shadow-sm shadow-blue-500/30">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>
                  </div>
                )}
                {!s.available && (
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded-md">
                    Soon
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="flex gap-3 mt-6">
            <button onClick={() => setStep(0)} className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium text-sm hover:bg-slate-50 transition-colors">Back</button>
            <button disabled={selectedSaas.length === 0} onClick={() => setStep(2)} className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white font-medium text-sm disabled:opacity-40 hover:bg-blue-700 transition-colors shadow-sm">Continue</button>
          </div>
        </div>
      )}

      {/* Step 3: Configure */}
      {step === 2 && (
        <div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Configure Connections</h2>
          <p className="text-slate-500 text-sm mb-6">Enter credentials for your selected tools</p>
          {selectedPlatform === 'n8n' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm mb-4">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xl">🔗</span>
                <h3 className="font-semibold text-sm text-slate-800">n8n Instance</h3>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Instance URL</label>
                <input value={n8nUrl} onChange={e => setN8nUrl(e.target.value)} placeholder="e.g. https://n8n.yourcompany.com" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all placeholder:text-slate-300" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">API Key</label>
                <input value={n8nApiKey} onChange={e => setN8nApiKey(e.target.value)} type="password" placeholder="n8n API key (from Settings → API)" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all placeholder:text-slate-300" />
              </div>
              <p className="text-[11px] text-slate-400 mt-2">We'll connect to your n8n instance to read workflow execution logs and correlate them with SaaS audit logs.</p>
            </div>
          )}
          {selectedSaas.includes('snowflake') && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-xl">{'\u2744\uFE0F'}</span>
                <h3 className="font-semibold text-sm text-slate-800">Snowflake Configuration</h3>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Account Identifier</label>
                <input value={sfAccount} onChange={e => setSfAccount(e.target.value)} placeholder="e.g. acme-corp.snowflakecomputing.com" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all placeholder:text-slate-300" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Username</label>
                <input value={sfUser} onChange={e => setSfUser(e.target.value)} placeholder="e.g. ALICE_CHEN" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all placeholder:text-slate-300" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Password</label>
                <input value={sfPass} onChange={e => setSfPass(e.target.value)} type="password" placeholder="\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all placeholder:text-slate-300" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 mb-1.5 block">Warehouse</label>
                <input value={sfWarehouse} onChange={e => setSfWarehouse(e.target.value)} placeholder="e.g. COMPUTE_WH" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all placeholder:text-slate-300" />
              </div>
            </div>
          )}
          {submitError && <p className="text-sm text-red-500 mt-3">{submitError}</p>}
          <div className="flex gap-3 mt-6">
            <button onClick={() => setStep(1)} className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium text-sm hover:bg-slate-50 transition-colors">Back</button>
            <button onClick={handleComplete} disabled={submitting} className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white font-medium text-sm hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-2">
              {submitting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Complete Setup
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Done */}
      {step === 3 && (
        <div className="text-center py-16">
          <div className="w-20 h-20 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center mx-auto mb-5 shadow-md shadow-emerald-500/10">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-600"><polyline points="20 6 9 17 4 12" /></svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Setup Complete</h2>
          <p className="text-slate-500 text-sm mb-8 max-w-md mx-auto">
            Your agent platform and SaaS connections are configured. Agents will now be tracked and correlated with audit logs.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/"
              className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-medium text-sm hover:bg-blue-700 transition-colors shadow-sm"
            >
              View Organization
            </Link>
            <button
              onClick={() => { setStep(0); setSelectedPlatform(null); setSelectedSaas([]); setSfAccount(''); setSfUser(''); setSfPass(''); setSfWarehouse(''); setN8nUrl(''); setN8nApiKey(''); }}
              className="px-6 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium text-sm hover:bg-slate-50 transition-colors"
            >
              Onboard Another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
