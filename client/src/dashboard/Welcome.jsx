import React, { useEffect, useRef, useState } from 'react';
import { DoorOpen, Flower2, HeartHandshake } from 'lucide-react';
import { api } from './api';
import { Button, Card, Notice, Spinner, Toggle } from './ui';
import { errorText } from './i18n';

const field = 'dash-field min-h-[40px] w-full rounded-xl px-3 text-sm';
const select = `${field} bg-[#160d2a]`;

function Labeled({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-white/70">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-white/50">{hint}</span>}
    </label>
  );
}

function Picker({ value, onChange, items, prefix, empty }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={select}>
      <option value="">{empty}</option>
      {items.map((i) => (
        <option key={i.id} value={i.id}>
          {prefix}
          {i.name}
        </option>
      ))}
    </select>
  );
}

// Acolhimento inicial: boas-vindas de quem chega, abraço de 24h e pacote de bem-estar (lembretes, AFK e aniversários).
export default function Welcome({ t, guildId }) {
  const [cfg, setCfg] = useState(null);
  const [wb, setWb] = useState(null);
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [status, setStatus] = useState(null);
  const lastSavedRef = useRef({ cfg: '', wb: '' });
  useEffect(() => {
    api.welcome(guildId).then((d) => {
      lastSavedRef.current.cfg = JSON.stringify(d.welcome);
      setCfg(d.welcome);
    }).catch((e) => setStatus(e.code || 'generic'));
    api.wellbeing(guildId).then((d) => {
      lastSavedRef.current.wb = JSON.stringify(d.wellbeing);
      setWb(d.wellbeing);
    }).catch(() => {});
    api.channels(guildId).then((d) => setChannels(d.channels.filter((c) => [0, 5].includes(c.type)))).catch(() => {});
    api.roles(guildId).then((d) => setRoles(d.roles.filter((r) => !r.managed))).catch(() => {});
  }, [guildId]);

  const bdayHourOk = !wb || wb.birthdayHour === '' || wb.birthdayHour === undefined || (Number.isInteger(Number(wb.birthdayHour)) && Number(wb.birthdayHour) >= 0 && Number(wb.birthdayHour) <= 23);

  // Salvamento automático com debounce (850ms) para opções de boas-vindas e bem-estar.
  useEffect(() => {
    if (!cfg || !bdayHourOk) return;
    const cfgJson = JSON.stringify(cfg);
    const wbJson = wb ? JSON.stringify(wb) : '';
    const cfgChanged = cfgJson !== lastSavedRef.current.cfg;
    const wbChanged = Boolean(wb) && wbJson !== lastSavedRef.current.wb;
    if (!cfgChanged && !wbChanged) return;
    const timer = setTimeout(async () => {
      try {
        if (cfgChanged) {
          const res = await api.saveWelcome(guildId, cfg);
          lastSavedRef.current.cfg = JSON.stringify(res.welcome);
        }
        if (wbChanged) {
          const wRes = await api.saveWellbeing(guildId, wb);
          lastSavedRef.current.wb = JSON.stringify(wRes.wellbeing);
        }
        setStatus('ok');
      } catch (e) {
        setStatus(e.code || 'generic');
      }
    }, 850);
    return () => clearTimeout(timer);
  }, [guildId, cfg, wb, bdayHourOk]);

  if (!cfg) return status ? <Notice tone="error">{errorText(t, status)}</Notice> : <Spinner label={t('app.loading')} />;

  const set = (patch) => setCfg({ ...cfg, ...patch });
  const setCheckin = (patch) => setCfg({ ...cfg, checkin: { ...cfg.checkin, ...patch } });
  const none = t('welcome.none');
  const channelPicker = (key) => <Picker value={cfg[key]} onChange={(v) => set({ [key]: v })} items={channels} prefix="#" empty={none} />;
  const save = async () => {
    setStatus(null);
    if (!bdayHourOk) return;
    try {
      const res = await api.saveWelcome(guildId, cfg);
      lastSavedRef.current.cfg = JSON.stringify(res.welcome);
      setCfg(res.welcome);
      if (wb) {
        const wRes = await api.saveWellbeing(guildId, wb);
        lastSavedRef.current.wb = JSON.stringify(wRes.wellbeing);
        setWb(wRes.wellbeing);
      }
      setStatus('ok');
    } catch (e) {
      setStatus(e.code || 'generic');
    }
  };
  const known = status && status !== 'ok' ? t(`error.${status}`) : '';

  return (
    <div className="space-y-4">
      <Card title={t('welcome.title')} icon={DoorOpen}>
        <p className="mb-3 text-sm text-white/70">{t('welcome.hint')}</p>
        <div className="space-y-3">
          <Toggle label={t('welcome.on')} checked={cfg.enabled} onChange={(v) => set({ enabled: v })} />
          <Labeled label={t('welcome.channel')}>{channelPicker('channelId')}</Labeled>
          <fieldset>
            <legend className="mb-1 text-xs font-semibold text-white/70">{t('welcome.layout')}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {['guide', 'custom'].map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={cfg.layout === l}
                  onClick={() => set({ layout: l })}
                  className={`rounded-xl border p-3 text-left text-sm ${cfg.layout === l ? 'border-pyxie-glow bg-pyxie-bright/15' : 'border-white/10 bg-white/5'}`}
                >
                  <span className="block font-semibold">{t(`welcome.layout.${l}`)}</span>
                  <span className="block text-xs text-white/60">{t(`welcome.layoutHint.${l}`)}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <Labeled label={t('welcome.pingRole')} hint={t('welcome.pingRoleHint')}>
            <Picker value={cfg.pingRoleId} onChange={(v) => set({ pingRoleId: v })} items={roles} prefix="@" empty={t('welcome.noPing')} />
          </Labeled>

          {cfg.layout === 'guide' ? (
            <>
              <Labeled label={t('welcome.rules')}>{channelPicker('rulesChannelId')}</Labeled>
              <Labeled label={t('welcome.guides')}>{channelPicker('guidesChannelId')}</Labeled>
              <Labeled label={t('welcome.roles')}>{channelPicker('rolesChannelId')}</Labeled>
              <Labeled label={t('welcome.image')}>
                <input type="url" value={cfg.guideImageUrl} onChange={(e) => set({ guideImageUrl: e.target.value })} placeholder="https://" className={field} />
              </Labeled>
            </>
          ) : (
            <>
              <Labeled label={t('welcome.msgTitle')}>
                <input value={cfg.title} maxLength={256} onChange={(e) => set({ title: e.target.value })} placeholder={t('welcome.defaultText')} className={field} />
              </Labeled>
              <Labeled label={t('welcome.msgText')} hint={t('welcome.vars')}>
                <textarea value={cfg.description} maxLength={2000} rows={4} onChange={(e) => set({ description: e.target.value })} placeholder={t('welcome.defaultText')} className={`${field} py-2`} />
              </Labeled>
              <div className="grid grid-cols-2 gap-2">
                <Labeled label={t('welcome.color')}>
                  <input type="color" value={cfg.color} onChange={(e) => set({ color: e.target.value })} className={`${field} p-1`} />
                </Labeled>
                <Labeled label={t('welcome.reactions')}>
                  <input value={cfg.autoReactions.join(' ')} onChange={(e) => set({ autoReactions: e.target.value.split(/\s+/).filter(Boolean).slice(0, 5) })} className={field} />
                </Labeled>
              </div>
              <Labeled label={t('welcome.image')}>
                <input type="url" value={cfg.imageUrl} onChange={(e) => set({ imageUrl: e.target.value })} placeholder="https://" className={field} />
              </Labeled>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Toggle label={t('welcome.showAvatar')} checked={cfg.showAvatar !== false} onChange={(v) => set({ showAvatar: v })} />
                <Toggle label={t('welcome.showMemberCount')} checked={cfg.showMemberCount !== false} onChange={(v) => set({ showMemberCount: v })} />
              </div>
              <Labeled label={t('welcome.customFooter')}>
                <input value={cfg.customFooter || ''} maxLength={120} onChange={(e) => set({ customFooter: e.target.value })} placeholder={t('welcome.defaultText')} className={field} />
              </Labeled>
            </>
          )}

          <Labeled label={t('welcome.autoRole')} hint={t('welcome.autoRoleHint')}>
            <Picker value={cfg.autoRoleId} onChange={(v) => set({ autoRoleId: v })} items={roles.filter((r) => r.assignable !== false)} prefix="@" empty={none} />
          </Labeled>

          <div className="border-t border-white/10 pt-3 space-y-2">
            <Toggle label={t('welcome.dmEnabled')} checked={Boolean(cfg.dmWelcomeEnabled)} onChange={(v) => set({ dmWelcomeEnabled: v })} />
            {cfg.dmWelcomeEnabled && (
              <Labeled label={t('welcome.dmText')} hint={t('welcome.vars')}>
                <textarea value={cfg.dmWelcomeText || ''} maxLength={1000} rows={3} onChange={(e) => set({ dmWelcomeText: e.target.value })} placeholder={t('welcome.defaultText')} className={`${field} py-2`} />
              </Labeled>
            )}
          </div>
          <p className="text-xs text-white/50">{t('welcome.discordToo')}</p>
        </div>
      </Card>

      <Card title={t('welcome.checkin.title')} icon={Flower2}>
        <p className="mb-3 text-sm text-white/70">{t('welcome.checkin.hint')}</p>
        <div className="space-y-3">
          <Toggle label={t('welcome.checkin.on')} checked={cfg.checkin.enabled} onChange={(v) => setCheckin({ enabled: v })} />
          <Labeled label={t('welcome.channel')}>
            <Picker value={cfg.checkin.channelId} onChange={(v) => setCheckin({ channelId: v })} items={channels} prefix="#" empty={none} />
          </Labeled>
          <Labeled label={t('welcome.checkin.silent')} hint={t('welcome.checkin.silentHint')}>
            <Picker value={cfg.checkin.silentRoleId} onChange={(v) => setCheckin({ silentRoleId: v })} items={roles} prefix="@" empty={none} />
          </Labeled>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Labeled label={t('welcome.checkin.delayHours')}>
              <input type="number" min={6} max={72} value={cfg.checkin.delayHours ?? 24} onChange={(e) => setCheckin({ delayHours: Number(e.target.value) })} className={field} />
            </Labeled>
            <Labeled label={t('welcome.checkin.customText')}>
              <input value={cfg.checkin.customText || ''} maxLength={400} onChange={(e) => setCheckin({ customText: e.target.value })} placeholder={t('welcome.defaultText')} className={field} />
            </Labeled>
          </div>
        </div>
      </Card>

      {wb && (
        <Card title={t('welcome.wb.title')} icon={HeartHandshake}>
          <p className="mb-3 text-sm text-white/70">{t('welcome.wb.hint')}</p>
          <div className="space-y-3">
            <Toggle label={t('welcome.wb.reminders')} checked={wb.remindersEnabled !== false} onChange={(v) => setWb({ ...wb, remindersEnabled: v })} />
            <Toggle label={t('welcome.wb.afk')} checked={wb.afkEnabled !== false} onChange={(v) => setWb({ ...wb, afkEnabled: v })} />
            <Toggle label={t('welcome.wb.birthdays')} checked={wb.birthdaysEnabled !== false} onChange={(v) => setWb({ ...wb, birthdaysEnabled: v })} />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Labeled label={t('welcome.wb.bdayChannel')}>
                <Picker value={wb.birthdayChannelId || ''} onChange={(v) => setWb({ ...wb, birthdayChannelId: v })} items={channels} prefix="#" empty={none} />
              </Labeled>
              <Labeled label={t('welcome.wb.bdayRole')}>
                <Picker value={wb.birthdayRoleId || ''} onChange={(v) => setWb({ ...wb, birthdayRoleId: v })} items={roles.filter((r) => r.assignable !== false)} prefix="@" empty={none} />
              </Labeled>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Labeled label={t('welcome.wb.bdayHour')}>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={wb.birthdayHour ?? 9}
                  placeholder="9"
                  aria-invalid={!bdayHourOk}
                  onChange={(e) => setWb({ ...wb, birthdayHour: e.target.value === '' ? '' : Number(e.target.value) })}
                  className={`${field} ${bdayHourOk ? '' : 'border border-red-400'}`}
                />
                {!bdayHourOk && <span className="mt-1 block text-xs text-red-300">{t('error.invalid_hour')}</span>}
                {wb.birthdayHour === '' && <span className="mt-1 block text-xs text-white/50">{t('welcome.wb.bdayHourEmpty')}</span>}
              </Labeled>
              <Labeled label={t('welcome.wb.afkMaxLength')}>
                <input type="number" min={30} max={300} value={wb.afkMaxLength ?? 140} onChange={(e) => setWb({ ...wb, afkMaxLength: Number(e.target.value) })} className={field} />
              </Labeled>
            </div>
            <Labeled label={t('welcome.wb.bdayMsg')}>
              <input value={wb.birthdayMessage || ''} maxLength={300} onChange={(e) => setWb({ ...wb, birthdayMessage: e.target.value })} placeholder={t('welcome.defaultText')} className={field} />
            </Labeled>
          </div>
        </Card>
      )}

      {status === 'ok' && <Notice tone="ok">{t('features.saved')}</Notice>}
      {known && <Notice tone="error">{known.startsWith('error.') ? errorText(t, status) : known}</Notice>}
      <Button className="w-full" onClick={save}>
        {t('features.save')}
      </Button>
    </div>
  );
}
