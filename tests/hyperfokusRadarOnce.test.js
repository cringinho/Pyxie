// Um post por artigo no #radar: reenvios, trava perdida, disco sem escrita e falhas da API
// não podem repetir o anúncio (incidente: o mesmo artigo era postado a cada 15 min).
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Pasta de dados isolada ANTES de carregar os módulos (todos leem PYXIE_DATA_DIR na hora).
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-radar-once-'));
process.env.PYXIE_DATA_DIR = TMP;
process.env.HYPERFOKUS_AGENT_TOKEN = 'radar-once-token';

const express = require('express');
const { createHyperfokusRouter } = require('../src/routes/hyperfokusRoutes');
const radarBridge = require('../src/modules/hyperfokus/radarBridge');
const articleStore = require('../src/modules/hyperfokus/articleStore');
const autoPub = require('../scripts/hyperfokus_auto_publisher');

const posts = [];
let failNextSend = false;
const bridge = {
  client: {
    channels: {
      fetch: async () => ({
        send: async (payload) => {
          if (failNextSend) {
            failNextSend = false;
            throw new Error('discord_down');
          }
          posts.push(payload);
          return { id: `msg-${posts.length}` };
        },
      }),
    },
  },
};

const article = (slug, extra = {}) => ({
  title: `Artigo de teste ${slug}`,
  slug,
  metaDescription: 'Resumo do artigo de teste para o canal radar.',
  contentMarkdown: 'Parágrafo longo de teste para o radar editorial do Hyperfokus. '.repeat(5),
  categoryTags: ['Ciência'],
  ...extra,
});

(async () => {
  console.log('📰 Testes: um post por artigo no #radar...');
  const app = express();
  app.use('/', createHyperfokusRouter({ bridge }));
  const srv = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;
  const publish = (body) => fetch(`${base}/api/hyperfokus/agent/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Agent-Token': 'radar-once-token' },
    body: JSON.stringify(body),
  }).then((r) => r.json());

  try {
    // 1. O mesmo artigo reenviado (o publicador a cada 15 min) anuncia uma vez só.
    const first = await publish(article('reenvio'));
    assert.equal(first.radar.sent, true, JSON.stringify(first.radar));
    for (let i = 0; i < 4; i += 1) {
      const again = await publish(article('reenvio'));
      assert.equal(again.success, true);
      assert.equal(again.radar.sent, false);
      assert.equal(again.radar.reason, 'already_published');
    }
    assert.equal(posts.length, 1);
    // forceRadar continua possível quando alguém pede de propósito.
    const forced = await publish({ ...article('reenvio'), forceRadar: true });
    assert.equal(forced.radar.sent, true);
    assert.equal(posts.length, 2);
    console.log('  ✅ 1. Reenvio do mesmo artigo não repete o post (só com forceRadar).');

    // 2. Trava do artigo perdida (regravação, disco): o registro do radar ainda segura.
    const created = await publish(article('trava-perdida'));
    assert.equal(created.radar.sent, true);
    const before = posts.length;
    const id = created.article.id;
    const st = articleStore.loadJsonStore();
    delete st.articles[id].metadata.radarAnnouncedAt;
    articleStore.saveJsonStore(st);
    const dup = await radarBridge.announceToRadar(articleStore.getArticleById(id), { bridge });
    assert.equal(dup.sent, false);
    assert.equal(dup.reason, 'already_announced');
    assert.equal(posts.length, before);
    console.log('  ✅ 2. Sem a trava no artigo, o registro do radar impede o repost.');

    // 3. Registro impossível de gravar: não envia (melhor perder um anúncio que fazer spam).
    const ledger = radarBridge.ledgerFile();
    const saved = fs.readFileSync(ledger, 'utf8');
    fs.rmSync(ledger);
    fs.mkdirSync(`${ledger}.${process.pid}.tmp`, { recursive: true }); // o .tmp vira pasta: gravação falha
    const blockedArt = await articleStore.saveArticle({ ...article('sem-disco'), status: 'PUBLISHED' }, []);
    const blocked = await radarBridge.announceToRadar(blockedArt, { bridge });
    assert.equal(blocked.sent, false);
    assert.equal(blocked.reason, 'ledger_unavailable');
    assert.equal(posts.length, before);
    fs.rmSync(`${ledger}.${process.pid}.tmp`, { recursive: true, force: true });
    fs.writeFileSync(ledger, saved);
    console.log('  ✅ 3. Sem conseguir gravar o registro, nada é postado.');

    // 4. Falha do Discord libera a reserva: a próxima tentativa anuncia (uma vez).
    const flaky = await articleStore.saveArticle({ ...article('discord-instavel'), status: 'PUBLISHED' }, []);
    failNextSend = true;
    const failed = await radarBridge.announceToRadar(flaky, { bridge });
    assert.equal(failed.reason, 'send_failed');
    const retry = await radarBridge.announceToRadar(flaky, { bridge });
    assert.equal(retry.sent, true);
    const third = await radarBridge.announceToRadar(flaky, { bridge });
    assert.equal(third.sent, false);
    assert.equal(posts.length, before + 1);
    console.log('  ✅ 4. Falha no Discord permite nova tentativa, sem duplicar depois.');

    // 5. Publicador: sem conseguir gravar a fila, não chama a API.
    const qDir = fs.mkdtempSync(path.join(TMP, 'fila-'));
    const qFile = path.join(qDir, 'scheduled_articles.json');
    const due = { ...article('agendado'), publishAt: '2026-01-01T00:00:00Z', status: 'PENDING' };
    fs.writeFileSync(qFile, JSON.stringify({ articles: [due] }));
    fs.mkdirSync(`${qFile}.${process.pid}.tmp`);
    let calls = 0;
    const countingFetch = async (...args) => {
      calls += 1;
      return fetch(...args);
    };
    const noWrite = await autoPub.runScheduledPublish({ queueFile: qFile, apiBaseUrl: base, agentToken: 'radar-once-token', fetchImpl: countingFetch });
    assert.equal(noWrite.reason, 'queue_unwritable');
    assert.equal(calls, 0, 'nada publicado sem a fila gravada');
    fs.rmSync(`${qFile}.${process.pid}.tmp`, { recursive: true, force: true });
    console.log('  ✅ 5. Publicador não publica se a fila não puder ser gravada.');

    // 6. API falhando: no máximo MAX_ATTEMPTS tentativas, depois o item para (FAILED).
    const failingFetch = async () => {
      calls += 1;
      return { ok: false, status: 500, json: async () => ({ success: false, error: 'publish_failed' }) };
    };
    fs.writeFileSync(qFile, JSON.stringify({ articles: [{ ...due, slug: 'agendado-falha' }] }));
    calls = 0;
    const statuses = [];
    for (let i = 0; i < autoPub.MAX_ATTEMPTS + 2; i += 1) {
      const r = await autoPub.runScheduledPublish({ queueFile: qFile, apiBaseUrl: base, agentToken: 'x', fetchImpl: failingFetch });
      statuses.push(r.queueStatus || r.action);
    }
    assert.equal(calls, autoPub.MAX_ATTEMPTS);
    assert.deepStrictEqual(statuses, ['PENDING', 'PENDING', 'FAILED', 'noop', 'noop']);
    console.log('  ✅ 6. API instável: tentativas limitadas, sem loop a cada 15 min.');

    // 7. Caminho feliz do publicador: publica e anuncia uma vez; rodadas seguintes não fazem nada.
    fs.writeFileSync(qFile, JSON.stringify({ articles: [{ ...due, slug: 'agendado-ok' }] }));
    const postsBefore = posts.length;
    const ok = await autoPub.runScheduledPublish({ queueFile: qFile, apiBaseUrl: base, agentToken: 'radar-once-token' });
    assert.equal(ok.action, 'published');
    for (let i = 0; i < 3; i += 1) {
      assert.equal((await autoPub.runScheduledPublish({ queueFile: qFile, apiBaseUrl: base, agentToken: 'radar-once-token' })).action, 'noop');
    }
    assert.equal(posts.length, postsBefore + 1);
    assert.ok(posts.every((p) => p.allowedMentions && Array.isArray(p.allowedMentions.parse) && p.allowedMentions.parse.length === 0));
    console.log('  ✅ 7. Agendado publica e anuncia uma vez só, sem pingar ninguém.');

    console.log('📰 Radar: um post por artigo, tudo certo.');
  } finally {
    srv.close();
    fs.rmSync(TMP, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  fs.rmSync(TMP, { recursive: true, force: true });
  process.exit(1);
});
