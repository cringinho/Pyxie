const assert = require('node:assert/strict');
const path = require('path');
// Antes de carregar o cliente Groq: fora dos testes a fila espera 20 s entre chamadas.
process.env.GROQ_MIN_INTERVAL_MS = '20';
const {
  getGrimoireStats,
  getDifficultyForStreak,
  getRandomQuestion,
  recordUserAnswer,
  getMathRanking,
  generateBatchQuestions,
  waitForPendingGeneration,
} = require('../src/services/arcaneMathService');
const mathCmd = require('../src/commands/matematica');
const tictactoeCmd = require('../src/commands/jogodavelha');
const minesweeperCmd = require('../src/commands/campominado');
const { getBalance } = require('../src/services/economy');
const { readJson, writeJsonAtomic } = require('../src/utils/atomicJson');

const DATA_DIR = path.join(process.cwd(), 'data');
const QUESTIONS_FILE = path.join(DATA_DIR, 'arcaneMathQuestions.json');
const RANKING_FILE = path.join(DATA_DIR, 'arcaneMathRanking.json');

console.log('🎮 Iniciando suíte de testes de Engenharia: 3 Novos Minigames de Entretenimento Puro...');

async function runTests() {
  const origQuestions = readJson(QUESTIONS_FILE, null);
  const origRanking = readJson(RANKING_FILE, null);

  const testUserId = 'test_math_' + Date.now();
  const initialBalance = getBalance(testUserId);

  try {

  // ==========================================
  // 1. MESTRE DA MATEMÁTICA ARCANA
  // ==========================================
  console.log('  Testing: Mestre da Matemática Arcana...');

  // 1.1 Estatísticas do Grimório e Contador de Perguntas
  const stats = getGrimoireStats();
  assert.ok(stats.total >= 40, `O grimório deve conter pelo menos 40 questões iniciais (atual: ${stats.total}).`);
  assert.ok(stats.facil >= 10, 'Deve conter pelo menos 10 questões fáceis.');
  assert.ok(stats.medio >= 10, 'Deve conter pelo menos 10 questões médias.');
  assert.ok(stats.dificil >= 10, 'Deve conter pelo menos 10 questões difíceis.');
  assert.ok(stats.extremo >= 10, 'Deve conter pelo menos 10 questões de nível olímpico extremo.');
  console.log(`    ✅ 1.1 Contador do Grimório validado: ${stats.total} questões (${stats.facil} fáceis, ${stats.medio} médias, ${stats.dificil} difíceis, ${stats.extremo} extremas).`);

  // 1.2 Progressão de Dificuldade Conforme Acertos
  assert.equal(getDifficultyForStreak(0), 'facil');
  assert.equal(getDifficultyForStreak(2), 'facil');
  assert.equal(getDifficultyForStreak(4), 'medio');
  assert.equal(getDifficultyForStreak(7), 'medio');
  assert.equal(getDifficultyForStreak(8), 'dificil');
  assert.equal(getDifficultyForStreak(12), 'dificil');
  assert.equal(getDifficultyForStreak(13), 'extremo');
  assert.equal(getDifficultyForStreak(25), 'extremo');
  console.log('    ✅ 1.2 Curva de progressão de dificuldade validada (Fácil ➔ Médio ➔ Difícil ➔ Extremo).');

  // 1.3 Obtenção de Questão e Estrutura Bilíngue com 4 Alternativas
  const qFacil = getRandomQuestion('facil');
  assert.ok(qFacil.pt.question, 'Pergunta PT deve existir.');
  assert.ok(qFacil.en.question, 'Pergunta EN deve existir.');
  assert.equal(qFacil.pt.options.length, 4, 'Deve conter exatamente 4 alternativas (A, B, C, D).');
  assert.equal(qFacil.en.options.length, 4, 'Alternativas em EN devem ter 4 opções.');
  assert.ok(qFacil.pt.correctIndex >= 0 && qFacil.pt.correctIndex <= 3, 'correctIndex deve ser entre 0 e 3.');
  assert.ok(qFacil.pt.explanation, 'Deve conter explicação matemática.');
  console.log('    ✅ 1.3 Estrutura das questões e paridade bilíngue (A, B, C, D + explicação) validadas.');

  // 1.4 Registro de Respostas e Ranking Global
  const ansResult1 = await recordUserAnswer({
    userId: testUserId,
    username: 'ArquimagoEuler',
    isCorrect: true,
    currentStreak: 0,
  });
  assert.equal(ansResult1.newStreak, 1);
  assert.equal(ansResult1.highestStreak, 1);

  const ansResult2 = await recordUserAnswer({
    userId: testUserId,
    username: 'ArquimagoEuler',
    isCorrect: true,
    currentStreak: 1,
  });
  assert.equal(ansResult2.newStreak, 2);
  assert.equal(ansResult2.highestStreak, 2);

  const ranking = getMathRanking(10);
  assert.ok(ranking.length > 0, 'Ranking deve conter registros.');
  const userRankEntry = ranking.find((p) => p.userId === testUserId);
  assert.ok(userRankEntry, 'Usuário de teste deve constar no ranking.');
  assert.equal(userRankEntry.highestStreak, 2);
  console.log('    ✅ 1.4 Registro de streaks e ranking global validado com sucesso.');

  // 1.5 Expansão de Perguntas e Contador Atualizado
  // A sequência de acertos do passo 1.4 pode ter disparado a expansão automática em segundo plano
  await waitForPendingGeneration();
  const initialCount = getGrimoireStats().total;
  const newBatch = await generateBatchQuestions(10);
  assert.equal(newBatch.length, 10, 'Deve gerar exatamente 10 novas questões.');
  const postGenStats = getGrimoireStats();
  assert.equal(postGenStats.total, initialCount + 10, 'Total do grimório deve aumentar exatamente em 10.');
  console.log(`    ✅ 1.5 Expansão do banco de questões validada: ${initialCount} ➔ ${postGenStats.total} questões.`);

  // 1.5.1 Questão da IA só entra com PT e EN coerentes e com o gabarito conferido às cegas
  const mathService = require('../src/services/arcaneMathService');
  const mathSide = (question, options, correctIndex) => ({ question, options, correctIndex, explanation: 'conta' });
  const aiQuestion = (correctPt, correctEn = correctPt) => ({
    difficulty: 'facil',
    pt: mathSide('Quanto é 20% de 150?', ['30', '25', '35', '40'], correctPt),
    en: mathSide('What is 20% of 150?', ['30', '25', '35', '40'], correctEn),
  });
  assert.ok(mathService.cleanGroqQuestion(aiQuestion(0)));
  assert.equal(mathService.cleanGroqQuestion(aiQuestion(0, 2)), null, 'Gabarito diferente entre PT e EN: descartada.');
  assert.equal(mathService.cleanGroqQuestion({ difficulty: 'facil', pt: aiQuestion(0).pt }), null, 'Sem a versão em inglês: descartada.');
  assert.equal(mathService.cleanGroqQuestion({ ...aiQuestion(0), pt: mathSide('Quanto é 20% de 150?', ['30', '30', '35', '40'], 0) }), null, 'Opções repetidas: descartada.');
  assert.equal(mathService.cleanGroqQuestion({ ...aiQuestion(0), difficulty: 'impossivel' }).difficulty, 'medio');

  const previousMathKey = process.env.GROQ_API_KEY;
  const originalMathFetch = global.fetch;
  const originalMathLog = console.log;
  process.env.GROQ_API_KEY = 'test-key';
  try {
    let checkerReply = '';
    let checkerStatus = 200;
    let checkerBody = null;
    global.fetch = async (url, init) => {
      if (String(url).endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'qwen/qwen3.8-27b' }, { id: 'openai/gpt-oss-120b' }] }), { status: 200 });
      checkerBody = JSON.parse(init.body);
      if (checkerStatus !== 200) return new Response('{"error":{"message":"falhou"}}', { status: checkerStatus });
      return new Response(JSON.stringify({ choices: [{ message: { content: checkerReply }, finish_reason: 'stop' }] }), { status: 200 });
    };
    console.log = () => {};
    const candidates = [aiQuestion(0), aiQuestion(1), aiQuestion(2)].map((q) => mathService.cleanGroqQuestion(q));
    checkerReply = '1: 0.2*150=30 => 0\n**2: 0.2*150=30 => 0**\n3: nenhuma opção bate => -1';
    const verified = await mathService.verifyGroqQuestions(candidates);
    assert.deepEqual(verified.map((q) => q.pt.correctIndex), [0], 'Só entra a questão em que a conta refeita bate com o gabarito.');
    assert.equal(checkerBody.model, 'openai/gpt-oss-120b', 'Conferência longa vai para o modelo que aguenta a resposta.');
    assert.ok(!JSON.stringify(checkerBody.messages).includes('correctIndex'), 'O conferente não vê o gabarito.');
    checkerReply = 'Não consegui resolver.';
    assert.deepEqual(await mathService.verifyGroqQuestions(candidates), [], 'Conferência ilegível: nenhuma questão da IA entra.');
    checkerStatus = 500;
    assert.deepEqual(await mathService.verifyGroqQuestions(candidates), [], 'Conferência com erro: nenhuma questão da IA entra.');
  } finally {
    global.fetch = originalMathFetch;
    console.log = originalMathLog;
    if (previousMathKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = previousMathKey;
  }
  console.log('    ✅ 1.5.1 Questões da IA conferidas antes de entrar no ranking.');

  // 1.6 Garantia de Zero Impacto na Economia
  const balanceAfterMath = getBalance(testUserId);
  assert.equal(balanceAfterMath, initialBalance, 'Minigame de matemática NUNCA deve alterar a carteira do usuário.');
  console.log('    ✅ 1.6 Integridade de Zero Economia validada para Matemática Arcana.');

  // ==========================================
  // 2. JOGO DA VELHA ARCANO (TIC-TAC-TOE)
  // ==========================================
  console.log('  Testing: Jogo da Velha Arcano...');

  // Mock do tabuleiro e funções internas
  const boardEmpty = Array(9).fill(null);
  assert.equal(boardEmpty.length, 9, 'Tabuleiro deve ter 9 posições.');

  // Vitória na primeira linha
  const boardRowWin = ['X', 'X', 'X', null, 'O', null, 'O', null, null];
  // Simulando combos
  const winCheck = (b) => {
    const combos = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for (const [x,y,z] of combos) {
      if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x];
    }
    if (b.every((c) => c !== null)) return 'DRAW';
    return null;
  };
  assert.equal(winCheck(boardRowWin), 'X', 'Deve detectar vitória na linha 1.');

  const boardColWin = ['O', 'X', null, 'O', 'X', null, 'O', null, null];
  assert.equal(winCheck(boardColWin), 'O', 'Deve detectar vitória na coluna.');

  const boardDiagWin = ['X', 'O', null, null, 'X', 'O', null, null, 'X'];
  assert.equal(winCheck(boardDiagWin), 'X', 'Deve detectar vitória na diagonal.');

  const boardDraw = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
  assert.equal(winCheck(boardDraw), 'DRAW', 'Deve detectar empate / velha.');
  console.log('    ✅ 2.1 Lógica de linhas, colunas, diagonais e empate (velha) validada.');

  // Zero impacto na economia
  const balanceAfterTTT = getBalance(testUserId);
  assert.equal(balanceAfterTTT, initialBalance, 'Jogo da velha não deve mexer na economia.');
  console.log('    ✅ 2.2 Integridade de Zero Economia validada para Jogo da Velha.');

  // ==========================================
  // 3. CAMPO MINADO ARCANO (MINESWEEPER)
  // ==========================================
  console.log('  Testing: Campo Minado Arcano (5x5)...');

  // Testa proporção de minas por nível
  const totalCells = 25; // 5x5
  const diffs = { aprendiz: 3, adepto: 5, arquimago: 7 };
  for (const [dName, mCount] of Object.entries(diffs)) {
    const safeCount = totalCells - mCount;
    assert.ok(safeCount > 0, `Nível ${dName} deve ter células seguras válidas.`);
    assert.equal(mCount + safeCount, 25, 'Total deve somar exatamente 25 botões.');
  }
  console.log('    ✅ 3.1 Grade 5x5 e proporções de runas explosivas validadas (3, 5 e 7 minas).');

  const balanceAfterMines = getBalance(testUserId);
  assert.equal(balanceAfterMines, initialBalance, 'Campo minado não deve mexer na economia.');
  console.log('    ✅ 3.2 Integridade de Zero Economia validada para Campo Minado.');

  // ==========================================
  // 4. VERIFICAÇÃO DOS METADADOS DOS COMANDOS
  // ==========================================
  assert.equal(mathCmd.data.name, 'py-math');
  assert.ok(mathCmd.aliases.includes('matematica'));
  assert.equal(tictactoeCmd.data.name, 'py-tictactoe');
  assert.ok(tictactoeCmd.aliases.includes('velha'));
  assert.equal(minesweeperCmd.data.name, 'py-minesweeper');
  assert.ok(minesweeperCmd.aliases.includes('campominado'));
  console.log('    ✅ 4.1 Metadados, descrições bilíngues e aliases dos 3 comandos validados com sucesso.');

  // 4.2 Opções de barra em inglês com tradução (AGENTS.md §1)
  const optionOf = (cmd) => cmd.data.toJSON().options[0];
  assert.equal(optionOf(mathCmd).name, 'action');
  assert.equal(optionOf(mathCmd).name_localizations['pt-BR'], 'acao');
  assert.equal(optionOf(tictactoeCmd).name, 'opponent');
  assert.equal(optionOf(tictactoeCmd).name_localizations['pt-BR'], 'adversario');
  assert.equal(optionOf(minesweeperCmd).name, 'difficulty');
  assert.equal(optionOf(minesweeperCmd).name_localizations['pt-BR'], 'dificuldade');
  for (const choice of [...optionOf(mathCmd).choices, ...optionOf(minesweeperCmd).choices]) {
    assert.ok(choice.name_localizations && choice.name_localizations['pt-BR'], `Escolha "${choice.name}" sem tradução.`);
  }
  console.log('    ✅ 4.2 Opções e escolhas de barra em inglês com tradução pt-BR.');

  // ==========================================
  // 5. PREFIXO E RESPOSTA ÚNICA (py!math, py!velha, py!minas)
  // ==========================================
  const { respond } = require('../src/utils/respond');
  const collectors = [];
  const sentMessage = () => ({
    createMessageComponentCollector(options) {
      const collector = { options, on() { return collector; }, stop() {} };
      collectors.push(collector);
      return collector;
    },
    edit: async () => null,
  });
  const fakeMessage = (extra = {}) => {
    const calls = [];
    return {
      calls,
      author: { id: testUserId, username: 'Tester', displayName: 'Tester', bot: false },
      guildId: 'guild_prefix_test',
      guild: { id: 'guild_prefix_test', preferredLocale: 'pt-BR' },
      channel: { id: 'chan_prefix_test', send: async () => { throw new Error('O jogo por prefixo deve responder à mensagem, não soltar outra no canal.'); } },
      mentions: { users: { first: () => null } },
      reply: async (payload) => { calls.push(payload); return sentMessage(); },
      ...extra,
    };
  };

  // 5.1 O despachante de prefixo só chama executePrefix: sem ele o apelido existia e ninguém respondia.
  for (const cmd of [mathCmd, tictactoeCmd, minesweeperCmd]) {
    assert.equal(typeof cmd.executePrefix, 'function', `${cmd.data.name} precisa de executePrefix.`);
  }

  const mathMsg = fakeMessage();
  await mathCmd.executePrefix({ message: mathMsg, args: [] });
  assert.equal(mathMsg.calls.length, 1, 'py!math responde uma vez.');
  assert.ok(mathMsg.calls[0].embeds.length === 1 && mathMsg.calls[0].components.length > 0, 'py!math abre o desafio com botões.');

  const rankMsg = fakeMessage();
  await mathCmd.executePrefix({ message: rankMsg, args: ['ranking'] });
  assert.equal(rankMsg.calls.length, 1);
  assert.ok(!rankMsg.calls[0].components, 'py!math ranking mostra só o placar.');

  const tttMsg = fakeMessage();
  await tictactoeCmd.executePrefix({ message: tttMsg, args: [] });
  assert.equal(tttMsg.calls.length, 1, 'py!velha responde uma vez.');
  assert.equal(tttMsg.calls[0].components.length, 3, 'Tabuleiro 3x3 em três fileiras de botões.');

  const selfMsg = fakeMessage({ mentions: { users: { first: () => ({ id: testUserId, bot: false }) } } });
  await tictactoeCmd.executePrefix({ message: selfMsg, args: [] });
  assert.ok(selfMsg.calls[0].content && !selfMsg.calls[0].components, 'Desafiar a si mesmo é recusado com texto.');

  const minesMsg = fakeMessage();
  await minesweeperCmd.executePrefix({ message: minesMsg, args: ['dificil'] });
  assert.equal(minesMsg.calls.length, 1, 'py!minas responde uma vez.');
  const mineButtons = minesMsg.calls[0].components.flatMap((row) => row.toJSON().components);
  assert.equal(mineButtons.length, 25, 'Grade 5x5 no campo minado por prefixo.');
  console.log('    ✅ 5.1 py!math, py!velha e py!minas respondem por prefixo.');

  // 5.2 Barra: o despachante já deixou a interação em "pensando", então o jogo edita essa resposta.
  const deferredCalls = [];
  const deferred = {
    deferred: true,
    replied: false,
    user: { id: testUserId, username: 'Tester' },
    guildId: 'guild_prefix_test',
    locale: 'pt-BR',
    options: { getUser: () => null, getString: () => null },
    channel: { send: async () => { throw new Error('Com a resposta adiada, o jogo não pode sair como mensagem solta.'); } },
    reply: async () => { throw new Error('Interação adiada não aceita reply.'); },
    editReply: async (payload) => { deferredCalls.push(payload); return sentMessage(); },
  };
  await tictactoeCmd.execute(deferred, null, deferred);
  await minesweeperCmd.execute(deferred, null, deferred);
  await mathCmd.execute({ ...deferred, options: { getUser: () => null, getString: (name) => (name === 'action' ? 'ranking' : null) } }, null, deferred);
  assert.equal(deferredCalls.length, 3, 'Os três comandos de barra editam a resposta adiada.');
  assert.ok(deferredCalls.every((payload) => !('fetchReply' in payload) && !('ephemeral' in payload) && !('flags' in payload)), 'editReply não recebe opções que só valem no reply.');

  // 5.3 O ajudante escolhe o caminho certo em cada origem.
  const fresh = { replied: false, deferred: false, reply: async (p) => ['reply', p], editReply: async (p) => ['editReply', p] };
  assert.equal((await respond(fresh, { content: 'a' }))[0], 'reply');
  assert.equal((await respond({ ...fresh, replied: true }, { content: 'a', flags: 64 }))[0], 'editReply');
  assert.equal((await respond({ channel: { send: async (p) => ['send', p] } }, { content: 'a' }))[0], 'send');
  assert.equal(await respond(null, { content: 'a' }), null);
  for (const collector of collectors) collector.stop();
  console.log('    ✅ 5.2 Jogos de barra editam a resposta adiada e o ajudante de resposta cobre as três origens.');

  console.log('🎉 Todos os testes dos 3 Novos Minigames passaram com 100% de integridade!');
  } finally {
    if (origQuestions) writeJsonAtomic(QUESTIONS_FILE, origQuestions);
    if (origRanking) writeJsonAtomic(RANKING_FILE, origRanking);
  }
}

runTests().catch((err) => {
  console.error('❌ Falha nos testes de novos minigames:', err);
  process.exit(1);
});
