/**
 * Idioma do Hyperfokus pela URL (AGENTS.md §8 e plano de SEO, Fase 2).
 *
 * - PT na raiz (/hyperfokus/...) e EN em /en/hyperfokus/...; nada de `?lang=` no índice.
 * - `?lang=en` e `?lang=pt` de links antigos viram 301 para a rota limpa.
 * - Páginas que só existem em PT (ferramentas, glossário, guia-âncora) respondem 301 do /en/ para o PT.
 * - Por dentro, /en/hyperfokus/x é servido pela mesma rota de /hyperfokus/x com lang=en, e os links
 *   que o renderer ainda monta com `?lang=en` saem reescritos para /en/... no HTML final.
 */
const { ANCHOR_GUIDE_PATH } = require('./anchorGuides');

const PT_ONLY_PREFIXES = [
  '/hyperfokus/ferramentas',
  '/hyperfokus/glossario',
  ANCHOR_GUIDE_PATH,
  '/hyperfokus/sitemap.xml',
  '/hyperfokus/rss-pinterest.xml',
];

// Endereços antigos que já respondem 301 por conta própria (mantêm o idioma pedido).
const SELF_REDIRECTING = ['/hyperfokus/projetos'];

function isPtOnlyPath(pathname) {
  const p = String(pathname || '').replace(/\/+$/, '');
  return PT_ONLY_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}

function withQuery(pathname, params) {
  const q = params.toString();
  return q ? `${pathname}?${q}` : pathname;
}

/** Reescreve um href do Hyperfokus com `lang=` para a rota limpa. Outros hrefs passam intactos. */
function cleanHref(href) {
  const m = /^(https:\/\/pyxie\.com\.br)?(\/hyperfokus(?:\/[^?#]*)?)(\?[^#]*)?(#.*)?$/.exec(href);
  if (!m || !m[3]) return href;
  const [, origin = '', pathname, rawQuery, hash = ''] = m;
  const amp = rawQuery.includes('&amp;');
  const params = new URLSearchParams(rawQuery.slice(1).replace(/&amp;/g, '&'));
  if (!params.has('lang')) return href;
  const lang = params.get('lang');
  params.delete('lang');
  const target = lang === 'en' && !isPtOnlyPath(pathname) ? `/en${pathname}` : pathname;
  let q = params.toString();
  if (amp) q = q.replace(/&/g, '&amp;');
  return `${origin}${target}${q ? `?${q}` : ''}${hash}`;
}

function cleanHyperfokusLangLinks(html) {
  return String(html).replace(/\bhref=(["'])([^"']*)\1/g, (full, quote, href) => {
    const next = cleanHref(href);
    return next === href ? full : `href=${quote}${next}${quote}`;
  });
}

function wrapHtmlSend(res) {
  if (res.__hyperfokusLangWrapped) return;
  res.__hyperfokusLangWrapped = true;
  const send = res.send.bind(res);
  res.send = (body) => {
    const type = String(res.get('Content-Type') || '');
    if (typeof body === 'string' && (type.includes('text/html') || /^\s*<!doctype html/i.test(body))) {
      return send(cleanHyperfokusLangLinks(body));
    }
    return send(body);
  };
}

function hyperfokusLangMiddleware(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const raw = String(req.url || '');
  const qIdx = raw.indexOf('?');
  const pathname = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const params = new URLSearchParams(qIdx >= 0 ? raw.slice(qIdx + 1) : '');

  const enMatch = /^\/en(\/hyperfokus(?:\/.*)?)$/.exec(pathname);
  if (enMatch) {
    const ptPath = enMatch[1].replace(/\/+$/, '') || '/hyperfokus';
    params.delete('lang');
    if (isPtOnlyPath(ptPath)) return res.redirect(301, withQuery(ptPath, params));
    if (enMatch[1] !== ptPath) return res.redirect(301, withQuery(`/en${ptPath}`, params));
    params.set('lang', 'en');
    req.url = `${ptPath}?${params.toString()}`;
    wrapHtmlSend(res);
    return next();
  }

  if (/^\/hyperfokus(\/|$)/.test(pathname)) {
    if (SELF_REDIRECTING.includes(pathname.replace(/\/+$/, ''))) return next();
    if (params.has('lang')) {
      const lang = params.get('lang');
      params.delete('lang');
      const target = lang === 'en' && !isPtOnlyPath(pathname) ? `/en${pathname}` : pathname;
      return res.redirect(301, withQuery(target, params));
    }
    wrapHtmlSend(res);
  }
  return next();
}

module.exports = {
  PT_ONLY_PREFIXES,
  isPtOnlyPath,
  cleanHref,
  cleanHyperfokusLangLinks,
  hyperfokusLangMiddleware,
};
