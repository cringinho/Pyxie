const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  acquireBotLock,
  releaseBotLock,
  getCommandList,
  getPrefix,
} = require('../src/utils/botUtils');
const { buildHelpMessage, buildHelpComponents } = require('../src/commands/commandHelpers');
const { getWelcomeChannel, setWelcomeChannel } = require('../src/services/database');

const lockFile = path.join(__dirname, '..', '.botmelody.lock');
const prefixFile = path.join(__dirname, '..', 'prefix.json');
const settingsFile = path.join(__dirname, '..', 'data', 'settings.json');
const economyFile = path.join(__dirname, '..', 'data', 'economy.json');
const originalSettings = fs.existsSync(settingsFile) ? fs.readFileSync(settingsFile, 'utf8') : '{}';
const originalEconomy = fs.existsSync(economyFile) ? fs.readFileSync(economyFile, 'utf8') : '{}';

if (fs.existsSync(lockFile)) {
  fs.unlinkSync(lockFile);
}

if (fs.existsSync(prefixFile)) {
  fs.unlinkSync(prefixFile);
}

try {
  const first = acquireBotLock();
  assert.equal(first, true, 'A primeira instância deve adquirir o lock.');

  const second = acquireBotLock();
  assert.equal(second, false, 'A segunda instância não deve conseguir iniciar.');

  const help = getCommandList();
  assert.ok(Array.isArray(help), 'A lista de comandos deve existir.');
  assert.ok(help.some((item) => item.name === '/py-help' || item.name === '/help' || item.name === '/ajuda' || item.name === '/py-ajuda'), 'O comando de ajuda deve estar na lista.');

  const helpPage1 = buildHelpMessage('todos', 'user-123');
  assert.ok(helpPage1.embed, 'O embed do menu de ajuda deve ser gerado.');
  assert.ok(helpPage1.components.length > 0, 'Componentes do menu devem estar presentes.');
  
  const rawComponents = helpPage1.components[0].toJSON();
  assert.equal(rawComponents.components[0].type, 3, 'Deve conter um StringSelectMenu (tipo 3).');
  assert.ok(rawComponents.components[0].options.length >= 5, 'Deve conter opções para todos os 5 módulos temáticos.');

  // Validação dos botões de link do menu de ajuda (sem restos de código ou chaves i18n cruas!)
  assert.ok(helpPage1.components[1], 'Deve conter a fileira de botões de links úteis.');
  const buttonRowJson = helpPage1.components[1].toJSON();
  assert.equal(buttonRowJson.components.length, 4, 'A fileira de links do help deve conter 4 botões.');
  buttonRowJson.components.forEach((btn) => {
    assert.ok(btn.label && !btn.label.startsWith('help.'), `O label do botão '${btn.label}' não pode ser uma chave crua do i18n.`);
    assert.ok(btn.url && btn.url.startsWith('http'), `O botão '${btn.label}' deve ter uma URL válida.`);
  });

  const defaultPrefix = getPrefix();
  assert.equal(defaultPrefix, 'py!', 'O prefixo padrão deve ser py!.');

  const configuredChannel = setWelcomeChannel('guild-123', '123456789');
  assert.equal(configuredChannel, '123456789', 'O canal de boas-vindas deve ser salvo corretamente.');
  assert.equal(getWelcomeChannel('guild-123'), '123456789', 'O canal configurado deve ser lido do banco.');

  const mentionChannel = setWelcomeChannel('guild-mention', '<#987654321>');
  assert.equal(mentionChannel, '987654321', 'Uma menção de canal deve ser convertida para o ID real.');
  assert.equal(getWelcomeChannel('guild-mention'), '987654321', 'O canal convertido deve ser persistido e lido corretamente.');

  const urlChannel = setWelcomeChannel('guild-url', 'https://discord.com/channels/111111111111111111/222222222222222222/333333333333333333');
  assert.equal(urlChannel, '333333333333333333', 'Um link de canal deve ser convertido para o ID do canal.');
  assert.equal(getWelcomeChannel('guild-url'), '333333333333333333', 'O link convertido deve ser persistido e lido corretamente.');

  // Verificação de Internacionalização (i18n):
  const { getLanguage, setGuildLanguage, CRINGELANDIA_GUILD_ID, t, getCanvasStrings } = require('../src/utils/i18n');
  assert.equal(getLanguage(CRINGELANDIA_GUILD_ID), 'pt', 'Servidor Cringelândia deve ter Português como padrão.');
  assert.equal(getLanguage(CRINGELANDIA_GUILD_ID), 'pt', 'Servidor Cringelândia deve ter Português como padrão quando não configurado.');
  assert.equal(getLanguage('outro-servidor-qualquer'), 'en', 'Servidores externos devem ter Inglês como padrão.');
  
  setGuildLanguage(CRINGELANDIA_GUILD_ID, 'en');
  assert.equal(getLanguage(CRINGELANDIA_GUILD_ID), 'en', 'Servidor Cringelândia deve permitir mudar para Inglês.');
  assert.equal(getLanguage({ guild: { id: CRINGELANDIA_GUILD_ID } }), 'en', 'Interação no Cringelândia deve respeitar idioma Inglês salvo.');

  setGuildLanguage(CRINGELANDIA_GUILD_ID, 'pt');
  assert.equal(getLanguage(CRINGELANDIA_GUILD_ID), 'pt', 'Servidor Cringelândia deve permitir voltar para Português.');

  setGuildLanguage('servidor-customizado', 'pt');
  assert.equal(getLanguage('servidor-customizado'), 'pt', 'Servidor customizado deve salvar idioma escolhido.');

  assert.equal(
    getLanguage({ guild: { id: 'servidor-sem-config' }, locale: 'pt-BR' }),
    'en',
    'Interação com locale pt-BR em servidor externo sem config DEVE retornar en.'
  );

  assert.ok(t('vote.title', 'pt', { server: 'Cringelândia' }).includes('Apoie Cringelândia'), 'Tradução pt deve funcionar');
  assert.ok(t('vote.title', 'en', { server: 'Pyxie Devs' }).includes('Support Pyxie Devs'), 'Tradução en deve funcionar');
  assert.ok(getCanvasStrings('pt').ship.person1);
  assert.ok(getCanvasStrings('en').ship.person1);

  // Testes de renderização Canvas em múltiplos idiomas:
  const { renderShipCard } = require('../src/services/shipRenderer');
  const { renderTarotCard } = require('../src/services/tarotRenderer');

  const mockMemberA = { id: 'userA', displayName: 'Hero' };
  const mockMemberB = { id: 'userB', displayName: 'Companion' };
  const shipCardPt = renderShipCard(mockMemberA, mockMemberB, 75, 'pt');
  const shipCardEn = renderShipCard(mockMemberA, mockMemberB, 75, 'en');
  assert.ok(shipCardPt instanceof Promise);

  const mockTarotCard = {
    id: 'major_00',
    num: '0',
    name: 'O LOUCO',
    arcana: 'Arcanos Maiores',
    keywords: ['Liberdade', 'Inocência'],
    upright: 'Aja antes de ter medo.',
    reversed: 'Falta de coragem.',
  };
  const tarotCardPt = renderTarotCard(mockTarotCard, 'UPRIGHT', 'pt');
  const tarotCardEn = renderTarotCard(mockTarotCard, 'REVERSED', 'en');
  assert.ok(Buffer.isBuffer(tarotCardPt) && tarotCardPt.length > 1000);
  assert.ok(Buffer.isBuffer(tarotCardEn) && tarotCardEn.length > 1000);

  // Testes de comandos em múltiplos idiomas:
  const trabalhoCmd = require('../src/commands/trabalho');
  const tarotCmd = require('../src/commands/tarot');
  const shipCmd = require('../src/commands/ship');
  const perfilCmd = require('../src/commands/perfil');
  const dailyCmd = require('../src/commands/daily');
  const votarCmd = require('../src/commands/votar');
  const agendaCmd = require('../src/commands/agenda');

  // 1. Trabalho
  assert.ok(trabalhoCmd.data.description.length <= 100, 'Descrição do slash /trabalho deve ter <= 100 caracteres');
  assert.ok(t('workMinigame.successTitle', 'pt', { profession: 'Programador' }).includes('Concluído'), 'Trabalho PT ok');
  assert.ok(t('workMinigame.successTitle', 'en', { profession: 'Programmer' }).includes('Completed'), 'Trabalho EN ok');

  // 3. Tarot
  assert.ok(tarotCmd.data.description.length <= 100, 'Descrição do slash /tarot deve ter <= 100 caracteres');
  const tarotEmbedPt = tarotCmd.buildTarotEmbed({ card: mockTarotCard, orientation: 'UPRIGHT', paid: false }, 'pt');
  const tarotEmbedEn = tarotCmd.buildTarotEmbed({ card: mockTarotCard, orientation: 'REVERSED', paid: false }, 'en');
  assert.ok(tarotEmbedPt.data.description.includes('CARTA'), 'Tarot PT deve conter CARTA');
  assert.ok(tarotEmbedEn.data.description.includes('CARD'), 'Tarot EN deve conter CARD');

  // 4. Ship
  assert.ok(shipCmd.data.description.length <= 100, 'Descrição do slash /ship deve ter <= 100 caracteres');
  const shipEmbedPt = shipCmd.buildShipEmbed(mockMemberA, mockMemberB, 80, 'pt');
  const shipEmbedEn = shipCmd.buildShipEmbed(mockMemberA, mockMemberB, 80, 'en');
  assert.ok(shipEmbedPt.data.description.includes('NOME DO CASAL'), 'Ship PT deve conter NOME DO CASAL');
  assert.ok(shipEmbedEn.data.description.includes('COUPLE NAME'), 'Ship EN deve conter COUPLE NAME');

  // 4b. Ship fora de servidor (DM, grupo ou app instalado só na conta): sem guild, sem lista de membros
  const userA = { id: '111111111111111111', username: 'ana', globalName: 'Ana', bot: false };
  const userB = { id: '222222222222222222', username: 'bia', globalName: null, bot: false };
  const dmSource = { guild: null, locale: 'pt-BR', options: { getUser: (name) => ({ person1: userA, person2: userB })[name] || null, getMember: (id) => (id === userB.id ? { nick: 'Bibi' } : null) } };
  const dmShip = shipCmd.resolveSelectedMembers(dmSource).then((pair) => {
    assert.deepEqual(pair.map((m) => m.displayName), ['Ana', 'Bibi'], 'fora de servidor usa nome global ou apelido que o Discord mandou');
    assert.ok(shipCmd.buildShipEmbed(pair[0], pair[1], 50, 'pt').data.title.endsWith('Pyxie'), 'título sem servidor leva o nome da Pyxie');
  });
  const replies = [];
  const dmDraw = require('../src/commands/ship').runShipInteraction({ guild: null, locale: 'pt-BR', options: { getUser: () => null }, editReply: async (content) => replies.push(content) })
    .then(() => assert.equal(replies[0], t('ship.pickTwoHere', 'pt'), 'sorteio sem servidor pede as duas pessoas'));
  Promise.all([dmShip, dmDraw]).catch((error) => { console.error('❌ Ship fora de servidor:', error); process.exit(1); });

  // 5. Perfil
  assert.ok(perfilCmd.data.description.length <= 100, 'Descrição do slash /perfil deve ter <= 100 caracteres');
  const mockTargetUser = { id: 'test-user-1', username: 'TestUser', displayName: 'TestUser', displayAvatarURL: () => 'https://example.com/avatar.png' };
  const titlesViewPt = perfilCmd.buildTitlesView(mockTargetUser, 'viewer-1', 'pt');
  const titlesViewEn = perfilCmd.buildTitlesView(mockTargetUser, 'viewer-1', 'en');
  assert.ok(titlesViewPt.embeds[0].data.title.includes('Galeria de Títulos'), 'Títulos PT ok');
  assert.ok(titlesViewEn.embeds[0].data.title.includes('Titles Gallery'), 'Títulos EN ok');

  // Galeria de temas é assíncrona (renderiza a prévia do card)
  Promise.all([
    perfilCmd.buildThemesView(mockTargetUser, 'viewer-1', 'pt'),
    perfilCmd.buildThemesView(mockTargetUser, 'viewer-1', 'en'),
  ]).then(([themesViewPt, themesViewEn]) => {
    assert.ok(themesViewPt.embeds[0].data.title.includes('Temas do Perfil'), 'Temas PT ok');
    assert.ok(themesViewEn.embeds[0].data.title.includes('Profile Themes'), 'Temas EN ok');
  }).catch((err) => {
    console.error('❌ Galeria de temas:', err);
    process.exit(1);
  });
  const { generateProfileCard } = require('../src/services/profileCardGenerator');
  assert.equal(typeof generateProfileCard, 'function', 'generateProfileCard deve ser exportada');

  // 6. Daily & Votar
  const dailyPt = dailyCmd.buildDailyView('test-user-1', 'pt');
  const dailyEn = dailyCmd.buildDailyView('test-user-1', 'en');
  assert.ok(dailyPt.embeds[0].data.title.length > 0);
  assert.ok(dailyEn.embeds[0].data.title.length > 0);

  const votePt = votarCmd.buildVoteView('pt');
  const voteEn = votarCmd.buildVoteView('en');
  assert.ok(votePt.embeds[0].data.title.includes('Top.gg'), 'Vote PT ok');
  assert.ok(voteEn.embeds[0].data.title.includes('Top.gg'), 'Vote EN ok');

  // 7. Agenda
  const agendaEmbedPt = agendaCmd.buildAgendaEmbed(null, Date.now(), 'pt');
  const agendaEmbedEn = agendaCmd.buildAgendaEmbed(null, Date.now(), 'en');
  assert.ok(agendaEmbedPt.data.title.includes('Agenda de Automações'), 'Agenda PT ok');
  assert.ok(agendaEmbedEn.data.title.includes('Automation Schedule'), 'Agenda EN ok');
  // 8. Painel de Setup Autônomo (Zero-OAuth):
  const setupCmd = require('../src/commands/setup');
  const mockGuild = { id: 'guild-test-1', name: 'Test Guild', iconURL: () => null };
  const setupViewPt = setupCmd.buildSetupDashboard(mockGuild, 'pt');
  const setupViewEn = setupCmd.buildSetupDashboard(mockGuild, 'en');
  assert.ok(setupViewPt.embeds[0].data.title.includes('Painel de Configuração'), 'Setup PT ok');
  assert.ok(setupViewEn.embeds[0].data.title.includes('Server Configuration Panel'), 'Setup EN ok');

  // 9. Emojis preview e busca:
  const emojisCmd = require('../src/commands/emojis');
  const { createEmojiOption } = require('../src/utils/serverEmojis');
  const mockEmojiObj = { id: '1548444149785694238', name: 'pinkeing', animated: true, url: 'https://cdn.discordapp.com/emojis/1548444149785694238.gif' };
  const optionRes = createEmojiOption(mockEmojiObj);
  assert.equal(optionRes.emoji.id, '1548444149785694238', 'Select menu option deve conter ID do emoji customizado');
  assert.equal(optionRes.emoji.animated, true, 'Select menu option deve preservar flag animated');

  const previewEmbed = emojisCmd.buildEmojiPreview(null, mockEmojiObj, 'pt');
  assert.ok(previewEmbed.data.description.includes('<a:pinkeing:1548444149785694238>'), 'Preview embed deve renderizar o emoji formatado no corpo');
  assert.equal(previewEmbed.data.thumbnail.url, mockEmojiObj.url, 'Preview embed deve definir o thumbnail com a URL do emoji');

  // 10. Teste de Configuração Dinâmica de Emojis e Resolução em Tempo Real
  const { getEmoji, reloadEmojiConfig } = require('../src/utils/appEmojis');
  const { getEconomyConfig, setEconomyConfig } = require('../src/services/database');
  
  // Custom emoji test
  const customCoin = getEmoji('COIN');
  assert.ok(customCoin && customCoin.length > 0, 'getEmoji("COIN") deve retornar representação válida do emoji');
  
  // Regra 4: Teste de proteção contra portal de Minecraft
  const portalTest = getEmoji('PORTAL');
  assert.ok(!portalTest.includes('1548444170488778954'), 'Emoji de portal não pode conter o ID banido do Minecraft');
  assert.ok(portalTest.includes('1551355962974273546') || portalTest === '✨', 'Emoji de portal deve resolver para o mapa canônico da Pyxie');

  // 11. Teste de Persistência de Economia (Mínimo e Máximo)
  const savedEco = setEconomyConfig(80, 500);
  assert.equal(savedEco.minimum, 80, 'Economia mínima deve ser persistida');
  assert.equal(savedEco.maximum, 500, 'Economia máxima deve ser persistida');
  const readEco = getEconomyConfig();
  assert.equal(readEco.minimum, 80, 'Economia mínima deve ser lida do banco');
  assert.equal(readEco.maximum, 500, 'Economia máxima deve ser lida do banco');

  // 12. Teste de Resolução de Comandos Slash e Prevenção de ReferenceError
  const indexSource = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  assert.ok(
    indexSource.includes('const command = commandsByName.get(interaction.commandName);'),
    'index.js deve definir a variável command a partir de commandsByName.get(interaction.commandName)'
  );
  const { commandsByName } = require('../src/commands');
  assert.ok(commandsByName.get('py-tarot'), 'commandsByName deve resolver py-tarot');
  assert.ok(commandsByName.get('py-admin'), 'commandsByName deve resolver py-admin');
  assert.ok(commandsByName.get('py-wiki'), 'commandsByName deve resolver py-wiki');

  const { execFileSync } = require('node:child_process');
  execFileSync(process.execPath, ['--check', path.join(__dirname, '..', 'server.js')]);
  execFileSync(process.execPath, ['--check', path.join(__dirname, '..', 'index.js')]);

  // 13. Painel antigo sem terminal nem stream de logs (D13: saem do painel)
  assert.ok(!fs.existsSync(path.join(__dirname, '..', 'public', 'admin.html')), 'O painel antigo saiu: tudo fica no /dashboard');

  const serverSource = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(!serverSource.includes('/api/admin/terminal/exec'), 'server.js não pode expor execução de comandos pelo painel');
  const masterRoutesSource = fs.readFileSync(path.join(__dirname, '..', 'src', 'routes', 'adminMasterRoutes.js'), 'utf8');
  assert.ok(!masterRoutesSource.includes('/api/admin/db/stream'), 'O stream SSE do banco saiu do painel');

  const { lockFilePath: exportedLockPath, isProcessAlive } = require('../src/utils/botUtils');
  assert.equal(exportedLockPath, lockFile, 'lockFilePath exportado deve apontar para .botmelody.lock');
  assert.equal(isProcessAlive(process.pid), true, 'O processo atual deve ser detectado como vivo.');
  assert.equal(isProcessAlive(-1), false, 'PID inválido deve ser detectado como não vivo.');
  assert.equal(isProcessAlive(99999999), false, 'PID inexistente deve ser detectado como não vivo.');

  releaseBotLock();
  assert.equal(fs.existsSync(lockFile), false, 'O lock deve ser removido ao encerrar.');

  console.log('Verificação do lock, banco, prefixo padrão, sintaxe do servidor, internacionalização (i18n), emojis e ajuda: OK');
} finally {
  if (fs.existsSync(lockFile)) {
    fs.unlinkSync(lockFile);
  }

  if (fs.existsSync(prefixFile)) {
    fs.unlinkSync(prefixFile);
  }

  fs.writeFileSync(settingsFile, originalSettings, 'utf8');
  fs.writeFileSync(economyFile, originalEconomy, 'utf8');
}
