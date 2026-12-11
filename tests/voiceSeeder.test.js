const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Antes de carregar o cliente Groq: a fila espera 20 s entre chamadas fora dos testes.
process.env.GROQ_MIN_INTERVAL_MS = '20';
// Pasta de dados só deste teste. No deploy a pasta é compartilhada pela bateria inteira e o
// voiceBank.json podia chegar cheio (500 falas): aí o agendador não liga e o teste 4 falhava,
// travando o deploy em produção (2026-12-11).
process.env.PYXIE_DATA_DIR = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pyxie-voice-'));

console.log('⚡ Iniciando suíte de testes: Voice Seeder & Personalidade Kuromi Tsundere...');

// 1. Testando Voice Seeder Service
console.log('  🎙️ 1. Testando voiceSeederService (Acervo e Banco de Vozes)...');
const voiceSeeder = require('../src/services/voiceSeederService');

assert(Array.isArray(voiceSeeder.CATEGORIES), 'CATEGORIES deve ser um array');
assert(voiceSeeder.CATEGORIES.includes('daily'), 'Deve conter categoria daily');
assert(voiceSeeder.CATEGORIES.includes('work'), 'Deve conter categoria work');
assert(voiceSeeder.CATEGORIES.includes('tarot'), 'Deve conter categoria tarot');
assert(voiceSeeder.CATEGORIES.includes('quip'), 'Deve conter categoria quip');
assert(voiceSeeder.CATEGORIES.includes('animator'), 'Deve conter categoria animator');

const db = voiceSeeder.loadDatabase();
assert(db && Array.isArray(db.lines), 'Banco de vozes deve carregar array de lines');
assert(db.lines.length >= 10, `Deve ter pelo menos 10 falas base cadastradas, encontrou: ${db.lines.length}`);

// Paridade bilíngue em todas as falas cadastradas
for (const line of db.lines) {
  assert(line.id, 'Toda fala deve ter um ID');
  assert(line.category, `Fala ${line.id} deve ter categoria`);
  assert(typeof line.pt === 'string' && line.pt.trim().length > 0, `Fala ${line.id} deve ter texto em PT`);
  assert(typeof line.en === 'string' && line.en.trim().length > 0, `Fala ${line.id} deve ter texto em EN`);
  assert(typeof line.active === 'boolean', `Fala ${line.id} deve ter flag active booleana`);
}
console.log(`    ✅ 1. ${db.lines.length} falas validadas com sucesso e paridade bilíngue.`);

// 2. Testando getRandomLine e fallbacks
console.log('  🎲 2. Testando seleção aleatória de falas (getRandomLine)...');
const ptDaily = voiceSeeder.getRandomLine('daily', 'pt');
const enDaily = voiceSeeder.getRandomLine('daily', 'en');
assert(typeof ptDaily === 'string' && ptDaily.length > 0, 'getRandomLine daily PT deve retornar string');
assert(typeof enDaily === 'string' && enDaily.length > 0, 'getRandomLine daily EN deve retornar string');

const ptQuip = voiceSeeder.getRandomLine('quip', 'pt');
assert(typeof ptQuip === 'string' && ptQuip.length > 0, 'getRandomLine quip PT deve retornar string');

const ptAny = voiceSeeder.getRandomLine(null, 'pt');
assert(typeof ptAny === 'string' && ptAny.length > 0, 'getRandomLine genérico deve retornar string');
console.log('    ✅ 2. getRandomLine validado em todas as categorias e idiomas.');

// 3. Testando toggling e edição de falas
console.log('  ⚙️ 3. Testando moderação (toggleLine, editLine, deleteLine)...');
const firstLine = db.lines[0];
const originalActive = firstLine.active;

const toggled = voiceSeeder.toggleLine(firstLine.id, !originalActive);
assert(toggled && toggled.active === !originalActive, 'toggleLine deve inverter estado');

// Restaurar estado
voiceSeeder.toggleLine(firstLine.id, originalActive);
assert(voiceSeeder.loadDatabase().lines.find((l) => l.id === firstLine.id).active === originalActive, 'Estado deve ser restaurado');

// Testando cleanLine
const rawDirty = '  "Tsc! Não me faça perder meu tempo!"  ';
const cleaned = voiceSeeder.cleanLine(rawDirty);
assert(!cleaned.startsWith('"') && !cleaned.endsWith('"'), 'cleanLine deve remover aspas envolventes');
assert(cleaned.includes('Tsc!'), 'cleanLine deve manter conteúdo principal');
console.log('    ✅ 3. Operações de moderação e sanitização de falas validadas.');

// 4. Testando Telemetria e Agendador
console.log('  ⏱️ 4. Testando status e ciclo de vida do Agendador Groq...');
const status = voiceSeeder.getStatus();
assert(typeof status.totalLines === 'number' && status.totalLines > 0, 'Status deve reportar totalLines');
assert(typeof status.activeCount === 'number' && status.activeCount > 0, 'Status deve reportar activeCount');
assert(typeof status.schedulerRunning === 'boolean', 'Status deve reportar schedulerRunning');
assert(typeof status.model === 'string' && status.model.length > 0, 'Status deve indicar modelo Groq');

process.env.GROQ_API_KEY = 'test-key';
voiceSeeder.startScheduler();
assert(voiceSeeder.getStatus().schedulerRunning === true, 'Scheduler deve estar rodando após startScheduler');
voiceSeeder.stopScheduler();
assert(voiceSeeder.getStatus().schedulerRunning === false, 'Scheduler deve parar após stopScheduler');
console.log('    ✅ 4. Ciclo de vida do agendador Groq verificado com sucesso.');

// 5. Testando utilitários de voz e dicas tsundere
console.log('  ✨ 5. Testando pyxieVoice.js e persona Kuromi...');
const pyxieVoice = require('../src/utils/pyxieVoice');
assert(Array.isArray(pyxieVoice.ROTATING_TIPS.pt), 'ROTATING_TIPS.pt deve ser um array');
assert(Array.isArray(pyxieVoice.ROTATING_TIPS.en), 'ROTATING_TIPS.en deve ser um array');
assert.equal(pyxieVoice.ROTATING_TIPS.pt.length, pyxieVoice.ROTATING_TIPS.en.length, 'Paridade no número de dicas rotativas');

for (const tip of pyxieVoice.ROTATING_TIPS.pt) {
  assert(!tip.includes('supervisão dramática'), `Dica PT não deve conter "supervisão dramática": ${tip}`);
}
for (const tip of pyxieVoice.ROTATING_TIPS.en) {
  assert(!tip.includes('supervisão dramática'), `Dica EN não deve conter "supervisão dramática": ${tip}`);
}

const footer = pyxieVoice.pyxieFooter('Base Text', 'pt');
assert(footer.startsWith('Base Text • '), 'Footer deve anexar dica rotativa');
assert(pyxieVoice.ROTATING_TIPS.pt.includes(footer.slice('Base Text • '.length)), 'Footer usa uma dica da lista');
assert.notEqual(pyxieVoice.pyxieFooter('Base Text', 'pt'), footer, 'Duas dicas seguidas não se repetem');
console.log('    ✅ 5. Persona Kuromi e dicas de rodapé validadas com sucesso.');

// 6. Testando endpoints de rotas do Dashboard
console.log('  🌐 6. Testando declaração das rotas de voz no Dashboard...');
const dashboardRoutesContent = fs.readFileSync(path.join(__dirname, '../src/routes/dashboardRoutes.js'), 'utf8');
assert(dashboardRoutesContent.includes("router.get('/api/dashboard/global/voice'"), 'Deve conter rota GET /api/dashboard/global/voice');
assert(dashboardRoutesContent.includes("router.post('/api/dashboard/global/voice/generate'"), 'Deve conter rota POST /api/dashboard/global/voice/generate');
assert(dashboardRoutesContent.includes("router.put('/api/dashboard/global/voice/lines/:id'"), 'Deve conter rota PUT /api/dashboard/global/voice/lines/:id');
assert(dashboardRoutesContent.includes("router.delete('/api/dashboard/global/voice/lines/:id'"), 'Deve conter rota DELETE /api/dashboard/global/voice/lines/:id');
assert(dashboardRoutesContent.includes("error: 'line_rejected'"), 'Edição recusada pelo filtro responde erro em vez de fingir sucesso');
console.log('    ✅ 6. Rotas HTTP do painel validadas.');

// 7. Contexto: fala do banco serve para qualquer pessoa, hora e carta
console.log('  🧭 7. Testando filtro de contexto e revisão do banco...');
assert.equal(voiceSeeder.contextProblem('daily', 'Bom dia! Pega as suas moedas.'), 'time_of_day');
assert.equal(voiceSeeder.contextProblem('daily', 'Sete dias seguidos, quem diria.'), 'specific_number');
assert.equal(voiceSeeder.contextProblem('daily', 'Toca no botão e pega a recompensa.'), 'wrong_situation', 'A fala aparece depois da ação');
assert.equal(voiceSeeder.contextProblem('daily', 'You remembered your diary today.'), 'wrong_situation', '"diary" é tradução errada de "diário"');
assert.equal(voiceSeeder.contextProblem('work', 'Você errou tudo e ficou sem salário.'), 'wrong_situation', 'Fala de trabalho só aparece no acerto');
assert.equal(voiceSeeder.contextProblem('tarot', 'A Torre de novo? Que azar.'), 'specific_card');
assert.equal(voiceSeeder.contextProblem('tarot', 'Carta virada. Finge que não fiquei curiosa.'), null);
assert.equal(voiceSeeder.contextProblem('quip', 'Bom dia pra quem?'), null, 'Categorias que nenhum comando usa não são avaliadas');
for (const line of voiceSeeder.BASELINE_LINES) {
  assert.equal(voiceSeeder.lineProblem(line), null, `Fala base com problema de persona ou contexto: ${line.pt}`);
}

const oldBank = {
  lines: [
    { id: 'voice_a', category: 'daily', pt: 'Bom dia! Suas moedas chegaram.', en: 'Good morning! Your coins are here.', active: true },
    { id: 'voice_b', category: 'work', pt: 'Ora, ora, um mero mortal terminou o turno.', en: 'Well, well, a mere mortal finished the shift.', active: true },
    { id: 'voice_c', category: 'tarot', pt: 'Carta virada. Finge que não fiquei curiosa.', en: 'Card flipped. Pretend I was not curious.', active: true },
    { id: 'voice_d', category: 'quip', pt: 'Bom dia pra quem? Ainda tô de mau humor.', en: 'Good morning to whom? I am still grumpy.', active: true },
  ],
};
assert.equal(voiceSeeder.migrateBank(oldBank), true);
assert.equal(oldBank.version, voiceSeeder.BANK_VERSION);
assert.deepEqual(
  oldBank.lines.map((l) => [l.active, l.flag || null]),
  [[false, 'time_of_day'], [false, 'archaic_villain'], [true, null], [true, null]],
  'Falas fora de contexto ou de persona saem de circulação com o motivo marcado'
);
assert.equal(voiceSeeder.migrateBank(oldBank), false, 'A revisão roda uma vez só');
console.log('    ✅ 7. Contexto e revisão do banco validados.');

// 8. Geração com revisão, edição recusada e banco compartilhado entre os dois processos
(async () => {
  console.log('  🤖 8. Testando geração revisada, edição e leitura entre processos...');
  const os = require('node:os');
  const previousDir = process.env.PYXIE_DATA_DIR;
  const originalFetch = global.fetch;
  const originalLog = console.log;
  process.env.PYXIE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pyxie-voicebank-'));
  try {
    const bankFile = path.join(process.env.PYXIE_DATA_DIR, 'voiceBank.json');
    const fresh = voiceSeeder.loadDatabase();
    assert.equal(fresh.version, voiceSeeder.BANK_VERSION);

    // Outro processo (o site) grava uma fala: o bot enxerga sem reiniciar.
    const fromSite = JSON.parse(fs.readFileSync(bankFile, 'utf8'));
    fromSite.lines.push({ id: 'voice_site', category: 'tarot', pt: 'Fala gravada pelo outro processo.', en: 'Line written by the other process.', active: true });
    fs.writeFileSync(bankFile, JSON.stringify(fromSite));
    const later = new Date(Date.now() + 5000);
    fs.utimesSync(bankFile, later, later);
    assert.ok(voiceSeeder.loadDatabase().lines.some((l) => l.id === 'voice_site'), 'Banco gravado por outro processo deve ser relido');

    // Edição que o filtro recusa avisa quais campos falharam e não altera a fala
    const target = voiceSeeder.loadDatabase().lines[0];
    const refused = voiceSeeder.editLine(target.id, { pt: 'Claro! Aqui está a sua recompensa.', en: target.en });
    assert.deepEqual(refused, { rejected: ['pt'] });
    assert.equal(voiceSeeder.loadDatabase().lines[0].pt, target.pt);

    // Geração: só entra o par que passa no filtro e na revisão
    let generated = {};
    let verdict = '{"ok":true}';
    let reviews = 0;
    global.fetch = async (url, init) => {
      if (String(url).endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'qwen/qwen3.8-27b' }] }), { status: 200 });
      const body = JSON.parse(init.body);
      const isReview = body.messages[0].content.startsWith('Você é revisor');
      if (isReview) reviews++;
      const content = isReview ? verdict : JSON.stringify(generated);
      return new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: generated.cut ? 'length' : 'stop' }] }), { status: 200 });
    };
    console.log = () => {};
    const good = {
      category: 'daily',
      pt: 'Expediente encerrado sem nenhum incêndio no escritório? Quase fiquei orgulhosa de você, não espalha.',
      en: 'Workday closed with no office fires? I was almost proud of you, do not spread that.',
    };
    generated = good;
    const entry = await voiceSeeder.generateSingleLine('work');
    assert.equal(entry.pt, good.pt);
    assert.equal(entry.category, 'work', 'A categoria é a pedida, não a que o modelo devolveu');
    assert.equal(reviews, 1);

    verdict = '{"ok":false,"problem":"inglês diz outra coisa"}';
    assert.equal(await voiceSeeder.generateSingleLine('work'), null, 'Par reprovado na revisão não entra');
    verdict = '{"ok":true}';

    reviews = 0;
    generated = { pt: 'Bom dia! O expediente acabou e você sobreviveu, que surpresa.', en: 'Good morning! The workday is over and you survived, what a surprise.' };
    assert.equal(await voiceSeeder.generateSingleLine('work'), null, 'Fala presa a um horário não entra');
    generated = { pt: good.en, en: good.pt };
    assert.equal(await voiceSeeder.generateSingleLine('work'), null, 'Par com os idiomas trocados não entra');
    generated = { ...good, cut: true };
    assert.equal(await voiceSeeder.generateSingleLine('work'), null, 'Resposta cortada pelo limite de tokens não entra');
    assert.equal(reviews, 0, 'Fala recusada pelo filtro nem gasta a chamada de revisão');

    generated = {
      pt: 'Baralho embaralhado e eu fingindo que não fiquei curiosa com o que saiu pra você.',
      en: 'Deck shuffled and I am pretending that your draw does not make me curious.',
    };
    const before = voiceSeeder.loadDatabase().lines.length;
    const batch = await voiceSeeder.generateBatch({ count: 1, category: 'tarot' });
    assert.equal(batch.added, 1);
    assert.equal(batch.generated, 1, 'O painel lê "generated": sem ele mostrava "0 falas geradas"');
    assert.equal(voiceSeeder.loadDatabase().lines.length, before + 1);
    const again = await voiceSeeder.generateBatch({ count: 1, category: 'tarot' });
    assert.equal(again.added, 0, 'Fala repetida não entra duas vezes');
    assert.equal(again.rejected, 1);
    console.log = originalLog;
    console.log('    ✅ 8. Geração revisada, edição recusada e banco entre processos validados.');
  } finally {
    global.fetch = originalFetch;
    console.log = originalLog;
    if (previousDir === undefined) delete process.env.PYXIE_DATA_DIR;
    else process.env.PYXIE_DATA_DIR = previousDir;
  }
  console.log('🎉 Todos os testes de Voz e Personalidade da Pyxie passaram com 100% de sucesso!\n');
})().catch((err) => {
  console.error('❌ Falha nos testes do gerador de falas:', err);
  process.exit(1);
});
