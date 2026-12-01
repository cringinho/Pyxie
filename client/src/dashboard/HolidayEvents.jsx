import React, { useEffect, useState } from 'react';
import { Award, Gift, History, Palette, Plus, Sparkles, Trash2, TreePine } from 'lucide-react';
import { api } from './api';
import { Badge, Button, Card, Notice, Spinner, Toggle } from './ui';
import { errorText } from './i18n';

const field = 'dash-field min-h-[40px] w-full rounded-xl px-3 text-sm';

export default function HolidayEvents({ t, guildId }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('christmas');
  const [err, setErr] = useState(null);
  const [okMsg, setOkMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  // Controle totalitário de saldo (Natal)
  const [balUserId, setBalUserId] = useState('');
  const [balMode, setBalMode] = useState('add');
  const [balAmount, setBalAmount] = useState('1');
  const [balReason, setBalReason] = useState('');

  // Novo envio do Concurso de Desenho (Ano Novo)
  const [subUserId, setSubUserId] = useState('');
  const [subName, setSubName] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [subUrl, setSubUrl] = useState('');

  const load = async () => {
    setErr(null);
    try {
      const res = await api.holidayEvents(guildId);
      setData(res.data);
    } catch (e) {
      setErr(e.code || 'generic');
    }
  };

  useEffect(() => {
    load();
  }, [guildId]);

  const flash = (msg) => {
    setOkMsg(msg);
    setTimeout(() => setOkMsg((cur) => (cur === msg ? null : cur)), 3500);
  };

  const saveConfig = async (patch) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.saveHolidayConfig(guildId, patch);
      setData(res.data);
      flash(t('autosave.saved'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const runBalance = async (userId, mode, amount = 0, reason = '') => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.adjustHolidayBalance(guildId, { userId, mode, amount: Number(amount) || 0, reason });
      setData(res.data);
      flash(t('holiday.balanceUpdated'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const submitBalanceForm = async (e) => {
    e.preventDefault();
    await runBalance(balUserId.trim(), balMode, balAmount, balReason.trim());
    setBalReason('');
  };

  const runChristmasDraw = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(t('holiday.drawConfirm'))) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await api.drawChristmasWinner(guildId);
      setData(res.data);
      flash(t('holiday.winnerPicked', { id: res.draw.winnerId }));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const submitNewYearArt = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await api.addNewYearSubmission(guildId, {
        userId: subUserId.trim(),
        username: subName.trim(),
        title: subTitle.trim(),
        imageUrl: subUrl.trim(),
      });
      setData(res.data);
      setSubUserId('');
      setSubName('');
      setSubTitle('');
      setSubUrl('');
      flash(t('holiday.subAdded'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const patchSubmission = async (subId, patch) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.updateNewYearSubmission(guildId, subId, patch);
      setData(res.data);
      flash(t('autosave.saved'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const runNewYearDraw = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(t('holiday.nyDrawConfirm'))) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await api.drawNewYearParticipant(guildId);
      setData(res.data);
      flash(t('holiday.winnerPicked', { id: res.draw.winnerId }));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const publishOfficial = async (kind) => {
    setBusy(true);
    setErr(null);
    try {
      await api.publishHolidayAnnouncement(guildId, kind);
      flash(t('holiday.publishedOk'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const openVoting = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.openNewYearVoting(guildId);
      setData(res.data);
      flash(t('holiday.votingOpenBadge'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const closeVoting = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.closeNewYearVoting(guildId);
      setData(res.data);
      flash(t('holiday.votingClosedBadge'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const clearVotes = async (subId) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.clearNewYearVotes(guildId, subId);
      setData(res.data);
      flash(t('autosave.saved'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  const removeTreeLetter = async (ownerId, letterId) => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.deleteHolidayTreeLetter(guildId, ownerId, letterId);
      setData(res.data);
      flash(t('autosave.saved'));
    } catch (e) {
      setErr(e.code || 'generic');
    } finally {
      setBusy(false);
    }
  };

  if (!data) return err ? <Notice tone="error">{errorText(t, err)}</Notice> : <Spinner label={t('app.loading')} />;

  const xmas = data.christmas;
  const ny = data.newYear;
  const participants = xmas.participantsList || [];
  const totalTickets = participants.reduce((acc, p) => acc + (p.tickets || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="purple">{t('holiday.tempBadge')}</Badge>
          <Button variant={tab === 'christmas' ? 'primary' : 'ghost'} onClick={() => setTab('christmas')}>
            <Gift size={16} aria-hidden="true" /> {t('holiday.tabChristmas')} ({participants.length})
          </Button>
          <Button variant={tab === 'newYear' ? 'primary' : 'ghost'} onClick={() => setTab('newYear')}>
            <Palette size={16} aria-hidden="true" /> {t('holiday.tabNewYear')} ({ny.submissions?.length || 0})
          </Button>
          <Button variant={tab === 'log' ? 'primary' : 'ghost'} onClick={() => setTab('log')}>
            <History size={16} aria-hidden="true" /> {t('holiday.tabLog')} ({data.adminLog?.length || 0})
          </Button>
        </div>
      </div>

      {err && <Notice tone="error">{errorText(t, err)}</Notice>}
      {okMsg && <Notice tone="ok">{okMsg}</Notice>}

      {tab === 'christmas' && (
        <div className="space-y-4">
          <Card title={t('holiday.xmasConfigTitle')} icon={Gift}>
            <p className="mb-3 text-sm text-white/70">{t('holiday.xmasConfigHint')}</p>
            <div className="space-y-3">
              <Toggle
                label={t('holiday.enabled')}
                checked={Boolean(xmas.enabled)}
                onChange={(v) => saveConfig({ christmas: { enabled: v } })}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.prizeLabel')}</span>
                  <input
                    value={xmas.prizeTitle || ''}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, prizeTitle: e.target.value } })}
                    onBlur={() => saveConfig({ christmas: { prizeTitle: xmas.prizeTitle } })}
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.uniqueRole')}</span>
                  <input
                    value={xmas.uniqueRoleId || ''}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, uniqueRoleId: e.target.value } })}
                    onBlur={() => saveConfig({ christmas: { uniqueRoleId: xmas.uniqueRoleId } })}
                    placeholder="Role ID (cargo único 1º lugar)"
                    className={field}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.minCoupons')}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={xmas.minCoupons ?? 10}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, minCoupons: Number(e.target.value) } })}
                    onBlur={() => saveConfig({ christmas: { minCoupons: xmas.minCoupons } })}
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.dailyCap')}</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={xmas.dailyCap ?? 3}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, dailyCap: Number(e.target.value) } })}
                    onBlur={() => saveConfig({ christmas: { dailyCap: xmas.dailyCap } })}
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.maxTickets')}</span>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={xmas.maxTickets ?? 5}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, maxTickets: Number(e.target.value) } })}
                    onBlur={() => saveConfig({ christmas: { maxTickets: xmas.maxTickets } })}
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.badgeLabel')}</span>
                  <input
                    value={xmas.badgeLabel || ''}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, badgeLabel: e.target.value } })}
                    onBlur={() => saveConfig({ christmas: { badgeLabel: xmas.badgeLabel } })}
                    className={field}
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.officialAnnounceChannel')}</span>
                  <input
                    value={xmas.officialAnnounceChannelId || ''}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, officialAnnounceChannelId: e.target.value } })}
                    onBlur={() => saveConfig({ christmas: { officialAnnounceChannelId: xmas.officialAnnounceChannelId } })}
                    placeholder="Channel ID (#avisos)"
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.announceChannel')}</span>
                  <input
                    value={xmas.announceChannelId || ''}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, announceChannelId: e.target.value } })}
                    onBlur={() => saveConfig({ christmas: { announceChannelId: xmas.announceChannelId } })}
                    placeholder="Channel ID (chat principal)"
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.recurringInterval')}</span>
                  <input
                    type="number"
                    min={30}
                    max={720}
                    value={xmas.recurringIntervalMinutes ?? 180}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, recurringIntervalMinutes: Number(e.target.value) } })}
                    onBlur={() => saveConfig({ christmas: { recurringIntervalMinutes: xmas.recurringIntervalMinutes } })}
                    className={field}
                  />
                </label>
              </div>
              <Toggle
                label={t('holiday.mentionEveryone')}
                checked={xmas.mentionEveryone !== false}
                onChange={(v) => saveConfig({ christmas: { mentionEveryone: v } })}
              />
              <Toggle
                label={t('holiday.recurringNotice')}
                checked={xmas.recurringNoticeEnabled !== false}
                onChange={(v) => saveConfig({ christmas: { recurringNoticeEnabled: v } })}
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" disabled={busy || !(xmas.officialAnnounceChannelId || xmas.announceChannelId)} onClick={() => publishOfficial('christmas')}>
                  📢 {t('holiday.publishAnnouncement')}
                </Button>
              </div>
              {data.peakHours && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/75">
                  <div className="font-semibold text-white">
                    📊 {t('holiday.peakHoursTitle')} ({data.peakHours.source === 'measured' ? `${data.peakHours.totalMessages} msgs` : t('holiday.peakFallback')})
                  </div>
                  <div className="mt-1 font-mono text-pyxie-glow">
                    {(data.peakHours.hours || []).map((h) => `${String(h).padStart(2, '0')}h`).join(' · ')} (BRT)
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card title={t('holiday.balanceTitle')} icon={Sparkles}>
            <p className="mb-3 text-sm text-white/70">{t('holiday.balanceHint')}</p>
            <form onSubmit={submitBalanceForm} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                value={balUserId}
                onChange={(e) => setBalUserId(e.target.value)}
                placeholder="Discord User ID (17-20 dígitos)"
                required
                className={`${field} sm:col-span-4`}
              />
              <select value={balMode} onChange={(e) => setBalMode(e.target.value)} className={`${field} bg-[#160d2a] sm:col-span-2`}>
                <option value="add">+ {t('holiday.modeAdd')}</option>
                <option value="remove">- {t('holiday.modeRemove')}</option>
                <option value="set">= {t('holiday.modeSet')}</option>
              </select>
              <input
                type="number"
                min={0}
                max={10000}
                value={balAmount}
                onChange={(e) => setBalAmount(e.target.value)}
                className={`${field} sm:col-span-2`}
              />
              <input
                value={balReason}
                onChange={(e) => setBalReason(e.target.value)}
                placeholder={t('holiday.reasonPh')}
                className={`${field} sm:col-span-2`}
              />
              <Button type="submit" disabled={busy} className="sm:col-span-2">
                {t('holiday.apply')}
              </Button>
            </form>
          </Card>

          <Card title={`${t('holiday.participantsTitle')} (${participants.length} · ${totalTickets} ${t('holiday.tickets')})`} icon={Award}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-white/60">{t('holiday.participantsHint')}</p>
              <Button onClick={runChristmasDraw} disabled={busy || totalTickets === 0}>
                🎲 {t('holiday.drawWinner')}
              </Button>
            </div>
            {!participants.length ? (
              <p className="text-sm text-white/50">{t('holiday.noParticipants')}</p>
            ) : (
              <ul className="divide-y divide-white/10 text-sm">
                {participants.map((p) => (
                  <li key={p.userId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-white">{p.userId}</span>
                        <Badge tone={p.disqualified ? 'red' : p.tickets > 0 ? 'green' : 'yellow'}>
                          {p.coupons} {t('holiday.coupons')} · {p.tickets} {t('holiday.tickets')}
                        </Badge>
                        {p.badgeGranted && <Badge tone="purple">{xmas.badgeLabel || '🎄 Natal 2026'}</Badge>}
                        {p.disqualified && <Badge tone="red">{t('holiday.disqualified')}</Badge>}
                      </div>
                      {p.note && <p className="text-xs text-white/50">{p.note}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button variant="ghost" disabled={busy} onClick={() => runBalance(p.userId, 'add', 1, 'Ajuste rápido +1')}>+1</Button>
                      <Button variant="ghost" disabled={busy} onClick={() => runBalance(p.userId, 'remove', 1, 'Ajuste rápido -1')}>-1</Button>
                      <Button variant="ghost" disabled={busy} onClick={() => runBalance(p.userId, 'set', 0, 'Zerado pelo admin')}>0</Button>
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => runBalance(p.userId, p.disqualified ? 'reinstate' : 'disqualify', 0, '')}
                      >
                        {p.disqualified ? t('holiday.reinstate') : t('holiday.disqualify')}
                      </Button>
                      <Button variant="ghost" disabled={busy} onClick={() => runBalance(p.userId, 'delete', 0, 'Removido')}>
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {xmas.draws?.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-3">
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-white/60">{t('holiday.drawsHistory')}</h4>
                <ul className="space-y-1 text-xs text-white/80">
                  {xmas.draws.map((d) => (
                    <li key={d.id} className="rounded-lg bg-white/5 px-3 py-2">
                      🏆 <span className="font-mono font-bold">{d.winnerId}</span> · {d.tickets}/{d.totalTickets} {t('holiday.tickets')} ({d.eligibleCount} elegíveis) · {new Date(d.at).toLocaleString()} ({d.by})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card title={`${t('holiday.treesTitle')} (${xmas.totalTreeLetters || 0} ${t('holiday.treeLettersCount')})`} icon={TreePine}>
            <p className="mb-3 text-sm text-white/70">{t('holiday.treesHint')}</p>
            <div className="space-y-3">
              <Toggle
                label={t('holiday.treesEnabled')}
                checked={xmas.treesEnabled !== false}
                onChange={(v) => saveConfig({ christmas: { treesEnabled: v } })}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.treesUnlockDate')}</span>
                  <input
                    value={xmas.treesUnlockDate || '2026-12-24'}
                    onChange={(e) => setData({ ...data, christmas: { ...xmas, treesUnlockDate: e.target.value } })}
                    onBlur={() => saveConfig({ christmas: { treesUnlockDate: xmas.treesUnlockDate } })}
                    placeholder="2026-12-24"
                    className={field}
                  />
                </label>
                <div className="flex items-end pb-1">
                  <Toggle
                    label={t('holiday.treesForceUnlock')}
                    checked={Boolean(xmas.treesForceUnlocked)}
                    onChange={(v) => saveConfig({ christmas: { treesForceUnlocked: v } })}
                  />
                </div>
              </div>

              {!(xmas.treesList || []).length ? (
                <p className="text-sm text-white/50">{t('holiday.treesEmpty')}</p>
              ) : (
                <div className="space-y-2">
                  {(xmas.treesList || []).map((tree) => (
                    <div key={tree.ownerUserId} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold text-white">
                        <span>🎄 <span className="font-mono">{tree.ownerUserId}</span></span>
                        <Badge tone="green">{tree.count} {t('holiday.treeLettersCount')}</Badge>
                      </div>
                      <ul className="space-y-1.5 text-xs text-white/80">
                        {tree.letters.map((ltr) => (
                          <li key={ltr.id} className="flex items-start justify-between gap-2 rounded-lg bg-black/25 px-2.5 py-2">
                            <div className="space-y-0.5">
                              <div className="font-mono text-white/60">
                                De {ltr.fromName || ltr.fromUserId} ({ltr.fromUserId}) · {new Date(ltr.at).toLocaleString()}
                              </div>
                              {ltr.text && <p className="text-white">{ltr.text}</p>}
                              {ltr.imageUrl && (
                                <a href={ltr.imageUrl} target="_blank" rel="noreferrer" className="text-pyxie-glow underline">
                                  {ltr.imageUrl}
                                </a>
                              )}
                            </div>
                            <Button variant="ghost" disabled={busy} onClick={() => removeTreeLetter(tree.ownerUserId, ltr.id)}>
                              <Trash2 size={14} aria-hidden="true" />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === 'newYear' && (
        <div className="space-y-4">
          <Card title={t('holiday.nyConfigTitle')} icon={Palette}>
            <div className="space-y-3">
              <Toggle
                label={t('holiday.enabled')}
                checked={Boolean(ny.enabled)}
                onChange={(v) => saveConfig({ newYear: { enabled: v } })}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.theme')}</span>
                  <input
                    value={ny.theme || ''}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, theme: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { theme: ny.theme } })}
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.prizeLabel')}</span>
                  <input
                    value={ny.prizeTitle || '1x Gift Card de R$ 25,00'}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, prizeTitle: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { prizeTitle: ny.prizeTitle } })}
                    className={field}
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.submissionChannel')}</span>
                  <input
                    value={ny.submissionChannelId || ''}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, submissionChannelId: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { submissionChannelId: ny.submissionChannelId } })}
                    placeholder="Channel ID (captura automática de artes)"
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.uniqueRole')}</span>
                  <input
                    value={ny.uniqueRoleId || ''}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, uniqueRoleId: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { uniqueRoleId: ny.uniqueRoleId } })}
                    placeholder="Role ID (cargo único vencedor)"
                    className={field}
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.officialAnnounceChannel')}</span>
                  <input
                    value={ny.officialAnnounceChannelId || ''}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, officialAnnounceChannelId: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { officialAnnounceChannelId: ny.officialAnnounceChannelId } })}
                    placeholder="Channel ID (#avisos)"
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.announceChannel')}</span>
                  <input
                    value={ny.announceChannelId || ''}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, announceChannelId: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { announceChannelId: ny.announceChannelId } })}
                    placeholder="Channel ID (chat / lembretes)"
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.votingChannel')}</span>
                  <input
                    value={ny.votingChannelId || ''}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, votingChannelId: e.target.value } })}
                    onBlur={() => saveConfig({ newYear: { votingChannelId: ny.votingChannelId } })}
                    placeholder="Channel ID (botões ❤️ Votar)"
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/70">{t('holiday.maxVotes')}</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={ny.maxVotesPerUser ?? 3}
                    onChange={(e) => setData({ ...data, newYear: { ...ny, maxVotesPerUser: Number(e.target.value) } })}
                    onBlur={() => saveConfig({ newYear: { maxVotesPerUser: ny.maxVotesPerUser } })}
                    className={field}
                  />
                </label>
              </div>
              <Toggle
                label={t('holiday.mentionEveryone')}
                checked={ny.mentionEveryone !== false}
                onChange={(v) => saveConfig({ newYear: { mentionEveryone: v } })}
              />
              <Toggle
                label={t('holiday.recurringNotice')}
                checked={Boolean(ny.recurringNoticeEnabled)}
                onChange={(v) => saveConfig({ newYear: { recurringNoticeEnabled: v } })}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={ny.votingOpen ? 'green' : 'yellow'}>
                  {ny.votingOpen ? t('holiday.votingOpenBadge') : t('holiday.votingClosedBadge')}
                </Badge>
                <Button variant="ghost" disabled={busy || !(ny.officialAnnounceChannelId || ny.announceChannelId)} onClick={() => publishOfficial('newYear')}>
                  📢 {t('holiday.publishAnnouncement')}
                </Button>
                {!ny.votingOpen ? (
                  <Button disabled={busy || !ny.votingChannelId} onClick={openVoting}>
                    🗳️ {t('holiday.openVoting')}
                  </Button>
                ) : (
                  <Button variant="ghost" disabled={busy} onClick={closeVoting}>
                    🔒 {t('holiday.closeVoting')}
                  </Button>
                )}
              </div>
            </div>
          </Card>

          <Card title={t('holiday.nyAddSubTitle')} icon={Plus}>
            <form onSubmit={submitNewYearArt} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input value={subUserId} onChange={(e) => setSubUserId(e.target.value)} placeholder="User ID" required className={`${field} sm:col-span-3`} />
              <input value={subName} onChange={(e) => setSubName(e.target.value)} placeholder={t('holiday.authorPh')} className={`${field} sm:col-span-2`} />
              <input value={subTitle} onChange={(e) => setSubTitle(e.target.value)} placeholder={t('holiday.artTitlePh')} required className={`${field} sm:col-span-3`} />
              <input value={subUrl} onChange={(e) => setSubUrl(e.target.value)} placeholder="https://..." className={`${field} sm:col-span-2`} />
              <Button type="submit" disabled={busy} className="sm:col-span-2">{t('holiday.add')}</Button>
            </form>
          </Card>

          <Card title={`${t('holiday.nySubsTitle')} (${ny.submissions?.length || 0})`} icon={Award}>
            <div className="mb-3 flex justify-end">
              <Button onClick={runNewYearDraw} disabled={busy || !(ny.submissions || []).some((s) => s.status === 'approved')}>
                🎲 {t('holiday.nyDrawBtn')}
              </Button>
            </div>
            {!ny.submissions?.length ? (
              <p className="text-sm text-white/50">{t('holiday.noSubmissions')}</p>
            ) : (
              <ul className="divide-y divide-white/10 text-sm">
                {ny.submissions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{s.title}</span>
                        <span className="font-mono text-xs text-white/60">{s.username || s.userId}</span>
                        <Badge tone={s.status === 'approved' ? 'green' : s.status === 'pending' ? 'yellow' : 'red'}>{s.status}</Badge>
                        <Badge tone="blue">❤️ {s.voteCount || 0} {t('holiday.votes')}</Badge>
                        {s.staffPick && <Badge tone="purple">★ Staff Pick</Badge>}
                      </div>
                      {s.imageUrl && (
                        <a href={s.imageUrl} target="_blank" rel="noreferrer" className="text-xs text-pyxie-glow underline">
                          {s.imageUrl}
                        </a>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button variant="ghost" disabled={busy} onClick={() => patchSubmission(s.id, { status: 'approved' })}>✅</Button>
                      <Button variant="ghost" disabled={busy} onClick={() => patchSubmission(s.id, { status: 'rejected' })}>❌</Button>
                      <Button variant="ghost" disabled={busy} onClick={() => patchSubmission(s.id, { staffPick: !s.staffPick })}>★</Button>
                      {(s.voteCount || 0) > 0 && (
                        <Button variant="ghost" disabled={busy} onClick={() => clearVotes(s.id)}>{t('holiday.clearVotes')}</Button>
                      )}
                      <Button variant="ghost" disabled={busy} onClick={() => patchSubmission(s.id, { remove: true })}>
                        <Trash2 size={14} aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'log' && (
        <Card title={t('holiday.logTitle')} icon={History}>
          {!data.adminLog?.length ? (
            <p className="text-sm text-white/50">{t('holiday.logEmpty')}</p>
          ) : (
            <ul className="divide-y divide-white/10 text-xs">
              {data.adminLog.map((entry) => (
                <li key={entry.id} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {entry.action} {entry.targetId && <span className="font-mono text-pyxie-glow">({entry.targetId})</span>}
                    </span>
                    <span className="text-white/50">{entry.actorName} · {new Date(entry.at).toLocaleString()}</span>
                  </div>
                  {entry.detail && <p className="mt-0.5 text-white/70">{entry.detail}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
