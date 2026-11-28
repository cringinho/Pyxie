const fs = require('node:fs');

/**
 * Mescla dois arquivos JSON de perguntas de quiz geradas (Groq AI),
 * combinando os arrays e deduplicando pelo enunciado normalizado (ou id).
 *
 * @param {string} fileA - Caminho do primeiro arquivo (ex: backup ou produção)
 * @param {string} fileB - Caminho do segundo arquivo (ex: recém-puxado do git)
 * @param {string} [outputFile] - Arquivo de destino (se omitido, salva em fileA)
 */
function mergeQuizQuestions(fileA, fileB, outputFile) {
  let listA = [];
  let listB = [];

  try {
    if (fs.existsSync(fileA)) {
      const parsed = JSON.parse(fs.readFileSync(fileA, 'utf8'));
      if (Array.isArray(parsed)) listA = parsed;
    }
  } catch (err) {
    console.warn(`[mergeQuiz] Aviso ao ler ${fileA}:`, err.message);
  }

  try {
    if (fs.existsSync(fileB)) {
      const parsed = JSON.parse(fs.readFileSync(fileB, 'utf8'));
      if (Array.isArray(parsed)) listB = parsed;
    }
  } catch (err) {
    console.warn(`[mergeQuiz] Aviso ao ler ${fileB}:`, err.message);
  }

  const seen = new Set();
  const merged = [];

  // Prioriza listA (geradas na VM), depois listB (vindas do repositório)
  // Usa item.id como chave primária para preservar todas as 600 entradas indexadas por id.
  for (const item of [...listA, ...listB]) {
    if (!item || typeof item !== 'object') continue;
    const rawKey = item.id
      ? `id:${String(item.id).trim().toLowerCase()}`
      : `q:${String(item.pt?.question || item.en?.question || item.question || '').trim().toLowerCase()}`;
    if (rawKey.length > 3 && !seen.has(rawKey)) {
      seen.add(rawKey);
      merged.push(item);
    }
  }

  const dest = outputFile || fileA;
  fs.writeFileSync(dest, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

if (require.main === module) {
  const [, , fileA, fileB, out] = process.argv;
  if (!fileA || !fileB) {
    console.error('Uso: node scripts/merge_quiz.js <fileA> <fileB> [outputFile]');
    process.exit(1);
  }
  const merged = mergeQuizQuestions(fileA, fileB, out || fileA);
  console.log(`[mergeQuiz] ${merged.length} perguntas mescladas com sucesso em: ${out || fileA}`);
}

module.exports = { mergeQuizQuestions };
