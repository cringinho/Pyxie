const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isola dados em diretório temporário para não tocar em data/ real
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-fixes-test-'));
process.env.PYXIE_DATA_DIR = tmpDir;

const dashboardAuditLog = require('../src/services/dashboardAuditLog');
const groqClient = require('../src/services/groqClient');
const robloxSanctumSync = require('../src/services/robloxSanctumSync');
const homologation = require('../src/utils/homologationPreviewDispatcher');
const holidayEvents = require('../src/services/holidayEventsService');

async function run() {
  console.log('Testando auditoria do dashboard, logs Groq, Sanctum 1 msg/dia e trava de preview...');

  // 1. Dashboard Audit Log: grava por servidor, respeita limite e omite segredos no resumo
  const g1 = '1564375898851909653';
  const g2 = '1453890868980482090';
  dashboardAuditLog.recordChange({
    guildId: g1,
    userId: '214153735281180673',
    username: 'leand',
    method: 'PUT',
    path: '/welcome',
    summary: dashboardAuditLog.summarizeBody({ enabled: true, token: 'SECRET_SHOULD_HIDE', channelId: '123' }),
  });
  dashboardAuditLog.recordChange({
    guildId: g2,
    userId: '214153735281180673',
    username: 'leand',
    method: 'POST',
    path: '/automations/bumpReminder',
    summary: 'enabled=true',
  });
  const logsG1 = dashboardAuditLog.getGuildLogs(g1, { limit: 10 });
  assert.strictEqual(logsG1.length, 1);
  assert.strictEqual(logsG1[0].section, 'welcome');
  assert.ok(!logsG1[0].summary.includes('SECRET_SHOULD_HIDE'), 'segredo não deve aparecer no resumo');
  assert.strictEqual(dashboardAuditLog.getGuildLogs(g2, { limit: 10 }).length, 1);

  // 2. Groq Message Logs: ring buffer de no máximo 50
  for (let i = 0; i < 60; i++) {
    groqClient.recordGroqLog({ label: `test-${i}`, model: 'llama-test', ok: true, status: 200, preview: `Msg #${i}`, force: true });
  }
  const groqLogs = groqClient.getGroqMessageLogs({ limit: 50 });
  assert.strictEqual(groqLogs.length, 50, 'Groq logs devem manter no máximo 50 itens');
  assert.strictEqual(groqLogs[0].label, 'test-59', 'Item mais recente deve ficar primeiro');

  // 3. Sanctum Roblox Sync: trava rígida de 1 mensagem por dia
  const sentPayloads = [];
  const fakeClient = {
    channels: {
      fetch: async () => ({
        send: async (p) => {
          sentPayloads.push(p);
          return { id: `msg-${sentPayloads.length}` };
        },
      }),
    },
  };
  const day1 = new Date('2026-12-01T15:00:00Z');
  const first = await robloxSanctumSync.publishSanctumUpdate(
    { title: 'Sanctum v1.2', version: '1.2.0', summary: 'New dungeon floor!' },
    { client: fakeClient, now: day1, source: 'webhook' }
  );
  assert.strictEqual(first.ok, true);
  assert.strictEqual(sentPayloads.length, 1);

  // Segunda tentativa no MESMO dia deve ser bloqueada pela regra 1 msg/dia
  const secondSameDay = await robloxSanctumSync.publishSanctumUpdate(
    { title: 'Sanctum v1.2.1', version: '1.2.1', summary: 'Hotfix' },
    { client: fakeClient, now: new Date('2026-12-01T18:30:00Z'), source: 'webhook' }
  );
  assert.strictEqual(secondSameDay.ok, false);
  assert.strictEqual(secondSameDay.reason, 'daily_cap_reached');
  assert.strictEqual(sentPayloads.length, 1);

  // No dia seguinte, mesma versão ainda é barrada por deduplicação; versão nova passa!
  const day2 = new Date('2026-12-02T15:00:00Z');
  const dupNextDay = await robloxSanctumSync.publishSanctumUpdate(
    { title: 'Sanctum v1.2', version: '1.2.0', summary: 'Duplicate' },
    { client: fakeClient, now: day2, source: 'webhook' }
  );
  assert.strictEqual(dupNextDay.ok, false);
  assert.strictEqual(dupNextDay.reason, 'duplicate_version');

  const okNextDay = await robloxSanctumSync.publishSanctumUpdate(
    { title: 'Sanctum v1.3', version: '1.3.0', summary: 'Boss update!' },
    { client: fakeClient, now: day2, source: 'webhook' }
  );
  assert.strictEqual(okNextDay.ok, true);
  assert.strictEqual(sentPayloads.length, 2);

  // 4. Homologation preview dispatcher não envia nada por padrão
  const skipped = await homologation.dispatchHomologationPreview({
    commandName: '/test',
    context: 'unit-test',
    content: 'hello',
  });
  assert.strictEqual(skipped.skipped, true);

  // 5. Holiday Events: controle total de saldo (add/remove/set/disqualify) + sorteio ponderado + concurso Ano Novo
  const hg = '1453890868980482090';
  const u1 = '214153735281180673';
  const u2 = '111111111111111111';
  holidayEvents.adjustChristmasParticipant(hg, u1, { mode: 'add', amount: 15, reason: 'teste' }, { actorId: u1, actorName: 'dono' });
  holidayEvents.adjustChristmasParticipant(hg, u1, { mode: 'remove', amount: 5, reason: 'ajuste' }, { actorId: u1, actorName: 'dono' });
  holidayEvents.adjustChristmasParticipant(hg, u2, { mode: 'set', amount: 25, reason: 'bonus' }, { actorId: u1, actorName: 'dono' });
  holidayEvents.adjustChristmasParticipant(hg, u2, { mode: 'disqualify' }, { actorId: u1, actorName: 'dono' });
  const hState = holidayEvents.serializeGuildState(hg);
  const p1 = hState.christmas.participantsList.find((p) => p.userId === u1);
  const p2 = hState.christmas.participantsList.find((p) => p.userId === u2);
  assert.strictEqual(p1.coupons, 10);
  assert.strictEqual(p1.tickets, 1);
  assert.strictEqual(p2.tickets, 0, 'desclassificado deve ter 0 bilhetes');
  const drawRes = holidayEvents.drawChristmasWinner(hg, { actorId: u1, actorName: 'dono' });
  assert.strictEqual(drawRes.draw.winnerId, u1, 'único elegível deve vencer o sorteio');

  const nyState = holidayEvents.addNewYearSubmission(hg, { userId: u1, username: 'dono', title: 'Cringelândia Estrelada' }, { actorId: u1, actorName: 'dono' });
  assert.strictEqual(nyState.newYear.submissions.length, 1);
  const nyDraw = holidayEvents.drawNewYearParticipant(hg, { actorId: u1, actorName: 'dono' });
  assert.strictEqual(nyDraw.draw.winnerId, u1);
  assert.ok(holidayEvents.buildChristmasAnnouncementEmbed().data.title.includes('<a:Pink_christmas_tree:'));

  // 6. Quests diárias (chat anti-spam + ritual + support) + histograma de horários de pico + aviso 5 min
  holidayEvents.updateConfig(hg, { christmas: { enabled: true, announceChannelId: '1453890869630603367', recurringNoticeEnabled: true } }, { actorId: u1 });
  const baseTime = new Date('2026-12-10T22:00:00Z'); // 19h BRT (horário de pico padrão)
  // Mensagem curta (< 15 chars) não deve contar
  holidayEvents.recordChatMessage(hg, u1, 'oi', { now: baseTime });
  assert.strictEqual(holidayEvents.getUserProgress(hg, u1, baseTime).daily.chatCount, 0);
  // 5 mensagens reais espaçadas em >= 20s completam a quest de chat (+1 cupom)
  for (let i = 0; i < 5; i++) {
    holidayEvents.recordChatMessage(hg, u1, `Mensagem real numero ${i} sobre a Cringelandia!`, {
      now: new Date(baseTime.getTime() + (i + 1) * 25000),
    });
  }
  const progAfterChat = holidayEvents.getUserProgress(hg, u1, baseTime);
  assert.strictEqual(progAfterChat.daily.quests.chat, true);
  assert.strictEqual(progAfterChat.daily.earnedToday, 1);
  // Ritual (/py-daily) + apoio (/bump) somam até o teto de 3/dia
  assert.strictEqual(holidayEvents.recordQuestAction(hg, u1, 'ritual', { now: baseTime }).credited, true);
  assert.strictEqual(holidayEvents.recordQuestAction(hg, u1, 'ritual', { now: baseTime }).credited, false);
  assert.strictEqual(holidayEvents.recordQuestAction(hg, u1, 'support', { now: baseTime }).credited, true);
  assert.strictEqual(holidayEvents.getUserProgress(hg, u1, baseTime).daily.earnedToday, 3);
  // Aviso recorrente deve disparar em horário de pico e respeitar cooldown logo em seguida
  const noticeCheck = holidayEvents.shouldSendRecurringNotice(hg, { now: new Date(baseTime.getTime() + 180000) });
  assert.strictEqual(noticeCheck.send, true);
  assert.strictEqual(holidayEvents.NOTICE_AUTO_DELETE_MS, 5 * 60 * 1000);
  // Outra guilda que não seja a Cringelândia nunca recebe quest/aviso
  assert.strictEqual(holidayEvents.recordQuestAction('1564375898851909653', u1, 'ritual', { now: baseTime }).credited, false);

  // 7. Opção A (Votação Ano Novo: desligada por padrão, sem autovoto, limite de 3 votos) + lembrete 25/12 no #pyxie
  const subId = holidayEvents.serializeGuildState(hg).newYear.submissions[0].id;
  assert.strictEqual(holidayEvents.toggleNewYearVote(hg, subId, u2).reason, 'voting_closed');
  holidayEvents.updateConfig(hg, { newYear: { votingOpen: true, maxVotesPerUser: 3 } }, { actorId: u1 });
  assert.strictEqual(holidayEvents.toggleNewYearVote(hg, subId, u1).reason, 'self_vote_forbidden');
  const vAdd = holidayEvents.toggleNewYearVote(hg, subId, u2);
  assert.strictEqual(vAdd.ok, true);
  assert.strictEqual(vAdd.voteCount, 1);
  const vRem = holidayEvents.toggleNewYearVote(hg, subId, u2);
  assert.strictEqual(vRem.action, 'removed');
  assert.strictEqual(vRem.voteCount, 0);

  // Lembrete 25/12 no #pyxie só dispara em 2026-12-25 >= 10h BRT e apenas 1x
  let reminderSentText = '';
  const fakeReminderClient = {
    channels: {
      fetch: async () => ({
        send: async (p) => {
          reminderSentText = p.content;
          return { id: 'rem-1' };
        },
      }),
    },
  };
  assert.strictEqual((await holidayEvents.checkDec25Reminder(fakeReminderClient, { now: new Date('2026-12-24T15:00:00Z') })).sent, false);
  const r1 = await holidayEvents.checkDec25Reminder(fakeReminderClient, { now: new Date('2026-12-25T14:00:00Z') }); // 11h BRT
  assert.strictEqual(r1.sent, true);
  assert.ok(reminderSentText.includes('<@214153735281180673>'));
  const r2 = await holidayEvents.checkDec25Reminder(fakeReminderClient, { now: new Date('2026-12-25T18:00:00Z') });
  assert.strictEqual(r2.sent, false, 'lembrete 25/12 nunca deve disparar duas vezes');

  // 8. Árvores de Natal & Cartinhas Secretas (Cringelândia exclusivo, lacrado até 24/12, aviso automático na véspera)
  assert.strictEqual(holidayEvents.addTreeLetter('1564375898851909653', u1, { fromUserId: u2, text: 'Oi!' }).reason, 'wrong_guild');
  assert.strictEqual(holidayEvents.addTreeLetter(hg, u1, { fromUserId: u1, text: 'Eu comigo' }).reason, 'self_letter_forbidden');
  const ltr1 = holidayEvents.addTreeLetter(hg, u1, { fromUserId: u2, fromName: 'Amigo', text: 'Feliz Natal!', imageUrl: 'https://cdn.example.com/art.png' });
  assert.strictEqual(ltr1.ok, true);
  assert.strictEqual(holidayEvents.addTreeLetter(hg, u1, { fromUserId: u2, text: 'Segunda cartinha!' }).ok, true);
  assert.strictEqual(holidayEvents.addTreeLetter(hg, u1, { fromUserId: u2, text: 'Terceira bloqueada' }).reason, 'sender_limit_reached');

  // Antes de 24/12: conteúdo oculto e checkChristmasEveTreeUnlock não dispara
  const lockedTree = holidayEvents.getUserTree(hg, u1, { now: new Date('2026-12-23T22:00:00Z') });
  assert.strictEqual(lockedTree.unlocked, false);
  assert.strictEqual(lockedTree.count, 2);
  assert.strictEqual(lockedTree.letters.length, 0, 'cartinhas devem ficar lacradas antes de 24/12');

  let dmSentCount = 0;
  let treeChannelAnnounced = false;
  const fakeTreeClient = {
    users: {
      fetch: async () => ({
        send: async () => {
          dmSentCount++;
          return { id: `dm-${dmSentCount}` };
        },
      }),
    },
    channels: {
      fetch: async () => ({
        send: async (p) => {
          if (p.embeds?.[0]?.data?.title?.includes('Liberadas')) treeChannelAnnounced = true;
          return { id: 'tree-ann-1' };
        },
      }),
    },
  };
  assert.strictEqual((await holidayEvents.checkChristmasEveTreeUnlock(fakeTreeClient, { now: new Date('2026-12-23T22:00:00Z') })).sent, false);

  // Em 24/12: libera leitura e avisa 1 única vez
  const eveTime = new Date('2026-12-24T12:00:00Z');
  const unlockedTree = holidayEvents.getUserTree(hg, u1, { now: eveTime });
  assert.strictEqual(unlockedTree.unlocked, true);
  assert.strictEqual(unlockedTree.letters.length, 2);
  assert.strictEqual(unlockedTree.letters[0].imageUrl, 'https://cdn.example.com/art.png');

  const eveNotify = await holidayEvents.checkChristmasEveTreeUnlock(fakeTreeClient, { now: eveTime });
  assert.strictEqual(eveNotify.sent, true);
  assert.strictEqual(dmSentCount, 1);
  assert.strictEqual(treeChannelAnnounced, true);
  assert.strictEqual((await holidayEvents.checkChristmasEveTreeUnlock(fakeTreeClient, { now: eveTime })).sent, false);

  // Admin consegue apagar cartinha individualmente
  const afterDel = holidayEvents.deleteTreeLetter(hg, u1, ltr1.letter.id, { actorId: u1, actorName: 'dono' });
  assert.strictEqual(afterDel.christmas.totalTreeLetters, 1);
  // Botão de descoberta da árvore presente no aviso de 5 min e /py-natal
  assert.ok(holidayEvents.buildDailyQuestsNoticeEmbed().data.description.includes('/py-arvore'));

  // 9. Anúncio oficial (#avisos + @everyone) separado do lembrete recorrente de chat + botão Tarot 00h
  const sentMessages = [];
  const fakePublishClient = {
    channels: {
      fetch: async (cid) => ({
        send: async (payload) => {
          sentMessages.push({ channelId: cid, payload });
          return { id: `pub-${sentMessages.length}` };
        },
      }),
    },
  };
  holidayEvents.updateConfig(
    hg,
    { christmas: { officialAnnounceChannelId: '1472269616431628408', announceChannelId: '1453890870288973825', mentionEveryone: true } },
    { actorId: u1 }
  );
  const pubWithPing = await holidayEvents.publishAnnouncement(fakePublishClient, hg, 'christmas', { actorId: u1 });
  assert.strictEqual(pubWithPing.channelId, '1472269616431628408');
  assert.strictEqual(sentMessages[0].channelId, '1472269616431628408');
  assert.strictEqual(sentMessages[0].payload.content, '@everyone');
  assert.deepStrictEqual(sentMessages[0].payload.allowedMentions, { parse: ['everyone'] });

  holidayEvents.updateConfig(hg, { christmas: { mentionEveryone: false } }, { actorId: u1 });
  await holidayEvents.publishAnnouncement(fakePublishClient, hg, 'christmas', { actorId: u1 });
  assert.strictEqual(sentMessages[1].payload.content, undefined);
  assert.deepStrictEqual(sentMessages[1].payload.allowedMentions, { parse: [] });

  holidayEvents.updateConfig(hg, { christmas: { lastRecurringNoticeAt: 0 } }, { actorId: u1 });
  await holidayEvents.maybeSendRecurringQuestNotice(fakePublishClient, hg, { now: new Date('2026-12-10T22:00:00Z') });
  const recurringCall = sentMessages.find((m) => m.channelId === '1453890870288973825');
  assert.ok(recurringCall, 'Aviso recorrente continua indo para o chat');
  assert.strictEqual(recurringCall.payload.content, undefined);
  assert.deepStrictEqual(recurringCall.payload.allowedMentions, { parse: [] });

  const tarotCmd = require('../src/commands/tarot');
  assert.strictEqual(tarotCmd.isTarotButton({ isButton: () => true, customId: 'tarot:draw' }), true);

  // 10. diskHygiene: poda caches, .tmp antigos, .corrupt-* excedentes e backups >7d sem tocar dados reais
  const { runDiskHygiene } = require('../src/services/diskHygiene');
  const hygData = path.join(tmpDir, 'hygiene-data');
  const hygPub = path.join(tmpDir, 'hygiene-pub');
  fs.mkdirSync(path.join(hygData, 'backups', 'hyperfokus'), { recursive: true });
  fs.mkdirSync(path.join(hygData, 'museumWatermarks'), { recursive: true });
  fs.mkdirSync(path.join(hygPub, 'uploads', 'hyperfokus'), { recursive: true });

  const protectedFiles = ['economy.json', 'holidayEventsState.json', 'tarot_album.json', 'homes.json', 'marriageData.json', 'partnershipsData.json'];
  for (const pf of protectedFiles) fs.writeFileSync(path.join(hygData, pf), '{"keep":true}');

  const oldTmp = path.join(hygData, 'economy.json.999.tmp');
  fs.writeFileSync(oldTmp, 'stale');
  const oldTime = new Date(Date.now() - 2 * 60 * 60 * 1000);
  fs.utimesSync(oldTmp, oldTime, oldTime);

  for (let i = 1; i <= 5; i++) {
    const cf = path.join(hygData, `economy.json.corrupt-100${i}`);
    fs.writeFileSync(cf, 'corrupt');
    const t = new Date(Date.now() - (10 - i) * 1000);
    fs.utimesSync(cf, t, t);
  }
  for (let i = 1; i <= 9; i++) {
    fs.writeFileSync(path.join(hygData, 'backups', 'hyperfokus', `backup_2026-11-0${i}.json`), '{}');
  }
  for (let i = 1; i <= 3; i++) {
    const wf = path.join(hygData, 'museumWatermarks', `art_${i}.webp`);
    fs.writeFileSync(wf, Buffer.alloc(600, i));
    const t = new Date(Date.now() - (10 - i) * 1000);
    fs.utimesSync(wf, t, t);
  }
  fs.writeFileSync(path.join(hygPub, 'uploads', 'hyperfokus', 'old-cover.webp'), 'img');

  const hygRes = runDiskHygiene({
    dataDir: hygData,
    publicDir: hygPub,
    watermarkMaxBytes: 1300,
    watermarkMaxFiles: 10,
    maxHyperfokusBackups: 7,
    maxCorruptFiles: 3,
  });
  assert.ok(hygRes.removedFiles >= 7, 'Limpeza deve podar tmp/corrupt/backups/watermarks/uploads');
  for (const pf of protectedFiles) assert.ok(fs.existsSync(path.join(hygData, pf)), `${pf} nunca pode ser apagado`);
  assert.strictEqual(fs.existsSync(oldTmp), false);
  assert.strictEqual(fs.readdirSync(path.join(hygData, 'backups', 'hyperfokus')).length, 7);
  assert.strictEqual(fs.readdirSync(path.join(hygData, 'museumWatermarks')).length, 2);
  assert.strictEqual(fs.readdirSync(path.join(hygPub, 'uploads', 'hyperfokus')).length, 0);

  // 11. Insígnia Natal 2026 GIFs (pisca-pisca + gacha) + menção automática no canal recorrente ao completar passos
  assert.ok(fs.existsSync(holidayEvents.BADGE_GACHA_GIF_PATH), 'natal-2026-gacha.gif deve existir em public/assets/badges');
  assert.ok(fs.existsSync(holidayEvents.BADGE_PISCA_GIF_PATH), 'natal-2026-pisca-132px.gif deve existir em public/assets/badges');
  assert.strictEqual(fs.readFileSync(holidayEvents.BADGE_GACHA_GIF_PATH).subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.strictEqual(fs.readFileSync(holidayEvents.BADGE_PISCA_GIF_PATH).subarray(0, 6).toString('ascii'), 'GIF89a');

  const badgeSent = [];
  const fakeBadgeClient = {
    channels: {
      fetch: async (cid) => ({
        send: async (payload) => {
          badgeSent.push({ channelId: cid, payload });
          return { id: `badge-ann-${badgeSent.length}` };
        },
      }),
    },
  };
  holidayEvents.updateConfig(
    hg,
    { christmas: { enabled: true, announceChannelId: '1453890870288973825', recurringNoticeEnabled: true, minCoupons: 10 } },
    { actorId: u1 }
  );

  const u3 = '333333333333333333';
  holidayEvents.adjustChristmasParticipant(hg, u3, { mode: 'set', amount: 9, reason: 'quase-la' }, { actorId: u1, actorName: 'dono' });
  const unlockRes = holidayEvents.recordQuestAction(hg, u3, 'ritual', { now: new Date('2026-12-12T15:00:00Z'), client: fakeBadgeClient });
  assert.strictEqual(unlockRes.coupons, 10);
  assert.strictEqual(unlockRes.badgeGranted, true);
  assert.strictEqual(unlockRes.badgeJustUnlocked, true);

  await new Promise((r) => setTimeout(r, 40));
  assert.strictEqual(badgeSent.length, 1, 'Deve disparar menção automática ao atingir 10 cupons');
  assert.strictEqual(badgeSent[0].channelId, '1453890870288973825');
  assert.strictEqual(badgeSent[0].payload.content, `<@${u3}>`);
  assert.deepStrictEqual(badgeSent[0].payload.allowedMentions, { users: [u3] });
  const embJson = badgeSent[0].payload.embeds[0].toJSON();
  assert.strictEqual(embJson.image.url, 'attachment://natal-2026-gacha.gif');
  assert.strictEqual(embJson.thumbnail.url, 'attachment://natal-2026-pisca.gif');
  assert.strictEqual(badgeSent[0].payload.files.length, 2);

  // Cupom 11 no mesmo usuário NÃO deve repetir nem retornar badgeJustUnlocked=true
  const nextCouponRes = holidayEvents.recordQuestAction(hg, u3, 'support', { now: new Date('2026-12-12T15:05:00Z'), client: fakeBadgeClient });
  assert.strictEqual(nextCouponRes.coupons, 11);
  assert.strictEqual(nextCouponRes.badgeJustUnlocked, false);
  await new Promise((r) => setTimeout(r, 30));
  assert.strictEqual(badgeSent.length, 1, 'Nunca deve mencionar duas vezes o mesmo usuário');

  // Chamada explícita após anunciado deve retornar already_announced
  const dupAnnounce = await holidayEvents.announceChristmasBadgeUnlock(fakeBadgeClient, hg, u3);
  assert.strictEqual(dupAnnounce.announced, false);
  assert.strictEqual(dupAnnounce.reason, 'already_announced');

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('✔ Todos os testes de auditoria, Groq logs, Sanctum 1 msg/dia e preview guard passaram.');
}

run().catch((err) => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.error(err);
  process.exit(1);
});
