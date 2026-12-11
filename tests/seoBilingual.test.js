const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { getLocalizedHtml, SEO_CONFIG, detectRequestLang, pageUrls } = require('../src/utils/seoRenderer');

console.log('🌐 [TEST] Auditoria & Quality Gate de SEO Bilíngue (PT-BR & EN)...');

const publicDir = path.join(__dirname, '..', 'public');
const pages = ['index', 'cringelandia', 'tarot', 'wiki', 'partnerships', 'museum', 'bonus', 'terms', 'privacy', 'parents', 'transparency'];

// 1. robots.txt
const robotsPath = path.join(publicDir, 'robots.txt');
assert.ok(fs.existsSync(robotsPath), 'robots.txt deve existir');
const robotsContent = fs.readFileSync(robotsPath, 'utf8');
assert.ok(robotsContent.includes('User-agent: *'), 'robots.txt deve ter User-agent: *');
assert.ok(robotsContent.includes('Allow: /'), 'robots.txt deve permitir /');
assert.ok(robotsContent.includes('Disallow: /admin'), 'robots.txt deve bloquear /admin');
assert.ok(robotsContent.includes('Disallow: /api/admin/'), 'robots.txt deve bloquear /api/admin/');
assert.ok(robotsContent.includes('Disallow: /console'), 'robots.txt deve bloquear /console');
assert.ok(robotsContent.includes('Sitemap: https://pyxie.com.br/sitemap.xml'), 'robots.txt deve referenciar o sitemap');
console.log('  ✅ 1. robots.txt validado e protegendo rotas privadas.');

// 2. sitemap.xml
const sitemapPath = path.join(publicDir, 'sitemap.xml');
assert.ok(fs.existsSync(sitemapPath), 'sitemap.xml deve existir');
const sitemapContent = fs.readFileSync(sitemapPath, 'utf8');
['https://pyxie.com.br/', 'https://pyxie.com.br/tarot', 'https://pyxie.com.br/wiki', 'https://pyxie.com.br/parcerias', 'https://pyxie.com.br/museu', 'https://pyxie.com.br/bonus', 'https://pyxie.com.br/termos', 'https://pyxie.com.br/privacidade', 'https://pyxie.com.br/pais-e-profissionais', 'https://pyxie.com.br/transparencia'].forEach((url) => {
  assert.ok(sitemapContent.includes(url), `sitemap deve conter a URL ${url}`);
});
assert.ok(sitemapContent.includes('hreflang="pt-BR"'), 'sitemap deve ter anotação hreflang pt-BR');
assert.ok(sitemapContent.includes('hreflang="en"'), 'sitemap deve ter anotação hreflang en');
assert.ok(sitemapContent.includes('hreflang="x-default"'), 'sitemap deve ter anotação hreflang x-default');
// Versões em inglês com URL própria (uma página = uma URL por idioma)
['https://pyxie.com.br/en/', 'https://pyxie.com.br/en/tarot', 'https://pyxie.com.br/en/wiki', 'https://pyxie.com.br/en/partnerships', 'https://pyxie.com.br/en/museum', 'https://pyxie.com.br/en/bonus', 'https://pyxie.com.br/en/terms', 'https://pyxie.com.br/en/privacy', 'https://pyxie.com.br/en/parents', 'https://pyxie.com.br/en/transparency'].forEach((url) => {
  assert.ok(sitemapContent.includes(url), `sitemap deve conter versão em inglês ${url}`);
});
assert.ok(!sitemapContent.includes('?lang='), 'sitemap não deve listar URLs com ?lang=');
console.log('  ✅ 2. sitemap.xml validado com todas as URLs canônicas e hreflangs bidirecionais.');

// 3. Páginas HTML públicas (Tags canônicas, hreflang, OG, Twitter, Schema.org, Alt texts, H1)
pages.forEach((key) => {
  const conf = SEO_CONFIG[key];
  const filePath = path.join(publicDir, conf.file);
  assert.ok(fs.existsSync(filePath), `Arquivo ${conf.file} deve existir`);
  const html = fs.readFileSync(filePath, 'utf8');

  // Canonical link
  assert.ok(/<link\s+rel=["']canonical["']/i.test(html), `${key}: deve ter link canonical`);
  assert.ok(html.includes(conf.canonical), `${key}: canonical deve ser ${conf.canonical}`);

  // Hreflang links
  assert.ok(html.includes('hreflang="pt-BR"'), `${key}: deve ter hreflang pt-BR`);
  assert.ok(html.includes('hreflang="en"'), `${key}: deve ter hreflang en`);
  assert.ok(html.includes('hreflang="x-default"'), `${key}: deve ter hreflang x-default`);

  // Open Graph
  assert.ok(/<meta\s+property=["']og:title["']/i.test(html), `${key}: deve ter og:title`);
  assert.ok(/<meta\s+property=["']og:description["']/i.test(html), `${key}: deve ter og:description`);
  assert.ok(/<meta\s+property=["']og:image["']/i.test(html), `${key}: deve ter og:image`);
  assert.ok(/<meta\s+property=["']og:site_name["']/i.test(html), `${key}: deve ter og:site_name`);
  assert.ok(/<meta\s+property=["']og:locale["']/i.test(html), `${key}: deve ter og:locale`);
  assert.ok(/<meta\s+property=["']og:image:width["']/i.test(html), `${key}: deve ter og:image:width`);
  assert.ok(/<meta\s+property=["']og:image:height["']/i.test(html), `${key}: deve ter og:image:height`);

  // Twitter
  assert.ok(/<meta\s+name=["']twitter:card["']/i.test(html), `${key}: deve ter twitter:card`);
  assert.ok(/<meta\s+name=["']twitter:title["']/i.test(html), `${key}: deve ter twitter:title`);
  assert.ok(/<meta\s+name=["']twitter:description["']/i.test(html), `${key}: deve ter twitter:description`);

  // Preconnect
  assert.ok(html.includes('https://cdn.discordapp.com'), `${key}: deve ter preconnect para discord cdn`);

  // Schema.org JSON-LD
  const jsonMatches = html.match(/<script\s+type=["']application\/ld\+json["']>([\s\S]*?)<\/script>/gi);
  assert.ok(jsonMatches && jsonMatches.length > 0, `${key}: deve conter Schema.org JSON-LD`);
  jsonMatches.forEach((scriptTag) => {
    const raw = scriptTag.replace(/<script[^>]*>|<\/script>/gi, '').trim();
    const parsed = JSON.parse(raw);
    assert.equal(parsed['@context'], 'https://schema.org', `${key}: contexto Schema.org inválido`);
  });

  // Exatamente 1 H1
  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  assert.equal(h1Matches.length, 1, `${key}: deve ter exatamente 1 H1 semântico (encontrados: ${h1Matches.length})`);

  // Imagens com alt não vazio
  const imgRegex = /<img\s+[^>]*>/gi;
  let imgMatch;
  while ((imgMatch = imgRegex.exec(html)) !== null) {
    const tag = imgMatch[0];
    assert.ok(tag.includes('alt='), `${key}: tag img sem alt: ${tag}`);
    assert.ok(!/alt=["']\s*["']/.test(tag), `${key}: tag img com alt vazio: ${tag}`);
  }
});
console.log('  ✅ 3. Todas as 5 páginas HTML auditadas (Canonicals, Hreflang, OG, Twitter, Schema.org, H1 e Alt texts).');

// 4. seoRenderer dinâmico (PT vs EN)
pages.forEach((key) => {
  const conf = SEO_CONFIG[key];

  const ptHtml = getLocalizedHtml(key, 'pt', publicDir);
  assert.ok(ptHtml.includes('<html lang="pt-BR">'), `${key}: pt deve ter <html lang="pt-BR">`);
  assert.ok(ptHtml.includes(conf.pt.title), `${key}: pt deve conter título em português`);
  assert.ok(ptHtml.includes(conf.pt.description), `${key}: pt deve conter descrição em português`);
  assert.ok(ptHtml.includes('content="pt_BR"'), `${key}: pt deve ter locale pt_BR`);

  const enHtml = getLocalizedHtml(key, 'en', publicDir);
  assert.ok(enHtml.includes('<html lang="en">'), `${key}: en deve ter <html lang="en">`);
  assert.ok(enHtml.includes(conf.en.title), `${key}: en deve conter título em inglês`);
  assert.ok(enHtml.includes(conf.en.description), `${key}: en deve conter descrição em inglês`);
  assert.ok(enHtml.includes('content="en_US"'), `${key}: en deve ter locale en_US`);
});
console.log('  ✅ 4. seoRenderer dinâmico validado com entrega instantânea de metadados PT e EN.');

// 4b. Canonical/hreflang por idioma no HTML realmente servido (uma URL por idioma, sem ?lang=)
pages.forEach((key) => {
  const urls = pageUrls(key);
  const ptHtml = getLocalizedHtml(key, 'pt', publicDir);
  const enHtml = getLocalizedHtml(key, 'en', publicDir);
  assert.ok(ptHtml.includes(`<link rel="canonical" href="${urls.pt}" />`), `${key}: canonical PT deve ser ${urls.pt}`);
  assert.ok(enHtml.includes(`<link rel="canonical" href="${urls.en}" />`), `${key}: canonical EN deve ser ${urls.en}`);
  assert.ok(ptHtml.includes(`hreflang="en" href="${urls.en}"`), `${key}: hreflang en no HTML PT`);
  assert.ok(enHtml.includes(`hreflang="pt-BR" href="${urls.pt}"`), `${key}: hreflang pt-BR no HTML EN`);
  assert.ok(enHtml.includes(`hreflang="x-default" href="${urls.pt}"`), `${key}: x-default aponta para o PT`);
  assert.ok(!/href="[^"]*\?lang=/.test(ptHtml + enHtml), `${key}: HTML servido sem ?lang=`);
});
// 4c. A Cringelândia (/cringelandia): um único <h1>, links importantes reais e nada de convite do bot.
// A raiz virou o portal (Pyxie Devs + Cringelândia), coberto em tests/sitePortal.test.js.
{
  const ptHome = getLocalizedHtml('cringelandia', 'pt', publicDir);
  const enHome = getLocalizedHtml('cringelandia', 'en', publicDir);
  const h1s = (html) => html.match(/<h1[\s>]/gi) || [];
  assert.equal(h1s(ptHome).length, 1, 'index PT: exatamente um <h1>');
  assert.equal(h1s(enHome).length, 1, 'index EN: exatamente um <h1>');
  assert.ok(/Cringelândia/.test(ptHome), 'index: é a página da Cringelândia');
  assert.ok(ptHome.includes('rel="canonical" href="https://pyxie.com.br/cringelandia"'), 'cringelandia PT: canonical próprio');
  assert.ok(enHome.includes('rel="canonical" href="https://pyxie.com.br/en/cringelandia"'), 'cringelandia EN: canonical em /en/cringelandia');
  assert.ok(/<title>[^<]*Cringelândia/.test(ptHome) && /<title>[^<]*Cringelândia/.test(enHome), 'index: título fala da Cringelândia nos dois idiomas');
  assert.ok(enHome.includes('lang="en"'), 'index EN: html lang=en');
  for (const href of ['/wiki', '/museu', '/termos', '/privacidade', '/promo', '/discord?ref=cringelandia_hub&amp;utm_source=cringelandia_hub&amp;utm_medium=convite_contextual&amp;utm_campaign=discord_cringelandia&amp;utm_content=links', '/devs/pt']) {
    assert.ok(ptHome.includes(`href="${href}"`), `index PT: link importante para ${href}`);
  }
  for (const href of ['/en/wiki', '/en/museum', '/en/terms', '/en/privacy']) {
    assert.ok(ptHome.includes(`data-href-en="${href}"`) && enHome.includes(`data-href-en="${href}"`), `index: versão em inglês de ${href} nos links`);
  }
  for (const gone of ['/invite', '/install', '/planos', '/passe', '/en/plans']) {
    assert.ok(!ptHome.includes(`href="${gone}`) && !enHome.includes(`href="${gone}`), `index: sem link para ${gone} (bot fechado, sem cobrança)`);
  }
}
console.log('  ✅ 4b. Canonical e hreflang recíprocos por idioma no HTML servido.');

// 5. Detecção de idioma pela URL (o ?lang= antigo vira 301 no serveLocalizedPage)
assert.equal(detectRequestLang({ originalUrl: '/en/tarot' }), 'en');
assert.equal(detectRequestLang({ originalUrl: '/en/' }), 'en');
assert.equal(detectRequestLang({ originalUrl: '/tarot' }), 'pt');
assert.equal(detectRequestLang({ originalUrl: '/tarot?lang=en' }), 'pt');
assert.equal(detectRequestLang({}), 'pt');
console.log('  ✅ 5. Detecção de idioma pela URL validada (o ?lang= antigo vira 301).');

// 6. Auditoria de SEO Bilíngue nas Rotas do Pyxie Hyperfokus
const renderer = require('../src/modules/hyperfokus/renderer');
const sampleArticle = {
  id: 'art_seo_test',
  slug: 'artigo-seo-teste',
  title: 'Artigo SEO Teste',
  seoTitle: 'Artigo SEO Teste • Pyxie Hyperfokus',
  metaDescription: 'Descrição completa para teste de indexação do Google e buscadores.',
  contentHtml: '<h2>Subtítulo</h2><p>Conteúdo autoral.</p>',
  categoryTags: ['seo', 'teste'],
  authors: [{ username: 'AutorTeste', userId: '123' }],
  publishedAt: new Date(),
};

const blogHomePt = renderer.renderHomePage({ articles: [sampleArticle], total: 1, lang: 'pt' });
const blogHomeEn = renderer.renderHomePage({ articles: [sampleArticle], total: 1, lang: 'en' });
assert.ok(blogHomePt.includes('<html lang="pt-BR">'));
assert.ok(blogHomeEn.includes('<html lang="en">'));
assert.equal(blogHomePt.match(/<h1[\s>]/gi).length, 1);
assert.equal(blogHomeEn.match(/<h1[\s>]/gi).length, 1);
assert.ok(blogHomePt.includes('hreflang="pt-BR"'));
assert.ok(blogHomePt.includes('hreflang="en"'));

const articlePagePt = renderer.renderArticlePage({ article: sampleArticle, lang: 'pt' });
assert.equal(articlePagePt.match(/<h1[\s>]/gi).length, 1);
assert.ok(articlePagePt.includes('schema.org'));
assert.ok(articlePagePt.includes('BlogPosting'));
console.log('  ✅ 6. Rotas do Pyxie Hyperfokus validadas no Quality Gate de SEO Bilíngue.');

console.log('🎉 [TEST] Quality Gate de SEO Bilíngue passou com 100% de sucesso!');

