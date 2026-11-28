/**
 * Eventos temporários de Fim de Ano da Cringelândia (Natal 2026 & Ano Novo 2027).
 * Controle administrativo completo (totalitário) via /dashboard:
 * - Adicionar, remover ou definir saldo exato de cupons de qualquer usuário
 * - Desclassificar / reativar participantes e conceder insígnia
 * - Sortear vencedor ponderado (1º lugar: prêmio + cargo único exclusivo; 10+ cupons: insígnia)
 * - Gerenciar envios do Concurso de Desenho ("Como você vê a Cringelândia?")
 */
const crypto = require('node:crypto');
const path = require('node:path');
const { EmbedBuilder } = require('discord.js');
const { readJson, writeJsonAtomic } = require('../utils/atomicJson');

const MAX_ADMIN_LOG = 100;

// Emojis animados de Natal & Ano Novo registrados no Discord Developer Portal da Pyxie
const HOLIDAY_EMOJIS = {
  pinkTree: '<a:Pink_christmas_tree:1548443758155145256>',
  tree: '<a:86035christmastree:1552115027513704549>',
  festiveSnowman: '<a:snowman:1548444246389035098>',
  sleigh: '<a:santasleigh:1548444224524124170>',
  snowglobe: '<a:snowglobe18:1548444243888963594>',
  snowman: '<a:807237snowingsnowman:1552115241440116838>',
  gingerbread: '<a:17375gingerbreadhouse:1552114838438813737>',
  gifts: '<a:qbgifts48:1548444204202459136>',
  purpleGift: '<a:625725purplepresent:1552115193012817940>',
  pinkGift: '<a:864409hotpinkpresent:1552115258368327721>',
  candyCane: '<a:6495purplecandycane:1551355896460742706>',
  pinkSparkles: '<a:3679pinksparkles:1551355526271729766>',
  purpleSparkles: '<a:purplesparkles:1548444202621214840>',
  firework: '<a:47509rainbowfirework:1551356459818684507>',
  shootingStars: '<a:8881shootingstars:1551356176346783925>',
  pinkStars: '<a:620166pinkhangingstars:1551356656057847859>',
  purpleStars: '<a:962876purplehangingstars:1551356678346375208>',
  purpleRibbon: '<a:384825purpleribbon:1552115141653561385>',
  pinkRibbon: '<a:776796hotpinkribbon:1552115229234569347>',
};

function getStateFile() {
  const dir = process.env.PYXIE_DATA_DIR || path.join(__dirname, '../../data');
  return path.join(dir, 'holidayEventsState.json');
}

function defaultGuildState() {
  return {
    christmas: {
      enabled: false,
      title: 'Passaporte de Natal da Cringelândia',
      prizeTitle: 'Prêmio Principal + Cargo Único ✦ Estrela de Natal 2026',
      uniqueRoleId: '',
      badgeLabel: '🎄 Natal 2026',
      announceChannelId: '',
      minCoupons: 10,
      dailyCap: 3,
      maxTickets: 5,
      extraTicketEvery: 5,
      startDate: '2026-12-01',
      endDate: '2026-12-23',
      participants: {}, // { [userId]: { coupons, disqualified, badgeGranted, updatedAt, note } }
      draws: [], // [{ id, at, winnerId, tickets, totalTickets, eligibleCount, by }]
    },
    newYear: {
      enabled: false,
      theme: 'Como você vê a Cringelândia?',
      uniqueRoleId: '',
      announceChannelId: '',
      submissionChannelId: '',
      startDate: '2026-12-26',
      endDate: '2027-01-10',
      submissions: [], // [{ id, userId, username, title, imageUrl, category, status, staffPick, at }]
      draws: [], // [{ id, at, winnerId, submissionId, by }]
    },
    adminLog: [], // [{ id, at, actorId, actorName, action, targetId, detail }]
  };
}

function loadAll() {
  const raw = readJson(getStateFile(), {});
  return raw && typeof raw === 'object' ? raw : {};
}

function getGuildState(guildId) {
  const all = loadAll();
  const base = defaultGuildState();
  const saved = all[guildId];
  if (!saved || typeof saved !== 'object') return base;
  return {
    christmas: { ...base.christmas, ...(saved.christmas || {}), participants: { ...(saved.christmas?.participants || {}) }, draws: Array.isArray(saved.christmas?.draws) ? saved.christmas.draws : [] },
    newYear: { ...base.newYear, ...(saved.newYear || {}), submissions: Array.isArray(saved.newYear?.submissions) ? saved.newYear.submissions : [], draws: Array.isArray(saved.newYear?.draws) ? saved.newYear.draws : [] },
    adminLog: Array.isArray(saved.adminLog) ? saved.adminLog : [],
  };
}

function saveGuildState(guildId, state) {
  const all = loadAll();
  all[guildId] = state;
  writeJsonAtomic(getStateFile(), all);
  return state;
}

function pushAdminLog(state, { actorId, actorName, action, targetId = '', detail = '' }) {
  state.adminLog.unshift({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    actorId: String(actorId || ''),
    actorName: String(actorName || 'admin').slice(0, 64),
    action: String(action || 'update').slice(0, 48),
    targetId: String(targetId || '').slice(0, 32),
    detail: String(detail || '').slice(0, 220),
  });
  if (state.adminLog.length > MAX_ADMIN_LOG) state.adminLog.length = MAX_ADMIN_LOG;
}

function computeTickets(coupons, cfg) {
  const min = Math.max(1, Number(cfg.minCoupons) || 10);
  const step = Math.max(1, Number(cfg.extraTicketEvery) || 5);
  const max = Math.max(1, Number(cfg.maxTickets) || 5);
  const c = Math.max(0, Math.floor(Number(coupons) || 0));
  if (c < min) return 0;
  return Math.min(max, 1 + Math.floor((c - min) / step));
}

function serializeGuildState(guildId) {
  const state = getGuildState(guildId);
  const participants = Object.entries(state.christmas.participants)
    .map(([userId, p]) => {
      const coupons = Math.max(0, Math.floor(Number(p.coupons) || 0));
      const disqualified = Boolean(p.disqualified);
      const tickets = disqualified ? 0 : computeTickets(coupons, state.christmas);
      return {
        userId,
        coupons,
        tickets,
        disqualified,
        badgeGranted: Boolean(p.badgeGranted) || (!disqualified && coupons >= state.christmas.minCoupons),
        note: p.note || '',
        updatedAt: p.updatedAt || null,
      };
    })
    .sort((a, b) => b.coupons - a.coupons);

  return {
    christmas: { ...state.christmas, participantsList: participants },
    newYear: state.newYear,
    adminLog: state.adminLog,
    emojis: HOLIDAY_EMOJIS,
  };
}

function updateConfig(guildId, patch = {}, actor = {}) {
  const state = getGuildState(guildId);
  if (patch.christmas && typeof patch.christmas === 'object') {
    const c = patch.christmas;
    const dst = state.christmas;
    if (typeof c.enabled === 'boolean') dst.enabled = c.enabled;
    if (typeof c.title === 'string') dst.title = c.title.trim().slice(0, 120) || dst.title;
    if (typeof c.prizeTitle === 'string') dst.prizeTitle = c.prizeTitle.trim().slice(0, 160);
    if (typeof c.uniqueRoleId === 'string') dst.uniqueRoleId = c.uniqueRoleId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof c.badgeLabel === 'string') dst.badgeLabel = c.badgeLabel.trim().slice(0, 64);
    if (typeof c.announceChannelId === 'string') dst.announceChannelId = c.announceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (Number.isFinite(Number(c.minCoupons))) dst.minCoupons = Math.max(1, Math.min(100, Math.floor(Number(c.minCoupons))));
    if (Number.isFinite(Number(c.dailyCap))) dst.dailyCap = Math.max(1, Math.min(20, Math.floor(Number(c.dailyCap))));
    if (Number.isFinite(Number(c.maxTickets))) dst.maxTickets = Math.max(1, Math.min(25, Math.floor(Number(c.maxTickets))));
    if (Number.isFinite(Number(c.extraTicketEvery))) dst.extraTicketEvery = Math.max(1, Math.min(50, Math.floor(Number(c.extraTicketEvery))));
    if (typeof c.startDate === 'string') dst.startDate = c.startDate.trim().slice(0, 20);
    if (typeof c.endDate === 'string') dst.endDate = c.endDate.trim().slice(0, 20);
  }
  if (patch.newYear && typeof patch.newYear === 'object') {
    const n = patch.newYear;
    const dst = state.newYear;
    if (typeof n.enabled === 'boolean') dst.enabled = n.enabled;
    if (typeof n.theme === 'string') dst.theme = n.theme.trim().slice(0, 140) || dst.theme;
    if (typeof n.uniqueRoleId === 'string') dst.uniqueRoleId = n.uniqueRoleId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.announceChannelId === 'string') dst.announceChannelId = n.announceChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.submissionChannelId === 'string') dst.submissionChannelId = n.submissionChannelId.trim().replace(/[^\d]/g, '').slice(0, 20);
    if (typeof n.startDate === 'string') dst.startDate = n.startDate.trim().slice(0, 20);
    if (typeof n.endDate === 'string') dst.endDate = n.endDate.trim().slice(0, 20);
  }
  pushAdminLog(state, { ...actor, action: 'config_update', detail: 'Configuração de Natal/Ano Novo atualizada' });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

/**
 * Controle totalitário de saldo de cupons:
 * mode = 'add' | 'remove' | 'set' | 'disqualify' | 'reinstate' | 'delete'
 */
function adjustChristmasParticipant(guildId, userId, { mode = 'add', amount = 0, reason = '' } = {}, actor = {}) {
  const cleanUser = String(userId || '').trim();
  if (!/^\d{17,20}$/.test(cleanUser)) {
    throw Object.assign(new Error('invalid_user'), { code: 'invalid_user' });
  }
  const state = getGuildState(guildId);
  const existing = state.christmas.participants[cleanUser] || {
    coupons: 0,
    disqualified: false,
    badgeGranted: false,
    note: '',
    updatedAt: null,
  };
  const prev = Math.max(0, Math.floor(Number(existing.coupons) || 0));
  const qty = Math.max(0, Math.min(10000, Math.floor(Math.abs(Number(amount) || 0))));

  if (mode === 'delete') {
    delete state.christmas.participants[cleanUser];
    pushAdminLog(state, { ...actor, action: 'participant_removed', targetId: cleanUser, detail: `Removido (tinha ${prev} cupons) ${reason}`.trim() });
  } else {
    if (mode === 'add') existing.coupons = prev + qty;
    else if (mode === 'remove') existing.coupons = Math.max(0, prev - qty);
    else if (mode === 'set') existing.coupons = qty;
    else if (mode === 'disqualify') existing.disqualified = true;
    else if (mode === 'reinstate') existing.disqualified = false;
    else throw Object.assign(new Error('invalid_mode'), { code: 'invalid_mode' });

    if (existing.coupons >= state.christmas.minCoupons && !existing.disqualified) {
      existing.badgeGranted = true;
    }
    if (reason) existing.note = String(reason).trim().slice(0, 140);
    existing.updatedAt = new Date().toISOString();
    state.christmas.participants[cleanUser] = existing;
    pushAdminLog(state, {
      ...actor,
      action: `balance_${mode}`,
      targetId: cleanUser,
      detail: `${prev} -> ${existing.coupons} cupons${existing.disqualified ? ' [desclassificado]' : ''}${reason ? ` · ${reason}` : ''}`,
    });
  }

  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function drawChristmasWinner(guildId, actor = {}) {
  const state = getGuildState(guildId);
  const pool = [];
  let eligibleCount = 0;
  for (const [userId, p] of Object.entries(state.christmas.participants)) {
    if (p.disqualified) continue;
    const tickets = computeTickets(p.coupons, state.christmas);
    if (tickets > 0) {
      eligibleCount++;
      for (let i = 0; i < tickets; i++) pool.push({ userId, tickets, coupons: p.coupons });
    }
  }
  if (!pool.length) {
    throw Object.assign(new Error('no_eligible_participants'), { code: 'no_eligible_participants' });
  }
  const picked = pool[crypto.randomInt(0, pool.length)];
  const record = {
    id: `xmas-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    winnerId: picked.userId,
    coupons: picked.coupons,
    tickets: picked.tickets,
    totalTickets: pool.length,
    eligibleCount,
    by: actor.actorName || actor.actorId || 'admin',
  };
  state.christmas.draws.unshift(record);
  state.christmas.draws = state.christmas.draws.slice(0, 20);
  pushAdminLog(state, {
    ...actor,
    action: 'christmas_draw',
    targetId: picked.userId,
    detail: `Sorteado com ${picked.tickets} bilhete(s) num pool de ${pool.length} (${eligibleCount} participantes)`,
  });
  saveGuildState(guildId, state);
  return { draw: record, state: serializeGuildState(guildId) };
}

function addNewYearSubmission(guildId, { userId, username = '', title = '', imageUrl = '', category = 'livre' } = {}, actor = {}) {
  const cleanUser = String(userId || '').trim();
  if (!/^\d{17,20}$/.test(cleanUser)) {
    throw Object.assign(new Error('invalid_user'), { code: 'invalid_user' });
  }
  const state = getGuildState(guildId);
  const sub = {
    id: `ny-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    userId: cleanUser,
    username: String(username || '').trim().slice(0, 64),
    title: String(title || 'Sem título').trim().slice(0, 120),
    imageUrl: /^https:\/\//i.test(String(imageUrl || '').trim()) ? String(imageUrl).trim().slice(0, 400) : '',
    category: String(category || 'livre').trim().slice(0, 32),
    status: 'approved',
    staffPick: false,
    at: new Date().toISOString(),
  };
  state.newYear.submissions.unshift(sub);
  pushAdminLog(state, { ...actor, action: 'ny_add_submission', targetId: cleanUser, detail: `Arte "${sub.title}" adicionada` });
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function updateNewYearSubmission(guildId, subId, patch = {}, actor = {}) {
  const state = getGuildState(guildId);
  const sub = state.newYear.submissions.find((s) => s.id === subId);
  if (!sub) throw Object.assign(new Error('submission_not_found'), { code: 'submission_not_found' });
  if (['approved', 'pending', 'rejected', 'disqualified'].includes(patch.status)) {
    sub.status = patch.status;
  }
  if (typeof patch.staffPick === 'boolean') {
    if (patch.staffPick) state.newYear.submissions.forEach((s) => { s.staffPick = false; });
    sub.staffPick = patch.staffPick;
  }
  if (patch.remove === true) {
    state.newYear.submissions = state.newYear.submissions.filter((s) => s.id !== subId);
    pushAdminLog(state, { ...actor, action: 'ny_remove_submission', targetId: sub.userId, detail: `Arte "${sub.title}" removida` });
  } else {
    pushAdminLog(state, { ...actor, action: 'ny_update_submission', targetId: sub.userId, detail: `Status=${sub.status}${sub.staffPick ? ' ★ Staff Pick' : ''}` });
  }
  saveGuildState(guildId, state);
  return serializeGuildState(guildId);
}

function drawNewYearParticipant(guildId, actor = {}) {
  const state = getGuildState(guildId);
  const eligible = state.newYear.submissions.filter((s) => s.status === 'approved');
  if (!eligible.length) {
    throw Object.assign(new Error('no_eligible_submissions'), { code: 'no_eligible_submissions' });
  }
  const picked = eligible[crypto.randomInt(0, eligible.length)];
  const record = {
    id: `nydraw-${Date.now().toString(36)}`,
    at: new Date().toISOString(),
    winnerId: picked.userId,
    submissionId: picked.id,
    title: picked.title,
    eligibleCount: eligible.length,
    by: actor.actorName || actor.actorId || 'admin',
  };
  state.newYear.draws.unshift(record);
  state.newYear.draws = state.newYear.draws.slice(0, 20);
  pushAdminLog(state, { ...actor, action: 'ny_draw', targetId: picked.userId, detail: `Sorteio entre ${eligible.length} artes aprovadas: "${picked.title}"` });
  saveGuildState(guildId, state);
  return { draw: record, state: serializeGuildState(guildId) };
}

/**
 * Embeds de prévia/produção decorados com os emojis animados de Natal & Ano Novo do Dev Portal.
 */
function buildChristmasAnnouncementEmbed(cfg = defaultGuildState().christmas) {
  const E = HOLIDAY_EMOJIS;
  const roleText = cfg.uniqueRoleId ? `<@&${cfg.uniqueRoleId}>` : '**✦ Estrela de Natal 2026** *(cargo único exclusivo)*';
  return new EmbedBuilder()
    .setColor(0xe60067)
    .setTitle(`${E.pinkTree} ${cfg.title || 'Passaporte de Natal da Cringelândia'}`)
    .setDescription(
      [
        `${E.sleigh} Tsc... achou mesmo que eu ia deixar dezembro passar em branco? Até parece. Preparei o **Passaporte de Natal** pra quem realmente vive a Cringelândia — sem spam chato e no seu ritmo! ${E.festiveSnowman}`,
        '',
        `### ${E.gifts} Como juntar Cupons (até \`${cfg.dailyCap}/dia\`)`,
        `${E.candyCane} **Conversar no chat** — \`5\` mensagens reais no dia (\`+1\` cupom)`,
        `${E.snowglobe} **Ritual diário** — usar \`/py-daily\` ou \`/py-tarot\` (\`+1\` cupom)`,
        `${E.pinkSparkles} **Apoiar a Cringelândia** — usar \`/bump\` ou \`/py-votar\` (\`+1\` cupom)`,
        '',
        `### ${E.purpleGift} Premiação Exclusiva`,
        `${E.pinkStars} **1º Lugar (Sorteio Principal):** ${cfg.prizeTitle || 'Prêmio Principal'} + ${roleText}`,
        `${E.pinkRibbon} **Meta de \`${cfg.minCoupons}\` cupons:** Insígnia comemorativa **${cfg.badgeLabel || '🎄 Natal 2026'}** garantida no perfil`,
        '',
        `> ${E.snowman} Completou \`${cfg.minCoupons}\` cupons? Já está dentro! A cada \`${cfg.extraTicketEvery}\` cupons extras você ganha \`+1\` bilhete (máx. \`${cfg.maxTickets}\` bilhetes).`,
        '',
        `-# ${E.gingerbread} Período: \`${cfg.startDate}\` até \`${cfg.endDate}\` · Consulte seu saldo com \`/py-natal\``,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Especial de Natal da Cringelândia 2026' });
}

function buildChristmasPassportPreviewEmbed({ coupons = 15, cfg = defaultGuildState().christmas } = {}) {
  const E = HOLIDAY_EMOJIS;
  const tickets = computeTickets(coupons, cfg);
  const progress = Math.min(coupons, cfg.minCoupons);
  const filled = Math.round((progress / cfg.minCoupons) * 10);
  const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
  return new EmbedBuilder()
    .setColor(0xa855f7)
    .setTitle(`${E.snowglobe} Seu Passaporte de Natal`)
    .setDescription(
      [
        `${E.purpleStars} Olha só, não é que você apareceu mesmo? Toma aí o seu progresso — e não vai se achando! ${E.purpleSparkles}`,
        '',
        `### ${E.pinkGift} Progresso Atual`,
        `${E.candyCane} **Cupons acumulados:** \`${coupons}\` · **Bilhetes no sorteio:** \`${tickets}/${cfg.maxTickets}\``,
        `${E.tree} **Meta da Insígnia (\`${cfg.minCoupons}\`):** \`[${bar}]\` \`${progress}/${cfg.minCoupons}\``,
        `${E.purpleRibbon} **Insígnia:** ${coupons >= cfg.minCoupons ? `Desbloqueada (**${cfg.badgeLabel || '🎄 Natal 2026'}**)` : `Faltam \`${cfg.minCoupons - coupons}\` cupons`}`,
        '',
        `-# ${E.festiveSnowman} Teto diário: \`${cfg.dailyCap}\` cupons/dia · Controle auditado pela equipe`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Passaporte Natalino • Cringelândia' });
}

function buildNewYearContestEmbed(cfg = defaultGuildState().newYear) {
  const E = HOLIDAY_EMOJIS;
  return new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle(`${E.firework} Concurso de Desenho de Ano Novo`)
    .setDescription(
      [
        `${E.shootingStars} Virada de ano chegando e eu quero ver a Cringelândia pelos olhos de vocês! Digital, papel/caderno, pixel art, colagem ou tirinha — **todo traço é bem-vindo**. ${E.pinkStars}`,
        '',
        `### ${E.pinkSparkles} Tema Oficial`,
        `> **"${cfg.theme || 'Como você vê a Cringelândia?'}"**`,
        '',
        `### ${E.gifts} Como funciona a premiação`,
        `${E.pinkTree} **Escolha da Comunidade** — arte mais votada na galeria`,
        `${E.purpleRibbon} **Destaque Criatividade (Staff)** — valoriza ideia, carinho e história (não só técnica!)`,
        `${E.purpleGift} **Sorteio entre Participantes** — toda arte humana válida concorre automaticamente`,
        '',
        `-# ${E.snowman} Apenas arte autoral humana (sem IA) · Envio de \`${cfg.startDate}\` até \`${cfg.endDate}\` · Exposição especial no Museu da Pyxie`,
      ].join('\n')
    )
    .setFooter({ text: 'Pyxie • Festival de Arte de Ano Novo • Cringelândia' });
}

module.exports = {
  HOLIDAY_EMOJIS,
  getGuildState,
  serializeGuildState,
  updateConfig,
  adjustChristmasParticipant,
  drawChristmasWinner,
  addNewYearSubmission,
  updateNewYearSubmission,
  drawNewYearParticipant,
  computeTickets,
  buildChristmasAnnouncementEmbed,
  buildChristmasPassportPreviewEmbed,
  buildNewYearContestEmbed,
};
