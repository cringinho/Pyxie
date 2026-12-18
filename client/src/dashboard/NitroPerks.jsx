import React, { useEffect, useState } from 'react';
import { api } from './api';
import { Button, Card, MultiSelect, Notice, Spinner, Switch } from './ui';
import { errorText } from './i18n';

const field = 'min-h-[44px] w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm';

// Vantagens Nitro: cargo de booster/equipe compartilhável, canais liberados e DMs.
export default function NitroPerks({ t, guildId }) {
  const [nitro, setNitro] = useState(null);
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    api.nitroPerks(guildId).then((d) => setNitro(d.nitro)).catch((e) => setStatus(e.code));
    api.channels(guildId).then((d) => setChannels(d.channels)).catch(() => {});
    api.roles(guildId).then((d) => setRoles((d.roles || []).filter((r) => !r.managed && r.id !== guildId))).catch(() => {});
  }, [guildId]);

  if (!nitro) return status ? <Notice tone="error">{errorText(t, status)}</Notice> : <Spinner label={t('app.loading')} />;
  const cfg = nitro.config;
  const set = (patch) => setNitro({ ...nitro, config: { ...cfg, ...patch } });
  const texts = channels.filter((c) => [0, 5].includes(c.type));
  const options = texts.map((c) => ({ id: c.id, label: `#${c.name}` }));
  const roleOptions = roles.map((r) => ({ id: r.id, label: r.name }));
  const viaLabel = (via) => (via === 'staff' ? t('nitro.viaStaff') : via === 'boost+staff' ? t('nitro.viaBoth') : t('nitro.viaBoost'));

  const save = async () => {
    setStatus(null);
    try {
      const res = await api.saveNitroPerks(guildId, cfg);
      setNitro(res.nitro);
      setStatus('ok');
    } catch (e) {
      setStatus(e.code || 'generic');
    }
  };

  const cleanup = async () => {
    setStatus(null);
    try {
      const res = await api.cleanupNitroPerks(guildId);
      setNitro(res.nitro);
      setStatus('ok');
    } catch (e) {
      setStatus(e.code || 'generic');
    }
  };

  return (
    <div className="space-y-4">
      {status === 'ok' && <Notice tone="success">{t('nitro.saved')}</Notice>}
      {status && status !== 'ok' && <Notice tone="error">{errorText(t, status)}</Notice>}
      <Card title={t('nitro.title')}>
        <p className="mb-3 text-sm text-white/70">{t('nitro.hint')}</p>
        <div className="space-y-4">
          <Switch label={t('nitro.enabled')} checked={cfg.enabled} onChange={(v) => set({ enabled: v })} />
          <div>
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('nitro.channels')}</span>
            <MultiSelect options={options} value={cfg.channelIds} emptyLabel={t('nitro.noChannels')} onChange={(v) => set({ channelIds: v })} />
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('nitro.commandsChannel')}</span>
            <select value={cfg.commandsChannelId} onChange={(e) => set({ commandsChannelId: e.target.value })} className={`${field} bg-[#160d2a]`}>
              {texts.map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.name}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('nitro.staffRoles')}</span>
            <MultiSelect options={roleOptions} value={cfg.staffRoleIds || []} emptyLabel={t('nitro.noStaffRoles')} onChange={(v) => set({ staffRoleIds: v })} />
            <p className="mt-1 text-xs text-white/50">{t('nitro.staffRolesHint')}</p>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('nitro.dmText')}</span>
            <textarea rows={8} value={cfg.dmText} onChange={(e) => set({ dmText: e.target.value })} className={`${field} py-2`} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-white/70">{t('nitro.warningText')}</span>
            <textarea rows={5} value={cfg.warningText} onChange={(e) => set({ warningText: e.target.value })} className={`${field} py-2`} />
          </label>
          <div className="flex gap-2">
            <Button onClick={save}>{t('nitro.save')}</Button>
            <Button onClick={cleanup}>{t('nitro.cleanup')}</Button>
          </div>
        </div>
      </Card>
      <Card title={t('nitro.rolesTitle')}>
        {nitro.roles.length === 0 ? (
          <p className="text-sm text-white/70">{t('nitro.noRoles')}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {nitro.roles.map((r) => (
              <li key={r.roleId} className="flex flex-wrap items-center gap-2">
                <span className="inline-block h-3 w-3 rounded-full" style={{ background: r.color }} />
                <strong>{r.name}</strong>
                <span className="text-white/60">
                  {t('nitro.owner')}: {r.ownerName || r.ownerId} · {t('nitro.friends')}: {r.friends.length}/3 · {viaLabel(r.via)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-white/50">
          {t('nitro.invites')}: {nitro.invites}
        </p>
      </Card>
    </div>
  );
}
