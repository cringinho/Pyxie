const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

console.log('🎀 Iniciando suíte de testes de Engenharia: Módulo Mary Studio & Hub...');

// 1. Isola os caminhos de dados para testes limpos
const testDataDir = path.join(__dirname, 'test-data-mary');
fs.rmSync(testDataDir, { recursive: true, force: true });
fs.mkdirSync(testDataDir, { recursive: true });

// Os dados da Mary e do estúdio do painel vão para a pasta do teste (nada toca em data/).
process.env.PYXIE_DATA_DIR = testDataDir;

const securityGuard = require('../src/modules/mary-studio/utils/securityGuard');
const robloxHelper = require('../src/modules/mary-studio/utils/robloxHelper');
const templatesCatalog = require('../src/modules/mary-studio/utils/templatesCatalog');
const maryStudioManager = require('../src/modules/mary-studio/maryStudioManager');
const maryStudioModule = require('../src/modules/mary-studio/index');
const maryDashboard = require('../src/modules/mary-studio/maryDashboard');
const studioConvert = require('../src/modules/mary-studio/studioConvert');
const studioStore = require('../src/services/messageStudioStore');
// Servidor qualquer com a lojinha (a zona da Mary acabou: o servidor dela foi excluído).
const MARY_GUILD_ID = '600000000000000006';
const buttonActionHandler = require('../src/modules/mary-studio/handlers/buttonActionHandler');
const reviewHandler = require('../src/modules/mary-studio/handlers/reviewHandler');
const { COMMAND_CATEGORY_MAP } = require('../src/commands/commandHelpers');
const { TRANSLATIONS } = require('../src/utils/i18n');

(async () => {
  try {
    // =========================================================================
    // 1. QUEM OPERA A LOJINHA NO DISCORD (securityGuard.js)
    // =========================================================================
    console.log('  🔒 1. Testando quem opera a lojinha...');

    assert.equal(securityGuard.MARY_DISCORD_ID, undefined, 'A Mary não tem mais passe próprio');
    assert.equal(securityGuard.isAuthorizedUser('1463644930080637140'), false, 'Conta da Mary sem passe especial');
    const perms = (...ok) => ({ permissions: { has: (p) => ok.includes(p) } });
    const { PermissionFlagsBits: PF } = require('discord.js');
    assert.equal(securityGuard.isStoreStaff('999999999999999999', perms(PF.ManageMessages)), true, 'Quem gerencia mensagens é equipe');
    assert.equal(securityGuard.isStoreStaff('999999999999999999', perms(PF.ManageGuild)), true, 'Quem gerencia o servidor é equipe');
    assert.equal(securityGuard.isStoreStaff('999999999999999999', perms()), false, 'Membro comum não é equipe');
    assert.equal(securityGuard.isStoreStaff('999999999999999999', null), false, 'Sem membro, não é equipe');
    assert.equal(securityGuard.isStoreStaff(securityGuard.OWNER_SNOWFLAKE, null), true, 'Dono da Pyxie é equipe');
    assert.equal(securityGuard.isAuthorizedUser(securityGuard.OWNER_SNOWFLAKE), true, 'Owner deve ser autorizado');
    assert.equal(securityGuard.isAuthorizedUser('999999999999999999'), false, 'Usuário estranho deve ser bloqueado');
    assert.equal(securityGuard.isAuthorizedUser(''), false, 'ID vazio deve ser bloqueado');
    assert.equal(typeof securityGuard.createMagicLink, 'undefined', 'O link mágico do app antigo não existe mais');
    assert.ok(!fs.existsSync(path.join(__dirname, '..', 'src', 'modules', 'mary-studio', 'public')), 'O app web antigo foi apagado');

    // Endereços antigos levam à lojinha no painel; imagens antigas continuam servidas.
    const routes = [];
    maryStudioModule.setupWebRoutes({ get: (p, h) => routes.push({ p, h }), use: (p) => routes.push({ p }) });
    assert.ok(routes.some((r) => r.p === '/api/mary/media'), 'Imagens antigas continuam em /api/mary/media');
    const legacyRoute = routes.find((r) => Array.isArray(r.p) && r.p.includes('/mary'));
    let redirectedTo = null;
    legacyRoute.h({}, { setHeader: () => {}, redirect: (code, url) => { redirectedTo = url; } });
    assert.equal(redirectedTo, '/dashboard', '/mary redireciona para o painel');

    console.log('  ✅ 1. Equipe da loja por permissão do servidor, sem link mágico, e endereços antigos redirecionados.');

    // =========================================================================
    // 2. CICLO DE VIDA E ZERO MEMORY LEAK NO MODULEMANAGER
    // =========================================================================
    console.log('  🧩 2. Testando ciclo de vida modular e Zero Memory Leak...');

    const registeredListeners = [];
    const mockCtx = {
      client: {
        isReady: () => true,
        guilds: { cache: new Map() },
      },
      registerListener: (event, handler) => {
        registeredListeners.push({ event, handler });
      },
      registerInterval: () => {},
      registerTimeout: () => {},
      registerCron: () => {},
    };

    await maryStudioModule.onLoad(mockCtx);
    assert.ok(registeredListeners.length > 0, 'onLoad deve registrar listeners via ctx');
    assert.ok(registeredListeners.some((l) => l.event === 'interactionCreate'), 'Deve registrar listener interactionCreate via ctx');

    await maryStudioModule.onUnload();
    assert.equal(maryStudioManager.client, null, 'onUnload deve limpar client do manager para evitar leaks');

    console.log('  ✅ 2. Ciclo de vida modular e ausência de memory leaks validados com sucesso.');

    // =========================================================================
    // 3. SERVIDOR DO ARQUIVO LEGADO (sem caçar o servidor da Mary)
    // =========================================================================
    console.log('  🔍 3. Testando o servidor do arquivo legado...');

    const mockGuilds = new Map();
    const guildOther = { id: 'guild_random_111', ownerId: '999999999', members: { cache: new Map() } };
    const guildMary = {
      id: 'guild_mary_roblox_777',
      ownerId: '1463644930080637140',
      members: { cache: new Map() },
    };

    mockGuilds.set(guildOther.id, guildOther);
    mockGuilds.set(guildMary.id, guildMary);

    const mockDiscordClient = {
      guilds: { cache: mockGuilds },
      isReady: () => true,
    };

    maryStudioManager.init(mockDiscordClient, mockCtx);
    assert.equal(maryStudioManager.discoverGuild(), null, 'Não adota servidor só porque a conta da Mary é dona dele');
    assert.equal(maryStudioManager.loadConfig().guildId ?? null, null, 'Nada é gravado no arquivo legado');

    const legacyCfg = maryStudioManager.loadConfig();
    maryStudioManager.saveConfig({ ...legacyCfg, guildId: guildOther.id });
    assert.equal(maryStudioManager.discoverGuild()?.id, guildOther.id, 'Usa o servidor já gravado, se a Pyxie estiver nele');
    maryStudioManager.saveConfig({ ...legacyCfg, guildId: null });

    console.log('  ✅ 3. Arquivo legado sem descoberta automática pela conta da Mary.');

    // =========================================================================
    // 4. CALCULADORA ROBLOX 30% E GERADOR PIX EMV (robloxHelper.js)
    // =========================================================================
    console.log('  🧮 4. Testando Calculadora Roblox 30% e Gerador PIX EMV...');

    // 4.1 Fórmula ceil(robux / 0.70)
    assert.equal(robloxHelper.calcRobuxGamepass(1000), 1429, '1.000 Robux limpos requer 1.429 na Gamepass');
    assert.equal(robloxHelper.calcRobuxGamepass(500), 715, '500 Robux limpos requer 715 na Gamepass');
    assert.equal(robloxHelper.calcRobuxGamepass(100), 143, '100 Robux limpos requer 143 na Gamepass');
    assert.equal(robloxHelper.calcRobuxGamepass(0), 0, '0 Robux deve retornar 0');

    // 4.2 Cotação em BRL e Descontos
    assert.equal(robloxHelper.calcPriceBRL(1000, 37.0, 0), 37.00, 'Preço de 1k sem desconto');
    assert.equal(robloxHelper.calcPriceBRL(1000, 37.0, 10), 33.30, 'Preço de 1k com 10% de desconto');
    assert.equal(robloxHelper.calcPriceBRL(500, 37.0, 0), 18.50, 'Preço de 500 Robux');

    // 4.3 CRC16-CCITT e Payload PIX BR Code EMV
    const samplePayload = robloxHelper.generatePixPayload({
      key: '1463644930080637140@pix.com',
      name: 'MARY STORE',
      city: 'SAO PAULO',
      amount: 37.00,
      txid: 'MARY1000',
    });

    assert.ok(samplePayload.startsWith('000201'), 'PIX Payload deve começar com cabeçalho EMV 000201');
    assert.ok(samplePayload.includes('br.gov.bcb.pix'), 'PIX Payload deve conter GUI oficial do Banco Central');
    assert.ok(samplePayload.includes('540537.00'), 'PIX Payload deve conter campo 54 com valor 37.00');
    assert.ok(samplePayload.includes('6304'), 'PIX Payload deve conter tag 6304 para checksum');

    const qrUrl = robloxHelper.getPixQrCodeUrl(samplePayload);
    assert.ok(qrUrl.includes('api.qrserver.com'), 'Deve gerar URL válida de QR Code');

    console.log('  ✅ 4. Calculadora Roblox 30% e Gerador PIX EMV validados com sucesso.');

    // =========================================================================
    // 5. MENSAGENS DO ESTÚDIO ANTIGO → ESTÚDIO DO PAINEL (sem perder nada)
    // =========================================================================
    console.log('  ✏️ 5. Testando a migração das mensagens antigas para o estúdio do painel...');

    const legacyStore = maryStudioManager.loadMessages();
    legacyStore.messages.msg_1712345_ab12 = {
      recordId: 'msg_1712345_ab12',
      guildId: MARY_GUILD_ID,
      channelId: '1600000000000000001',
      channelName: 'vitrine-robux',
      messageId: '1600000000000000002',
      content: 'Avisos da Loja',
      embed: { title: '💎 Tabela de Robux', description: 'Temos {estoque} por {preco_1k}!', color: '#ec4899', footerText: 'Mary Store', showTimestamp: true },
      buttons: [
        { id: 'btn_calc', label: 'Calcular', emoji: '🧮', style: 'Success', actionType: 'calculator' },
        { id: 'btn_help', label: 'Como Criar Gamepass', style: 'Secondary', actionType: 'image_response', responseText: 'Passo a passo', responseImageUrl: 'https://example.com/guia.png' },
        { id: 'btn_site', label: 'Site', style: 'Link', url: 'https://example.com' },
      ],
      versions: [],
      createdAt: 1712345000000,
    };
    maryStudioManager.saveMessages(legacyStore);

    assert.equal(maryDashboard.migrateLegacyMessages(MARY_GUILD_ID), 1, 'Mensagem antiga levada para o painel');
    assert.equal(maryDashboard.migrateLegacyMessages(MARY_GUILD_ID), 0, 'Migração roda uma vez só');
    assert.ok(maryStudioManager.loadMessages().messages.msg_1712345_ab12, 'O arquivo antigo continua intacto');
    const migrated = studioStore.getMessage(MARY_GUILD_ID, 'mary-msg-1712345-ab12');
    assert.ok(migrated, 'Documento criado no estúdio do servidor da Mary');
    assert.equal(migrated.embeds[0].footer.text, 'Mary Store');
    assert.equal(migrated.sent[0].messageId, '1600000000000000002', 'Ligada à mensagem já postada (dá para atualizar pelo painel)');
    assert.deepEqual(migrated.buttons.map((b) => b.action.type), ['mary', 'tab', 'link']);
    assert.equal(migrated.buttons[0].action.kind, 'calculator');
    assert.equal(migrated.tabs[0].embeds[0].imageUrl, 'https://example.com/guia.png', 'Card explicativo vira aba privada com a imagem');

    // Mensagem postada pela Pyxie → estúdio (menu "✏️ Editar na Pyxie")
    const posted = {
      id: '1600000000000000099',
      channelId: '1600000000000000001',
      content: 'Oi',
      embeds: [{ title: 'Vitrine', description: 'Texto', color: 0xec4899, footer: { text: 'Mary' } }],
      components: [{ type: 1, components: [{ type: 2, style: 3, label: 'Ticket', custom_id: 'mary_btn:ticket:b1' }, { type: 2, style: 5, label: 'Site', url: 'https://example.com' }] }],
    };
    const imported = maryDashboard.importDiscordMessage(MARY_GUILD_ID, posted);
    assert.equal(imported.ok, true);
    assert.equal(maryDashboard.importDiscordMessage(MARY_GUILD_ID, posted).id, imported.id, 'A mesma mensagem abre o mesmo documento');
    assert.equal(maryDashboard.importDiscordMessage(MARY_GUILD_ID, { id: '1600000000000000002', channelId: '1', embeds: [], components: [] }).id, 'mary-msg-1712345-ab12', 'Mensagem já migrada é achada pelo envio');
    const giveawayMsg = { ...posted, id: '1600000000000000100', components: [{ type: 1, components: [{ type: 2, style: 3, label: 'Participar', custom_id: 'mary_giveaway:enter:gw_1' }] }] };
    assert.equal(maryDashboard.importDiscordMessage(MARY_GUILD_ID, giveawayMsg).error, 'unsupported_buttons', 'Não importa mensagem cujo botão sumiria');
    assert.equal(studioConvert.fromDiscordMessage(posted).doc.embeds[0].color, '#ec4899');

    // Prevenção de duplicidade de emoji em botões (handlers antigos ainda usam buildActionRows)
    const testRows = maryStudioManager.buildActionRows([
      { label: '📘 Como Criar Gamepass', emoji: '📘', style: 'Primary' },
      { label: '💰 Tabela de Preços', emoji: '💰', style: 'Secondary' },
    ]);
    assert.equal(testRows[0].components[0].toJSON().label, 'Como Criar Gamepass', 'Emoji duplicado 📘 deve ser removido do label');
    assert.equal(testRows[0].components[1].toJSON().emoji.name, '💰', 'Emoji nativo deve ser preservado');

    console.log('  ✅ 5. Migração única, arquivo antigo preservado, botões e cards convertidos, menu de editar.');

    // =========================================================================
    // 6. CLIQUE NOS BOTÕES INTERATIVOS (buttonActionHandler.js)
    // =========================================================================
    console.log('  🔘 6. Testando Resposta Interativa a Botões de Imagem e Sub-botões...');

    buttonActionHandler.init(maryStudioManager);

    // Configura uma mensagem salva contendo botão com resposta de imagem
    const msgData = maryStudioManager.loadMessages();
    msgData.messages['test_card_1'] = {
      recordId: 'test_card_1',
      buttons: [
        {
          id: 'btn_gamepass_guide',
          label: '📘 Como Criar Gamepass',
          actionType: 'custom',
          responseText: 'Siga o passo a passo da imagem abaixo:',
          responseImageUrl: 'https://example.com/tutorial_gamepass.png',
          responseEphemeral: true,
          subButtons: [
            { label: '🛒 Quero Comprar', style: 'Success', actionType: 'ticket', id: 'btn_buy_sub' },
          ],
        },
      ],
    };
    maryStudioManager.saveMessages(msgData);

    let replyPayload = null;
    const mockButtonInteraction = {
      isButton: () => true,
      isModalSubmit: () => false,
      customId: 'mary_btn:custom:btn_gamepass_guide',
      reply: async (data) => {
        replyPayload = data;
        return data;
      },
    };

    await buttonActionHandler.handleButton(mockButtonInteraction);
    assert.ok(replyPayload, 'Botão de imagem deve responder à interação');
    assert.equal(replyPayload.ephemeral, true, 'Resposta padrão deve ser ephemeral (secreta)');
    assert.ok(replyPayload.embeds?.[0]?.data?.image?.url === 'https://example.com/tutorial_gamepass.png', 'Deve conter imagem de resposta');
    assert.ok(replyPayload.components?.length > 0, 'Deve renderizar sub-botões na resposta');

    console.log('  ✅ 6. Resposta automática de botão com imagem e sub-botão validada com sucesso.');

    // =========================================================================
    // 7. ISOLAMENTO DOS MÓDULOS OPCIONAIS E PERFIL LOCAL (@me)
    // =========================================================================
    console.log('  🛠️ 7. Testando isolamento por Feature Flags e Perfil Local...');

    const defaultCfg = maryStudioManager.loadConfig();
    assert.equal(typeof defaultCfg.featureFlags, 'object', 'Config deve ter objeto featureFlags');
    assert.equal(defaultCfg.featureFlags.ticketModule, false, 'Tickets devem vir desligados por padrão');
    assert.equal(defaultCfg.featureFlags.reviewModule, false, 'Avaliações devem vir desligadas por padrão');
    assert.equal(defaultCfg.featureFlags.stockModule, true, 'Estoque deve vir ativado por padrão');

    // Teste de Patch do Perfil Local via REST
    let restPatchCalled = null;
    mockDiscordClient.rest = {
      patch: async (endpoint, data) => {
        restPatchCalled = { endpoint, data };
        return { ok: true };
      },
    };

    // O arquivo legado precisa apontar um servidor (antes caía no da Mary, que foi excluído).
    maryStudioManager.saveConfig({ ...maryStudioManager.loadConfig(), guildId: guildMary.id });
    const patchResult = await maryStudioManager.updateLocalProfile(null, {
      nick: 'Pyxie [🟢 Loja ON]',
      bio: 'Lojinha da Mary • Robux com entrega rápida!',
      avatar: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      banner: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      statusLoja: 'online',
    });

    assert.equal(patchResult.success, true, 'Atualização de perfil local deve ter sucesso');
    assert.ok(restPatchCalled, 'Deve disparar chamada REST PATCH');
    assert.ok(restPatchCalled.endpoint.includes('/members/@me'), 'Deve chamar rota canônica /members/@me');
    assert.equal(restPatchCalled.data.body.nick, 'Pyxie [🟢 Loja ON]', 'Deve enviar apelido local');
    assert.equal(restPatchCalled.data.body.bio, 'Lojinha da Mary • Robux com entrega rápida!', 'Deve enviar bio local');
    assert.ok(restPatchCalled.data.body.avatar && restPatchCalled.data.body.avatar.startsWith('data:image/png;base64,'), 'Deve enviar avatar em formato Data URI base64');
    assert.ok(restPatchCalled.data.body.banner && restPatchCalled.data.body.banner.startsWith('data:image/png;base64,'), 'Deve enviar banner em formato Data URI base64');
    assert.equal(patchResult.localBio, 'Lojinha da Mary • Robux com entrega rápida!', 'Deve persistir bio');
    assert.ok(patchResult.localAvatarUrl.startsWith('data:image/png;base64,'), 'Deve persistir localAvatarUrl');
    assert.ok(patchResult.localBannerUrl.startsWith('data:image/png;base64,'), 'Deve persistir localBannerUrl');

    // Teste de Reset de Avatar e Banner
    const resetResult = await maryStudioManager.updateLocalProfile(null, { avatar: 'reset', banner: 'reset' });
    assert.equal(resetResult.localAvatarUrl, '', 'Reset deve limpar localAvatarUrl');
    assert.equal(resetResult.localBannerUrl, '', 'Reset deve limpar localBannerUrl');
    assert.equal(restPatchCalled.data.body.avatar, null, 'Reset deve enviar null para avatar no Discord');
    assert.equal(restPatchCalled.data.body.banner, null, 'Reset deve enviar null para banner no Discord');

    // A central /py-mary existia só no servidor da Mary (excluído).
    assert.deepEqual(maryStudioModule.commands, [], 'Lojinha sem comandos de barra');

    console.log('  ✅ 7. Isolamento de Feature Flags e atualização do Perfil Local (@me) com Foto, Banner e Bio validados.');

    // =========================================================================
    // 8. TEMPLATES PRONTOS E CATÁLOGO DE MENSAGENS
    // =========================================================================
    console.log('  ✨ 8. Testando Templates Prontos da Lojinha...');

    const allTemplates = templatesCatalog.getAllTemplates();
    assert.ok(allTemplates.length >= 5, 'Deve possuir ao menos 5 templates prontos');
    assert.ok(allTemplates.some((t) => t.id === 'vitrine_principal'), 'Deve conter template de Vitrine com 2 botões de imagem');
    assert.ok(allTemplates.some((t) => t.id === 'guia_gamepass_grupo'), 'Deve conter template do Guia de 30%');

    console.log('  ✅ 8. Catálogo com 5 templates prontos de 1 clique validado.');

    // =========================================================================
    // 9. PARIDADE BILÍNGUE E MAPEAMENTO DE COMANDOS
    // =========================================================================
    console.log('  🌐 9. Testando Paridade Bilíngue e Mapeamento de Comandos...');

    // Textos e mapa dos comandos do servidor da Mary saíram junto com ele.
    assert.equal(TRANSLATIONS.pt.mary, undefined, 'Sem textos da central /py-mary (pt)');
    assert.equal(TRANSLATIONS.en.mary, undefined, 'Sem textos da central /py-mary (en)');
    for (const name of ['mary', 'py-mary', 'py-mary-edit-context', 'gamepass', 'py-gamepass']) {
      assert.ok(!(name in COMMAND_CATEGORY_MAP), `${name} fora do mapa de categorias`);
    }

    console.log('  ✅ 9. Textos e mapa dos comandos removidos junto com o servidor da Mary.');

    // =========================================================================
    // 10. FERRAMENTAS ROBUX: INSPETOR DE GAMEPASS, CÁLCULO INVERSO E VOUCH
    // =========================================================================
    console.log('  🧮 10. Testando Inspetor de Gamepass, Cálculo Inverso e Vouch...');

    // 10.1 Cálculo Inverso e Líquido
    assert.equal(robloxHelper.calcReverseRobux(37.0, 37.0), 1000, 'R$ 37 a taxa 37/1k deve dar 1.000 Robux');
    assert.equal(robloxHelper.calcReverseRobux(74.0, 37.0), 2000, 'R$ 74 a taxa 37/1k deve dar 2.000 Robux');
    assert.equal(robloxHelper.calcLiquidFromGamepass(1429), 1000, '1429 Robux bruto na gamepass (70%) deve resultar em 1000 Robux líquido');
    assert.equal(robloxHelper.extractGamepassId('https://www.roblox.com/game-pass/12345678/vip'), '12345678', 'Deve extrair ID de URL Roblox');
    assert.equal(robloxHelper.extractGamepassId('987654321'), '987654321', 'Deve aceitar ID numérico puro');

    // 10.2 O /py-gamepass existia só no servidor da Mary (excluído); o inspetor segue no painel.
    assert.ok(!fs.existsSync(path.join(__dirname, '..', 'src', 'modules', 'mary-studio', 'commands', 'pyGamepass.js')), '/py-gamepass removido');

    console.log('  ✅ 10. Cálculo inverso e extração de Gamepass validados.');

    // =========================================================================
    // 11. PERSISTÊNCIA ATÔMICA, REAPLICAÇÃO DE AÇÕES E CICLO DE AVALIAÇÃO
    // =========================================================================
    console.log('  💾 11. Testando Persistência Atômica, Reaplicação de Ações e Ciclo de Avaliação...');

    // 11.1 Persistência de Nickname e Status
    await maryStudioManager.updateLocalProfile(null, {
      nick: '🎀 Pyxie Oficial',
      bio: 'Atendimento Robux 24/7',
      statusLoja: 'online',
    });
    const cfgAfterProfile = maryStudioManager.loadConfig();
    assert.equal(cfgAfterProfile.localNick, '🎀 Pyxie Oficial', 'localNick deve persistir no arquivo de configuração');
    assert.equal(cfgAfterProfile.localBio, 'Atendimento Robux 24/7', 'localBio deve persistir no arquivo de configuração');
    assert.equal(cfgAfterProfile.statusLoja, 'online', 'statusLoja deve persistir');

    // 11.2 Reaplicação automática de nickname no discoverGuild
    let nickSetOnGuild = null;
    const testGuildMe = {
      id: '1557399041443111025',
      name: 'MALIBUX',
      ownerId: '1463644930080637140',
      members: {
        me: {
          nickname: 'Antigo Nick',
          setNickname: async (newNick) => {
            nickSetOnGuild = newNick;
          },
        },
      },
    };
    maryStudioManager.client = {
      guilds: {
        cache: new Map([['1557399041443111025', testGuildMe]]),
      },
    };
    maryStudioManager.saveConfig({ ...maryStudioManager.loadConfig(), guildId: '1557399041443111025' });
    maryStudioManager.discoverGuild();
    assert.equal(nickSetOnGuild, '🎀 Pyxie Oficial', 'discoverGuild deve reaplicar automaticamente o nick persistido no servidor');

    // 11.3 Roteamento do botão de review (vouch e personalizado)
    let reviewModalOpened = false;
    reviewHandler.init(maryStudioManager);
    reviewHandler.openReviewModal = async () => {
      reviewModalOpened = true;
    };
    buttonActionHandler.init(maryStudioManager);
    await buttonActionHandler.handleButton({
      customId: 'mary_btn:open_review:btn_vouch_review',
      reply: async () => {},
    });
    assert.equal(reviewModalOpened, true, 'Botão de review deve acionar openReviewModal do reviewHandler');

    // 11.4 Submissão de avaliação e persistência de dados
    let reviewChannelSentEmbed = null;
    const mockReviewChannel = {
      id: 'ch_avaliacoes_99',
      name: 'avaliações',
      isTextBased: () => true,
      send: async (payload) => {
        reviewChannelSentEmbed = payload;
      },
    };
    const mockGuildWithReview = {
      id: '1557399041443111025',
      channels: {
        cache: new Map([['ch_avaliacoes_99', mockReviewChannel]]),
        fetch: async () => mockReviewChannel,
      },
    };
    const mockModalSubmit = {
      fields: {
        getTextInputValue: (field) => {
          if (field === 'review_stars') return '5';
          if (field === 'review_comment') return 'Entrega excelente e instantânea!';
          if (field === 'review_proof') return 'https://cdn.discordapp.com/proof.png';
          return '';
        },
      },
      user: { id: 'buyer_123', tag: 'Buyer#0001' },
      guild: mockGuildWithReview,
      reply: async () => {},
    };
    await reviewHandler.handleReviewSubmit(mockModalSubmit);

    const storeAfterReview = maryStudioManager.loadStoreData();
    assert.ok(storeAfterReview.reviews.length >= 1, 'Deve persistir avaliação no storeData');
    const latestRev = storeAfterReview.reviews[storeAfterReview.reviews.length - 1];
    assert.equal(latestRev.customerId, 'buyer_123');
    assert.equal(latestRev.stars, 5);
    assert.ok(reviewChannelSentEmbed, 'Deve postar card oficial no canal de avaliações descoberto');

    // 11.5 Resolução dinâmica de variáveis pós-salvamento
    const resolved = maryStudioManager.resolveVariables(
      'Status: {status_loja} | Avaliações: {total_avaliacoes} | Média: {nota_media} | PIX: {pix_key}'
    );
    assert.ok(resolved.includes('Online'), 'Deve resolver status online');
    assert.ok(resolved.includes('5.0 ⭐'), 'Deve calcular média 5 estrelas das avaliações');

    console.log('  ✅ 11. Persistência atômica, reaplicação de ações e ciclo de avaliação validados com sucesso.');

    // =========================================================================
    // 12. LOJA DE CADA SERVIDOR: DADOS NO LUGAR CERTO E TEXTOS EM PT/EN
    // =========================================================================
    console.log('  🌍 12. Testando loja por servidor, sorteios e textos PT/EN...');
    const giveawayHandler = require('../src/modules/mary-studio/handlers/giveawayHandler');
    const G_EN = '445566778899001133'; // servidor sem idioma salvo: inglês
    const G_PT = '1453890868980482090'; // Cringelândia: português
    maryStudioManager.saveConfig({ ...maryStudioManager.defaultConfigFor(G_EN), storeName: 'Robux Corner' }, G_EN);

    // 12.1 Avaliação grava na loja do servidor (antes ia para o arquivo legado) e o card sai em inglês
    const legacyReviewCount = maryStudioManager.loadStoreData().reviews.length;
    let enCard = null;
    let enReply = null;
    const enChannel = { send: async (p) => { enCard = p; } };
    await reviewHandler.handleReviewSubmit({
      guildId: G_EN,
      fields: { getTextInputValue: (f) => ({ review_stars: '4', review_comment: 'Fast\nnice', review_proof: '' }[f] || '') },
      user: { id: 'buyer_9', tag: 'B#9' },
      guild: { id: G_EN, channels: { cache: new Map([['1600000000000000300', { id: '1600000000000000300', name: 'reviews', isTextBased: () => true }]]), fetch: async () => enChannel } },
      reply: async (p) => { enReply = p; },
    });
    assert.equal(maryStudioManager.loadStoreData(G_EN).reviews.length, 1, 'Avaliação vai para a loja do servidor');
    assert.equal(maryStudioManager.loadStoreData().reviews.length, legacyReviewCount, 'O arquivo legado não recebe dados de outro servidor');
    const cardJson = enCard.embeds[0].toJSON();
    assert.equal(cardJson.title, '⭐ Review #1 • Robux Corner', 'Card usa o nome da loja e o idioma do servidor');
    assert.ok(cardJson.description.includes('> Fast\n> nice'), 'Depoimento de várias linhas fica todo na citação');
    assert.ok(!JSON.stringify(cardJson).includes('Mary'), 'Nada de "Mary Store" no card');
    assert.ok(enReply.content.startsWith('🎉 **Thanks for the review!**'), 'Resposta no idioma da pessoa');

    // 12.2 Sorteio criado pelo painel fica na loja do servidor e é encerrado pela varredura
    const postedBodies = [];
    const gw = await giveawayHandler.createGiveaway(
      { guildId: G_EN, channelId: '1600000000000000301', prize: '1000 Robux', durationMinutes: 5, winnersCount: 1 },
      { post: async (_id, body) => { postedBodies.push(body); return { id: '1600000000000000302' }; } }
    );
    assert.ok(maryStudioManager.loadStoreData(G_EN).giveaways[gw.giveawayId], 'Sorteio salvo na loja do servidor');
    assert.equal(postedBodies[0].embeds[0].title, '🎉 Robux giveaway • Robux Corner');
    assert.equal(postedBodies[0].components[0].components[0].label, '🎉 Enter (0)');
    await assert.rejects(() => giveawayHandler.createGiveaway({ channelId: '1', prize: 'x' }, { post: async () => ({ id: '1' }) }), /Servidor/, 'Sorteio sem servidor é recusado');

    const gwData = maryStudioManager.loadStoreData(G_EN);
    gwData.giveaways[gw.giveawayId].endsAt = Date.now() - 1000;
    gwData.giveaways[gw.giveawayId].participants = ['buyer_9'];
    maryStudioManager.saveStoreData(gwData, G_EN);
    assert.ok(maryStudioManager.listStoreGuildIds().includes(G_EN), 'Varredura enxerga os servidores com loja');
    const resultSends = [];
    const previousClient = maryStudioManager.client;
    maryStudioManager.client = {
      channels: { fetch: async () => ({ send: async (p) => { resultSends.push(p); }, messages: { fetch: async () => ({ edit: async () => {} }) } }) },
    };
    giveawayHandler.manager = maryStudioManager;
    await giveawayHandler.checkExpiredGiveaways();
    maryStudioManager.client = previousClient;
    const closedGw = maryStudioManager.loadStoreData(G_EN).giveaways[gw.giveawayId];
    assert.equal(closedGw.ended, true, 'Sorteio vencido do servidor é encerrado');
    assert.deepEqual(closedGw.winners, ['buyer_9']);
    assert.deepEqual(resultSends[0].allowedMentions, { users: ['buyer_9'] }, 'Só o ganhador é marcado');
    assert.equal(resultSends[0].embeds[0].toJSON().title, '🎊 Giveaway results • Robux Corner');

    // 12.3 Modelos prontos em PT e EN, assinados pela própria loja
    const tplPt = templatesCatalog.getAllTemplates('pt');
    const tplEn = templatesCatalog.getAllTemplates('en');
    assert.deepEqual(tplEn.map((x) => x.id), tplPt.map((x) => x.id), 'Mesmos modelos nos dois idiomas');
    assert.ok(!JSON.stringify(templatesCatalog.TEMPLATES).includes('Mary'), 'Modelos sem "Mary"');
    assert.equal(maryDashboard.listTemplates(G_EN)[0].name, '🎀 Main storefront (with 2 image buttons)');
    assert.equal(maryDashboard.listTemplates(G_PT)[0].name, '🎀 Vitrine principal (com 2 botões de imagem)');
    const madeTpl = maryDashboard.createFromTemplate(G_EN, 'painel_ticket');
    assert.equal(madeTpl.ok, true);
    assert.equal(studioStore.getMessage(G_EN, madeTpl.id).embeds[0].footer.text, '{loja} • Support');
    assert.equal(maryStudioManager.getVariables(null, G_EN).loja, 'Robux Corner', '{loja} vira o nome salvo no painel');
    assert.equal(maryStudioManager.getVariables(null, G_PT).loja, 'Lojinha', 'Sem nome salvo, {loja} vira "Lojinha"');
    assert.equal(maryStudioManager.getVariables(null, G_EN).status_loja, '🔴 Shop closed', 'Status no idioma do servidor');

    // 12.4 Recibo de entrega no idioma do servidor, com o real no formato brasileiro
    const receiptEn = maryDashboard.buildReceipt({ guildId: G_EN, clientNick: 'kid', clientRobux: 1000, clientPrice: 37 });
    assert.equal(receiptEn.payload.embeds[0].footer.text, 'Robux Corner • Deliveries and receipts');
    assert.ok(receiptEn.payload.embeds[0].description.includes('`1,000 Robux`'));
    assert.ok(receiptEn.payload.embeds[0].description.includes('`R$ 37,00`'));
    assert.equal(receiptEn.payload.components[0].components[0].label, 'Rate the service');

    // 12.5 Toda chave "lojinha" existe nos dois idiomas com os mesmos placeholders
    const keysOf = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keysOf(v, `${p}${k}.`) : [[`${p}${k}`, (v.match(/\{\w+\}/g) || []).sort().join()]]));
    assert.deepEqual(keysOf(TRANSLATIONS.en.lojinha), keysOf(TRANSLATIONS.pt.lojinha), 'Paridade PT/EN da lojinha');

    console.log('  ✅ 12. Loja por servidor, sorteios e textos PT/EN validados.');

    // Limpeza de arquivos de teste temporários
    try {
      if (fs.existsSync(testDataDir)) {
        fs.rmSync(testDataDir, { recursive: true, force: true });
      }
    } catch (_) {}

    console.log('\n🎉 TODOS OS TESTES DO MÓDULO MARY STUDIO & HUB PASSARAM COM 100% DE SUCESSO!\n');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ FALHA NA SUÍTE DE TESTES DO MARY STUDIO:', error);
    process.exit(1);
  }
})();
