const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const sharp = require('sharp');

console.log('🛍️ Iniciando suíte de testes: Achadinhos da Pyxie (/achadinhos)...');

const tmpBase =
  process.platform === 'win32' && fs.existsSync('E:\\')
    ? 'E:\\tmp-pyxie-tests'
    : os.tmpdir();
fs.mkdirSync(tmpBase, { recursive: true });
const tempRoot = fs.mkdtempSync(path.join(tmpBase, 'pyxie-achadinhos-'));
const tempDataDir = path.join(tempRoot, 'data-achadinhos');
const tempMediaDir = path.join(tempRoot, 'media-achadinhos');

const prevEnv = {
  ACHADINHOS_DATA_DIR: process.env.ACHADINHOS_DATA_DIR,
  ACHADINHOS_MEDIA_DIR: process.env.ACHADINHOS_MEDIA_DIR,
  ACHADINHOS_WEBHOOK_SECRET: process.env.ACHADINHOS_WEBHOOK_SECRET,
  SHOPEE_AFFILIATE_TAG_PATTERN: process.env.SHOPEE_AFFILIATE_TAG_PATTERN,
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL,
  INDEXNOW_KEY: process.env.INDEXNOW_KEY,
};

process.env.ACHADINHOS_DATA_DIR = tempDataDir;
process.env.ACHADINHOS_MEDIA_DIR = tempMediaDir;
process.env.ACHADINHOS_WEBHOOK_SECRET = 'test-secret-achadinhos-999';
process.env.SHOPEE_AFFILIATE_TAG_PATTERN = 's\\.shopee\\.com\\.br|shope\\.ee';
process.env.PUBLIC_BASE_URL = 'https://pyxie.com.br';
process.env.INDEXNOW_KEY = '';

const db = require('../src/achadinhos/database');
const seasonalCalendar = require('../src/achadinhos/seasonalCalendar');
const validator = require('../src/achadinhos/validator');
const linkSentinel = require('../src/achadinhos/linkSentinel');
const pushService = require('../src/achadinhos/pushService');
const maintenance = require('../src/achadinhos/maintenance');
const { createAchadinhosRouter } = require('../src/achadinhos/routes');

const LONG_ANALYSIS = `
No cenário atual, testamos este mini umidificador ultrassônico portátil durante vários dias em mesa de trabalho e quarto fechado.
Vale ressaltar que o reservatório de 300 ml entrega névoa contínua por cerca de 5 horas no modo direto ou até 9 horas no modo intermitente com boa estabilidade.

## Construção e ruído real na mesa

A carcaça em ABS fosco tem encaixe firme na tampa superior com vedação em silicone que evita vazamentos caso o aparelho incline levemente perto do teclado. O nível de ruído fica abaixo de 30 dB, praticamente imperceptível em chamadas de voz ou leitura focada.

## Consumo USB-C e manutenção do filtro

Como funciona conectado via cabo USB 5V de 500 mA, pode ser ligado direto no notebook ou carregador comum sem esquentar a porta. Basta trocar o bastão de algodão a cada dois meses de uso intenso com água filtrada para manter a vazão limpa.
`.trim();

function makeValidPayload(overrides = {}) {
  const base = {
    action: 'publish',
    replacesBrokenSlug: null,
    product: {
      name: 'Mini Umidificador Ultrassônico USB 300ml Portátil',
      brand: 'KawaiiMist',
      category: 'Casa & Setup',
      tags: ['umidificador', 'setup', 'escritorio'],
      currentPrice: 39.9,
      originalPrice: 69.9,
      discountPercent: 43,
      isPromo: true,
      affiliateUrl: 'https://s.shopee.com.br/ExemploUmidificador123',
      imageUrl: 'https://cf.shopee.com.br/file/mock-umidificador.jpg',
      seasonalEvent: 'Ofertas do Dia & Micro-Impulso',
    },
    comparison: [
      {
        name: 'Umidificador 220ml Básico',
        price: 29.9,
        highlight: 'Mais compacto para bolsa',
        drawback: 'Reservatório acaba em 3h',
        affiliateUrl: 'https://shope.ee/AlternativaBasica220',
      },
    ],
    seo: {
      editorialTitleH1: 'Mini Umidificador USB 300ml Vale a Pena? Análise Real',
      seoTitle: 'Mini Umidificador USB 300ml: Análise, Prós e Preço',
      slug: 'mini-umidificador-usb-300ml-analise',
      metaDescription: 'Veja se o Mini Umidificador USB 300ml vale a pena: testes de névoa, ruído, prós, contras e link verificado na Shopee.',
      primaryKeyword: 'mini umidificador usb shopee',
      lsiKeywords: ['umidificador portatil', 'umidificador mesa'],
    },
    content: {
      hookIntro: 'Testamos o Mini Umidificador USB 300ml mais comentado da Shopee para ver se ele realmente hidrata o ar perto do PC sem molhar a mesa.',
      technicalAnalysisMarkdown: LONG_ANALYSIS,
      pros: ['Extremamente silencioso abaixo de 30 dB', 'Alimentação USB 5V econômica com desligamento automático'],
      cons: ['Não acompanha fonte de tomada, apenas cabo USB', 'Exige troca periódica do filtro de algodão'],
      whoShouldBuy: 'Quem passa horas no ar-condicionado ou quer mais conforto no setup de estudos.',
      whoShouldSkip: 'Quem precisa umidificar uma sala ampla acima de 20 metros quadrados.',
      faq: [
        { question: 'Pode usar essência de óleo essencial nesse umidificador?', answer: 'Não é recomendado usar óleos puros pois entopem o filtro de algodão.' },
        { question: 'Ele desliga sozinho quando a água acaba?', answer: 'Sim, conta com corte automático após esgotar o ciclo.' },
      ],
      verdict: 'Excelente custo-benefício para mesa e criado-mudo abaixo de R$ 45.',
    },
    relatedVideo: null,
  };

  return {
    ...base,
    ...overrides,
    product: { ...base.product, ...(overrides.product || {}) },
    seo: { ...base.seo, ...(overrides.seo || {}) },
    content: { ...base.content, ...(overrides.content || {}) },
  };
}

let server = null;

(async () => {
  try {
    const sampleImg = await sharp({
      create: { width: 640, height: 640, channels: 3, background: { r: 139, g: 92, b: 246 } },
    })
      .jpeg()
      .toBuffer();

    const oembedStub = async (url) => {
      if (String(url).includes('MATCH123')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            title: 'Review Mini Umidificador Ultrassônico USB 300ml da Shopee',
            author_name: 'Canal Setup Lab',
          }),
        };
      }
      if (String(url).includes('MISMATCH999')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            title: 'Receita Fácil de Bolo de Cenoura com Chocolate',
            author_name: 'Canal Culinária',
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    const app = express();
    app.use(express.json());
    app.use(
      '/',
      createAchadinhosRouter({
        publicDir: path.join(__dirname, '..', 'public'),
        oembedFetch: oembedStub,
        imageFetch: async (url) => (String(url).includes('broken-img') ? null : sampleImg),
        extractShopeeMeta: async (affUrl) =>
          String(affUrl).includes('RecoverShopeeImg')
            ? { image: 'https://down-br.img.susercontent.com/file/recovered-from-shopee.jpg' }
            : null,
      })
    );

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    // 1. Autenticação 401 e rejeição 422 sem link Shopee válido
    const unauthStatus = await fetch(`${baseUrl}/api/achadinhos/status`);
    assert.equal(unauthStatus.status, 401, 'Status sem secret deve retornar 401');

    const unauthWebhook = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-achadinhos-secret': 'wrong' },
      body: JSON.stringify(makeValidPayload()),
    });
    assert.equal(unauthWebhook.status, 401, 'Webhook com secret inválido deve retornar 401');

    const badLinkRes = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET,
      },
      body: JSON.stringify(
        makeValidPayload({
          product: { affiliateUrl: 'https://exemplo-externo.com/produto' },
        })
      ),
    });
    assert.equal(badLinkRes.status, 422, 'Webhook sem link Shopee válido deve retornar 422');
    const badLinkJson = await badLinkRes.json();
    assert.ok(Array.isArray(badLinkJson.errors) && badLinkJson.errors.length >= 1, 'HTTP 422 deve detalhar erros');
    console.log('  ✅ 1. Autenticação 401 e rejeição 422 para link Shopee inválido.');

    // 1b. Feed Pinterest mesmo com 0 posts retorna Pin oficial do portal em JPEG 1000x1500
    const emptyPinsRes = await fetch(`${baseUrl}/rss/achadinhos-pins.xml`);
    assert.equal(emptyPinsRes.status, 200);
    const emptyPinsXml = await emptyPinsRes.text();
    assert.ok(emptyPinsXml.includes('<item>'), 'Feed Pinterest sempre tem ao menos 1 item para cadastro');
    assert.ok(emptyPinsXml.includes('achadinhos-portal-pin.jpg'), 'Feed vazio usa Pin oficial do portal');
    assert.ok(emptyPinsXml.includes('type="image/jpeg"'), 'Enclosure/media em image/jpeg para Pinterest');
    assert.ok(!emptyPinsXml.includes('length="0"'), 'Enclosure nunca usa length="0"');
    const portalPinImgRes = await fetch(`${baseUrl}/media/achadinhos/achadinhos-portal-pin.jpg`);
    assert.equal(portalPinImgRes.status, 200);
    const portalPinMeta = await sharp(Buffer.from(await portalPinImgRes.arrayBuffer())).metadata();
    assert.equal(portalPinMeta.format, 'jpeg');
    assert.equal(portalPinMeta.width, 1000);
    assert.equal(portalPinMeta.height, 1500);

    // 2. Publicação completa, Anti-AI Slop, micro_impulse <= R$ 20 e 301 em replacesBrokenSlug
    const pub1 = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET,
      },
      body: JSON.stringify(
        makeValidPayload({
          relatedVideo: {
            url: 'https://www.youtube.com/watch?v=MATCH123xyz',
            platform: 'youtube',
            creatorName: 'Canal Setup Lab',
            reasonMatchesProduct: 'Mesmo mini umidificador 300ml',
          },
        })
      ),
    });
    assert.equal(pub1.status, 200);
    const pub1Json = await pub1.json();
    assert.equal(pub1Json.status, 'published');
    assert.equal(pub1Json.videoAccepted, true, 'oEmbed válido deve ser aceito');
    assert.equal(pub1Json.activeCount, 1);
    assert.equal(pub1Json.microImpulseCount, 0);

    const saved1 = db.getPostBySlug('mini-umidificador-usb-300ml-analise');
    assert.ok(saved1, 'Post salvo no SQLite');
    assert.ok(!/no cenário atual|vale ressaltar/i.test(saved1.technicalAnalysisMarkdown), 'Clichês removidos deterministicamente');
    const coverFile = path.join(tempMediaDir, 'mini-umidificador-usb-300ml-analise-cover.webp');
    assert.ok(fs.existsSync(coverFile), 'Capa .webp local gerada');
    const coverMeta = await sharp(coverFile).metadata();
    assert.ok(coverMeta.width >= 1200, `Largura Discover >= 1200px (atual: ${coverMeta.width})`);

    const pub2 = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET,
      },
      body: JSON.stringify(
        makeValidPayload({
          replacesBrokenSlug: 'cabo-antigo-quebrado',
          product: {
            name: 'Organizador de Cabos Magnético Kawaii',
            brand: 'DeskNeat',
            category: 'Casa & Setup',
            currentPrice: 17.9,
            originalPrice: 29.9,
            discountPercent: 40,
            affiliateUrl: 'https://s.shopee.com.br/OrganizadorCabos17',
          },
          comparison: [],
          seo: {
            editorialTitleH1: 'Organizador de Cabos Magnético por R$ 17,90: Vale a Pena?',
            seoTitle: 'Organizador de Cabos Magnético Shopee: Análise e Preço',
            slug: 'organizador-cabos-magnetico-kawaii',
            metaDescription: 'Organizador magnético por menos de R$ 20 na Shopee: pontos fortes, limitações reais e link verificado.',
          },
          relatedVideo: {
            url: 'https://www.youtube.com/watch?v=MISMATCH999',
            platform: 'youtube',
            creatorName: 'Outro Canal',
          },
        })
      ),
    });
    assert.equal(pub2.status, 200);
    const pub2Json = await pub2.json();
    assert.equal(pub2Json.videoAccepted, false, 'Vídeo sem interseção de tokens deve ser descartado silenciosamente');
    assert.equal(pub2Json.activeCount, 2);
    assert.equal(pub2Json.microImpulseCount, 1, 'Produto <= R$ 20 classificado como micro_impulse');

    const redirRes = await fetch(`${baseUrl}/achadinhos/cabo-antigo-quebrado`, { redirect: 'manual' });
    assert.equal(redirRes.status, 301, 'replacesBrokenSlug deve gerar 301 permanente');
    assert.equal(redirRes.headers.get('location'), '/achadinhos/organizador-cabos-magnetico-kawaii');
    console.log('  ✅ 2. Publicação completa, capa >= 1200px, tier micro_impulse e 301 em replacesBrokenSlug.');

    // 3. Verificação SSR + oEmbed YouTube nocookie + bloqueio de vídeo errado
    const html1Res = await fetch(`${baseUrl}/achadinhos/mini-umidificador-usb-300ml-analise`);
    assert.equal(html1Res.status, 200);
    const html1 = await html1Res.text();
    assert.ok(html1.includes('max-image-preview:large'), 'Meta Discover max-image-preview:large');
    assert.ok(html1.includes('<title>Mini Umidificador USB 300ml: Análise, Prós e Preço | Achadinhos da Pyxie</title>'));
    assert.ok(html1.includes('<h1 class="ach-h1">Mini Umidificador USB 300ml Vale a Pena? Análise Real</h1>'));
    assert.ok(html1.includes('youtube-nocookie.com/embed/MATCH123xyz'), 'Embed YouTube nocookie presente');
    assert.ok(html1.includes('Canal Setup Lab'), 'Crédito ao criador exibido');
    assert.ok(html1.includes('"@type":"Product"') && html1.includes('"@type":"FAQPage"'), 'JSON-LD Product e FAQPage presentes');
    assert.ok(html1.includes('"positiveNotes"') && html1.includes('"negativeNotes"'), 'Schema Review oficial com positiveNotes/negativeNotes');
    assert.ok(html1.includes('"reviewRating"') && html1.includes('Nota da Pyxie:'), 'Nota editorial visivel e reviewRating no schema (estrela no Google)');
    assert.ok(/<meta name="description" content="[^"]*R\$ \d/.test(html1), 'Meta description com gancho de preco do portal');

    // Auditoria 25/12: acento no gancho, desconto >60% omitido (nunca % falso),
    // preco entra mesmo com outro numero na meta, nota diferencia por sinais reais.
    const { editorialScore, enrichDescription } = require('../src/achadinhos/ssrRenderer');
    const hookInflado = enrichDescription(
      { currentPrice: 29.89, discountPercent: 73 },
      'A garrafa é boa e segura o gelo mesmo? Confira nossa avaliação sincera de vedação, prós, contras e link verificado na Shopee.'
    );
    assert.ok(hookInflado.includes('prós, contras e veredito'), 'Gancho da meta com acento');
    assert.ok(!hookInflado.includes('-73%') && hookInflado.includes('R$ 29,89'), 'Desconto >60% omitido, preco mantido');
    const hookOk = enrichDescription(
      { currentPrice: 56.98, discountPercent: 48 },
      'Quer saber se os fones são bons? Testamos som, bateria e conforto na Shopee.'
    );
    assert.ok(hookOk.includes('(-48%)'), 'Desconto ate 60% continua no gancho');
    const hookComNumero = enrichDescription(
      { currentPrice: 10.99, discountPercent: 30 },
      'Capa impermeável com 40 mil+ vendidos e nota alta. Veja vedação, cor sortida e entrega rápida.'
    );
    assert.ok(hookComNumero.includes('R$ 10,99'), 'Preco entra mesmo com outro numero na meta');
    assert.ok(hookComNumero.length <= 165 && hookInflado.length <= 165, 'Meta enriquecida respeita teto de 165');
    const notaFraca = editorialScore({ pros: ['a', 'b'], cons: ['x', 'y', 'z'], discountPercent: 0 });
    const notaForte = editorialScore({ pros: ['a', 'b', 'c', 'd'], cons: ['x'], discountPercent: 50 });
    assert.ok(notaForte > notaFraca, 'Nota editorial diferencia balanco e custo-beneficio reais');
    assert.ok(html1.includes('rel="sponsored nofollow noopener"'), 'Links de afiliado com rel=sponsored nofollow');
    assert.ok(html1.includes('data-achadinho="1"') && html1.includes('data-origem="review"') && html1.includes('/js/achadinhos-track.js'), 'Clique de saída com evento GA4 click_achadinho_shopee');

    // Coleções temáticas: rotas PT/EN, ?lang= vira 301, slug desconhecido é 404.
    const colPt = await fetch(`${baseUrl}/achadinhos/colecao/alivio-sensorial`);
    assert.equal(colPt.status, 200, 'coleção PT responde');
    assert.ok((await colPt.text()).includes('Alívio Sensorial'));
    const colEn = await fetch(`${baseUrl}/en/achadinhos/collections/sensory-relief`);
    assert.equal(colEn.status, 200, 'coleção EN responde');
    assert.ok((await colEn.text()).includes('<html lang="en">'));
    const colLang = await fetch(`${baseUrl}/achadinhos/colecao/alivio-sensorial?lang=en`, { redirect: 'manual' });
    assert.equal(colLang.status, 301);
    assert.equal(colLang.headers.get('location'), '/en/achadinhos/collections/sensory-relief');
    assert.equal((await fetch(`${baseUrl}/achadinhos/colecao/nao-existe`)).status, 404);
    assert.ok(!/curadoria automatizada/i.test(html1), 'Zero menção a curadoria automatizada/IA');
    assert.ok(html1.includes('Compartilhar') && html1.includes('Copiar link') && html1.includes('WhatsApp'), 'Botões de compartilhamento visíveis');
    assert.ok(html1.includes('Esquentar +1') && html1.includes('ach-float-close'), 'Termômetro Pelando e barra flutuante compacta presentes');

    const vitrineRes = await fetch(`${baseUrl}/achadinhos`);
    assert.equal(vitrineRes.status, 200);
    const vitrineHtml = await vitrineRes.text();
    assert.ok(!/curadoria automatizada/i.test(vitrineHtml), 'Vitrine sem menção a automação/IA');
    assert.ok(vitrineHtml.includes('/achadinhos/colecao/alivio-sensorial') && vitrineHtml.includes('/achadinhos/colecao/tarot-bem-estar'), 'Vitrine liga as coleções temáticas');
    assert.ok(vitrineHtml.includes('data-origem="vitrine"'), 'Card da vitrine com rastreio GA4');
    assert.ok(vitrineHtml.includes('ach-seasonal-carousel') && vitrineHtml.includes('ach-trust-strip'), 'Vitrine com carrossel sazonal e faixa de confiança');
    assert.ok(!vitrineHtml.includes('<select'), 'Zero <select> nativo feio no bloco de alertas/RSS');
    assert.ok(vitrineHtml.includes('role="radiogroup"') && vitrineHtml.includes('ach-rss-pill'), 'Segmented pill toggle + Feed RSS estilizados');
    assert.ok(vitrineHtml.includes('-thumb.webp?v=') && vitrineHtml.includes('loading="eager"'), 'Imagens versionadas (?v=) e primeiras capas com loading eager');
    assert.ok(
      vitrineHtml.includes('is-icon-only') &&
        vitrineHtml.includes('ach-btn-lbl') &&
        vitrineHtml.includes('.ach-social-bar') &&
        vitrineHtml.includes('flex-wrap: wrap'),
      'Botões compactos nos cards sem estourar o limite interno'
    );

    const html2Res = await fetch(`${baseUrl}/achadinhos/organizador-cabos-magnetico-kawaii`);
    const html2 = await html2Res.text();
    assert.ok(!html2.includes('<iframe'), 'Post com vídeo descartado não renderiza iframe');
    console.log('  ✅ 3. SSR completo, E-E-A-T, compartilhamento, carrossel sazonal e zero IA validados.');

    // 4. RSS Público, Pinterest RSS (2:3 JPEG + #afiliado + link canônico), Sitemap & Robots
    assert.ok(db.listPins(5).length >= 1, 'Primeiro webhook já deve gerar o 1º Pin imediatamente');
    const dripRes = await maintenance.runPinterestPinDripJob({
      force: true,
      fetchBufferImpl: async () => sampleImg,
    });
    assert.equal(dripRes.skipped, false, 'Gotejamento de 1 Pin gerado');
    assert.ok(dripRes.pin.imagePath.endsWith('.jpg'), 'Pin gerado em JPEG');
    const pinMeta = await sharp(path.join(tempMediaDir, path.basename(dripRes.pin.imagePath))).metadata();
    assert.equal(pinMeta.format, 'jpeg');
    assert.equal(pinMeta.width, 1000);
    assert.equal(pinMeta.height, 1500, 'Pin vertical 2:3 (1000x1500)');

    const rssRes = await fetch(`${baseUrl}/achadinhos/rss.xml`);
    assert.equal(rssRes.status, 200);
    const rssXml = await rssRes.text();
    assert.ok(rssXml.includes('<rss version="2.0"') && rssXml.includes('<item>'), 'RSS público válido');

    const pinsRes = await fetch(`${baseUrl}/rss/achadinhos-pins.xml`);
    assert.equal(pinsRes.status, 200);
    const pinsXml = await pinsRes.text();
    assert.ok(pinsXml.includes('xmlns:media="http://search.yahoo.com/mrss/"'));
    assert.ok(pinsXml.includes('xmlns:content="http://purl.org/rss/1.0/modules/content/"'));
    assert.ok(pinsXml.includes('<media:content') && pinsXml.includes('type="image/jpeg"'));
    assert.ok(pinsXml.includes('<media:title>') && pinsXml.includes('<dc:creator>'));
    assert.ok(pinsXml.includes('<content:encoded>') && pinsXml.includes('<img src='));
    assert.ok(pinsXml.includes('<image>'));
    assert.ok(!pinsXml.includes('length="0"'), 'Length real em bytes no enclosure');
    assert.ok(pinsXml.includes('<link>https://pyxie.com.br/achadinhos/'), 'Link do pin aponta para o review do site');
    assert.ok(!pinsXml.includes('<link>https://s.shopee.com.br'), 'Link do pin nunca aponta cru para Shopee');
    assert.ok(pinsXml.includes('#afiliado'), 'Descrição inclui #afiliado');

    const pinsAliasRes = await fetch(`${baseUrl}/achadinhos/rss-pinterest.xml`);
    assert.equal(pinsAliasRes.status, 200);
    const pinsAliasXml = await pinsAliasRes.text();
    assert.ok(pinsAliasXml.includes('<item>') && pinsAliasXml.includes('/achadinhos/rss-pinterest.xml'));

    const smRes = await fetch(`${baseUrl}/sitemap-achadinhos.xml`);
    assert.equal(smRes.status, 200);
    const smXml = await smRes.text();
    assert.ok(smXml.includes('<urlset') && smXml.includes('https://pyxie.com.br/achadinhos/mini-umidificador-usb-300ml-analise'));
    assert.ok(smXml.includes('https://pyxie.com.br/achadinhos/categoria/casa-setup'));

    const robotsTxt = fs.readFileSync(path.join(__dirname, '..', 'public', 'robots.txt'), 'utf8');
    assert.ok(robotsTxt.includes('Sitemap: https://pyxie.com.br/sitemap-achadinhos.xml'), 'robots.txt referencia sitemap-achadinhos.xml');
    console.log('  ✅ 4. Feeds RSS (público + Pinterest 2:3), Sitemap e robots.txt validados.');

    // 5. Proteção do Sentinela contra falso positivo em 403/429 vs 404 consecutivo
    const c403 = await linkSentinel.checkSingleProduct(saved1, {
      fetchImpl: async () => ({ status: 403, text: async () => 'Forbidden' }),
    });
    assert.equal(c403.outcome, 'inconclusive');
    assert.equal(c403.status, 'active', 'HTTP 403 nunca desativa produto');

    const c429 = await linkSentinel.checkSingleProduct(saved1, {
      fetchImpl: async () => ({ status: 429, text: async () => 'Too Many Requests' }),
    });
    assert.equal(c429.outcome, 'inconclusive');
    assert.equal(c429.status, 'active', 'HTTP 429 nunca desativa produto');

    const b1 = await linkSentinel.checkSingleProduct(saved1, {
      fetchImpl: async () => ({ status: 404, text: async () => 'Not Found' }),
    });
    assert.equal(b1.status, 'active', '1ª checagem 404 ainda não desativa');
    const b2 = await linkSentinel.checkSingleProduct(saved1, {
      fetchImpl: async () => ({ status: 404, text: async () => 'Not Found' }),
    });
    assert.equal(b2.status, 'broken', '2 checagens 404 seguidas marcam broken');
    console.log('  ✅ 5. Sentinela protegido contra falso positivo 403/429 e preciso em 404 duplo.');

    // 6. Clique em /go/achado/:id + lowCtrArticles + brokenProducts + Sazonal + Push + Widget
    const post2 = db.getPostBySlug('organizador-cabos-magnetico-kawaii');
    const goRes = await fetch(`${baseUrl}/go/achado/${post2.id}?post=${post2.slug}`, { redirect: 'manual' });
    assert.equal(goRes.status, 302);
    assert.equal(goRes.headers.get('location'), 'https://s.shopee.com.br/OrganizadorCabos17');

    // Simular artigo >72h com >= 30 views e CTR < 1.5%
    const rawDb = db.getDb();
    const oldDate = new Date(Date.now() - 80 * 3600 * 1000).toISOString();
    rawDb.prepare('UPDATE posts SET published_at = ?, views_count = 100, clicks_count = 1 WHERE id = ?').run(oldDate, post2.id);

    const statusRes = await fetch(`${baseUrl}/api/achadinhos/status`, {
      headers: { 'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET },
    });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.brokenProducts.length, 1);
    assert.equal(statusJson.brokenProducts[0].slug, 'mini-umidificador-usb-300ml-analise');
    assert.ok(statusJson.lowCtrArticles.some((a) => a.slug === 'organizador-cabos-magnetico-kawaii' && a.ctrPercent < 1.5));

    // Calendário Sazonal determinístico
    assert.equal(seasonalCalendar.getCurrentSeasonalEvent(new Date('2026-09-07T15:00:00Z')).slug, 'shopee-9-9');
    assert.equal(seasonalCalendar.getCurrentSeasonalEvent(new Date('2026-11-20T15:00:00Z')).slug, 'black-friday');
    assert.equal(seasonalCalendar.getCurrentSeasonalEvent(new Date('2026-12-10T15:00:00Z')).slug, 'natal');
    assert.equal(seasonalCalendar.getCurrentSeasonalEvent(new Date('2026-04-20T15:00:00Z')).slug, 'ofertas-do-dia');

    // Web Push VAPID + Widget
    const keyRes = await fetch(`${baseUrl}/api/achadinhos/push-public-key`);
    const keyJson = await keyRes.json();
    assert.ok(typeof keyJson.publicKey === 'string' && keyJson.publicKey.length > 20);
    await fetch(`${baseUrl}/api/achadinhos/push-subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preference: 'under20',
        subscription: { endpoint: 'https://push.example/expired', keys: { p256dh: 'abc', auth: 'def' } },
      }),
    });
    const pushRes = await pushService.dispatchPromoPushIfEligible(post2, {
      sendNotificationImpl: async () => {
        const err = new Error('Gone');
        err.statusCode = 410;
        throw err;
      },
    });
    assert.equal(pushRes.removed, 1, 'Endpoint 410 removido automaticamente');

    const widgetRes = await fetch(`${baseUrl}/api/achadinhos/widget?limit=4`);
    assert.equal(widgetRes.status, 200);
    assert.equal(widgetRes.headers.get('access-control-allow-origin'), '*');
    const embedRes = await fetch(`${baseUrl}/embed/achadinhos.js`);
    assert.equal(embedRes.status, 200);
    const embedJs = await embedRes.text();
    assert.ok(embedJs.includes('pxa-embed-style') && embedJs.includes('-webkit-line-clamp:2') && embedJs.includes('flex-shrink:0'), 'Embed protegido contra sobreposição');

    // 7. Votação Pelando, compartilhamento e validação estrita/recuperação de imagem
    const vHot = await fetch(`${baseUrl}/api/achadinhos/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'TestVoter/1.0' },
      body: JSON.stringify({ postId: post2.id, vote: 'hot' }),
    });
    assert.equal(vHot.status, 200);
    assert.equal((await vHot.json()).temperature, 10);

    const vCold = await fetch(`${baseUrl}/api/achadinhos/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'TestVoter/1.0' },
      body: JSON.stringify({ postId: post2.id, vote: 'cold' }),
    });
    assert.equal((await vCold.json()).temperature, -5, 'Troca de voto recalcula temperatura sem duplicar');

    const shareApi = await fetch(`${baseUrl}/api/achadinhos/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId: post2.id, channel: 'whatsapp' }),
    });
    assert.equal((await shareApi.json()).sharesCount, 1);

    const noImgRes = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET },
      body: JSON.stringify(
        makeValidPayload({
          product: { imageUrl: 'https://cf.shopee.com.br/file/broken-img.jpg', affiliateUrl: 'https://s.shopee.com.br/NoFallback' },
          seo: { slug: 'produto-sem-foto-rejeitado' },
        })
      ),
    });
    assert.equal(noImgRes.status, 422, 'Post sem imagem real nem fallback Shopee é rejeitado com 422');

    const recImgRes = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET },
      body: JSON.stringify(
        makeValidPayload({
          product: { imageUrl: 'https://cf.shopee.com.br/file/broken-img.jpg', affiliateUrl: 'https://s.shopee.com.br/RecoverShopeeImg' },
          seo: { slug: 'produto-com-foto-recuperada-shopee' },
        })
      ),
    });
    assert.equal(recImgRes.status, 200, 'Fallback automático de extractShopeeMetadata recupera foto real');

    const dupRes = await fetch(`${baseUrl}/api/achadinhos/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-achadinhos-secret': process.env.ACHADINHOS_WEBHOOK_SECRET },
      body: JSON.stringify(
        makeValidPayload({
          product: {
            name: 'Mini Umidificador Ultrassônico 300ml Portátil Kawaii USB',
            affiliateUrl: 'https://s.shopee.com.br/OutroLinkClone',
          },
          seo: { slug: 'mini-umidificador-clone-duplicado' },
        })
      ),
    });
    assert.equal(dupRes.status, 409, 'Produto equivalente duplicado deve retornar HTTP 409');
    const dupJson = await dupRes.json();
    assert.equal(dupJson.error, 'duplicate_product');
    assert.equal(dupJson.duplicateOf.slug, 'produto-com-foto-recuperada-shopee');

    assert.ok(validator.slugify('Fone Bluetooth Sem Fio!').includes('fone-bluetooth'));
    console.log('  ✅ 6. /go/achado, Pelando votes, embed blindado, bloqueio 422 sem foto e recuperação Shopee validados.');

    console.log('🎉 tests/achadinhos.test.js concluído com 100% de sucesso!');
  } finally {
    if (server) {
      try { server.closeAllConnections?.(); } catch (_) {}
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      db.closeDb();
    } catch (_) {}
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch (_) {}
  }
})();
