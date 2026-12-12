const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadConsent(pathname) {
  const code = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'consent.js'), 'utf8');
  const listeners = {};
  const window = {
    location: { pathname, origin: 'https://pyxie.com.br' },
    dataLayer: [],
    addEventListener: (name, fn) => { listeners[name] = fn; },
  };
  const document = {
    documentElement: { getAttribute: () => 'pt-BR' },
    getElementById: () => null,
    createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
    body: { appendChild() {} },
    readyState: 'loading',
    addEventListener() {},
  };
  vm.runInNewContext(code, { window, document, localStorage: { getItem: () => null, setItem() {} }, console });
  return window.dataLayer;
}

test('GA4: slug ND sensível é redigido antes do page_view e consentimento nasce negado', () => {
  const layer = loadConsent('/hyperfokus/glossario/mutismo-situacional');
  const setCall = layer.find((a) => a[0] === 'set' && a[1] && a[1].page_path);
  assert.equal(setCall[1].page_path, '/hyperfokus/glossario/[redigido]');
  assert.equal(setCall[1].page_location, 'https://pyxie.com.br/hyperfokus/glossario/[redigido]');
  assert.ok(!JSON.stringify(layer).includes('mutismo-situacional'));
  const consent = layer.find((a) => a[0] === 'consent' && a[1] === 'default');
  assert.equal(consent[2].analytics_storage, 'denied');
  assert.equal(consent[2].ad_storage, 'denied');
});

test('GA4: artigo Hyperfokus e rota EN também são redigidos; página comum não muda', () => {
  assert.ok(JSON.stringify(loadConsent('/hyperfokus/brain-rot-ou-tdah')).includes('/hyperfokus/[redigido]'));
  assert.ok(JSON.stringify(loadConsent('/en/hyperfokus/glossario/audhd')).includes('/en/hyperfokus/glossario/[redigido]'));
  assert.ok(!JSON.stringify(loadConsent('/tarot')).includes('[redigido]'));
});

test('home carrega consent.js antes do gtag', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  assert.ok(html.indexOf('/js/consent.js') < html.indexOf('gtag/js'));
});
