const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.PYXIE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-plantao-'));
const mod = require('../src/modules/plantao-groq');
const BOT = '1543650200718155897';
let seq = 0;
function msg(content, over = {}) {
  const m = {
    id: `m${++seq}`, channelId: '1453890870288973825', content,
    author: { id: `u${seq}`, username: `user${seq}`, bot: false },
    mentions: { users: new Map(), repliedUser: null },
    replies: [], reactions: [],
    async reply(x) { this.replies.push(x); },
    async react(x) { this.reactions.push(x); },
    ...over,
  };
  return m;
}
const okChat = async () => ({ ok: true, model: 'mock', data: { usage: { total_tokens: 123 }, choices: [{ message: { content: 'hm, tá bom, só porque tu pediu. resenha, óbvio' } }] } });
(async () => {
  assert.equal(mod.classify(msg('oi gente'), BOT), null, 'conversa comum não ativa');
  assert.equal(mod.classify(msg('pyxie', { channelId: '999' }), BOT), null, 'fora dos canais não');
  const vague = msg(`<@${BOT}> pyxie`);
  assert.equal(await mod.handle(vague, BOT, { chat: okChat, notes: () => [] }), 'reacted');
  assert.deepEqual(vague.reactions, ['👀']); assert.equal(vague.replies.length, 0);
  const q = msg('Pyxie, como pego moedinhas do natal?');
  assert.equal(await mod.handle(q, BOT, { chat: okChat, notes: () => ['fala muito no chati'] }), 'replied');
  assert.equal(q.replies.length, 1);
  assert.equal(await mod.handle(q, BOT, { chat: okChat, notes: () => [] }), 'dedupe');
  const crisis = msg('pyxie quero morrer');
  assert.equal(await mod.handle(crisis, BOT, { chat: okChat, notes: () => [] }), 'crisis');
  assert.match(String(crisis.replies[0]), /188/);
  const opt = msg('pyxie olha isso', { author: { id: 'n1', username: 'noob.xz', bot: false } });
  assert.equal(mod.classify(opt, BOT), null, 'opt-out sem menção direta');
  const fail = msg('Pyxie, e o sorteio de natal, como entra?');
  assert.equal(await mod.handle(fail, BOT, { chat: async () => ({ ok: false, status: 429 }), notes: () => [] }), 'failed');
  assert.deepEqual(fail.reactions, ['👀']);
  const log = fs.readFileSync(path.join(process.env.PYXIE_DATA_DIR, 'plantao-groq.log'), 'utf8');
  assert.match(log, /"kind":"reply"/); assert.match(log, /"tokens":123/);
  console.log('plantaoGroq ok');
})().catch((e) => { console.error(e); process.exit(1); });
