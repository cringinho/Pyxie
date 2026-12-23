/**
 * Plano de SEO (dez/2026): CTR, sinais técnicos, glossário ND, convites e afiliados.
 * Cobre o que é novo: rotas /en/hyperfokus, política de afiliados, malha do glossário,
 * hub de ferramentas, caminhos da Home e convites com UTM por origem.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');

const root = path.join(__dirname, '..');

(async () => {
  // 1. Convites contextuais: uma origem conhecida, UTM de origem, nunca pop-up.
  {
    const { INVITE_ORIGINS, contextualInviteHref } = require('../src/utils/contextualInvite');
    assert.deepStrictEqual(INVITE_ORIGINS, ['cringelandia_hub', 'ferramentas_nd', 'tarot_cta']);
    for (const origin of INVITE_ORIGINS) {
      const href = contextualInviteHref(origin);
      assert.ok(href.startsWith(`/discord?ref=${origin}&`), `${origin}: começa em /discord`);
      assert.ok(href.includes(`utm_source=${origin}`) && href.includes('utm_medium=convite_contextual'), `${origin}: UTM de origem`);
    }
    console.log('  ✅ 1. Convites contextuais com UTM por origem.');
  }

  // 2. Achadinhos: coleções, bloco contextual com blacklist, micro-review e rastreio GA4.
  {
    const collections = require('../src/achadinhos/collections');
    const { PAGE_SLOTS, isBlockedPath, renderAchadinhosContextuais } = require('../src/achadinhos/contextual');
    const { renderCollectionPage } = require('../src/achadinhos/collectionPages');
    assert.deepStrictEqual(Object.keys(PAGE_SLOTS).sort(), [
      'ferramentas', 'ferramentas/foco-tdah', 'glossario/body-doubling', 'glossario/hipersensibilidade-auditiva', 'glossario/meltdown', 'glossario/mutismo-situacional', 'glossario/rotina-flexivel', 'glossario/stimming', 'tarot/carta',
    ]);
    for (const p of ['/devs/pt', '/en/devs', '/privacidade', '/privacy', '/termos', '/hyperfokus/mascaramento-adolescencia-genero-identidade-x']) {
      assert.equal(isBlockedPath(p), true, `${p}: blacklist`);
    }
    assert.equal(isBlockedPath('/hyperfokus/glossario/stimming'), false);

    // Posts do formato real do banco (fixture de teste), para exercitar a renderização.
    const base = (id, slug, name, extra = {}) => ({
      id, slug, name, status: 'active', linkStatus: 'ok', affiliateUrl: 'https://s.shopee.com.br/x', tags: [],
      currentPrice: 20 + id, clicksCount: id, thumbPath: `/media/${slug}.webp`, categorySlug: 'casa',
      whoShouldBuy: 'Quem precisa disso. Mais texto.', verdict: 'Vale pelo preço. Detalhe.', cons: ['Bateria curta'], ...extra,
    });
    collections.setPostsProvider(() => [
      base(1, 'abajur-led-recarregavel-retratil-vale-a-pena', 'Abajur LED'),
      base(2, 'fio-de-fada-led-2m-branco-quente-vale-a-pena', 'Fio de fada'),
      base(3, 'vela-led-eletronica-efeito-chama-vale-a-pena', 'Vela LED'),
      base(4, 'pisca-pisca-natal', 'Pisca Pisca Natal Branco Quente'),
      base(5, 'timer-visual-60', 'Timer Visual 60 minutos'),
      base(6, 'fidget-pop-it', 'Fidget Pop It silencioso', { cons: [] }),
      base(7, 'abafador-quebrado', 'Abafador de ruído', { status: 'broken', linkStatus: 'broken' }),
    ]);
    try {
      const sens = collections.getCollectionItems('alivio-sensorial');
      assert.deepStrictEqual(sens.map((i) => i.post.id), [3, 2, 1], 'sensorial: só a curadoria, mais clicados primeiro, sem pisca-pisca nem item quebrado');
      assert.equal(sens[0].reviewLang, 'pt');
      assert.equal(collections.getCollectionItems('alivio-sensorial', { lang: 'en' })[0].reviewLang, 'en', 'curadoria tem review em EN');
      const foco = collections.getCollectionItems('foco-rotina-stimming');
      assert.deepStrictEqual(foco.map((i) => i.post.id), [5], 'fidget sem ponto de atenção não entra (review incompleta)');
      assert.equal(foco[0].review.forWho, 'Quem precisa disso.');

      const hiper = renderAchadinhosContextuais({ page: 'glossario/hipersensibilidade-auditiva', path: '/hyperfokus/glossario/hipersensibilidade-auditiva' });
      assert.equal((hiper.match(/class="achc-item"/g) || []).length, 3, 'bloco com 3 itens');
      for (const must of ['rel="sponsored nofollow noopener"', 'data-achadinho="1"', 'data-categoria="sensorial"', 'data-origem="glossario"', 'Para quem ajuda', 'Por que entrou na curadoria', 'Ponto de atenção', 'Publi:', '/achadinhos/colecao/alivio-sensorial', '/js/achadinhos-track.js']) {
        assert.ok(hiper.includes(must), `bloco contextual: ${must}`);
      }
      assert.equal(renderAchadinhosContextuais({ page: 'glossario/hipersensibilidade-auditiva', path: '/devs/pt' }), '', 'blacklist vence o espaço');
      assert.equal(renderAchadinhosContextuais({ page: 'ferramentas/foco-tdah' }), '', 'com 1 item só, sem bloco (mínimo 2)');
      assert.equal(renderAchadinhosContextuais({ page: 'tarot/carta', lang: 'en' }), '', 'tarot: bloco só nas cartas em PT');

      const ptPage = renderCollectionPage(collections.getCollection('alivio-sensorial'), { lang: 'pt' });
      const enPage = renderCollectionPage(collections.getCollection('alivio-sensorial'), { lang: 'en' });
      for (const [html, canon] of [[ptPage, '/achadinhos/colecao/alivio-sensorial'], [enPage, '/en/achadinhos/collections/sensory-relief']]) {
        assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'coleção: um H1');
        assert.ok(html.includes(`rel="canonical" href="https://pyxie.com.br${canon}"`), `coleção: canonical ${canon}`);
        assert.ok(html.includes('hreflang="pt-BR"') && html.includes('hreflang="en"') && html.includes('hreflang="x-default" href="https://pyxie.com.br/achadinhos/colecao/alivio-sensorial"'), 'coleção: trio hreflang');
        assert.ok(html.includes('content="index, follow'), 'coleção com item é indexável');
        assert.ok(html.includes('"CollectionPage"') && html.includes('"ItemList"'), 'coleção: JSON-LD');
        assert.ok(!/<img(?![^>]*alt="[^"]+")[^>]*>/.test(html), 'coleção: toda imagem com alt');
      }
      assert.ok(enPage.includes('Who it helps') && enPage.includes('<html lang="en">'), 'coleção EN traduzida');
      const tarotPage = renderCollectionPage(collections.getCollection('tarot-bem-estar'), { lang: 'pt' });
      assert.ok(tarotPage.includes('content="noindex, follow"') && tarotPage.includes('Coleção em curadoria'), 'coleção vazia: noindex e aviso honesto');
    } finally {
      collections.setPostsProvider(null);
    }
    // Snippets do Pulso SEO: review em página 1 usa a pergunta da busca no título/meta.
    const { renderReviewPage } = require('../src/achadinhos/ssrRenderer');
    const reviewFixture = (slug) => ({
      id: 99, slug, name: 'Produto fixture', brand: 'Inova', category: 'Casa', categorySlug: 'casa',
      seoTitle: 'Título genérico', metaDescription: 'Meta genérica.', editorialTitleH1: 'Produto fixture vale a pena?',
      hookIntro: 'Intro.', verdict: 'Veredito.', whoShouldBuy: 'Quem precisa.', whoShouldSkip: 'Quem não precisa.',
      pros: ['Pró'], cons: ['Contra'], faq: [], currentPrice: 29.9, originalPrice: 49.9, discountPercent: 40,
      temperature: 10, tier: 'promo', coverPath: '/media/x.webp', ogPath: '', galleryPaths: [],
      publishedAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z',
      technicalAnalysisMarkdown: '', video: null, priceDropBadge: false,
    });
    for (const [slug, expectedTitle] of [
      ['fone-bluetooth-inova-fon-12967-vale-a-pena', 'Fones Inova São Bons? Review FON-12967 na Shopee | Pyxie'],
      ['vela-led-eletronica-efeito-chama-vale-a-pena', 'Vela LED Efeito Chama da Shopee Vale a Pena? Review | Pyxie'],
      ['garrafa-termica-watersy-500ml-vale-a-pena', 'Garrafa Watersy 500ml É Boa? Teste Real na Shopee | Pyxie'],
      ['choker-gotica-argola-corrente-vale-a-pena', 'Choker Gótica Argola e Corrente Vale a Pena? Review | Pyxie'],
    ]) {
      const html = renderReviewPage({ post: reviewFixture(slug) });
      assert.ok(html.includes(`<title>${expectedTitle}</title>`), `${slug}: título SEO do pulso`);
      assert.ok(html.includes('/js/consent.js') && html.indexOf('/js/consent.js') < html.indexOf('gtag/js'), `${slug}: consent antes do GA4`);
      assert.ok(html.includes('click_achadinho_shopee') || html.includes('achadinhos-track.js'), `${slug}: rastreio de clique Shopee presente`);
    }
    // Malha cruzada dos líderes (Pulso 20/12, ampliada 23/12 com Tech Top 5):
    // cada líder linka os demais, smartwatch/controle interligados com Inova.
    const { LEADER_REVIEW_SLUGS } = require('../src/achadinhos/ssrRenderer');
    assert.deepStrictEqual(LEADER_REVIEW_SLUGS, [
      'fone-bluetooth-inova-fon-12967-vale-a-pena',
      'garrafa-termica-watersy-500ml-vale-a-pena',
      'caixa-de-som-inova-go-4-vale-a-pena',
      'smartwatch-x9-pro-45mm-vale-a-pena',
      'controle-bluetooth-ipega-pg-9021-vale-a-pena',
    ]);
    for (const [slug, expectedTitle] of [
      ['smartwatch-x9-pro-45mm-vale-a-pena', 'Smartwatch X9 Pro 45mm É Bom? Review na Shopee | Pyxie'],
      ['controle-bluetooth-ipega-pg-9021-vale-a-pena', 'Controle Ipega PG-9021 É Bom? Review Bluetooth | Pyxie'],
    ]) {
      const html = renderReviewPage({ post: reviewFixture(slug) });
      assert.ok(html.includes(`<title>${expectedTitle}</title>`), `${slug}: título SEO do pulso 23/12`);
      assert.ok(html.includes('Veredito em 10 segundos'), `${slug}: veredito acima da dobra`);
      assert.ok(html.indexOf('Veredito em 10 segundos') < html.indexOf('<figure class="ach-cover-figure">'), `${slug}: veredito antes da capa`);
    }
    const leaderFixture = (slug, id) => ({ ...reviewFixture(slug), id, editorialTitleH1: slug, category: 'Eletrônicos' });
    const foneHtml = renderReviewPage({
      post: leaderFixture(LEADER_REVIEW_SLUGS[0], 1),
      leaderPosts: [leaderFixture(LEADER_REVIEW_SLUGS[1], 2), leaderFixture(LEADER_REVIEW_SLUGS[2], 3)],
    });
    assert.ok(foneHtml.includes('Veja também nos Achadinhos'), 'líder: card Veja também presente');
    assert.ok(foneHtml.includes(`href="/achadinhos/${LEADER_REVIEW_SLUGS[1]}"`) && foneHtml.includes(`href="/achadinhos/${LEADER_REVIEW_SLUGS[2]}"`), 'líder: linka os outros dois');
    const chokerHtml = renderReviewPage({ post: reviewFixture('choker-gotica-argola-corrente-vale-a-pena'), leaderPosts: [leaderFixture(LEADER_REVIEW_SLUGS[0], 1)] });
    assert.ok(!chokerHtml.includes('Veja também nos Achadinhos'), 'não-líder: sem card da malha');

    // Snippets do Pulso 20/12: /tarot PT, hub /en/hyperfokus e x-default da home.
    const tarotHtml = fs.readFileSync(path.join(root, 'public/tarot.html'), 'utf8');
    assert.ok(tarotHtml.includes('<title>Tirar Tarot Online Grátis: 78 Cartas e Significados | Pyxie</title>'), '/tarot: título do pulso');
    assert.ok(tarotHtml.includes('content="Tire Tarot online grátis na Pyxie:'), '/tarot: meta do pulso');
    const { buildHomeSeo } = require('../src/modules/hyperfokus/seoEngine');
    const enHub = buildHomeSeo({ lang: 'en' });
    assert.equal(enHub.title, 'Hyperfokus: ADHD, Autism & Neurodivergent Guides | Pyxie');
    assert.ok(enHub.description.startsWith('Explore Hyperfokus by Pyxie:'), '/en/hyperfokus: meta do pulso');
    const { getLocalizedHtml } = require('../src/utils/seoRenderer');
    const homeHtml = getLocalizedHtml('index', 'pt', path.join(root, 'public'));
    assert.ok(homeHtml.includes('hreflang="x-default" href="https://pyxie.com.br/"'), 'home: x-default aponta para /');
    console.log('  ✅ 2. Achadinhos: coleções PT/EN, bloco contextual com blacklist e rastreio GA4.');
  }

  // 3. Glossário: resposta direta, sintomas/alívio, CIPTEA passo a passo e malha de links.
  {
    const { renderGlossaryTermPage, getTermMesh, GLOSSARY_TERMS } = require('../src/modules/hyperfokus/glossaryPages');
    const hiper = renderGlossaryTermPage('hipersensibilidade-auditiva');
    assert.equal((hiper.match(/<h1[\s>]/g) || []).length, 1, 'hipersensibilidade: um H1');
    assert.ok(/<title>Ouvido Sensível a Barulho\?/.test(hiper), 'hipersensibilidade: título novo');
    const h1End = hiper.indexOf('</h1>');
    const direct = hiper.indexOf('data-answer="direct"');
    assert.ok(direct > h1End && direct - h1End < 400, 'resposta direta logo abaixo do H1');
    const term = GLOSSARY_TERMS.find((t) => t.slug === 'hipersensibilidade-auditiva');
    const words = term.directA.trim().split(/\s+/).length;
    assert.ok(words >= 40 && words <= 55, `resposta direta com ${words} palavras (40 a 55)`);
    assert.ok(/"@type":\s*"FAQPage"/.test(hiper), 'hipersensibilidade: FAQPage');

    const ciptea = renderGlossaryTermPage('ciptea');
    for (const must of ['laudo', 'documentos', '14.624']) {
      assert.ok(ciptea.toLowerCase().includes(must.toLowerCase()), `ciptea: passo a passo cita ${must}`);
    }

    for (const slug of ['ciptea', 'stimming', 'meltdown', 'bateria-social', 'hipersensibilidade-auditiva']) {
      const html = renderGlossaryTermPage(slug);
      const kinds = [...html.matchAll(/data-mesh-kind="([a-z]+)"/g)].map((m) => m[1]);
      assert.equal(kinds.filter((k) => k === 'termo').length, 2, `${slug}: 2 termos irmãos`);
      assert.equal(kinds.filter((k) => k === 'ferramenta').length, 1, `${slug}: 1 ferramenta`);
      const mesh = getTermMesh(GLOSSARY_TERMS.find((t) => t.slug === slug));
      assert.ok(mesh.siblings.length === 2 && mesh.tool, `${slug}: malha completa`);
    }
    console.log('  ✅ 3. Glossário com resposta direta, CIPTEA passo a passo e malha termo/artigo/ferramenta.');
  }

  // 4. Hub de ferramentas: um card por ferramenta, "para quem" e "em 10 segundos".
  {
    const { renderToolsHubPage } = require('../src/modules/hyperfokus/toolsPages');
    const hub = renderToolsHubPage();
    assert.equal((hub.match(/<h1[\s>]/g) || []).length, 1);
    for (const slug of ['foco-tdah', 'cartao-crise', 'bateria-social']) {
      assert.ok(hub.includes(`/hyperfokus/ferramentas/${slug}`), `hub liga ${slug}`);
    }
    assert.equal((hub.match(/Para quem:/g) || []).length >= 3, true, 'cada card diz para quem é');
    assert.equal((hub.match(/Em 10 segundos:/g) || []).length >= 3, true, 'cada card diz como usar em 10 segundos');
    assert.ok(hub.includes('"ItemList"'), 'hub com ItemList');
    assert.ok(hub.includes('utm_source=ferramentas_nd'), 'convite contextual do hub');
    console.log('  ✅ 4. Hub de ferramentas escaneável.');
  }

  // 5. Rotas /en/hyperfokus: ?lang= vira 301 para a rota limpa; glossário fica em PT.
  {
    const { hyperfokusLangMiddleware, cleanHyperfokusLangLinks, isPtOnlyPath } = require('../src/modules/hyperfokus/langPaths');
    assert.equal(isPtOnlyPath('/hyperfokus/glossario/stimming'), true);
    assert.equal(isPtOnlyPath('/hyperfokus/artigo-qualquer'), false);
    assert.equal(
      cleanHyperfokusLangLinks('<a href="/hyperfokus/x?lang=en">a</a><a href="/hyperfokus?lang=en&amp;page=2">b</a>'),
      '<a href="/en/hyperfokus/x">a</a><a href="/en/hyperfokus?page=2">b</a>',
    );
    const app = express();
    app.use(hyperfokusLangMiddleware);
    app.use((req, res) => res.send(`<!DOCTYPE html>url=${req.url} <a href="/hyperfokus/y?lang=en">y</a>`));
    const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
    const port = server.address().port;
    const get = (p) => new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: p }, (res) => {
        let body = '';
        res.on('data', (c) => { body += c; });
        res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location, body }));
      }).on('error', reject);
    });
    try {
      let r = await get('/hyperfokus?lang=en');
      assert.equal(r.status, 301); assert.equal(r.location, '/en/hyperfokus');
      r = await get('/hyperfokus/um-artigo?lang=pt');
      assert.equal(r.status, 301); assert.equal(r.location, '/hyperfokus/um-artigo');
      r = await get('/en/hyperfokus/glossario/stimming');
      assert.equal(r.status, 301); assert.equal(r.location, '/hyperfokus/glossario/stimming');
      r = await get('/en/hyperfokus/um-artigo');
      assert.equal(r.status, 200);
      assert.ok(r.body.includes('lang=en'), 'rota /en vira pedido em inglês por dentro');
      assert.ok(r.body.includes('href="/en/hyperfokus/y"'), 'links internos sem ?lang=');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
    const { languageAlternates } = require('../src/modules/hyperfokus/seoEngine');
    const alt = JSON.stringify(languageAlternates('https://pyxie.com.br/hyperfokus/x'));
    assert.ok(alt.includes('https://pyxie.com.br/en/hyperfokus/x') && !alt.includes('?lang='), 'hreflang en na rota limpa');
    console.log('  ✅ 5. /en/hyperfokus com 301 do ?lang= e hreflang limpo.');
  }

  // 6. Home: os 3 caminhos logo abaixo do H1, nos dois idiomas.
  {
    const home = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
    const h1 = home.indexOf('</h1>');
    const paths = home.indexOf('class="paths"');
    assert.ok(paths > h1, 'caminhos depois do H1');
    const block = home.slice(paths, home.indexOf('</nav>', paths));
    for (const href of ['/cringelandia', '/hyperfokus/ferramentas', '/tarot']) {
      assert.ok(block.includes(`href="${href}"`), `Home: caminho ${href}`);
    }
    for (const key of ['paths.cringe', 'paths.tools', 'paths.tarot']) {
      assert.ok(home.includes(`"${key}":`), `Home: texto ${key} em EN`);
    }
    console.log('  ✅ 6. Home com Cringelândia, Hyperfokus e Ferramentas e Tarot à vista.');
  }

  console.log('🎉 Plano de SEO por fases validado.');
})().catch((err) => {
  console.error('❌ Falha no plano de SEO:', err);
  process.exit(1);
});
