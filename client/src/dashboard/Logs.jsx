import React, { useEffect, useState } from 'react';
import { Bot, History, RefreshCw, Wrench } from 'lucide-react';
import { api } from './api';
import { Badge, Button, Card, Notice, Spinner, Toggle } from './ui';
import { errorText } from './i18n';

const PYXIE_DEVS_GUILD_ID = '1564375898851909653';
const field = 'dash-field min-h-[40px] w-full rounded-xl px-3 text-sm';

export default function Logs({ t, guildId }) {
  const [tab, setTab] = useState('audit');
  const [auditLogs, setAuditLogs] = useState(null);
  const [groqLogs, setGroqLogs] = useState(null);
  const [groqQueue, setGroqQueue] = useState(null);
  const [sanctum, setSanctum] = useState(null);
  const [sanctumSaving, setSanctumSaving] = useState(false);
  const [sanctumMsg, setSanctumMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    setBusy(true);
    setErr(null);
    try {
      const [a, g] = await Promise.all([api.auditLogs(guildId, 50), api.groqLogs(guildId, 50)]);
      setAuditLogs(a.logs || []);
      setGroqLogs(g.logs || []);
      setGroqQueue(g.queue || null);
      if (guildId === PYXIE_DEVS_GUILD_ID) {
        const s = await api.sanctumSync(guildId).catch(() => null);
        if (s?.state) setSanctum(s);
      }
    } catch (e) {
      setErr(e.code || 'generic');
    }
    setBusy(false);
  };

  useEffect(() => {
    loadAll();
  }, [guildId]);

  const saveSanctum = async (nextPatch) => {
    if (!sanctum?.state) return;
    setSanctumSaving(true);
    setSanctumMsg(null);
    try {
      const next = { ...sanctum.state, ...nextPatch };
      setSanctum({ ...sanctum, state: next });
      const res = await api.saveSanctumSync(guildId, next);
      setSanctum(res);
      setSanctumMsg('ok');
    } catch (e) {
      setSanctumMsg(e.code || 'generic');
    }
    setSanctumSaving(false);
  };

  if (auditLogs === null && !err) return <Spinner label={t('app.loading')} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant={tab === 'audit' ? 'primary' : 'ghost'} onClick={() => setTab('audit')}>
            <History size={16} aria-hidden="true" /> {t('logs.tabAudit')} ({auditLogs?.length || 0})
          </Button>
          <Button variant={tab === 'groq' ? 'primary' : 'ghost'} onClick={() => setTab('groq')}>
            <Bot size={16} aria-hidden="true" /> {t('logs.tabGroq')} ({groqLogs?.length || 0})
          </Button>
        </div>
        <Button variant="ghost" onClick={loadAll} disabled={busy}>
          <RefreshCw size={15} className={busy ? 'animate-spin' : ''} aria-hidden="true" /> {t('logs.refresh')}
        </Button>
      </div>

      {err && <Notice tone="error">{errorText(t, err)}</Notice>}

      {tab === 'audit' && (
        <Card title={t('logs.auditTitle')} icon={History}>
          <p className="mb-3 text-sm text-white/70">{t('logs.auditHint')}</p>
          {!auditLogs?.length ? (
            <p className="text-sm text-white/50">{t('logs.auditEmpty')}</p>
          ) : (
            <ul className="divide-y divide-white/10 text-sm">
              {auditLogs.map((entry) => (
                <li key={entry.id} className="py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={entry.method === 'DELETE' ? 'red' : entry.method === 'POST' ? 'purple' : 'blue'}>
                        {entry.method}
                      </Badge>
                      <span className="font-semibold text-white">{entry.section}</span>
                      <span className="font-mono text-xs text-white/50">{entry.path}</span>
                    </div>
                    <span className="text-xs text-white/50">
                      {entry.username} · {new Date(entry.at).toLocaleString()}
                    </span>
                  </div>
                  {entry.summary && (
                    <p className="mt-1 break-all font-mono text-xs text-white/65">{entry.summary}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'groq' && (
        <Card title={t('logs.groqTitle')} icon={Bot}>
          <p className="mb-3 text-sm text-white/70">{t('logs.groqHint')}</p>
          {groqQueue?.pausedUntil && (
            <Notice tone="warn">{t('logs.groqPaused', { until: new Date(groqQueue.pausedUntil).toLocaleString() })}</Notice>
          )}
          {!groqLogs?.length ? (
            <p className="text-sm text-white/50">{t('logs.groqEmpty')}</p>
          ) : (
            <ul className="divide-y divide-white/10 text-sm">
              {groqLogs.map((item) => (
                <li key={item.id} className="py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={item.ok ? 'green' : item.rateLimited ? 'yellow' : 'red'}>
                        {item.ok ? 'OK' : item.rateLimited ? '429' : item.error || 'ERR'}
                      </Badge>
                      <span className="font-semibold text-white">{item.label}</span>
                      {item.model && <span className="font-mono text-xs text-white/50">{item.model}</span>}
                    </div>
                    <span className="text-xs text-white/50">{new Date(item.at).toLocaleString()}</span>
                  </div>
                  {item.preview && (
                    <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-white/80">
                      {item.preview}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {guildId === PYXIE_DEVS_GUILD_ID && sanctum?.state && (
        <Card title={t('logs.sanctumTitle')} icon={Wrench}>
          <p className="mb-3 text-sm text-white/70">{t('logs.sanctumHint')}</p>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={sanctum.canPostToday ? 'green' : 'yellow'}>
                {sanctum.canPostToday ? t('logs.sanctumReady') : t('logs.sanctumCapped', { day: sanctum.state.lastPostedDay })}
              </Badge>
              {sanctum.state.lastPostedAt && (
                <span className="text-xs text-white/50">
                  {t('logs.sanctumLast', { at: new Date(sanctum.state.lastPostedAt).toLocaleString() })}
                </span>
              )}
            </div>
            <Toggle
              label={t('logs.sanctumEnabled')}
              checked={Boolean(sanctum.state.enabled)}
              onChange={(v) => saveSanctum({ enabled: v })}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/70">{t('logs.sanctumUniverse')}</span>
                <input
                  value={sanctum.state.universeId || ''}
                  onChange={(e) => setSanctum({ ...sanctum, state: { ...sanctum.state, universeId: e.target.value } })}
                  onBlur={() => saveSanctum({ universeId: sanctum.state.universeId })}
                  placeholder="Ex: 1234567890"
                  className={field}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/70">{t('logs.sanctumChannel')}</span>
                <input
                  value={sanctum.state.channelId || ''}
                  onChange={(e) => setSanctum({ ...sanctum, state: { ...sanctum.state, channelId: e.target.value } })}
                  onBlur={() => saveSanctum({ channelId: sanctum.state.channelId })}
                  className={field}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/70">{t('logs.sanctumPingRole')}</span>
                <input
                  value={sanctum.state.pingRoleId || ''}
                  onChange={(e) => setSanctum({ ...sanctum, state: { ...sanctum.state, pingRoleId: e.target.value } })}
                  onBlur={() => saveSanctum({ pingRoleId: sanctum.state.pingRoleId })}
                  placeholder="Role ID (opcional)"
                  className={field}
                />
              </label>
            </div>
            {sanctumSaving && <p className="text-xs text-white/60">{t('autosave.saving')}</p>}
            {sanctumMsg === 'ok' && <Notice tone="ok">{t('autosave.saved')}</Notice>}
            {sanctumMsg && sanctumMsg !== 'ok' && <Notice tone="error">{errorText(t, sanctumMsg)}</Notice>}
          </div>
        </Card>
      )}
    </div>
  );
}
