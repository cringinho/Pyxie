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

  // 2. Afiliados só em página de dor prática, só com produto que case com a dor.
  {
    const { isAffiliateAllowed, getPracticalPicks, renderPracticalPicks, AFFILIATE_SLOTS } = require('../src/modules/hyperfokus/affiliatePolicy');
    assert.deepStrictEqual(Object.keys(AFFILIATE_SLOTS).sort(), [
      'ferramentas/foco-tdah', 'glossario/hipersensibilidade-auditiva', 'glossario/meltdown', 'glossario/stimming',
    ]);
    for (const banned of ['devs/pt', 'mascaramento-adolescencia-genero-identidade', 'glossario/ciptea', 'ferramentas/cartao-crise', 'cringelandia']) {
      assert.equal(isAffiliateAllowed(banned), false, `${banned}: sem afiliado`);
      assert.equal(renderPracticalPicks(banned), '', `${banned}: bloco vazio`);
    }
    for (const key of Object.keys(AFFILIATE_SLOTS)) {
      const picks = getPracticalPicks(key);
      const html = renderPracticalPicks(key);
      assert.equal(html === '', picks.length === 0, `${key}: bloco só existe com produto que casa`);
      if (html) assert.ok(html.includes('rel="sponsored nofollow noopener noreferrer"'), `${key}: link patrocinado marcado`);
    }
    console.log('  ✅ 2. Afiliados restritos a abafador, fidget e timer nas páginas certas.');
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
