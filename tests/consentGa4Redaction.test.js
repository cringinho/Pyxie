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

test('GA4: aceitar no banner dispara um page_view de verdade, recusar não', () => {
  function loadInteractive(pathname) {
    const code = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'consent.js'), 'utf8');
    const buttons = [];
    const window = {
      location: { pathname, origin: 'https://pyxie.com.br' },
      dataLayer: [],
      addEventListener() {},
    };
    const document = {
      documentElement: { getAttribute: () => 'pt-BR' },
      getElementById: () => null,
      createElement: (tag) => {
        const el = {
          tag, style: {}, children: [],
          setAttribute() {},
          appendChild(child) { this.children.push(child); },
          addEventListener(name, fn) { if (name === 'click') buttons.push(fn); },
        };
        return el;
      },
      body: { appendChild() {} },
      readyState: 'complete',
      addEventListener() {},
    };
    vm.runInNewContext(code, { window, document, localStorage: { getItem: () => null, setItem() {} }, console });
    return { layer: window.dataLayer, buttons };
  }

  // Botões na ordem do banner: [Só os necessários, Aceitar].
  const accepted = loadInteractive('/achadinhos/fone-bluetooth-inova-fon-12967-vale-a-pena');
  assert.equal(accepted.buttons.length, 2);
  accepted.buttons[1]();
  const pageViews = accepted.layer.filter((a) => a[0] === 'event' && a[1] === 'page_view');
  assert.equal(pageViews.length, 1, 'aceitar emite exatamente um page_view');
  const update = accepted.layer.find((a) => a[0] === 'consent' && a[1] === 'update');
  assert.equal(update[2].analytics_storage, 'granted');

  const refused = loadInteractive('/cringelandia');
  refused.buttons[0]();
  assert.equal(refused.layer.filter((a) => a[0] === 'event' && a[1] === 'page_view').length, 0, 'recusar não emite page_view');

  const sensitive = loadInteractive('/hyperfokus/glossario/mutismo-situacional');
  sensitive.buttons[1]();
  const sensitiveView = sensitive.layer.find((a) => a[0] === 'event' && a[1] === 'page_view');
  assert.equal(sensitiveView[2].page_path, '/hyperfokus/glossario/[redigido]', 'page_view pós-aceite mantém a redação');
  assert.ok(!JSON.stringify(sensitive.layer).includes('mutismo-situacional'));
});

test('home carrega consent.js antes do gtag', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  assert.ok(html.indexOf('/js/consent.js') < html.indexOf('gtag/js'));
});
