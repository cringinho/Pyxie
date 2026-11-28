import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Moon, Rocket } from 'lucide-react';
import { api } from './api';
import { Button, Card, Notice, Spinner, Toggle } from './ui';
import { errorText } from './i18n';

const field = 'dash-field min-h-[40px] w-full rounded-xl px-3 text-sm';
const select = `${field} bg-[#160d2a]`;

function ChannelSelect({ label, value, channels, onChange }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-white/70">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={select}>
        <option value="">—</option>
        {channels.map((c) => (
          <option key={c.id} value={c.id}>
            #{c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

// Mensagens periódicas: guia de apoio (bump) e anúncio diário do tarot, por servidor.
export default function Periodic({ t, guildId, lang }) {
  const [cfg, setCfg] = useState(null);
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [rolesState, setRolesState] = useState('loading');
  const [status, setStatus] = useState(null);
  const lastSavedRef = useRef('');
  useEffect(() => {
    api.periodic(guildId).then((d) => {
      lastSavedRef.current = JSON.stringify({ bumpGuide: d.periodic.bumpGuide, tarot: d.periodic.tarot, tarotChannelId: d.periodic.tarotChannelId });
      setCfg(d.periodic);
    }).catch((e) => setStatus(e.code || 'generic'));
    api.channels(guildId).then((d) => setChannels(d.channels.filter((c) => [0, 5].includes(c.type)))).catch(() => {});
    api
      .roles(guildId)
      .then((d) => {
        setRoles(d.roles.filter((r) => !r.managed));
        setRolesState('ok');
      })
      .catch(() => setRolesState('error'));
  }, [guildId]);

  const intervalOk = !cfg || cfg.bumpGuide.intervalHours === '' || (Number.isInteger(Number(cfg.bumpGuide.intervalHours)) && Number(cfg.bumpGuide.intervalHours) >= 2 && Number(cfg.bumpGuide.intervalHours) <= 72);
  const hourOk = !cfg || cfg.tarot.hour === '' || (Number.isInteger(Number(cfg.tarot.hour)) && Number(cfg.tarot.hour) >= 0 && Number(cfg.tarot.hour) <= 23);

  // Salvamento automático com debounce (850ms) ao alterar mensagens periódicas.
  useEffect(() => {
    if (!cfg || !intervalOk || !hourOk) return;
    const payload = { bumpGuide: cfg.bumpGuide, tarot: cfg.tarot, tarotChannelId: cfg.tarotChannelId };
    const snap = JSON.stringify(payload);
    if (snap === lastSavedRef.current) return;
    const timer = setTimeout(async () => {
      try {
        const res = await api.savePeriodic(guildId, payload);
        lastSavedRef.current = JSON.stringify({ bumpGuide: res.periodic.bumpGuide, tarot: res.periodic.tarot, tarotChannelId: res.periodic.tarotChannelId });
        setStatus('ok');
      } catch (e) {
        setStatus(e.code || 'generic');
      }
    }, 850);
    return () => clearTimeout(timer);
  }, [guildId, cfg, intervalOk, hourOk]);

  if (!cfg) return status ? <Notice tone="error">{errorText(t, status)}</Notice> : <Spinner label={t('app.loading')} />;

  const bump = (patch) => setCfg({ ...cfg, bumpGuide: { ...cfg.bumpGuide, ...patch } });
  const tarot = (patch) => setCfg({ ...cfg, tarot: { ...cfg.tarot, ...patch } });
  const toggleSite = (s) => bump({ sites: cfg.bumpGuide.sites.includes(s) ? cfg.bumpGuide.sites.filter((x) => x !== s) : [...cfg.bumpGuide.sites, s] });
  const save = async () => {
    setStatus(null);
    if (!intervalOk || !hourOk) return;
    try {
      const res = await api.savePeriodic(guildId, { bumpGuide: cfg.bumpGuide, tarot: cfg.tarot, tarotChannelId: cfg.tarotChannelId });
      lastSavedRef.current = JSON.stringify({ bumpGuide: res.periodic.bumpGuide, tarot: res.periodic.tarot, tarotChannelId: res.periodic.tarotChannelId });
      setCfg(res.periodic);
      setStatus('ok');
    } catch (e) {
      setStatus(e.code || 'generic');
    }
  };
  const known = status && status !== 'ok' ? t(`error.${status}`) : '';

  return (
    <div className="space-y-4">
      <Card title={t('periodic.bump.title')} icon={Rocket}>
        <p className="mb-3 text-sm text-white/70">{t('periodic.bump.hint')}</p>
        <div className="space-y-3">
          <Toggle label={t('periodic.bump.on')} checked={cfg.bumpGuide.enabled} onChange={(v) => bump({ enabled: v })} />
          <ChannelSelect label={t('periodic.channel')} value={cfg.bumpGuide.channelId} channels={channels} onChange={(v) => bump({ channelId: v })} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.bump.interval')}</span>
              <input
                type="number"
                min={2}
                max={72}
                value={cfg.bumpGuide.intervalHours}
                placeholder="12"
                aria-invalid={!intervalOk}
                onChange={(e) => bump({ intervalHours: e.target.value === '' ? '' : Number(e.target.value) })}
                className={`${field} ${intervalOk ? '' : 'border border-red-400'}`}
              />
              <span className={`mt-1 block text-xs ${intervalOk ? 'text-white/50' : 'text-red-300'}`}>{t(intervalOk ? 'periodic.bump.intervalHint' : 'error.invalid_interval_hours')}</span>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.bump.color')}</span>
              <input type="color" value={cfg.bumpGuide.color || '#FF2A85'} onChange={(e) => bump({ color: e.target.value })} className={`${field} p-1`} />
            </label>
            {/* Um cargo só: o guia marca um cargo (o servidor guarda um). Antes a tela deixava marcar vários e perdia o resto (Q129). */}
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.bump.pingRole')}</span>
              <select value={cfg.bumpGuide.pingRoleId || ''} onChange={(e) => bump({ pingRoleId: e.target.value })} className={select} disabled={rolesState === 'loading'}>
                <option value="">{rolesState === 'loading' ? t('app.loading') : t('periodic.bump.noPing')}</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
              {rolesState === 'error' && <span className="mt-1 block text-xs text-red-300">{t('roles.loadFailed')}</span>}
              {rolesState === 'ok' && roles.length === 0 && <span className="mt-1 block text-xs text-white/50">{t('roles.emptyList')}</span>}
            </label>
          </div>
          <fieldset>
            <legend className="mb-1 text-xs font-semibold text-white/70">{t('periodic.bump.sites')}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {cfg.sites.map((s) => (
                <Toggle key={s} label={t(`periodic.site.${s}`)} checked={cfg.bumpGuide.sites.includes(s)} onChange={() => toggleSite(s)} />
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.bump.customTitle')}</span>
              <input value={cfg.bumpGuide.customTitle || ''} maxLength={120} onChange={(e) => bump({ customTitle: e.target.value })} className={field} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.bump.customFooter')}</span>
              <input value={cfg.bumpGuide.customFooter || ''} maxLength={120} onChange={(e) => bump({ customFooter: e.target.value })} className={field} />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.bump.customIntro')}</span>
            <input value={cfg.bumpGuide.customIntro || ''} maxLength={400} onChange={(e) => bump({ customIntro: e.target.value })} className={field} />
          </label>
          {cfg.lastBumpGuideAt && <p className="text-xs text-white/50">{t('periodic.bump.last', { date: new Date(cfg.lastBumpGuideAt).toLocaleString(lang === 'en' ? 'en-US' : 'pt-BR') })}</p>}
        </div>
      </Card>

      <Card title={t('periodic.tarot.title')} icon={Moon}>
        <p className="mb-3 text-sm text-white/70">{t('periodic.tarot.hint')}</p>
        <div className="space-y-3">
          <Toggle label={t('periodic.tarot.on')} checked={cfg.tarot.enabled} onChange={(v) => tarot({ enabled: v })} />
          <ChannelSelect label={t('periodic.channel')} value={cfg.tarotChannelId} channels={channels} onChange={(v) => setCfg({ ...cfg, tarotChannelId: v })} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.tarot.role')}</span>
              <select value={cfg.tarot.roleId} onChange={(e) => tarot({ roleId: e.target.value })} className={select}>
                <option value="">{t('periodic.tarot.noRole')}</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.tarot.hour')}</span>
              <input
                type="number"
                min={0}
                max={23}
                value={cfg.tarot.hour ?? 0}
                aria-invalid={!hourOk}
                onChange={(e) => tarot({ hour: e.target.value === '' ? '' : Number(e.target.value) })}
                className={`${field} ${hourOk ? '' : 'border border-red-400'}`}
              />
              {!hourOk && <span className="mt-1 block text-xs text-red-300">{t('error.invalid_hour')}</span>}
              {cfg.tarot.hour === '' && <span className="mt-1 block text-xs text-white/50">{t('periodic.hourEmpty')}</span>}
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('periodic.tarot.customGreeting')}</span>
            <input value={cfg.tarot.customGreeting || ''} maxLength={300} onChange={(e) => tarot({ customGreeting: e.target.value })} className={field} />
          </label>
          {cfg.tarot.credit && <p className="text-xs text-white/50">{t('periodic.tarot.credit')}</p>}
        </div>
      </Card>

      <Card title={t('periodic.more.title')} icon={CalendarClock}>
        <p className="text-sm text-white/70">{t('periodic.more.hint')}</p>
      </Card>

      {status === 'ok' && <Notice tone="ok">{t('features.saved')}</Notice>}
      {known && <Notice tone="error">{known.startsWith('error.') ? errorText(t, status) : known}</Notice>}
      <Button className="w-full" onClick={save}>
        {t('features.save')}
      </Button>
    </div>
  );
}
