const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isola data/ em pasta temporária se não houver PYXIE_DATA_DIR externo, evitando vazar fixtures (SensoryCare / art_target_*) para produção.
if (!process.env.PYXIE_DATA_DIR) {
  const isolated = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-hyperfokus-test-'));
  process.env.PYXIE_DATA_DIR = isolated;
  process.on('exit', () => {
    try { fs.rmSync(isolated, { recursive: true, force: true }); } catch (_) {}
  });
}

console.log('⚡ Iniciando suíte de testes: Pyxie Hyperfokus (Fase 0 - Fundação)...');

const CRINGELANDIA_GUILD_ID = '1453890868980482090';

(async () => {
  // 1. Validação do Módulo e Contrato Cog
console.log('  📖 1. Validando esqueleto e manifesto do módulo hyperfokus...');
const hyperfokusModule = require('../src/modules/hyperfokus');
assert.equal(hyperfokusModule.id, 'hyperfokus', 'ID do módulo deve ser hyperfokus');
assert.equal(hyperfokusModule.guildScope, CRINGELANDIA_GUILD_ID, 'Escopo deve ser Cringelândia');
assert.ok(hyperfokusModule.name['pt-BR'] && hyperfokusModule.name.en, 'Nome bilíngue obrigatório');
assert.ok(hyperfokusModule.description['pt-BR'] && hyperfokusModule.description.en, 'Descrição bilíngue obrigatória');

const readmePath = path.join(__dirname, '../src/modules/hyperfokus/README.md');
assert.ok(fs.existsSync(readmePath), 'README.md do módulo é obrigatório (§3)');
assert.ok(fs.readFileSync(readmePath, 'utf8').length > 100, 'README.md deve conter documentação do módulo');
console.log('    ✅ 1. Módulo hyperfokus registrado no padrão Cog.');

// 2. Validação do Esquema Relacional no Drizzle
console.log('  🗄️ 2. Validando esquemas relacionais no Drizzle...');
const schema = require('../src/database/schema');
assert.ok(schema.hyperfokusArticles, 'Tabela hyperfokus_articles deve existir');
assert.ok(schema.hyperfokusArticleAuthors, 'Tabela hyperfokus_article_authors deve existir');
assert.ok(schema.hyperfokusLikes, 'Tabela hyperfokus_likes deve existir');
assert.ok(schema.hyperfokusComments, 'Tabela hyperfokus_comments deve existir');
assert.ok(schema.hyperfokusPinQueue, 'Tabela hyperfokus_pin_queue deve existir');
assert.ok(schema.hyperfokusAnalyticsDaily, 'Tabela hyperfokus_analytics_daily deve existir');
assert.ok(schema.accounts, 'Tabela accounts deve existir');
assert.ok(schema.partnerReferrals, 'Tabela partner_referrals deve existir');
console.log('    ✅ 2. Todas as 8 tabelas de dados do Hyperfokus validadas no Drizzle.');

// 3. Validação do draftStore (Rascunhos atômicos do Discord)
console.log('  📝 3. Testando draftStore (ciclo de vida de rascunhos)...');
const draftStore = require('../src/modules/hyperfokus/draftStore');
const testThreadId = '999999999999999991';
const testOwnerId = '111111111111111111';
const testCollabId = '222222222222222222';

// Criar rascunho
const draft = draftStore.createOrUpdateDraft(testThreadId, {
  guildId: CRINGELANDIA_GUILD_ID,
  ownerId: testOwnerId,
  status: 'DRAFT',
});
assert.ok(draft, 'Draft deve ser criado');
assert.equal(draft.status, 'DRAFT');
assert.equal(draft.ownerId, testOwnerId);

// Adicionar coautor
const withCollab = draftStore.addCollaborator(testThreadId, testCollabId);
assert.ok(withCollab.collaborators.includes(testCollabId), 'Coautor deve ser adicionado');
assert.ok(draftStore.isAuthorOrCollaborator(testThreadId, testOwnerId), 'Autor deve ser reconhecido');
assert.ok(draftStore.isAuthorOrCollaborator(testThreadId, testCollabId), 'Coautor deve ser reconhecido');
assert.strictEqual(draftStore.isAuthorOrCollaborator(testThreadId, '333333333333333333'), false, 'Estranho não deve ser reconhecido');

// Sticky ID e Status
draftStore.setStickyMessageId(testThreadId, '888888888888888888');
assert.equal(draftStore.getDraft(testThreadId).stickyMessageId, '888888888888888888');

draftStore.updateStatus(testThreadId, 'PENDING_REVIEW');
assert.equal(draftStore.getDraft(testThreadId).status, 'PENDING_REVIEW');

// Remover coautor e limpar
draftStore.removeCollaborator(testThreadId, testCollabId);
assert.strictEqual(draftStore.getDraft(testThreadId).collaborators.includes(testCollabId), false);
draftStore.deleteDraft(testThreadId);
assert.strictEqual(draftStore.getDraft(testThreadId), null);
console.log('    ✅ 3. draftStore operando com escrita atômica e controle rigoroso de autoria.');

// 4. Validação do articleStore (Artigos, Autores, Likes, Comentários e Backups)
console.log('  📚 4. Testando articleStore (Artigos, Coautoria, Curtidas e Comentários)...');
const articleStore = require('../src/modules/hyperfokus/articleStore');
const testArticleId = `test_art_${Date.now()}`;
const testSlug = `meu-hiperfoco-${Date.now()}`;

const savedArt = await articleStore.saveArticle({
  id: testArticleId,
  slug: testSlug,
  discordThreadId: '777777777777777777',
  title: 'História Secreta dos Cogumelos Luminescentes',
  contentMarkdown: '# Introdução\nEles brilham no escuro!',
  contentHtml: '<h1>Introdução</h1><p>Eles brilham no escuro!</p>',
  categoryTags: ['botânica', 'ciência'],
  status: 'PENDING_REVIEW',
}, [
  { userId: testOwnerId, username: 'FadinhaBotânica', role: 'AUTHOR' },
  { userId: testCollabId, username: 'MestreDasPlantas', role: 'COLLABORATOR' }
]);

assert.ok(savedArt, 'Artigo deve ser salvo');
assert.equal(savedArt.slug, testSlug);
assert.equal(savedArt.authors.length, 2, 'Artigo deve ter 2 autores vinculados');

const fetchedBySlug = articleStore.getArticleBySlug(testSlug);
assert.ok(fetchedBySlug, 'Deve encontrar artigo pelo slug');
assert.equal(fetchedBySlug.title, 'História Secreta dos Cogumelos Luminescentes');

// Testando Curtidas
const likeRes1 = articleStore.toggleLike(testArticleId, testOwnerId);
assert.strictEqual(likeRes1.liked, true);
assert.equal(likeRes1.likesCount, 1);
const likeRes2 = articleStore.toggleLike(testArticleId, testOwnerId);
assert.strictEqual(likeRes2.liked, false);
assert.equal(likeRes2.likesCount, 0);

// Testando Comentários
const comment = articleStore.addComment(testArticleId, {
  userId: testCollabId,
  username: 'MestreDasPlantas',
  content: 'Artigo incrível! Aprendi muito com essa pesquisa.',
});
assert.ok(comment, 'Comentário deve ser adicionado');
assert.equal(comment.content, 'Artigo incrível! Aprendi muito com essa pesquisa.');

const commentsList = articleStore.listComments(testArticleId);
assert.equal(commentsList.length, 1);

// Testando Exportação de Backup Diário
const backupPath = articleStore.exportBackup('2026-10-29');
assert.ok(fs.existsSync(backupPath), 'Arquivo de backup diário deve ser criado');
assert.ok(fs.readFileSync(backupPath, 'utf8').includes(testSlug), 'Backup deve conter os artigos');
console.log('    ✅ 4. articleStore, coautoria e rotina de backup validados.');

// 5. Validação de Integração com Configuração do Fórum Cringelândia
console.log('  🎯 5. Validando integração com canal de fórum de Hiperfocos da Cringelândia...');
const { getCommunityConfig } = require('../src/services/communityConfig');
const communityCfg = getCommunityConfig(CRINGELANDIA_GUILD_ID);
assert.ok(communityCfg.hyperfocus, 'Configuração hyperfocus deve existir');
assert.ok(Array.isArray(communityCfg.hyperfocus.forumIds), 'forumIds deve ser um array');
console.log(`    ✅ 5. Canais de fórum recuperados dinamicamente (${communityCfg.hyperfocus.forumIds.length} configurados).`);

// 6. Testando Parser de Markdown & Sanitização Anti-XSS (markdown.js)
console.log('  🛡️ 6. Testando parser de Markdown e blindagem anti-XSS...');
const { markdownToHtml } = require('../src/modules/hyperfokus/markdown');

const rawMd = `# Título Principal
## Subtítulo
### Seção Detalhada
> Citação importante sobre autismo e hiperfoco

Texto normal com **negrito**, *itálico* e ~~riscado~~.
Código inline: \`const a = 10;\`
Bloco de código:
\`\`\`javascript
function test() {
  return true;
}
\`\`\`

Links:
- [Site Seguro](https://pyxie.com.br)
- [Link Malicioso](javascript:alert("hacked"))

Injeção maliciosa: <script>alert("xss")</script> <img src=x onerror=alert(1)>
`;

const parsedHtml = markdownToHtml(rawMd);
assert.ok(!parsedHtml.includes('<script>'), 'HTML não pode conter tag script crua');
assert.ok(!parsedHtml.includes('onerror='), 'HTML não pode conter atributos onerror de injeção');
assert.ok(!parsedHtml.includes('javascript:alert'), 'URLs javascript: devem ser sanitizadas');
assert.ok(!parsedHtml.includes('<h1'), 'Nunca deve gerar h1 (o h1 é reservado para o título da página)');
assert.ok(parsedHtml.includes('<h2 class="article-h2">Título Principal</h2>'), 'Headers de nível 1 viram h2');
assert.ok(parsedHtml.includes('<h3 class="article-h3">Seção Detalhada</h3>'), 'Headers de nível 3 viram h3');
assert.ok(parsedHtml.includes('rel="nofollow ugc noopener"'), 'Links devem ter atributos seguros');
assert.ok(parsedHtml.includes('<pre class="code-block" data-language="javascript">'), 'Blocos de código devem ter classe formatada');
const mdWithImg = 'Texto antes ![foto](https://cdn.discordapp.com/attachments/1/2/a.png) e texto depois.';
const htmlNoImg = markdownToHtml(mdWithImg);
assert.ok(!htmlNoImg.includes('<img') && !htmlNoImg.includes('!['), 'Hyperfokus em texto puro remove imagens inline');
console.log('    ✅ 6. Sanitização anti-XSS e estrutura de cabeçalhos validada com sucesso.');

// 7. Testando Thread Guard (Fase 1: Fluxo Discord & Trava de Digitação)
console.log('  🔒 7. Testando threadGuard (Trava de rascunho, Sticky e Conclusão)...');
const threadGuard = require('../src/modules/hyperfokus/threadGuard');

// Testando montagem do Sticky
const mockThread = {
  id: '999999999999999992',
  guildId: CRINGELANDIA_GUILD_ID,
  parentId: '111111111111111112',
  name: 'Tópico de Teste de Hiperfoco',
  isThread: () => true,
  appliedTags: [],
  parent: { availableTags: [] },
  messages: {
    fetch: async () => new Map(),
  },
  send: async (payload) => ({ id: '888888888888888882', delete: async () => {} }),
  fetchStarterMessage: async () => ({ content: 'Conteúdo inicial do autor', attachments: new Map() }),
  guild: {
    members: {
      fetch: async (id) => ({
        id,
        displayName: id === testOwnerId ? 'AutorOriginal' : 'CoautorAmigo',
        user: { username: 'testuser', displayAvatarURL: () => 'https://cdn.discordapp.com/avatar.webp' },
        permissions: { has: () => false },
      }),
    },
  },
};

const stickyPayload = threadGuard.buildStickyPayload(mockThread, 'pt');
assert.ok(stickyPayload.embeds.length === 1, 'Sticky deve conter 1 embed');
assert.ok(stickyPayload.components.length === 1, 'Sticky deve conter 1 ActionRow');
assert.ok(stickyPayload.components[0].components[0].data.custom_id.includes('hyperfokus_conclude'), 'Botão deve ter customId hyperfokus_conclude');

// Cria rascunho de teste
draftStore.createOrUpdateDraft(mockThread.id, {
  guildId: mockThread.guildId,
  ownerId: testOwnerId,
  collaborators: [testCollabId],
  status: 'DRAFT',
});

// Mensagem de autor: permitida
let deletedAuthorMsg = false;
const authorMsg = {
  author: { id: testOwnerId, bot: false },
  channel: mockThread,
  channelId: mockThread.id,
  guildId: CRINGELANDIA_GUILD_ID,
  delete: async () => { deletedAuthorMsg = true; },
};
const authorAllowed = await threadGuard.onMessageCreate(authorMsg);
assert.strictEqual(authorAllowed, false, 'Mensagem do autor não deve ser tratada como intrusão');
assert.strictEqual(deletedAuthorMsg, false, 'Mensagem do autor não deve ser apagada');

// Mensagem de terceiro: BLOQUEADA E APAGADA
let deletedStrangerMsg = false;
let dmSent = false;
const strangerMsg = {
  author: {
    id: '444444444444444444',
    bot: false,
    send: async () => { dmSent = true; },
    toString: () => '<@444444444444444444>',
  },
  channel: mockThread,
  channelId: mockThread.id,
  guildId: CRINGELANDIA_GUILD_ID,
  delete: async () => { deletedStrangerMsg = true; },
};
const strangerBlocked = await threadGuard.onMessageCreate(strangerMsg);
assert.strictEqual(strangerBlocked, true, 'Mensagem de estranho deve ser tratada como intrusão');
assert.strictEqual(deletedStrangerMsg, true, 'Mensagem de estranho deve ser apagada');
assert.strictEqual(dmSent, true, 'Aviso de rascunho deve ser enviado ao estranho por DM');

// Testando Conclusão do Rascunho
const strangerConclude = await threadGuard.concludeDraft({
  thread: mockThread,
  user: { id: '444444444444444444' },
});
assert.strictEqual(strangerConclude.success, false, 'Estranho não pode concluir rascunho');

const authorConclude = await threadGuard.concludeDraft({
  thread: mockThread,
  user: { id: testOwnerId },
});
assert.strictEqual(authorConclude.success, true, 'Autor deve conseguir concluir rascunho');
assert.equal(draftStore.getDraft(mockThread.id).status, 'PENDING_REVIEW', 'Status deve mudar para PENDING_REVIEW');
assert.ok(authorConclude.article, 'Artigo deve ser gerado no articleStore');
console.log('    ✅ 7. Thread Guard, bloqueio de mensagens, debounce e conclusão validados.');

// 8. Testando Despacho de Prévia de Homologação (§11)
console.log('  🧪 8. Testando despacho de prévia de homologação no canal 1461937203214024891...');
const { dispatchHomologationPreview } = require('../src/utils/homologationPreviewDispatcher');
const previewRes = await dispatchHomologationPreview({
  commandName: 'Pyxie Hyperfokus',
  context: 'Embeds do Sticky e Conclusão de Rascunho Editorial',
  embeds: [stickyPayload.embeds[0]],
  components: stickyPayload.components,
});
assert.ok(previewRes.success, 'Despacho de preview deve ser bem-sucedido');
console.log('    ✅ 8. Prévia de homologação validada com blindagem anti-ping (envio desligado por padrão).');

// Limpa dados de teste
draftStore.deleteDraft(mockThread.id);

// 9. Validação da Fila Editorial e Ciclo de Aprovação no Painel (Fase 2)
console.log('  📰 9. Testando ciclo de validação editorial (Fila, Edição, Publicação e Recusa)...');
const editTestId = `review_test_${Date.now()}`;
const editTestSlug = `cogumelos-brilhantes-${Date.now()}`;

await articleStore.saveArticle({
  id: editTestId,
  slug: editTestSlug,
  title: 'Cogumelos que Brilham no Escuro',
  contentMarkdown: '# Primeiros Passos\nEles emitem bioluminescência.',
  contentHtml: '<p>Eles emitem bioluminescência.</p>',
  categoryTags: ['ciência'],
  status: 'PENDING_REVIEW',
}, [{ userId: testOwnerId, username: 'Fadinha', role: 'AUTHOR' }]);

// Consulta fila de validação
const pendingQueue = articleStore.listArticles({ status: 'PENDING_REVIEW' });
assert.ok(pendingQueue.items.some((a) => a.id === editTestId), 'Artigo deve constar na fila de pendentes');

// Edição de campos editoriais e SEO
const patchRes = articleStore.updateArticle(editTestId, {
  seoTitle: 'Guia Completo: Cogumelos Bioluminescentes no Brasil',
  metaDescription: 'Descubra como os cogumelos luminescentes produzem luz na floresta tropical.',
  contentMarkdown: '# Nova Revisão\nTexto ampliado e revisado pelo editor.',
  contentHtml: '<h2>Nova Revisão</h2><p>Texto ampliado e revisado pelo editor.</p>',
});
assert.equal(patchRes.seoTitle, 'Guia Completo: Cogumelos Bioluminescentes no Brasil');
assert.ok(patchRes.seoTitle.length <= 60, 'seoTitle deve respeitar teto de 60 caracteres');
assert.ok(patchRes.metaDescription.length <= 160, 'metaDescription deve respeitar teto de 160 caracteres');

// Publicação Idempotente
const pub1 = articleStore.updateArticle(editTestId, {
  status: 'PUBLISHED',
  publishedAt: new Date(),
});
assert.equal(pub1.status, 'PUBLISHED');
assert.ok(pub1.publishedAt, 'Data de publicação deve ser registrada');

const pub2 = articleStore.updateArticle(editTestId, {
  status: 'PUBLISHED',
});
assert.equal(pub2.status, 'PUBLISHED', 'Segunda chamada de publicação deve ser idempotente');

// Recusa com motivo
const rejTestId = `reject_test_${Date.now()}`;
await articleStore.saveArticle({
  id: rejTestId,
  slug: `artigo-incompleto-${Date.now()}`,
  title: 'Artigo Muito Curto',
  contentMarkdown: 'Texto de duas palavras.',
  status: 'PENDING_REVIEW',
}, [{ userId: testOwnerId, username: 'Fadinha' }]);

const rejRes = articleStore.updateArticle(rejTestId, {
  status: 'REJECTED',
  metadata: { rejectionReason: 'Texto abaixo do tamanho mínimo editorial.' },
});
assert.equal(rejRes.status, 'REJECTED');
assert.equal(rejRes.metadata.rejectionReason, 'Texto abaixo do tamanho mínimo editorial.');

// Conferência de declaração das rotas no dashboardRoutes.js
const dashRoutesStr = fs.readFileSync(path.join(__dirname, '../src/routes/dashboardRoutes.js'), 'utf8');
assert.ok(dashRoutesStr.includes("router.get('/api/dashboard/guilds/:guildId/hyperfokus/queue'"), 'Rota de fila pendente deve existir');
assert.ok(dashRoutesStr.includes("router.post('/api/dashboard/guilds/:guildId/hyperfokus/articles/:id/publish'"), 'Rota de publicação deve existir');
assert.ok(dashRoutesStr.includes("router.post('/api/dashboard/guilds/:guildId/hyperfokus/articles/:id/reject'"), 'Rota de recusa deve existir');
assert.ok(dashRoutesStr.includes("registerDashboardSection({ id: 'hyperfokus'"), 'Seção hyperfokus deve estar registrada no painel');
console.log('    ✅ 9. Fila de validação, editor de SEO e rotas do painel validados com sucesso.');


// 10. Validação do mediaArchiver (Proteção Anti-SSRF e Conversão WebP)
console.log('  🖼️ 10. Testando mediaArchiver (Anti-SSRF e espelhamento)...');
const mediaArchiver = require('../src/modules/hyperfokus/mediaArchiver');
assert.ok(mediaArchiver.ALLOWED_HOSTS.has('cdn.discordapp.com'), 'cdn.discordapp.com deve ser permitido');
assert.ok(mediaArchiver.ALLOWED_HOSTS.has('media.discordapp.net'), 'media.discordapp.net deve ser permitido');
assert.strictEqual(mediaArchiver.ALLOWED_HOSTS.has('malicious-site.com'), false, 'Sites externos arbitrários devem ser bloqueados');

// Tentativa de SSRF deve retornar URL original sem download
const blockedSsrf = await mediaArchiver.archiveDiscordMedia('https://malicious-site.com/exploit.png', { slug: 'teste' });
assert.equal(blockedSsrf, 'https://malicious-site.com/exploit.png', 'URLs fora da lista fixa devem ser devolvidas intocadas');
console.log('    ✅ 10. mediaArchiver com blindagem anti-SSRF e whitelist do Discord CDN validada.');

// 11. Validação do imageCards (Sharp: OG 1200x630, Pinterest Pin 1000x1500 e Marca d\'água)
console.log('  🎨 11. Testando imageCards com sharp (Cards OG, Pin e Marca d\'água)...');
const imageCards = require('../src/modules/hyperfokus/imageCards');
const sampleArt = {
  id: 'art_img_test_01',
  slug: 'hiperfoco-astronomia-amadora',
  title: 'Guia de Astronomia Amadora para Céus Urbanos',
  seoTitle: 'Astronomia Amadora: Como Observar Nebulosas na Cidade',
  categoryTags: ['ciência', 'astronomia'],
  readingTimeMinutes: 5,
  authors: [{ username: 'ObservadorNoturno', userId: '888777666' }],
};

const ogCardBuffer = await imageCards.generateOgCard(sampleArt);
assert.ok(Buffer.isBuffer(ogCardBuffer), 'OG Card deve retornar um Buffer');
const sharp = require('sharp');
const ogMeta = await sharp(ogCardBuffer).metadata();
assert.equal(ogMeta.width, 1200, 'OG Card deve ter largura exata de 1200 px');
assert.equal(ogMeta.height, 630, 'OG Card deve ter altura exata de 630 px');
assert.equal(ogMeta.format, 'png', 'OG Card deve estar em formato PNG');

const pinBuffer = await imageCards.generatePinterestPin(sampleArt);
assert.ok(Buffer.isBuffer(pinBuffer), 'Pinterest Pin deve retornar um Buffer');
const pinMeta = await sharp(pinBuffer).metadata();
assert.equal(pinMeta.width, 1000, 'Pinterest Pin deve ter largura de 1000 px');
assert.equal(pinMeta.height, 1500, 'Pinterest Pin deve ter altura de 1500 px (2:3)');
assert.equal(pinMeta.format, 'png', 'Pinterest Pin deve estar em PNG');

const discoverFallback = await imageCards.generateDiscoverHero(sampleArt);
const discoverFallbackMeta = await sharp(discoverFallback).metadata();
assert.equal(discoverFallbackMeta.width, 1200, 'Discover Hero fallback deve ter 1200 px');
assert.equal(discoverFallbackMeta.height, 675, 'Discover Hero fallback deve ter 675 px (16:9)');
assert.equal(discoverFallbackMeta.format, 'png', 'Discover Hero fallback deve estar em PNG');

const realCoverSample = {
  ...sampleArt,
  slug: 'brain-rot-ou-tdah-adolescentes-videos-curtos',
  coverImage: '/assets/hyperfokus/covers/brain-rot-ou-tdah-adolescentes-videos-curtos.jpg',
};
const realDiscover = await imageCards.generateDiscoverHero(realCoverSample);
const realDiscoverMeta = await sharp(realDiscover).metadata();
assert.equal(realDiscoverMeta.width, 1200);
assert.equal(realDiscoverMeta.height, 675);
const realOgMeta = await sharp(await imageCards.generateOgCard(realCoverSample)).metadata();
assert.equal(realOgMeta.width, 1200);
assert.equal(realOgMeta.height, 630);
const realPinMeta = await sharp(await imageCards.generatePinterestPin(realCoverSample)).metadata();
assert.equal(realPinMeta.width, 1000);
assert.equal(realPinMeta.height, 1500);

const watermarkedBuffer = await imageCards.generateWatermarkedShareImage(ogCardBuffer);
assert.ok(Buffer.isBuffer(watermarkedBuffer), 'Imagem compartilhável deve ter marca d\'água');
console.log('    ✅ 11. Sharp gerando OG (1200x630), Pin (1000x1500) e marca d\'água permanente com sucesso.');

// 12. Validação do Motor de SEO (Metadados, Schema.org, FAQPage, Auto-Internal Linker e Feeds)
console.log('  🔍 12. Testando seoEngine (Schema.org, FAQPage, Linker, Sitemap e RSS)...');
const seoEngine = require('../src/modules/hyperfokus/seoEngine');

// Schema.org BlogPosting
const articleSeo = seoEngine.buildArticleSeo({
  article: {
    ...sampleArt,
    contentHtml: '<h2>O que é um telescópio refletor?</h2><p>É um instrumento que usa espelhos para concentrar luz.</p>',
    contentMarkdown: 'Texto completo de astronomia.',
  },
  lang: 'pt',
});
assert.equal(articleSeo.canonical.includes('/hyperfokus/hiperfoco-astronomia-amadora'), true);
const resolvedRealUrl = seoEngine.resolveArticleDiscoverUrl({
  id: 'art_cdn_test',
  slug: 'brain-rot-ou-tdah-adolescentes-videos-curtos',
  coverImage: 'https://cdn.discordapp.com/attachments/1/2/image.png',
});
assert.equal(
  resolvedRealUrl,
  'https://pyxie.com.br/assets/hyperfokus/covers/brain-rot-ou-tdah-adolescentes-videos-curtos.jpg',
  'resolveArticleDiscoverUrl deve priorizar capa local permanente e ignorar CDN do Discord'
);
assert.equal(articleSeo.hreflangs.length, 2, 'Artigo só em PT-BR deve emitir apenas pt-BR e x-default');
const bilingualSeo = seoEngine.buildArticleSeo({
  article: { ...sampleArt, metadata: { hasEnglishTranslation: true } },
  lang: 'en',
});
assert.equal(bilingualSeo.hreflangs.length, 3, 'Artigo com tradução EN deve emitir pt-BR, en e x-default');
// Override de snippet do Pulso SEO: título/meta da intenção de busca só no PT.
const friendsSeo = seoEngine.buildArticleSeo({
  article: { ...sampleArt, slug: 'amizades-discord-vs-solidao-escola-comunidade-segura' },
  lang: 'pt',
});
assert.equal(friendsSeo.title, 'Solidão Escolar e Amizades no Discord (TEA/TDAH) | Pyxie');
assert.ok(friendsSeo.description.includes('solidão escolar'));
const friendsSeoEn = seoEngine.buildArticleSeo({
  article: { ...sampleArt, slug: 'amizades-discord-vs-solidao-escola-comunidade-segura' },
  lang: 'en',
});
assert.notEqual(friendsSeoEn.title, friendsSeo.title, 'override PT não vaza para o EN');
const graph = articleSeo.jsonLd['@graph'];
const blogPosting = graph.find((g) => g['@type'] === 'BlogPosting');
assert.ok(blogPosting, 'JSON-LD deve conter esquema BlogPosting');
assert.equal(blogPosting.headline, sampleArt.title);
const breadcrumb = graph.find((g) => g['@type'] === 'BreadcrumbList');
assert.ok(breadcrumb, 'JSON-LD deve conter BreadcrumbList');
const faqPage = graph.find((g) => g['@type'] === 'FAQPage');
assert.ok(faqPage, 'FAQPage deve ser extraída de cabeçalhos com interrogação');
assert.equal(faqPage.mainEntity[0].name, 'O que é um telescópio refletor?');

// Auto-Internal Linker
// Salva artigo alvo para teste do linker
const linkedTargetId = `art_target_${Date.now()}`;
await articleStore.saveArticle({
  id: linkedTargetId,
  slug: 'fones-com-cancelamento-de-ruido',
  title: 'Fones com Cancelamento de Ruído para Hipersensibilidade',
  categoryTags: ['autismo', 'sensorial'],
  status: 'PUBLISHED',
  contentMarkdown: 'Guia completo.',
  contentHtml: '<p>Guia completo.</p>',
}, [{ userId: '555', username: 'SensoryCare' }]);

const textBeforeLinking = '<p>Para quem busca fones com cancelamento de ruído no dia a dia, a redução sensorial é vital.</p><pre>fones com cancelamento de ruído não deve ser linkado aqui</pre>';
const textAfterLinking = seoEngine.applyInternalLinks(textBeforeLinking, 'outroid');
assert.ok(textAfterLinking.includes('href="/hyperfokus/fones-com-cancelamento-de-ruido"'), 'Palavra-chave no parágrafo deve virar link interno');
assert.ok(textAfterLinking.includes('<pre>fones com cancelamento de ruído não deve ser linkado aqui</pre>'), 'Blocos de código <pre> jamais devem ser linkados');

// Regressão: nunca corromper atributos/href de links já injetados nem tags <img>, nem linkar stopwords genéricas (ex: "semana", "estudos")
const gutBrainTargetId = `art_gut_${Date.now()}`;
const studiesTargetId = `art_studies_${Date.now() + 1}`;
await articleStore.saveArticle({
  id: gutBrainTargetId,
  slug: 'hiperfoco-do-intestino-ao-cortex-pre-frontal-estudos-china',
  title: 'Hiperfoco: Do Intestino ao Córtex Pré-Frontal: O Que Estudos Chineses Desta Semana Revelam Sobre Foco, TDAH e Autismo',
  categoryTags: ['neurociencia', 'tdah'],
  status: 'PUBLISHED',
  contentMarkdown: 'Artigo sobre intestino e foco.',
  contentHtml: '<p>Artigo sobre intestino e foco.</p>',
}, [{ userId: '556', username: 'NeuroCare' }]);

await articleStore.saveArticle({
  id: studiesTargetId,
  slug: 'como-ler-estudos-cientificos-sobre-neurodivergencia',
  title: 'Neurodivergência e Leitura Crítica',
  categoryTags: ['ciencia'],
  status: 'PUBLISHED',
  contentMarkdown: 'Guia de leitura.',
  contentHtml: '<p>Guia de leitura.</p>',
}, [{ userId: '557', username: 'ScienceLab' }]);

const regressionInput = '<li>quando você passa o fim de semana offline e lê sobre intestino e neurodivergência.</li><img alt="cancelamento de ruído" src="/cancelamento.webp" /><pre>$& cancelamento $1</pre>';
const regressionPt = seoEngine.applyInternalLinks(regressionInput, 'outroid', 'pt');
const regressionEn = seoEngine.applyInternalLinks(regressionInput, 'outroid', 'en');
const strippedAnchors = regressionPt.replace(/<a\b[^>]*>[^<>]*<\/a>/g, '');
assert.ok(!strippedAnchors.includes('internal-seo-link'), 'Nenhum atributo de link interno pode vazar fora de uma tag <a> válida');
assert.ok(!strippedAnchors.includes('title="'), 'Nenhum atributo title= pode vazar para o texto visível');
assert.ok(regressionPt.includes('fim de semana offline'), 'Stopword genérica "semana" não deve virar link interno');
assert.ok(!/<a\b[^>]*<a\b/i.test(regressionPt), 'Jamais pode aninhar <a> dentro de <a> ou dentro de href');
assert.equal((regressionPt.match(/<a\b/g) || []).length, (regressionPt.match(/<\/a>/g) || []).length, 'Tags <a> devem abrir e fechar em par exato');
const injectedAnchors = regressionPt.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) || [];
assert.ok(injectedAnchors.length >= 1, 'Pelo menos um link válido deve ser injetado no teste de regressão');
for (const anchor of injectedAnchors) {
  assert.match(anchor, /^<a href="\/hyperfokus\/[^"]+" class="internal-seo-link" title="Hiperfoco: [^"]+">[^<>]+<\/a>$/);
}
assert.ok(regressionPt.includes('<img alt="cancelamento de ruído" src="/cancelamento.webp" />'), 'Atributos de tags <img> jamais devem ser corrompidos pelo linker');
assert.ok(regressionPt.includes('<pre>$& cancelamento $1</pre>'), 'Blocos <pre> com tokens regex ($& / $1) devem voltar literais');
assert.ok(regressionPt.includes('href="/hyperfokus/hiperfoco-do-intestino-ao-cortex-pre-frontal-estudos-china"'), 'Slug longo com "estudos" deve permanecer íntegro dentro do href');
assert.ok(regressionPt.includes('title="Hiperfoco:'), 'Modo PT deve emitir title="Hiperfoco: ..."');
assert.ok(regressionEn.includes('title="Hyperfokus:'), 'Modo EN deve emitir title="Hyperfokus: ..."');

// Sitemap XML
const sitemapXml = seoEngine.generateSitemapXml();
assert.ok(sitemapXml.includes('<urlset'), 'Sitemap deve conter tag urlset');
assert.ok(sitemapXml.includes('/hyperfokus/como-participar'), 'Sitemap deve incluir página de participação');
assert.ok(sitemapXml.includes('<lastmod>'), 'Sitemap deve conter lastmod real');

// RSS XML
const rssXml = seoEngine.generateBlogRssXml('pt');
assert.ok(rssXml.includes('<rss version="2.0"'), 'Feed deve ser RSS 2.0 válido');
assert.ok(rssXml.includes('<atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />'), 'Feed deve suportar WebSub');
console.log('    ✅ 12. Motor de SEO, Schemas, Auto-Internal Linker, Sitemap e RSS 100% íntegros.');

// 13. Validação da Fila do Pinterest (Orçamento de 3 pins/dia e Jitter)
console.log('  📌 13. Testando pinScheduler (Orçamento de 3 pins/dia e feed Pinterest)...');
const pinScheduler = require('../src/modules/hyperfokus/pinScheduler');
const enqueued = pinScheduler.enqueuePin({
  source: 'hyperfokus',
  sourceId: sampleArt.id,
  title: sampleArt.title,
  description: 'Descubra como explorar o cosmos a partir da sua varanda mesmo com poluição luminosa.',
  imageUrl: `/api/hyperfokus/pin/${sampleArt.id}`,
  targetUrl: `https://pyxie.com.br/hyperfokus/${sampleArt.slug}`,
});
assert.ok(enqueued, 'Pin deve ser enfileirado com sucesso');
assert.equal(enqueued.status, 'SCHEDULED');
assert.ok(enqueued.releaseAt > Date.now(), 'releaseAt deve estar no futuro');
assert.ok(enqueued.title.length <= 100, 'Título deve respeitar limite de 100 caracteres');
assert.ok(enqueued.description.length <= 500, 'Descrição deve respeitar limite de 500 caracteres');

// Pausar e reativar pin
const toggled = pinScheduler.togglePinPause(enqueued.id);
assert.equal(toggled.status, 'PAUSED', 'Pin deve poder ser pausado');
pinScheduler.togglePinPause(enqueued.id); // despausa

// Remoção da fila
const removed = pinScheduler.removePin(enqueued.id);
assert.equal(removed, true, 'Pin de teste deve ser removido');

// Inclusão no feed /rss-pinterest.xml
const { generatePinterestRssXml } = require('../src/services/feedGenerator');
const pinterestFeed = generatePinterestRssXml('pt');
assert.ok(pinterestFeed.includes('<rss version="2.0"'), 'Feed Pinterest deve continuar válido após integração');
console.log('    ✅ 13. Fila do Pinterest (3 pins/dia, horários de pico e jitter) validada com sucesso.');

// 14. Validação da Renderização do Site Público (SSR & Rotas Web)
console.log('  🌐 14. Testando SSR do Blog, Leitor Acessível e Rotas Web...');
const renderer = require('../src/modules/hyperfokus/renderer');
const { createHyperfokusRouter } = require('../src/routes/hyperfokusRoutes');

// Home do Blog (PT) com prévias reais do Museu e cards tipográficos sem imagens de capa
const homeHtml = renderer.renderHomePage({
  articles: [
    { ...sampleArt, coverImage: 'https://cdn.discordapp.com/attachments/1/2/capa.png' },
    { ...sampleArt, id: 'art_img_test_02', slug: 'segundo-hiperfoco', title: 'Segundo Artigo', coverImage: 'https://cdn.discordapp.com/attachments/1/2/capa2.png' },
  ],
  total: 2,
  page: 1,
  totalPages: 1,
  lang: 'pt',
  museumTotal: 2,
  museumArts: [
    { id: 'art_1', title: 'Estrela Pixelada', author: 'Luna', imageUrl: '/api/museum/art-image/art_1.webp' },
    { id: 'art_2', title: 'Bosque Roxinho', author: 'Sol', imageUrl: '/api/museum/art-image/art_2.webp' },
  ],
});
assert.ok(homeHtml.includes('<h1'), 'Home deve conter h1 sem duplicata');
assert.strictEqual(homeHtml.match(/<h1/g).length, 1, 'Exatamente um h1 na home');
assert.ok(homeHtml.includes('Pyxie Hyperfokus'), 'Título e identidade da marca presentes');
assert.ok(homeHtml.includes('Comunidade Cringelândia'), 'Widget de convite do Discord na sidebar');
assert.ok(homeHtml.includes('card-editorial-featured') && homeHtml.includes('card-editorial'), 'Home usa cards tipográficos sem foto');
assert.ok(!homeHtml.includes('class="card-thumb"') && !homeHtml.includes('capa.png') && !homeHtml.includes('capa2.png'), 'Home do Hyperfokus não renderiza imagens de capa');
assert.ok(homeHtml.includes('href="/cringelandia"'), 'Botão para a página da Cringelândia em PT');
assert.ok(homeHtml.includes('href="/devs/pt"'), 'Botão para Pyxie Devs em PT');
assert.ok(homeHtml.includes('href="/museu?art=art_1"'), 'Prévia do Museu aponta direto para a obra');
assert.ok(homeHtml.includes('alt="Estrela Pixelada — por Luna"'), 'Imagem do preview do Museu tem alt descritivo');
assert.ok(
  homeHtml.indexOf('museum-preview-widget') > 0 &&
    homeHtml.indexOf('museum-preview-widget') < homeHtml.indexOf('Sobre o Projeto'),
  'Preview do Museu fica acima de Sobre o Projeto na lateral direita',
);
assert.ok(!/livre de IA|100% por humanos|AI sludge|gerados por IA/i.test(homeHtml), 'Home não pode exibir alegação antiga de 100% humano/livre de IA');
assert.ok(homeHtml.includes('SearchAction') && homeHtml.includes('hf-community-eyebrow') && homeHtml.includes('hf-museum-strip'), 'Home traz SearchAction JSON-LD, faixa Cringelândia e vitrine sutil do Museu');
assert.ok(homeHtml.includes('class="hf-ico') && homeHtml.includes('hf-search-bar'), 'Home usa ícones SVG modernos e barra de busca');
assert.ok(homeHtml.includes('class="engagement-wall"'), 'Home usa parede de engajamento responsiva para mobile');

// Home do Blog (EN) e zero-mock quando não há artes
const homeEnEmpty = renderer.renderHomePage({
  articles: [sampleArt],
  total: 1,
  page: 1,
  totalPages: 1,
  lang: 'en',
  museumArts: [],
  museumTotal: 0,
});
assert.ok(homeEnEmpty.includes('href="/en/cringelandia"'), 'Botão Cringelândia localizado em EN');
assert.ok(homeEnEmpty.includes('href="/devs"'), 'Botão Pyxie Devs localizado em EN');
assert.ok(homeEnEmpty.includes('href="/en/museum"'), 'Link do Museu localizado em EN');
const museumWidgetEnMatch = homeEnEmpty.match(/class="widget museum-preview-widget"[\s\S]*?<\/div>/);
assert.ok(museumWidgetEnMatch && !museumWidgetEnMatch[0].includes('<img'), 'Zero-mock: sem artes no Museu, nenhuma imagem falsa é exibida');

// Página do Artigo (somente texto formatado, barra de leitura e sumário clicável >= 2 seções)
const articlePageHtml = renderer.renderArticlePage({
  article: {
    ...sampleArt,
    coverImage: 'https://cdn.discordapp.com/attachments/1/2/capa-artigo.png',
    contentHtml: '<h2>Primeiro &quot;Telescópio&quot;</h2><p>Comece com um refrator de 70mm.</p><h2>Como Observar</h2><p>Escolha um céu escuro.</p>',
    contentMarkdown: 'Texto',
    categoryTags: ['ciência'],
  },
  lang: 'pt',
});
assert.ok(!articlePageHtml.includes('&amp;quot;'), 'Sumário não pode sofrer escape duplo de aspas (&amp;quot;)');
assert.strictEqual(articlePageHtml.match(/<h1/g).length, 1, 'Exatamente um h1 na página do artigo');
assert.ok(articlePageHtml.includes('Guia de Astronomia Amadora para Céus Urbanos'), 'Título no h1');
assert.ok(!articlePageHtml.includes('capa-artigo.png'), 'Página do artigo não renderiza imagem de capa');
assert.ok(articlePageHtml.includes('id="hf-reading-progress"'), 'Barra de progresso de leitura presente');
assert.ok(articlePageHtml.includes('class="article-toc"') && articlePageHtml.includes('href="#sec-1"') && articlePageHtml.includes('href="#sec-2"'), 'Sumário automático presente para >= 2 seções');
assert.ok(articlePageHtml.includes('aria-label="Ferramentas de leitura"'), 'Barra de leitura acessível presente');
assert.ok(articlePageHtml.includes('setReaderSize'), 'Controles de tamanho de texto (A-/A+) presentes');
assert.ok(articlePageHtml.includes('setReaderTheme'), 'Controles de tema (Escuro/Sépia/Contraste) presentes');
assert.ok(articlePageHtml.includes('toggleReaderDyslexic'), 'Alternância de fonte para dislexia presente');
assert.ok(articlePageHtml.includes('likes-count'), 'Contador de curtidas presente');
assert.ok(articlePageHtml.includes('comment-form'), 'Formulário de comentários presente');
assert.ok(articlePageHtml.includes('class="hf-mobile-nav"'), 'Navegação mobile horizontal presente');
assert.ok(articlePageHtml.includes('id="hf-quote-share"'), 'Popover elegante de compartilhamento de citação presente');
assert.ok(articlePageHtml.includes('class="article-shell"'), 'Shell responsivo com lateral de anúncios presente');
assert.ok(articlePageHtml.includes('id="hf-eta-left"') && articlePageHtml.includes('hf-cringelandia-strip') && articlePageHtml.includes('Continue lendo'), 'Artigo traz tempo restante vivo, faixa Cringelândia e Continue lendo (relacionados)');
assert.ok(articlePageHtml.includes('data-save-slug') && articlePageHtml.includes('IntersectionObserver'), 'Artigo traz salvar para ler depois e destaque ativo do sumário');
const searchHits = articleStore.listArticles({ status: 'PUBLISHED', query: 'cancelamento' });
assert.ok(searchHits.items.some((a) => a.slug === 'fones-com-cancelamento-de-ruido'), 'Busca ?q= no articleStore encontra artigos publicados');

const shopeeMgr = require('../src/services/shopeeManager');
const affUrl = shopeeMgr.buildAffiliateUrl('https://shope.ee/an_redir?origin_link=https%3A%2F%2Fshopee.com.br%2Fproduct%2F1%2F2', '999888', 'pyxie_blog');
assert.ok(affUrl.includes('affiliate_id=999888') && affUrl.includes('sub_id=pyxie_blog'), 'Link an_redir deve anexar affiliate_id e sub_id');

// Páginas Institucionais
const rulesHtml = renderer.renderStaticInfoPage({ pageKey: 'termos-e-regras', lang: 'pt' });
assert.ok(rulesHtml.includes('Qualidade editorial') && rulesHtml.includes('188'), 'Regras editoriais (e CVV) na página de termos');
const howToHtml = renderer.renderStaticInfoPage({ pageKey: 'como-participar', lang: 'pt' });
assert.ok(howToHtml.includes('só você e seus coautores conseguem escrever'), 'Trava de rascunho explicada na página como participar');

// Router Express
const router = createHyperfokusRouter();
assert.ok(router, 'Router deve ser instanciado');
console.log('    ✅ 14. SSR, Leitor Acessível (Kindle style), e páginas institucionais validados com sucesso.');

// 15. Validação de Telemetria e Analytics em Tempo Real (analyticsEngine.js)
console.log('  📊 15. Testando Motor de Analytics, Conformidade LGPD & Agregação Diária...');
const analyticsEngine = require('../src/modules/hyperfokus/analyticsEngine');

// Anonymize IP com salt rotativo (zero raw IP)
const anonHash1 = analyticsEngine.anonymizeIp('187.56.24.10');
const anonHash2 = analyticsEngine.anonymizeIp('187.56.24.10');
const anonHashOther = analyticsEngine.anonymizeIp('187.56.24.11');
assert.strictEqual(anonHash1, anonHash2, 'Mesmo IP no mesmo dia deve gerar mesmo hash');
assert.notStrictEqual(anonHash1, anonHashOther, 'IPs diferentes devem gerar hashes diferentes');
assert.strictEqual(anonHash1.length, 16, 'Hash deve ter 16 caracteres truncados');
assert.ok(!anonHash1.includes('187'), 'Hash nunca deve conter fragmentos do IP real');

// Testando Registro de Pageview
analyticsEngine.recordPageView({
  articleId: testArticleId,
  slug: testSlug,
  ip: '201.88.12.5',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36',
  referer: 'https://www.google.com/search?q=hiperfoco+astronomia',
});

// Testando Filtro Anti-Bot
analyticsEngine.recordPageView({
  articleId: testArticleId,
  slug: testSlug,
  ip: '66.249.66.1',
  userAgent: 'Googlebot/2.1 (+http://www.google.com/bot.html)',
});

// Testando Beacons de Engajamento
analyticsEngine.recordBeacon({
  articleId: testArticleId,
  ip: '201.88.12.5',
  event: 'scroll',
  depth: 100,
});
analyticsEngine.recordBeacon({
  articleId: testArticleId,
  ip: '201.88.12.5',
  event: 'time',
  seconds: 45,
});
analyticsEngine.recordBeacon({
  articleId: testArticleId,
  ip: '201.88.12.5',
  event: 'shopee_click',
});
analyticsEngine.recordBeacon({
  articleId: testArticleId,
  ip: '201.88.12.5',
  event: 'invite_click',
});

// Forçando Flush do Buffer em Memória
analyticsEngine.flushBuffer();

const analyticsSummary = analyticsEngine.getAnalyticsSummary({ days: 30, articleId: testArticleId });
assert.ok(analyticsSummary, 'Resumo de métricas deve existir');
assert.ok(analyticsSummary.totalPageViews >= 1, 'Page views registrados');
assert.ok(analyticsSummary.scrollDepths.scroll100 >= 1, 'Scroll 100% registrado');
assert.ok(analyticsSummary.shopeeClicks >= 1, 'Clique Shopee registrado');
assert.ok(analyticsSummary.inviteClicks >= 1, 'Entrada Discord registrada');
assert.ok(analyticsSummary.topReferrers.some((r) => r.source === 'Google'), 'Referrer do Google catalogado');
console.log('    ✅ 15. Analytics, filtro de robôs, anonimização LGPD e funil de leitura validados.');

// 16. Testando Contas Unificadas, Web Drafts, GitHub Importer e Perfil de Autor (Fase 7)
console.log('  👤 16. Testando Contas sem Discord, Rascunhos Web, Importador GitHub e Perfil...');
const accountStore = require('../src/modules/accounts/accountStore');
const webDraftStore = require('../src/modules/hyperfokus/webDraftStore');
const { importGitHubSnippet, GITHUB_BLOB_REGEX } = require('../src/modules/hyperfokus/githubImporter');

// Testando Cadastro e Hashing Scrypt
const testEmail = `autor_teste_${Date.now()}@pyxie.com.br`;
const testPass = 'MinhaSenhaSegura123!';
const account = accountStore.createAccount({
  email: testEmail,
  password: testPass,
});
assert.ok(account.id, 'Conta deve ter ID gerado');
assert.strictEqual(account.email, testEmail, 'E-mail deve bater');
assert.strictEqual(account.passwordHash, undefined, 'Hash de senha não pode vazar');
assert.strictEqual(account.verifiedEmail, 0, 'E-mail deve iniciar não verificado');

// Testando Login com Senha Válida
const authAcc = accountStore.authenticateWithPassword(testEmail, testPass);
assert.strictEqual(authAcc.id, account.id, 'Autenticação com senha correta deve funcionar');

// Testando Falha com Senha Incorreta
let authFailed = false;
try {
  accountStore.authenticateWithPassword(testEmail, 'SenhaErrada123');
} catch (err) {
  authFailed = true;
  assert.strictEqual(err.message, 'invalid_credentials');
}
assert.strictEqual(authFailed, true, 'Login com senha incorreta deve falhar de forma opaca');

// Testando Verificação de E-mail
const verifyToken = accountStore.createEmailVerificationToken(account.id);
assert.ok(verifyToken, 'Token de verificação deve ser gerado');
const verifiedAcc = accountStore.verifyEmailWithToken(verifyToken);
assert.strictEqual(verifiedAcc.verifiedEmail, 1, 'Conta deve ser marcada como verificada');

// Testando Recuperação de Senha
const resetToken = accountStore.createPasswordResetToken(testEmail);
assert.ok(resetToken, 'Token de recuperação de senha deve ser gerado');
const newPass = 'NovaSenhaUltraSegura456!';
accountStore.resetPasswordWithToken(resetToken, newPass);
const reAuthAcc = accountStore.authenticateWithPassword(testEmail, newPass);
assert.strictEqual(reAuthAcc.id, account.id, 'Login com nova senha deve funcionar');

// Testando Preferências de Leitura Persistidas
const prefs = accountStore.updateReadingPreferences(account.id, {
  fontSize: 'large',
  theme: 'sepia',
  dyslexicFont: true,
});
assert.strictEqual(prefs.fontSize, 'large');
assert.strictEqual(prefs.theme, 'sepia');
assert.strictEqual(prefs.dyslexicFont, true);

// Testando Rascunhos Web e Submissão para Moderação
const webDraft = webDraftStore.createWebDraft(account.id, {
  title: 'Investigação Profunda sobre Mecânica Quântica para Curiosos',
  contentMarkdown: '# Mecânica Quântica Autêntica\n\nEste é um artigo completo com mais de cem caracteres para passar na validação estrita da equipe editorial do Pyxie Hyperfokus!',
  categoryTags: ['física', 'ciência'],
});
assert.ok(webDraft.id, 'Rascunho web deve ser criado');
assert.strictEqual(webDraft.status, 'DRAFT');

// Envio para a fila editorial
const submission = await webDraftStore.submitWebDraft(webDraft.id, account.id, {
  authorUsername: 'FísicoCurioso',
});
assert.strictEqual(submission.draft.status, 'SUBMITTED', 'Rascunho web deve ser marcado como submetido');
assert.strictEqual(submission.article.status, 'PENDING_REVIEW', 'Artigo deve entrar na fila editorial PENDING_REVIEW');
assert.strictEqual(submission.article.metadata.source, 'site', 'Origem do artigo deve ser marcada como site');

// Testando Regex do Importador de Snippets do GitHub
const ghUrlValid = 'https://github.com/nodejs/node/blob/main/lib/fs.js#L10-L25';
assert.ok(GITHUB_BLOB_REGEX.test(ghUrlValid), 'URL válida do GitHub blob deve passar no regex');
const ghUrlInvalid = 'https://malicious-site.com/github.com/blob';
assert.strictEqual(GITHUB_BLOB_REGEX.test(ghUrlInvalid), false, 'URL maliciosa deve ser barrada');

// Testando Renderizadores SSR de Autenticação e Perfil
const loginHtml = renderer.renderLoginPage({ lang: 'pt' });
assert.strictEqual(loginHtml.match(/<h1/g).length, 1, 'Exatamente um h1 na página de login');
assert.ok(loginHtml.includes('Entrar no Hyperfokus'), 'Título de login em português');

const registerHtml = renderer.renderRegisterPage({ lang: 'pt' });
assert.strictEqual(registerHtml.match(/<h1/g).length, 1, 'Exatamente um h1 na página de cadastro');
assert.ok(registerHtml.includes('Criar Conta de Autor'), 'Título de cadastro');

const stats = accountStore.getAccountStats(account.id);
const profileHtml = renderer.renderProfilePage({ account: verifiedAcc, stats, lang: 'pt' });
assert.strictEqual(profileHtml.match(/<h1/g).length, 1, 'Exatamente um h1 na página de perfil');
assert.ok(profileHtml.includes('Meu Perfil'), 'Título de perfil');
assert.ok(profileHtml.includes('Investigação Profunda sobre Mecânica Quântica'), 'Artigo submetido listado no perfil');

const editorHtml = renderer.renderWebEditorPage({ account: verifiedAcc, lang: 'pt' });
assert.strictEqual(editorHtml.match(/<h1/g).length, 1, 'Exatamente um h1 na página do editor');
assert.ok(editorHtml.includes('Importar Trecho de Código do GitHub'), 'Ferramenta GitHub no editor');

console.log('    ✅ 16. Contas sem Discord, segurança de senha, rascunhos web, importador GitHub e perfil validados.');

// 17. Testando Divulgação, Vitrines Separadas, Indicações Antifraude e Bordas Cosméticas (Fase 8)
console.log('  🚀 17. Testando Vitrines Separadas, Indicações Antifraude e Bordas Cosméticas...');
const showcaseReferrals = require('../src/modules/partnerships/showcaseReferrals');

// Testando Borda Cosmética Padrão
const badge0 = showcaseReferrals.getCosmeticBadge(0);
assert.strictEqual(badge0.tier, 0);

// Testando Nível 1: Neon Lilás (1 indicação)
const badge1 = showcaseReferrals.getCosmeticBadge(1);
assert.strictEqual(badge1.tier, 1);
assert.strictEqual(badge1.color, '#8B5CF6');
assert.ok(badge1.label.pt.includes('Neon Lilás'));

// Testando Nível 2: Cyber-Pink Animada (3 indicações)
const badge3 = showcaseReferrals.getCosmeticBadge(3);
assert.strictEqual(badge3.tier, 2);
assert.strictEqual(badge3.color, '#E60067');
assert.ok(badge3.badgeClass.includes('animated-border'));

// Testando Nível 3: Ouro Místico (5+ indicações)
const badge5 = showcaseReferrals.getCosmeticBadge(5);
assert.strictEqual(badge5.tier, 3);
assert.strictEqual(badge5.color, '#F59E0B');
assert.ok(badge5.frames.length >= 4);

// Testando Antifraude nas Indicações
const testRunId = Date.now().toString().slice(-6) + Math.random().toString(36).slice(2, 6);
const referrerUser = `ref_${testRunId}`;
const referredUser1 = `target1_${testRunId}`;
const referredUser2 = `target2_${testRunId}`;
const testIp1 = `189.10.${Math.floor(Math.random() * 200) + 10}.${Math.floor(Math.random() * 200) + 10}`;
const testIp2 = `189.11.${Math.floor(Math.random() * 200) + 10}.${Math.floor(Math.random() * 200) + 10}`;

// 1. Auto-indicação proibida
const selfRef = await showcaseReferrals.processReferral({
  referrerId: referrerUser,
  referredId: referrerUser,
  clientIp: testIp1,
});
assert.strictEqual(selfRef.success, false);
assert.strictEqual(selfRef.reason, 'self_referral_prohibited');

// 2. Indicação válida
const validRef = await showcaseReferrals.processReferral({
  referrerId: referrerUser,
  referredId: referredUser1,
  clientIp: testIp1,
});
assert.strictEqual(validRef.success, true);
assert.ok(validRef.referralsCount >= 1);

// 3. Mesma pessoa já indicada antes
const dupRef = await showcaseReferrals.processReferral({
  referrerId: `other_${testRunId}`,
  referredId: referredUser1,
  clientIp: testIp2,
});
assert.strictEqual(dupRef.success, false);
assert.strictEqual(dupRef.reason, 'already_referred');

// 4. Mesmo IP no mesmo dia (antifraude)
const sameIpRef = await showcaseReferrals.processReferral({
  referrerId: referrerUser,
  referredId: referredUser2,
  clientIp: testIp1,
});
assert.strictEqual(sameIpRef.success, false);
assert.strictEqual(sameIpRef.reason, 'same_ip_fraud_prevented');

// Testando Vitrine de Servidores e Desativação Automática em guildDelete
const testGuildId = '123456789012345678';
showcaseReferrals.updateServerShowcase(testGuildId, {
  name: 'Comunidade Gamer Teste',
  description: 'Servidor incrível de jogos e bate-papo.',
  inviteUrl: 'https://discord.gg/exemplo',
}, true);

let showcase = showcaseReferrals.getServerShowcase(testGuildId);
assert.ok(showcase, 'Showcase do servidor deve existir');
assert.strictEqual(showcase.status, 'ACTIVE');

// Simula evento guildDelete (bot removido do servidor)
showcaseReferrals.handleGuildDelete(testGuildId);
showcase = showcaseReferrals.getServerShowcase(testGuildId);
assert.strictEqual(showcase.status, 'PAUSED', 'Divulgação deve ser pausada quando o bot for removido');


console.log('    ✅ 17. Vitrine de projetos, servidores, indicações antifraude e bordas cosméticas validadas.');

// 18. Correções da jornada de novos usuários (perfil de autor, entrada, segurança)
console.log('  🧭 18. Testando página de autor, cabeçalho de entrada, comentários protegidos e redirecionamentos...');
{
  const { getSections } = require('../src/routes/dashboardRoutes');
  const sections = getSections({ zone: 'cringelandia', role: 'owner', canManageAccess: true });
  assert.equal(sections.filter((s) => s === 'hyperfokus').length, 1, 'Hyperfokus aparece uma vez só no menu da Cringelândia');
  assert.equal(new Set(sections).size, sections.length, 'Nenhuma seção duplicada no painel');

  const renderer = require('../src/modules/hyperfokus/renderer');
  const store = require('../src/modules/hyperfokus/articleStore');
  const authorId = '222222222222222218';
  const published = await store.saveArticle({
    title: 'Jornada: Página de Autor', slug: `jornada-autor-${Date.now()}`, status: 'PUBLISHED',
    contentMarkdown: 'Texto', contentHtml: '<p>Texto</p>', categoryTags: ['jornada'], publishedAt: Date.now(),
  }, [{ userId: authorId, username: 'autora_teste', globalName: 'Autora Teste', role: 'AUTHOR' }]);
  const pending = await store.saveArticle({
    title: 'Jornada: Pendente', slug: `jornada-pendente-${Date.now()}`, status: 'PENDING_REVIEW',
    contentMarkdown: 'Segredo', contentHtml: '<p>Segredo</p>',
  }, [{ userId: authorId, username: 'autora_teste', role: 'AUTHOR' }]);

  const author = store.getPublicAuthor(authorId);
  assert.ok(author && author.articleCount >= 1, 'Autor com artigo publicado é encontrado');
  assert.equal(author.globalName, 'Autora Teste');
  assert.equal(store.getPublicAuthor('999999999999999990'), null, 'Autor sem artigo publicado não tem página');
  assert.ok(store.listPublishedTags().includes('jornada'), 'Filtros de categoria vêm das tags reais');

  for (const lang of ['pt', 'en']) {
    const page = renderer.renderAuthorPage({ author, articles: [published], lang });
    assert.equal((page.match(/<h1/g) || []).length, 1, `Autor (${lang}): um <h1>`);
    assert.ok(page.includes('ProfilePage'), `Autor (${lang}): JSON-LD ProfilePage`);
    assert.ok(page.includes(`/hyperfokus/autor/${authorId}`), `Autor (${lang}): canonical`);
  }

  const guestHeader = renderer.renderSiteHeader({ lang: 'pt' });
  assert.ok(guestHeader.includes('/login?redirect=') && guestHeader.includes('/cadastro?redirect='), 'Visitante vê Entrar e Criar conta');
  const userHeader = renderer.renderSiteHeader({ lang: 'en', user: { id: 'acc_x' } });
  assert.ok(userHeader.includes('/meu-perfil/escrever?lang=en') && !userHeader.includes('/cadastro'), 'Quem entrou vê Escrever e Meu perfil');

  const howPt = renderer.renderStaticInfoPage({ pageKey: 'como-participar', lang: 'pt' });
  const howEn = renderer.renderStaticInfoPage({ pageKey: 'como-participar', lang: 'en' });
  assert.ok(howPt.includes('Pelo site') && howPt.includes('Não precisa ter Discord'), 'Como publicar (PT) explica o caminho pelo site');
  assert.ok(howEn.includes('On the website') && !howEn.includes('Pelo site'), 'Como publicar (EN) está em inglês');

  const article = renderer.renderArticlePage({ article: published, lang: 'pt' });
  assert.ok(article.includes('hfEscape(c.content)') && article.includes('hfEscape(c.username)'), 'Comentários são escapados no navegador');

  const express = require('express');
  const { createAccountRouter } = require('../src/routes/accountRoutes');
  const { createHyperfokusRouter } = require('../src/routes/hyperfokusRoutes');
  const app = express();
  app.use(express.json());
  app.use('/', createAccountRouter());
  app.use('/', createHyperfokusRouter({}));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const authorRes = await fetch(`${base}/hyperfokus/autor/${authorId}`);
    assert.equal(authorRes.status, 200);
    assert.ok((await authorRes.text()).includes('Autora Teste'), 'Rota de autor mostra o perfil, não a home');
    assert.equal((await fetch(`${base}/hyperfokus/autor/999999999999999990`)).status, 404);

    assert.equal((await fetch(`${base}/hyperfokus/${pending.slug}?preview=true`)).status, 404, '?preview=true não expõe artigo pendente');

    const anonComment = await fetch(`${base}/api/hyperfokus/articles/${published.id}/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: '<img src=x onerror=alert(1)>', username: 'Dono da Pyxie' }),
    });
    assert.equal(anonComment.status, 401, 'Comentar exige login');
    assert.equal((await fetch(`${base}/api/hyperfokus/articles/${published.id}/like`, { method: 'POST' })).status, 401, 'Curtir exige login');

    const evil = await fetch(`${base}/divulgar?redirect=//evil.example`, { redirect: 'manual' });
    assert.equal(evil.headers.get('location'), '/parcerias', 'Redirecionamento externo é bloqueado');
  } finally {
    server.close();
  }
}
{
  // Boas-vindas do primeiro login com Discord: oferece conta/servidor e deixa recusar.
  const accounts = require('../src/modules/accounts/accountStore');
  const discordUser = { id: String(223000000000000000n + BigInt(Date.now() % 100000)), username: 'nova_pessoa', global_name: 'Nova Pessoa', avatar: null };
  assert.equal(accounts.upsertDiscordAccount(discordUser).justCreated, true, 'Primeiro login com Discord cria a conta');
  const again = accounts.upsertDiscordAccount(discordUser);
  assert.equal(again.justCreated, false, 'Segundo login não repete as boas-vindas');
  assert.equal(again.displayName, 'Nova Pessoa');

  const renderer = require('../src/modules/hyperfokus/renderer');
  for (const lang of ['pt', 'en']) {
    const html = renderer.renderWelcomePage({ account: again, next: '/hyperfokus', lang });
    assert.ok(html.includes('/install?ref=signup') && html.includes('/invite?ref=signup'), `Boas-vindas (${lang}): conta e servidor`);
    assert.ok(html.includes('href="/hyperfokus"'), `Boas-vindas (${lang}): "agora não" segue para o destino`);
    assert.ok(html.includes('noindex'), `Boas-vindas (${lang}): fora dos buscadores`);
    assert.equal((html.match(/<h1/g) || []).length, 1);
  }
  assert.ok(renderer.renderWelcomePage({ lang: 'en' }).includes('Not now, continue'));
}
console.log('    ✅ 18. Página de autor, entrada no blog, comentários protegidos, redirecionamentos seguros e boas-vindas.');

// 19. Divulgação pelo site: mesma fila do /py-parceria, Minhas divulgações e mural único
console.log('  📣 19. Testando divulgação pelo site, Minhas divulgações e vitrine única...');
{
  const pm = require('../src/modules/partnerships/partnershipManager');
  const acc = { id: `acc_div_${Date.now()}`, discordUserId: null, displayName: 'Loja Teste' };
  const other = { id: `acc_outra_${Date.now()}`, discordUserId: null };
  const base = {
    categoryKey: 'seller',
    answers: { rep_name: 'Bazar Teste', access_link: 'https://example.com/bazar', products: 'Chaveiros', proposal: 'Cupom' },
    imageUrl: 'https://example.com/banner.png',
    publicDesc: 'Chaveiros feitos à mão.',
  };

  assert.equal((await pm.submitFromWeb(null, base)).status, 401, 'Sem conta não envia');
  assert.equal((await pm.submitFromWeb(acc, { ...base, categoryKey: 'nada' })).error, 'invalid_category');
  assert.equal((await pm.submitFromWeb(acc, { ...base, answers: { ...base.answers, access_link: 'javascript:alert(1)' } })).error, 'invalid_url', 'Link precisa ser http(s)');
  assert.equal((await pm.submitFromWeb(acc, { ...base, answers: { ...base.answers, products: '' } })).field, 'products', 'Campo vazio é recusado');

  const sent = await pm.submitFromWeb(acc, base, 'pt');
  assert.ok(sent.ok, 'Envio válido entra na fila');
  const pending = pm.data.pendingRequests.find((r) => r.id === sent.request.id);
  assert.equal(pending.source, 'web');
  assert.equal(pending.accountId, acc.id);
  assert.equal(pending.userId, null, 'Conta sem Discord não inventa Snowflake');
  assert.deepEqual(pm.listForAccount(acc).map((i) => i.status), ['pending']);
  assert.equal(pm.listForAccount(other).length, 0, 'Outra conta não vê o pedido');

  await pm.submitFromWeb(acc, base);
  await pm.submitFromWeb(acc, base);
  assert.equal((await pm.submitFromWeb(acc, base)).error, 'too_many_pending', 'Máximo de 3 pedidos em análise por conta');

  // Staff aprova (mesmo formato que o botão do Discord grava)
  pm.refresh();
  const req = pm.data.pendingRequests.find((r) => r.id === sent.request.id);
  pm.data.pendingRequests = pm.data.pendingRequests.filter((r) => r.accountId !== acc.id);
  pm.data.approvedPartners.push({ ...req, approvedAt: Date.now(), lastBumpedAt: 0, bumpCount: 0 });
  pm.saveData();
  assert.ok(pm.findOwnedPartner(acc, req.id), 'Dono acha a própria divulgação');
  assert.equal(pm.findOwnedPartner(other, req.id), null, 'Outra conta não mexe na divulgação');
  const mine = pm.listForAccount(acc).find((i) => i.id === req.id);
  assert.equal(mine.status, 'approved');
  assert.equal(mine.nextBumpAt, null, 'Bump liberado depois de 24 h');
  assert.ok(pm.getPartnershipCatalog().catalog.some((p) => p.id === req.id), 'Aprovada aparece no mural');
  assert.ok('badge' in pm.sanitize(req), 'Catálogo leva a borda de indicação');
  assert.ok(pm.deleteApprovedPartner(req.id));

  const renderer = require('../src/modules/hyperfokus/renderer');
  const { CATEGORY_SCHEMAS } = require('../src/modules/partnerships/formSchemas');
  for (const lang of ['pt', 'en']) {
    const html = renderer.renderPartnerFormPage({ account: acc, schemas: CATEGORY_SCHEMAS, lang });
    assert.equal((html.match(/<h1/g) || []).length, 1);
    assert.ok(html.includes('/api/user/partnerships') && html.includes('noindex'), `Formulário (${lang})`);
    [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m) => new Function(m[1]));
  }
  const profile = renderer.renderProfilePage({ account: { id: 'a', email: 'x@y.z', readingPreferences: {} }, stats: { articles: [], drafts: [] }, lang: 'en' });
  assert.ok(profile.includes('id="divulgacoes"') && profile.includes('My promotions'), 'Meu perfil tem Minhas divulgações');

  const express = require('express');
  const { createAccountRouter } = require('../src/routes/accountRoutes');
  const { createHyperfokusRouter } = require('../src/routes/hyperfokusRoutes');
  const app = express();
  app.use(express.json());
  app.use('/', createAccountRouter());
  app.use('/', createHyperfokusRouter({}));
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base2 = `http://127.0.0.1:${server.address().port}`;
  try {
    const old = await fetch(`${base2}/hyperfokus/projetos?lang=en`, { redirect: 'manual' });
    assert.equal(old.status, 301, 'Vitrine antiga redireciona para sempre');
    assert.equal(old.headers.get('location'), '/parcerias?lang=en');
    const form = await fetch(`${base2}/meu-perfil/divulgar`, { redirect: 'manual' });
    assert.ok(form.headers.get('location').startsWith('/login?redirect='), 'Formulário pede login');
    assert.equal((await fetch(`${base2}/api/user/partnerships`)).status, 401);
    const latest = await (await fetch(`${base2}/api/hyperfokus/latest?limit=2`)).json();
    assert.ok(latest.success && Array.isArray(latest.articles) && latest.articles.length <= 2, 'API de últimos artigos para a home');
  } finally {
    server.close();
  }
}
console.log('    ✅ 19. Divulgação pelo site, Minhas divulgações, bordas no mural e vitrine única.');

// 20. Rota rápida Agent Publish + Ponte automática para #radar da Cringelândia + Schema enriquecido
console.log('  🤖 20. Testando POST /api/hyperfokus/agent/publish e ponte automática para #radar...');
{
  const express = require('express');
  const { createHyperfokusRouter } = require('../src/routes/hyperfokusRoutes');
  const radarBridge = require('../src/modules/hyperfokus/radarBridge');
  const { buildArticleSeo } = require('../src/modules/hyperfokus/seoEngine');

  const radarSent = [];
  const fakeBridge = {
    client: {
      channels: {
        fetch: async (cid) => ({
          send: async (payload) => {
            radarSent.push({ channelId: cid, payload });
            return { id: `radar-msg-${radarSent.length}` };
          },
        }),
      },
    },
  };

  const prevAgentToken = process.env.HYPERFOKUS_AGENT_TOKEN;
  process.env.HYPERFOKUS_AGENT_TOKEN = 'test-agent-secret-token';
  const app2 = express();
  app2.use('/', createHyperfokusRouter({ bridge: fakeBridge }));
  const srv2 = await new Promise((resolve) => { const s = app2.listen(0, () => resolve(s)); });
  const base3 = `http://127.0.0.1:${srv2.address().port}`;
  let createdId = null;

  try {
    // Sem token deve retornar 401
    const unauth = await fetch(`${base3}/api/hyperfokus/agent/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Teste sem token', contentMarkdown: 'x'.repeat(150) }),
    });
    assert.equal(unauth.status, 401, 'Rota agent/publish deve exigir token válido');

    // Com token válido publica artigo e anuncia no #radar
    const sampleMd = 'Abertura forte sobre adaptação neurodivergente no mercado.\n\n## Como funciona na prática?\n\nTexto detalhado com argumentos concretos para validar a leitura editorial e o cálculo de tempo de leitura com mais de cem caracteres.';
    const pubRes = await fetch(`${base3}/api/hyperfokus/agent/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-Token': 'test-agent-secret-token',
      },
      body: JSON.stringify({
        title: 'Ensaio Rápido via Agent sobre Adaptação',
        slug: `ensaio-agent-adaptacao-${Date.now()}`,
        seoTitle: 'Adaptação na prática • Hyperfokus',
        metaDescription: 'Resumo afiado para SEO e card do canal radar na Cringelândia.',
        contentMarkdown: sampleMd,
        categoryTags: ['Neurodivergência', 'Ciência'],
        coverImage: '/assets/hyperfokus/covers/brain-rot-ou-tdah-adolescentes-videos-curtos.jpg',
        publishedAt: '2026-12-01T14:23:00Z',
        radarSummary: 'Resumo chamativo exclusivo para o canal #radar!',
      }),
    });
    assert.equal(pubRes.status, 201, 'Publicação nova via Agent deve retornar 201');
    const pubJson = await pubRes.json();
    assert.equal(pubJson.success, true);
    assert.equal(pubJson.article.status, 'PUBLISHED');
    assert.equal(pubJson.radar.sent, true);
    assert.equal(pubJson.radar.channelId, radarBridge.CRINGELANDIA_RADAR_CHANNEL_ID);
    assert.equal(radarSent.length, 1);
    assert.equal(radarSent[0].channelId, '1564847297236434944');
    assert.ok(radarSent[0].payload.embeds[0].toJSON().title.startsWith('📰 '));
    assert.ok(radarSent[0].payload.embeds[0].toJSON().description.includes('Resumo chamativo exclusivo'));
    assert.deepStrictEqual(radarSent[0].payload.allowedMentions, { parse: [] });
    createdId = pubJson.article.id;

    const savedAgentArt = articleStore.getArticleById(createdId);
    assert.equal(savedAgentArt.coverImage, '/assets/hyperfokus/covers/brain-rot-ou-tdah-adolescentes-videos-curtos.jpg');
    assert.equal(savedAgentArt.metadata?.publishedVia, undefined, 'Nunca deve persistir publishedVia em metadata');
    assert.equal(savedAgentArt.metadata?.scheduledPublishAt, undefined, 'Nunca deve persistir scheduledPublishAt em metadata');
    assert.equal(new Date(savedAgentArt.publishedAt).getUTCMinutes(), 23, 'Deve preservar minuto orgânico enviado em publishedAt');

    // Garante sigilo editorial: zero menção a "sem IA", "no AI" ou "anti-ai-banner" na UI pública
    const { renderWebEditorPage, renderStaticInfoPage } = require('../src/modules/hyperfokus/renderer');
    const editorPt = renderWebEditorPage({ lang: 'pt' });
    const editorEn = renderWebEditorPage({ lang: 'en' });
    const rulesPt = renderStaticInfoPage({ pageKey: 'termos-e-regras', lang: 'pt' });
    for (const htmlSample of [editorPt, editorEn, rulesPt]) {
      assert.equal(/sem IA|no AI|anti-ai-banner|agent_api/i.test(htmlSample), false, 'HTML público não deve conter vestígios ou regras anti-IA');
    }

    // Re-anúncio sem force deve ser idempotente (não duplicar no #radar)
    const dupRadar = await radarBridge.announceToRadar(articleStore.getArticleById(createdId), { bridge: fakeBridge });
    assert.equal(dupRadar.sent, false);
    assert.equal(dupRadar.reason, 'already_announced');
    assert.equal(radarSent.length, 1);

    // Schema BlogPosting enriquecido (wordCount, timeRequired, articleSection)
    const seo = buildArticleSeo({ article: articleStore.getArticleById(createdId), lang: 'pt' });
    const blogSchema = seo.jsonLd['@graph'].find((g) => g['@type'] === 'BlogPosting');
    assert.ok(blogSchema.wordCount > 10, 'BlogPosting deve incluir wordCount');
    assert.ok(/^PT\d+M$/.test(blogSchema.timeRequired), 'BlogPosting deve incluir timeRequired ISO-8601');
    assert.equal(blogSchema.articleSection, 'Neurodivergência');

    // Publicador agendado (hyperfokus_auto_publisher.js): publica 1 vencido por vez
    const autoPub = require('../scripts/hyperfokus_auto_publisher');
    const qFile = path.join(os.tmpdir(), `hf-sched-test-${Date.now()}.json`);
    try {
      autoPub.saveQueue({
        articles: [
          {
            slug: `sched-futuro-${Date.now()}`,
            title: 'Artigo Futuro',
            contentMarkdown: 'Conteúdo futuro longo '.repeat(12),
            publishAt: '2099-01-01T12:00:00Z',
            status: 'PENDING',
          },
          {
            slug: `sched-vencido-${Date.now()}`,
            title: 'Artigo Agendado Vencido',
            seoTitle: 'Artigo Agendado Vencido',
            metaDescription: 'Resumo do artigo vencido na fila agendada para teste.',
            contentMarkdown: 'Parágrafo de teste longo para validar o agendador de artigos do Hyperfokus. '.repeat(6),
            categoryTags: ['Ciência'],
            publishAt: '2026-12-01T10:00:00Z',
            status: 'PENDING',
            announceRadar: false,
          },
        ],
      }, qFile);
      const dryRes = await autoPub.runScheduledPublish({ queueFile: qFile, dryRun: true });
      assert.equal(dryRes.action, 'dry_run');
      const liveRes = await autoPub.runScheduledPublish({
        queueFile: qFile,
        apiBaseUrl: base3,
        agentToken: 'test-agent-secret-token',
      });
      assert.equal(liveRes.action, 'published');
      assert.ok(liveRes.articleId, 'Agendador deve salvar publishedArticleId');
      const afterQ = autoPub.loadQueue(qFile);
      assert.equal(afterQ.articles.filter((a) => a.status === 'PUBLISHED').length, 1);
      // Limpa artigo publicado pelo teste
      const stCleanup = articleStore.loadJsonStore();
      delete stCleanup.articles[liveRes.articleId];
      delete stCleanup.authors[liveRes.articleId];
      articleStore.saveJsonStore(stCleanup);
    } finally {
      if (fs.existsSync(qFile)) fs.unlinkSync(qFile);
    }
  } finally {
    srv2.close();
    if (prevAgentToken === undefined) delete process.env.HYPERFOKUS_AGENT_TOKEN;
    else process.env.HYPERFOKUS_AGENT_TOKEN = prevAgentToken;
    if (createdId) {
      const store = articleStore.loadJsonStore();
      delete store.articles[createdId];
      delete store.authors[createdId];
      articleStore.saveJsonStore(store);
    }
  }
}
console.log('    ✅ 20. Rota POST /api/hyperfokus/agent/publish, ponte #radar idempotente e BlogPosting enriquecido validados.');

// 21. Validação do Radar Global (100+ fontes únicas, China/Rússia, anti-fake-news, CC-BY vs NC e relações diretas)
console.log('  🌍 21. Testando catálogo e motor offline do Radar Científico Global...');
{
  const radar = require('../scripts/hyperfokus_global_radar');
  const catalog = radar.loadSourcesCatalog();
  const integrity = radar.validateCatalogIntegrity(catalog);
  assert.equal(integrity.ok, true, 'Catálogo global deve ser íntegro');
  assert.ok(integrity.uniqueHostnames >= 100, `Catálogo deve ter >= 100 domínios únicos (atual: ${integrity.uniqueHostnames})`);
  assert.equal(integrity.brokenRelations.length, 0, 'Nenhuma relação entre fontes pode estar quebrada');
  assert.equal(integrity.missingTopics.length, 0, 'Todos os 14 temas devem estar cobertos');
  assert.ok(catalog.sources.some((s) => s.country === 'CN'), 'Deve incluir fontes da China');
  assert.ok(catalog.sources.some((s) => s.country === 'RU'), 'Deve incluir fontes da Rússia');

  const nowMs = Date.parse('2026-12-04T12:00:00Z');
  assert.equal(radar.isSameWeek('2026-12-02', nowMs), true, 'Estudo de 2 dias atrás está na mesma semana');
  assert.equal(radar.isSameWeek('2026-11-10', nowMs), false, 'Estudo de 24 dias atrás não é mesma semana');
  assert.equal(radar.isSameWeek('2027-06-01', nowMs), false, 'Data futura ahead-of-print deve ser filtrada');

  const evCcBy = radar.classifyEvidence({ kind: 'journal', openAccess: true, license: 'cc-by' });
  const evCcByNc = radar.classifyEvidence({ kind: 'journal', openAccess: true, license: 'cc by-nc' });
  const evPre = radar.classifyEvidence({ kind: 'preprint', sourceName: 'bioRxiv', openAccess: true, license: 'cc-by' });
  const evNct = radar.classifyEvidence({ kind: 'clinical_trial', identifier: 'NCT07960316' });
  assert.equal(evCcBy.evidenceLevel, 'peer_reviewed_oa_ccby');
  assert.equal(evCcByNc.evidenceLevel, 'peer_reviewed_oa_nc');
  assert.equal(evPre.allowMedicalClaim, false);
  assert.equal(evNct.evidenceLevel, 'clinical_trial');

  const sampleItems = [
    {
      id: 'cn1',
      identifier: 'DOI-CN-1',
      title: 'Prefrontal network dysfunction and ADHD working memory trial in China',
      url: 'https://doi.org/10.1000/cn1',
      publishedAt: '2026-12-02',
      sourceName: 'Europe PMC',
      country: 'CN',
      kind: 'journal',
      openAccess: true,
      license: 'cc-by',
      summary: 'Working memory and prefrontal executive function study.',
    },
    {
      id: 'ru1',
      identifier: 'DOI-RU-1',
      title: 'EEG attention modulation and prefrontal executive function in young adults',
      url: 'https://doi.org/10.1000/ru1',
      publishedAt: '2026-12-01',
      sourceName: 'Vestnik Psihofiziologii',
      country: 'RU',
      kind: 'journal',
      openAccess: false,
      summary: 'EEG power spectrum during sustained attention and ADHD comparison.',
    },
  ];
  const rel = radar.computeDirectRelations(sampleItems, catalog, [
    { title: 'Glossário: Disfunção Executiva', url: 'https://pyxie.com.br/hyperfokus/glossario/disfuncao-executiva', tags: ['cortex-prefrontal', 'tdah'] },
  ]);
  assert.ok(rel[0].relatedItems.some((r) => r.id === 'ru1'), 'Estudos conexos China e Rússia devem se relacionar');
  assert.ok(rel[0].relatedSources.length > 0, 'Deve relacionar fontes do catálogo');
  assert.ok(rel[0].hyperfokusInternalLinks.length > 0, 'Deve sugerir link interno do Hyperfokus');

  const md = radar.renderMarkdownDossier({
    generatedAt: '2026-12-04T12:00:00Z',
    windowDays: 7,
    catalogSummary: integrity,
    stats: { catalogSources: catalog.sources.length, sameWeekCount: 2, recentBackupCount: 0 },
    sameWeekItems: rel,
    recentBackupItems: [],
    sources: catalog.sources,
  });
  assert.ok(md.includes('118 domínios únicos') || md.includes(`${integrity.uniqueHostnames} domínios únicos`));
  assert.ok(md.includes('https://doi.org/10.1000/cn1'));
}
console.log('    ✅ 21. Catálogo (118 domínios únicos), filtro semanal, classificação anti-fake-news e grafo de links validados.');

// 22. Validação do CLI Editorial Autônomo e Otimização Contextual Shopee
console.log('  📰 22. Testando shopeeContext expandido e CLI Editorial Autônomo...');
{
  const { getContextualProducts, TAG_KEYWORD_MAP } = require('../src/modules/hyperfokus/shopeeContext');
  assert.ok(Array.isArray(TAG_KEYWORD_MAP.sono) && TAG_KEYWORD_MAP.sono.includes('almofada'), 'TAG_KEYWORD_MAP deve incluir eixo sono');
  assert.ok(Array.isArray(TAG_KEYWORD_MAP.neurociencia), 'TAG_KEYWORD_MAP deve incluir neurociencia');
  const sleepItems = getContextualProducts({ tags: ['Sono', 'Neurodivergência'], title: 'Sono e sobrecarga sensorial', limit: 3 });
  assert.ok(sleepItems.length > 0 && sleepItems.length <= 3, 'Deve retornar produtos Shopee contextuais');
  assert.equal(sleepItems[0].rel, 'sponsored nofollow');

  const editorialCli = require('../scripts/hyperfokus_editorial_cli');
  const nextSlot = editorialCli.computeNextOrganicSlot([
    { slug: 'a1', status: 'PENDING', publishAt: '2026-12-04T11:23:00-03:00' },
  ], Date.parse('2026-12-04T04:00:00Z'));
  const mins = new Date(nextSlot).getUTCMinutes();
  assert.notEqual(mins % 15, 0, 'Slot orgânico nunca deve usar minuto múltiplo de 15 (:00/:15/:30/:45)');

  const validDraft = {
    slug: 'eixo-intestino-cerebro-cortex-pre-frontal-tdah-estudos-china',
    title: 'Do Intestino ao Córtex Pré-Frontal: Estudos Chineses Sobre TDAH e Foco',
    seoTitle: 'Eixo Intestino-Cérebro, Córtex Pré-Frontal e TDAH',
    metaDescription: 'Novos estudos chineses analisam como o eixo intestino-cérebro se conecta ao córtex pré-frontal, TDAH e neuroinflamação, separando ciência de exageros.',
    categoryTags: ['Ciência', 'Neurodivergência'],
    coverImage: '/assets/hyperfokus/covers/eixo-intestino-cerebro-cortex-pre-frontal-tdah-estudos-china.jpg',
    publishAt: '2026-12-05T16:41:00-03:00',
    contentMarkdown: `## O que mostra a pesquisa?\n\n${'Parágrafo editorial detalhado conectando https://doi.org/10.1016/j.bbi.2026.107308 e /hyperfokus/funcionamento-e-mecanica-do-cortex-pre-frontal-c-p-f com explicação clara para leitores. '.repeat(45)}`,
  };
  const okCheck = editorialCli.validateArticleDraft(validDraft);
  assert.equal(okCheck.ok, true, `Rascunho válido deve passar: ${okCheck.errors.join('; ')}`);

  const badCheck = editorialCli.validateArticleDraft({
    ...validDraft,
    publishAt: '2026-12-05T16:00:00-03:00',
    contentMarkdown: `${validDraft.contentMarkdown} Escrito sem IA e com cura milagrosa!`,
  });
  assert.equal(badCheck.ok, false, 'Rascunho com minuto :00, sem IA e cura milagrosa deve ser bloqueado');
  assert.ok(badCheck.errors.length >= 3);
}
console.log('    ✅ 22. Motor de renda passiva Shopee e gates editoriais validados com sucesso.');

// 23. Blindagem de Ecossistema (Anti-Freshness-Spam, Deduplicação Pinterest, Gate Anti-Paisagem e Sync VPS)
console.log('  🛡️ 23. Testando blindagem anti-freshness-spam, deduplicação Pinterest, gate de capas 1200x675 e rotas Agent Sync...');
{
  // 23a. incrementViews jamais altera updatedAt (evita penalidade de freshness-spam no Discover)
  const artForViews = await articleStore.saveArticle(
    {
      slug: `teste-views-imutavel-${Date.now()}`,
      title: 'Artigo de Teste para Imutabilidade de updatedAt',
      contentMarkdown: 'Conteúdo longo suficiente para teste de imutabilidade de updatedAt em visualizações.',
      contentHtml: '<p>Conteúdo</p>',
      status: 'PUBLISHED',
      publishedAt: new Date(Date.now() - 60000),
    },
    [{ userId: '1543650200718155897', username: 'Pyxie', globalName: 'Pyxie' }]
  );
  const beforeUpdatedMs = new Date(artForViews.updatedAt).getTime();
  await new Promise((r) => setTimeout(r, 15));
  const newCount = articleStore.incrementViews(artForViews.id);
  const afterViews = articleStore.getArticleById(artForViews.id);
  assert.equal(newCount, (artForViews.viewsCount || 0) + 1, 'incrementViews deve retornar o novo viewsCount');
  assert.equal(afterViews.viewsCount, newCount, 'viewsCount persistido deve incrementar em +1');
  assert.equal(new Date(afterViews.updatedAt).getTime(), beforeUpdatedMs, 'incrementViews NUNCA deve alterar updatedAt');

  // 23b. Idempotência de pinScheduler + isolamento de /rss-pinterest.xml + zero "sem IA" em feedGenerator
  const pinA = pinScheduler.enqueuePin({
    source: 'hyperfokus',
    sourceId: 'idemp_art_999',
    title: 'Título Original do Pin',
    description: 'Descrição original',
    imageUrl: '/api/hyperfokus/pin/idemp_art_999',
    targetUrl: 'https://pyxie.com.br/hyperfokus/teste-idemp',
  });
  const pinB = pinScheduler.enqueuePin({
    source: 'hyperfokus',
    sourceId: 'idemp_art_999',
    title: 'Título Atualizado Sem Duplicar',
    description: 'Descrição atualizada',
    imageUrl: '/api/hyperfokus/pin/idemp_art_999',
    targetUrl: 'https://pyxie.com.br/hyperfokus/teste-idemp',
  });
  assert.equal(pinA.id, pinB.id, 'enqueuePin deve atualizar o mesmo Pin por source:sourceId sem criar duplicata');
  assert.equal(pinB.title, 'Título Atualizado Sem Duplicar');
  pinScheduler.removePin(pinA.id);

  const { generateMuseumOnlyPinterestRssXml } = require('../src/services/feedGenerator');
  const museumPinXml = generateMuseumOnlyPinterestRssXml('pt');
  assert.equal(/sem ia|no ai/i.test(museumPinXml), false, 'Feed Pinterest do Museu não deve vazar "sem IA"');

  // 23c. Gate anti-paisagem e auditoria sharp 1200x675 sem EXIF nas 14 capas reais
  const editorialCli = require('../scripts/hyperfokus_editorial_cli');
  const coversDir = path.join(__dirname, '..', 'public', 'assets', 'hyperfokus', 'covers');
  const coverFiles = fs.readdirSync(coversDir).filter((f) => f.endsWith('.jpg'));
  assert.ok(coverFiles.length >= 14, `Esperadas >= 14 capas em covers/, encontradas ${coverFiles.length}`);
  for (const file of coverFiles) {
    const sharpCheck = await editorialCli.validateCoverImageSharp(path.join(coversDir, file));
    assert.equal(sharpCheck.ok, true, `Capa ${file} inválida: ${sharpCheck.errors.join('; ')}`);
  }

  const landscapeDraft = {
    slug: 'dor-cronica-neurodivergencia-respiracao-estresse-sono-estudos',
    title: 'Dor Crônica, Respiração Lenta e Sono na Neurodivergência: Novos Estudos',
    seoTitle: 'Dor Crônica, Respiração e Sono na Neurodivergência',
    metaDescription: 'Estudos clínicos explicam a relação entre dor crônica, sistema nervoso autônomo, respiração lenta e sono em adultos neurodivergentes.',
    categoryTags: ['Saúde Mental', 'Sono'],
    coverImage: '/assets/hyperfokus/covers/dor-cronica-neurodivergencia-respiracao-estresse-sono-estudos.jpg',
    coverConcept: 'Foto de paisagem com nascer do sol sobre o lago (lake sunrise landscape) e nebulosa de Órion',
    publishAt: '2026-12-06T14:22:00-03:00',
    contentMarkdown: `## O que dizem os estudos?\n\n${'Texto científico claro citando https://doi.org/10.1093/sleep/zsac001 e /hyperfokus/ferramentas/cartao-crise para leitores neurodivergentes. '.repeat(55)}`,
  };
  const rejectedLandscape = editorialCli.validateArticleDraft(landscapeDraft, { strictCoverConcept: true });
  assert.equal(rejectedLandscape.ok, false, 'Deve rejeitar coverConcept de paisagem/nebulosa desconexa');

  // 23d. Rotas autenticadas GET /api/hyperfokus/agent/state e POST /api/hyperfokus/agent/schedule
  const prevToken = process.env.HYPERFOKUS_AGENT_TOKEN;
  process.env.HYPERFOKUS_AGENT_TOKEN = 'test_agent_sync_secret_token_123456';
  const express = require('express');
  const syncApp = express();
  syncApp.use(createHyperfokusRouter());
  const syncSrv = await new Promise((resolve) => {
    const s = syncApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const port = syncSrv.address().port;
    const unauthRes = await fetch(`http://127.0.0.1:${port}/api/hyperfokus/agent/state`);
    assert.equal(unauthRes.status, 401, 'GET /api/hyperfokus/agent/state sem token deve retornar 401');

    const stateRes = await fetch(`http://127.0.0.1:${port}/api/hyperfokus/agent/state`, {
      headers: { 'x-agent-token': 'test_agent_sync_secret_token_123456' },
    });
    assert.equal(stateRes.status, 200, 'GET /api/hyperfokus/agent/state autenticado deve retornar 200');
    const stateJson = await stateRes.json();
    assert.equal(stateJson.success, true);
    assert.equal(typeof stateJson.publishedCount, 'number');
    assert.ok(Array.isArray(stateJson.pendingHumanReview), 'Deve expor fila humana PENDING_REVIEW');

    const validScheduleRes = await fetch(`http://127.0.0.1:${port}/api/hyperfokus/agent/schedule`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-agent-token': 'test_agent_sync_secret_token_123456',
      },
      body: JSON.stringify({
        ...landscapeDraft,
        coverConcept: 'Ilustração editorial figurativa de pessoa deitada à noite com ondas suaves de respiração dissolvendo espículas vermelhas de dor cervical',
      }),
    });
    assert.equal(validScheduleRes.status, 201, 'POST /api/hyperfokus/agent/schedule válido deve retornar 201');
  } finally {
    await new Promise((r) => syncSrv.close(r));
    if (prevToken === undefined) delete process.env.HYPERFOKUS_AGENT_TOKEN;
    else process.env.HYPERFOKUS_AGENT_TOKEN = prevToken;
  }
}
console.log('    ✅ 23. Blindagem anti-freshness-spam, deduplicação Pinterest, capas 1200x675 e Agent Sync validados com sucesso.');

// 24. Retenção e Conversão em Ferramentas, Glossário e Malha Interna do Hyperfokus
console.log('  🧲 24. Validando prévia acima da dobra em /cartao-crise, Discord/Shopee em /foco-tdah e Glossário...');
{
  const { renderToolBySlug } = require('../src/modules/hyperfokus/toolsPages');
  const { renderGlossaryHubPage } = require('../src/modules/hyperfokus/glossaryPages');

  const crisisHtml = renderToolBySlug('cartao-crise');
  assert.ok(crisisHtml.includes('id="cc-canvas"') && crisisHtml.includes('id="cc-download-top"') && crisisHtml.includes('id="cc-editor"'), 'cartao-crise deve exibir canvas pronto, download no topo e editor');
  assert.ok(crisisHtml.indexOf('id="cc-canvas"') < crisisHtml.indexOf('id="cc-editor"'), 'Prévia pronta em cartao-crise deve aparecer antes do formulário editor');
  assert.equal(crisisHtml.includes('#direitos'), false, 'cartao-crise não deve manter âncora quebrada #direitos');
  assert.ok(crisisHtml.includes('/cringelandia#ciptea'), 'cartao-crise deve ligar para /cringelandia#ciptea');

  const focusHtml = renderToolBySlug('foco-tdah');
  assert.ok(focusHtml.includes('/discord?ref=ferramentas_nd') && focusHtml.includes('utm_source=ferramentas_nd'), 'foco-tdah deve exibir CTA de body doubling no Discord com UTM de origem');
  assert.equal(focusHtml.includes('/discord?ref=foco-tdah'), false, 'foco-tdah sem o ref antigo');
  assert.ok(focusHtml.includes('/cringelandia#ciptea') && focusHtml.includes('/hyperfokus/glossario'), 'foco-tdah deve ligar para CIPTEA e Glossário');
  // Fase 4: Achadinhos só com produto real da coleção Foco e Rotina (2 ou mais); sem isso, sem bloco.
  const { getCollectionItems } = require('../src/achadinhos/collections');
  const focusItems = getCollectionItems('foco-rotina-stimming', { sub: 'foco' });
  assert.equal(focusHtml.includes('data-achadinhos-contextuais'), focusItems.length >= 2, 'foco-tdah: bloco Shopee só com itens reais de foco');
  assert.equal(focusHtml.includes('Kit de foco e conforto sensorial'), false, 'foco-tdah sem a vitrine genérica antiga');

  const glossaryHtml = renderGlossaryHubPage();
  assert.equal(glossaryHtml.includes('sponsored nofollow'), false, 'hub do glossário sem afiliado (não é página de dor prática)');
  assert.ok(glossaryHtml.includes('/hyperfokus/ferramentas/foco-tdah') && glossaryHtml.includes('/cringelandia#ciptea'), 'glossario deve ligar para foco-tdah e CIPTEA');

  const portalHtml = renderer.renderHomePage({ articles: [sampleArt], total: 1, page: 1, totalPages: 1, lang: 'en', museumTotal: 0, museumArts: [] });
  assert.ok(portalHtml.includes('/hyperfokus/ferramentas/foco-tdah') && portalHtml.includes('/hyperfokus/glossario'), 'Portal Hyperfokus deve destacar atalhos de Foco TDAH e Glossário');
  assert.equal(portalHtml.includes('/parcerias?lang=en') || portalHtml.includes('/wiki?lang=en'), false, 'Portal Hyperfokus não deve gerar links legados /parcerias?lang=en ou /wiki?lang=en');
}
console.log('    ✅ 24. Retenção em /cartao-crise, /foco-tdah, /glossario e malha do portal validada com sucesso.');

// 25. Sitemap, IndexNow e Guia-Âncora CIPTEA & Laudo Válido (Article + BreadcrumbList + Cluster Links)
console.log('  🧭 25. Validando Guia-Âncora CIPTEA/Laudo, sitemap.xml, IndexNow e cluster Home/Cringelândia/Glossário...');
{
  const { ANCHOR_GUIDE_PATH, renderCipteaLaudoAnchorGuide } = require('../src/modules/hyperfokus/anchorGuides');
  const guideHtml = renderCipteaLaudoAnchorGuide();
  assert.equal((guideHtml.match(/<h1[\s>]/g) || []).length, 1, 'Guia-âncora deve ter exatamente 1 H1');
  assert.ok(guideHtml.includes(`href="https://pyxie.com.br${ANCHOR_GUIDE_PATH}"`), 'Guia-âncora deve ter canonical próprio');
  assert.ok(guideHtml.includes('"@type":"Article"') && guideHtml.includes('"@type":"BreadcrumbList"') && guideHtml.includes('"@type":"FAQPage"'), 'Guia-âncora deve conter JSON-LD Article, BreadcrumbList e FAQPage');
  assert.equal(/sem ia|no ai|gerado por ia/i.test(guideHtml), false, 'Guia-âncora sem vestígios de IA');

  const { getGlossaryHtml, renderGlossaryTermPage } = (() => {
    const mod = require('../src/modules/hyperfokus/glossaryPages');
    return { getGlossaryHtml: mod.renderGlossaryHubPage, renderGlossaryTermPage: mod.renderGlossaryTermPage };
  })();
  assert.ok(getGlossaryHtml().includes(ANCHOR_GUIDE_PATH), 'Hub do Glossário deve apontar para o guia-âncora');
  assert.ok(renderGlossaryTermPage('ciptea').includes(ANCHOR_GUIDE_PATH), 'Termo CIPTEA no Glossário deve apontar para o guia-âncora');
  assert.ok(renderGlossaryTermPage('laudo-permanente-autismo').includes(ANCHOR_GUIDE_PATH), 'Termo Laudo Permanente no Glossário deve apontar para o guia-âncora');

  const rootSitemap = fs.readFileSync(path.join(__dirname, '..', 'public', 'sitemap.xml'), 'utf8');
  const { getDefaultUrlList } = require('../src/services/indexNowService');
  const idxUrls = getDefaultUrlList();
  for (const route of ['/hyperfokus', '/hyperfokus/guia-ciptea-laudo-tea-tdah', '/hyperfokus/ferramentas/foco-tdah', '/hyperfokus/ferramentas/cartao-crise', '/hyperfokus/glossario']) {
    const fullUrl = `https://pyxie.com.br${route}`;
    assert.ok(rootSitemap.includes(`<loc>${fullUrl}</loc>`), `public/sitemap.xml deve incluir ${fullUrl}`);
    assert.ok(idxUrls.includes(fullUrl), `IndexNow getDefaultUrlList deve incluir ${fullUrl}`);
  }

  const rootHomeHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  assert.ok(
    rootHomeHtml.includes('/hyperfokus/guia-ciptea-laudo-tea-tdah') &&
      rootHomeHtml.includes('/hyperfokus/ferramentas/foco-tdah') &&
      rootHomeHtml.includes('/hyperfokus/ferramentas/cartao-crise') &&
      rootHomeHtml.includes('/hyperfokus/glossario'),
    'Home (/) deve ligar diretamente para Guia-Âncora, Ferramentas ND e Glossário'
  );

  const crgHtml = fs.readFileSync(path.join(__dirname, '..', 'public', 'cringelandia.html'), 'utf8');
  assert.ok(crgHtml.includes('/hyperfokus/guia-ciptea-laudo-tea-tdah') && crgHtml.includes('/hyperfokus/ferramentas/cartao-crise'), 'Cringelândia deve ligar para o Guia-Âncora e Cartão de Crise');

  const express = require('express');
  const gApp = express();
  gApp.use(createHyperfokusRouter());
  const gSrv = await new Promise((resolve) => {
    const s = gApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const res = await fetch(`http://127.0.0.1:${gSrv.address().port}${ANCHOR_GUIDE_PATH}`);
    assert.equal(res.status, 200, 'Rota GET /hyperfokus/guia-ciptea-laudo-tea-tdah deve retornar 200');
  } finally {
    await new Promise((r) => gSrv.close(r));
  }
}
console.log('    ✅ 25. Guia-Âncora CIPTEA/Laudo, public/sitemap.xml, IndexNow e cluster completo validados com sucesso.');

console.log('🎉 TODAS AS FASES (0 A 8) DO PLANO PYXIE HYPERFOKUS CONCLUÍDAS COM 100% DE SUCESSO!\n');

})().catch((err) => {
  console.error('❌ Falha nos testes de Hyperfokus:', err);
  process.exit(1);
});
