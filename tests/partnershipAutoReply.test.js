const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  AUTO_DELETE_MS,
  matchesPartnershipQuestion,
  handlePartnershipQuestion,
  clearCooldowns,
} = require('../src/modules/partnerships/partnershipAutoReply');
const { mergeQuizQuestions } = require('../scripts/merge_quiz');

async function run() {
  // 1. Matcher de perguntas terminadas em "parceria?" / "partnership?"
  assert.equal(matchesPartnershipQuestion('Oi gente, como faz parceria?'), true);
  assert.equal(matchesPartnershipQuestion('Alguém sabe onde pede PARCERIA?  '), true);
  assert.equal(matchesPartnershipQuestion('Hey, how do I request a partnership?'), true);
  assert.equal(matchesPartnershipQuestion('parceria?'), true);
  assert.equal(matchesPartnershipQuestion('quero parceria mas sem interrogacao'), false);
  assert.equal(matchesPartnershipQuestion('parceria? depois outra frase'), false);
  assert.equal(matchesPartnershipQuestion('py!parceria?'), false);
  assert.equal(matchesPartnershipQuestion('/py-partner parceria?'), false);
  assert.equal(matchesPartnershipQuestion(''), false);

  // 2. TTL padrão é 3 minutos (180_000 ms)
  assert.equal(AUTO_DELETE_MS, 180000);

  // 3. Envia embed e agenda auto-delete
  clearCooldowns();
  let deleted = false;
  let repliedPayload = null;
  const fakeMsg = {
    content: 'Oi, vocês fazem parceria?',
    guild: { id: '1453890868980482090' },
    channelId: 'ch-test-1',
    author: { bot: false },
    async reply(payload) {
      repliedPayload = payload;
      return {
        async delete() {
          deleted = true;
        },
      };
    },
  };

  const sent = await handlePartnershipQuestion(fakeMsg, {
    getConfig: () => ({ channels: { requestChannelId: '123456789012345678' } }),
    now: 100000,
    ttlMs: 30,
  });
  assert.ok(sent, 'deveria responder com embed');
  assert.equal(repliedPayload.embeds.length, 1);
  const desc = repliedPayload.embeds[0].data.description;
  assert.ok(desc.includes('/py-partner'), 'deve explicar o comando /py-partner');
  assert.ok(desc.includes('<#123456789012345678>'), 'deve mencionar o canal de parcerias configurado');

  // Cooldown bloqueia disparo duplicado imediato no mesmo canal
  const dup = await handlePartnershipQuestion(fakeMsg, { now: 105000, ttlMs: 30 });
  assert.equal(dup, null, 'cooldown deve evitar spam no mesmo canal');

  // Aguarda auto-delete disparar
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(deleted, true, 'embed deve se apagar automaticamente após o TTL');

  // 4. Ignora bots e DMs
  const botRes = await handlePartnershipQuestion({ ...fakeMsg, channelId: 'ch-2', author: { bot: true } }, { now: 200000 });
  assert.equal(botRes, null);
  const dmRes = await handlePartnershipQuestion({ ...fakeMsg, channelId: 'ch-3', guild: null }, { now: 200000 });
  assert.equal(dmRes, null);

  // 5. mergeQuizQuestions preserva itens da VM e adiciona novos do repo sem duplicar
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-merge-quiz-'));
  const fileA = path.join(tmpDir, 'vm.json');
  const fileB = path.join(tmpDir, 'repo.json');
  const out = path.join(tmpDir, 'merged.json');
  fs.writeFileSync(fileA, JSON.stringify([
    { id: 'q1', pt: { question: 'Qual é a capital do Brasil?' } },
    { id: 'q2', pt: { question: 'Pergunta gerada só na VM?' } },
  ]));
  fs.writeFileSync(fileB, JSON.stringify([
    { id: 'q1', pt: { question: 'Qual é a capital do Brasil (repo)?' } },
    { id: 'q3', pt: { question: 'Pergunta nova do repo?' } },
  ]));
  const merged = mergeQuizQuestions(fileA, fileB, out);
  assert.equal(merged.length, 3, 'deve manter 2 da VM + 1 nova do repo sem duplicar');
  assert.equal(merged[0].id, 'q1', 'prioriza versão da VM');
  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log('✅ partnershipAutoReply e merge_quiz verificados com sucesso!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
