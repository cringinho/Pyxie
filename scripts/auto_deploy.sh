#!/usr/bin/env bash
# ==============================================================================
# Pyxie Bot - Automated Safe Deployment Worker
# Executado periodicamente via systemd timer para verificar a branch 'main'.
# Se não houver novos commits: sai imediatamente em < 0.3s sem gastar recursos.
# Se houver novos commits: realiza backup do banco de dados, puxa código,
# roda testes, e só reinicia o bot se os testes passarem 100%.
# ==============================================================================

set -Eeuo pipefail

# Garante PATH completo para comandos do Node, npm, pm2 e git
export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$PATH"

REPO_DIR="${HOME}/kuromi"
LOG_DIR="${REPO_DIR}/logs"
LOG_FILE="${LOG_DIR}/autodeploy.log"
LOCK_FILE="/tmp/pyxie_autodeploy.lock"

# Cria diretório de logs se não existir
mkdir -p "${LOG_DIR}"

# 1. Lock de Concorrência: Impede múltiplas execuções simultâneas
exec 200>"${LOCK_FILE}"
if ! flock -n 200; then
  # Outra instância já está em execução (ex: instalando pacotes ou rodando testes)
  exit 0
fi

cd "${REPO_DIR}"

log() {
  local msg="[$(date '+%Y-%m-%d %H:%M:%S')] $1"
  echo "${msg}"
  echo "${msg}" >> "${LOG_FILE}"
}

# 2. Verifica se a branch local é 'main'
CURRENT_BRANCH=$(git branch --show-current 2>/dev/null || echo "")
if [ "${CURRENT_BRANCH}" != "main" ]; then
  # Se a VM estiver em outra branch intencionalmente para testes, não mexe
  exit 0
fi

# 3. Pré-checagem rápida: busca commits do remoto sem alterar a working tree
if ! git fetch origin main --quiet 2>/dev/null; then
  # Falha transitória de rede com o GitHub; sai silenciosamente para tentar no próximo ciclo
  exit 0
fi

LOCAL_REV=$(git rev-parse HEAD)
REMOTE_REV=$(git rev-parse origin/main)

FORCE_DEPLOY=false
if [ "${1:-}" = "--force" ] || [ "${1:-}" = "-f" ]; then
  FORCE_DEPLOY=true
fi

# Se não houver commits novos e não for forçado, sai imediatamente (zero CPU, zero reinício, zero risco)
if [ "${LOCAL_REV}" = "${REMOTE_REV}" ] && [ "${FORCE_DEPLOY}" = false ]; then
  exit 0
fi

# ==============================================================================
# INICIANDO PIPELINE DE DEPLOY SEGURO
# ==============================================================================
COMMIT_MSG=$(git log -1 --pretty=format:"%s (%an)" origin/main)
log "⚡ Novo commit detectado em origin/main: ${REMOTE_REV:0:7} - \"${COMMIT_MSG}\""
log "Iniciando processo de deploy seguro com proteção de banco de dados..."

# 4. Snapshot Atômico do Banco de Dados e Configurações da VM
BACKUP_DIR="${HOME}/backups/kuromi/auto-$(date +%Y%m%d-%H%M%S)"
mkdir -p "${BACKUP_DIR}/src_data"

if [ ! -d "data" ]; then
  log "❌ ERRO CRÍTICO: Pasta data/ não encontrada. Abortando para segurança."
  exit 1
fi

# Copia base de dados dos usuários (economia, inventário, etc) e arquivos de ambiente
cp -a data "${BACKUP_DIR}/"
[ -f .env ] && cp -a .env "${BACKUP_DIR}/"
[ -f prefix.json ] && cp -a prefix.json "${BACKUP_DIR}/"

# Salva arquivos dinâmicos gerados em produção (minigames/quiz da IA Groq, cliques Shopee, emojis)
for dynamic_file in generated_work_minigames.json quiz_questions.json shopee.json emojis.json discordAppEmojis.json themeEmojis.json embedTheme.json; do
  if [ -f "src/data/${dynamic_file}" ]; then
    cp -a "src/data/${dynamic_file}" "${BACKUP_DIR}/src_data/"
  fi
done

# Dump verificável do PostgreSQL ANTES do pull: o snapshot acima cobre só os JSONs.
# Sem dump legível, não há deploy (banco primeiro; já houve perda de banco no passado).
DBURL=$(grep -E '^DATABASE_URL=' .env 2>/dev/null | head -1 | cut -d= -f2- || true)
if [ -z "${DBURL}" ] || ! command -v pg_dump >/dev/null 2>&1; then
  log "❌ ERRO CRÍTICO: DATABASE_URL/pg_dump indisponível. Deploy abortado sem tocar no banco."
  exit 1
fi
if ! pg_dump --format=custom --no-owner "${DBURL}" -f "${BACKUP_DIR}/pyxie_db.dump" \
  || ! pg_restore --list "${BACKUP_DIR}/pyxie_db.dump" >/dev/null; then
  log "❌ ERRO CRÍTICO: pg_dump/verificação falhou. Deploy abortado sem tocar no banco."
  exit 1
fi
sha256sum "${BACKUP_DIR}/pyxie_db.dump" > "${BACKUP_DIR}/pyxie_db.dump.sha256"
log "✅ Dump PostgreSQL verificado: ${BACKUP_DIR}/pyxie_db.dump"

log "✅ Backup completo criado em: ${BACKUP_DIR}"

# 5. Guarda arquivos gerados pela IA na VM em local temporário para merge
TEMP_MINIGAMES="/tmp/live_minigames_$(date +%s).json"
if [ -f "src/data/generated_work_minigames.json" ]; then
  cp "src/data/generated_work_minigames.json" "${TEMP_MINIGAMES}"
fi

TEMP_QUIZ="/tmp/live_quiz_$(date +%s).json"
if [ -f "src/data/quiz_questions.json" ]; then
  cp "src/data/quiz_questions.json" "${TEMP_QUIZ}"
fi

# 6. Prepara árvore de trabalho para Fast-Forward seguro
# Descarta alterações locais em arquivos rastreados de src/data e public/ para não travar o pull
git reset HEAD 2>/dev/null || true
git checkout -- src/data/ public/ package.json package-lock.json 2>/dev/null || true

# 7. Executa o git pull Fast-Forward
if ! git pull --ff-only origin main; then
  log "❌ ERRO: 'git pull --ff-only origin main' falhou. Restaurando estado anterior..."
  [ -f "${TEMP_MINIGAMES}" ] && rm -f "${TEMP_MINIGAMES}"
  [ -f "${TEMP_QUIZ}" ] && rm -f "${TEMP_QUIZ}"
  # Rollback imediato de todos os arquivos dinâmicos e bancos
  [ -f "${BACKUP_DIR}/src_data/shopee.json" ] && cp -a "${BACKUP_DIR}/src_data/shopee.json" src/data/shopee.json
  [ -f "${BACKUP_DIR}/src_data/emojis.json" ] && cp -a "${BACKUP_DIR}/src_data/emojis.json" src/data/emojis.json
  [ -f "${BACKUP_DIR}/src_data/themeEmojis.json" ] && cp -a "${BACKUP_DIR}/src_data/themeEmojis.json" src/data/themeEmojis.json
  [ -f "${BACKUP_DIR}/src_data/discordAppEmojis.json" ] && cp -a "${BACKUP_DIR}/src_data/discordAppEmojis.json" src/data/discordAppEmojis.json
  [ -f "${BACKUP_DIR}/src_data/embedTheme.json" ] && cp -a "${BACKUP_DIR}/src_data/embedTheme.json" src/data/embedTheme.json
  [ -f "${BACKUP_DIR}/src_data/generated_work_minigames.json" ] && cp -a "${BACKUP_DIR}/src_data/generated_work_minigames.json" src/data/generated_work_minigames.json
  [ -f "${BACKUP_DIR}/src_data/quiz_questions.json" ] && cp -a "${BACKUP_DIR}/src_data/quiz_questions.json" src/data/quiz_questions.json
  cp -a "${BACKUP_DIR}/data/." data/
  exit 1
fi

# 8. Mescla de forma inteligente os cenários e perguntas gerados pela IA (sem perder nada)
if [ -f "${TEMP_MINIGAMES}" ] && [ -f "scripts/merge_minigames.js" ]; then
  node scripts/merge_minigames.js "${TEMP_MINIGAMES}" "src/data/generated_work_minigames.json" "src/data/generated_work_minigames.json" || true
  rm -f "${TEMP_MINIGAMES}"
fi

if [ -f "${TEMP_QUIZ}" ] && [ -f "scripts/merge_quiz.js" ]; then
  node scripts/merge_quiz.js "${TEMP_QUIZ}" "src/data/quiz_questions.json" "src/data/quiz_questions.json" || true
  rm -f "${TEMP_QUIZ}"
fi

# 9. Restaura arquivos de configuração e estado vivo da VM
[ -f "${BACKUP_DIR}/.env" ] && cp -a "${BACKUP_DIR}/.env" .env
[ -f "${BACKUP_DIR}/prefix.json" ] && cp -a "${BACKUP_DIR}/prefix.json" prefix.json

# Mesclagem inteligente da vitrine Shopee (preserva escolhas de pausa/ativação feitas no painel)
if [ -f "${BACKUP_DIR}/src_data/shopee.json" ]; then
  node -e "
    const fs = require('fs');
    try {
      const backupItems = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
      const backupMap = new Map(backupItems.map(i => [String(i.id), i]));
      const gitItems = fs.existsSync('src/data/shopee.json')
        ? JSON.parse(fs.readFileSync('src/data/shopee.json', 'utf8'))
        : [];
      const gitMap = new Map(gitItems.map(i => [String(i.id), i]));

      const merged = [];
      const processedIds = new Set();

      for (const bItem of backupItems) {
        const id = String(bItem.id);
        processedIds.add(id);
        const gItem = gitMap.get(id);
        merged.push({
          ...(gItem || {}),
          ...bItem,
          active: bItem.active !== undefined ? bItem.active : (gItem?.active !== false),
          status: bItem.status || gItem?.status || 'active',
          lastChecked: bItem.lastChecked || gItem?.lastChecked || Date.now(),
        });
      }

      for (const gItem of gitItems) {
        const id = String(gItem.id);
        if (!processedIds.has(id)) {
          merged.push(gItem);
        }
      }

      fs.writeFileSync('src/data/shopee.json', JSON.stringify(merged, null, 2), 'utf8');
    } catch (e) {
      try { fs.copyFileSync(process.argv[1], 'src/data/shopee.json'); } catch (_) {}
    }
  " "${BACKUP_DIR}/src_data/shopee.json" || true
fi

if [ -f "${BACKUP_DIR}/src_data/themeEmojis.json" ]; then
  node -e "
    const fs = require('fs');
    try {
      const gitConfig = JSON.parse(fs.readFileSync('src/data/themeEmojis.json', 'utf8'));
      const backupConfig = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
      const mergedThemes = Object.assign({}, gitConfig.themes || {});
      for (const [k, v] of Object.entries(backupConfig.themes || {})) {
        if (mergedThemes[k]) {
          mergedThemes[k] = Object.assign({}, mergedThemes[k], v);
        } else {
          mergedThemes[k] = v;
        }
      }
      gitConfig.themes = mergedThemes;
      fs.writeFileSync('src/data/themeEmojis.json', JSON.stringify(gitConfig, null, 2), 'utf8');
    } catch (_) {}
  " "${BACKUP_DIR}/src_data/themeEmojis.json" || true
fi

if [ -f "${BACKUP_DIR}/src_data/emojis.json" ]; then
  node -e "
    const fs = require('fs');
    try {
      const b = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
      const obsolete = ['phantom_coin', 'vigor_energy', 'boss_behemoth', 'relic_t1', 'relic_t2', 'relic_t3', 'relic_t4', 'relic_t5'];
      obsolete.forEach(k => delete b[k]);
      const cur = JSON.parse(fs.readFileSync('src/data/emojis.json', 'utf8'));
      obsolete.forEach(k => delete cur[k]);
      const merged = Object.assign({}, cur, b);
      obsolete.forEach(k => delete merged[k]);
      fs.writeFileSync('src/data/emojis.json', JSON.stringify(merged, null, 2));
    } catch (e) {}
  " "${BACKUP_DIR}/src_data/emojis.json" || true
fi
[ -f "${BACKUP_DIR}/src_data/discordAppEmojis.json" ] && cp -a "${BACKUP_DIR}/src_data/discordAppEmojis.json" src/data/discordAppEmojis.json
[ -f "${BACKUP_DIR}/src_data/embedTheme.json" ] && cp -a "${BACKUP_DIR}/src_data/embedTheme.json" src/data/embedTheme.json

# 10. Garante que os bancos de dados em data/ continuem sendo estritamente os da VM
# (data/*.json é ignorado no git, mas sincronizamos qualquer arquivo necessário)
cp -a "${BACKUP_DIR}/data/." data/
rm -f data/encounters.json data/world_boss.json data/stats.json.*.tmp
# Realm, roleplay e gloom saíram do código: os arquivos vão para data/_arquivados em vez de sumir.
mkdir -p data/_arquivados
for f in roleplay.json realmState.json gloom.json gloom.json.bak; do
  if [ -f "data/$f" ]; then mv "data/$f" "data/_arquivados/$f.$(date +%Y%m%d)"; fi
done
if [ -f data/inventory.json ]; then
  node -e "
    const fs = require('fs');
    try {
      const inv = JSON.parse(fs.readFileSync('data/inventory.json', 'utf8'));
      let changed = false;
      for (const u of Object.keys(inv)) {
        if (inv[u] && typeof inv[u] === 'object') {
          for (const item of ['sela_cavalo', 'asas_fada', 'asas_grifo']) {
            if (item in inv[u]) { delete inv[u][item]; changed = true; }
          }
        }
      }
      if (changed) fs.writeFileSync('data/inventory.json', JSON.stringify(inv, null, 2));
    } catch (e) {}
  " || true
fi

# 10.1. Sincroniza chaves SSH de administração para acesso seguro à VM
mkdir -p "${HOME}/.ssh" && chmod 700 "${HOME}/.ssh"
for pubkey in \
  "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJJnIAYrpK6GLnX47iEq2srrH14lhOhsfSIdjPcHEUol leandrosdclh" \
  "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQCgeXeZaXN+E9qvDiRFWYynEPdtQT5Te8Qe727IaN2vis1kLVmIfJLPFspwgq+Bmia7TwwoIv5zHqhZrFKlE32Htjr1MqUNEpyj9Qb2dYrpJiA7vE+MW7YAfHYNeWK5uy+TnnoBbdYZBdqg/fgmAAuSKfXrZua2xMQdrqIH/B4DvomzU8OrirFeJ6M15ywLtkQHKVIDcQenclvi9Sf8/+B58xUFayAMGjep6daFbKeuEjCmnWt3IiQTQw1PhpOdfVdvhAwA9qxcKLDV0pmvUalrEf6/xFnbjFOVLjitJO4OW/YVoqmJlzHVjrDS7iHjfG6HGwQcIwErvmSnG9Jje0wXk4lg7ZOcRzIc92YlBCn4fzfN3TMa3+JEXTvECOqvs5o2knKq0hdgIpr48M9pXqjOOAcKEyvg9JdRFeVXtFJhXmyeAHH748KxZHhHTY4/4SIYjL1vIhpWXjad7gNwRKIGiiR6UxqPBni/VgESswltGuLZZF1LXR+XBqDt+tzXntvM/FBtYj4I/uYb0VboAnatDAvbdKwoZIbYdoZW/KkBqIx3HXNhfdyl0Y4OqYu4NvEMjNsVv86j0xRPC08xW3/a4AVQO0xDk5mfMKK3ll9gZT9QkK1qX/erdUgwwb42c1TaGo1LOobp+Aiht88lNIAX+H/zQjx+n4qgcYCvgcImDQ== user@DESKTOP-RQ7J9NH" \
  "ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC9xsX55FfgfDGEUPN7wEWs7t19YCEagkISzDejGwDKcjM3sinEmWLH/6DYaQEBkjQQEx3ZECMncfRSGOvSa8DJsp5voD5NqYvHp8o8qg5eorD92U9VArba5nFfcuY+PuiEJv+JuLcl0zfjWnKmTYPniCnD9w5E6qhogljvopGLXtdEwEAOuaNHpZEkJ7iXstyydTCdpNFU3Pmj8veNy7nfzGeMs6LF2AFTE8n4+MMMGayEUDhzgNHesRBMTVXt+M1jXpgAuGQBrxtIWmoxNWCWYwTO6r5wY3gu7cwHpl0QXI7B0LDD2fUO0KfTWLSqQOVGDVmpNFhVJ4AZlR/AY6oj ssh-key-2026-09-29"
do
  if ! grep -qF "${pubkey}" "${HOME}/.ssh/authorized_keys" 2>/dev/null; then
    echo "${pubkey}" >> "${HOME}/.ssh/authorized_keys"
  fi
done
chmod 600 "${HOME}/.ssh/authorized_keys"

# 10.2. Instalação e atualização de dependências
if git diff --name-only "${LOCAL_REV}" "${REMOTE_REV}" 2>/dev/null | grep -E '^package(-lock)?\.json$' >/dev/null 2>&1 || [ ! -d "node_modules/node-cron" ] || [ ! -d "node_modules/ejs" ]; then
  log "📦 Atualizando dependências com npm install..."
  npm install --no-audit --no-fund || true
fi

# 11. Quality Gate: Executa os testes automatizados em diretório isolado (nunca toca no data/ em produção)
log "🧪 Executando bateria de testes automatizados (npm test)..."
TEST_DATA_DIR=$(mktemp -d /tmp/pyxie_deploy_test_XXXXXX)
PYXIE_DATA_DIR="${TEST_DATA_DIR}" PYXIE_CI_FIXTURES=1 node scripts/seed_ci_fixtures.js >/dev/null || true
if ! DISCORD_TOKEN= GROQ_API_KEY= DATABASE_URL= \
  PANEL_SECRET= API_SECRET_TOKEN= MARY_STUDIO_SECRET= \
  PYXIE_DATA_DIR="${TEST_DATA_DIR}" PYXIE_TESTS_EXTERNAL_DATA=1 PYXIE_CI_FIXTURES=1 npm test > "${LOG_DIR}/autodeploy-tests.log" 2>&1; then
  # A saída completa da última bateria fica em logs/autodeploy-tests.log (antes ia para o nada).
  rm -rf "${TEST_DATA_DIR}"
  log "❌ ERRO: Testes automatizados falharam no commit ${REMOTE_REV:0:7}!"
  log "Executando rollback imediato para proteger o bot em produção..."

  # Reverte o git para o commit anterior que estava funcionando
  git reset --hard "${LOCAL_REV}"

  # Restaura todos os dados do backup
  cp -a "${BACKUP_DIR}/data/." data/
  [ -f "${BACKUP_DIR}/.env" ] && cp -a "${BACKUP_DIR}/.env" .env
  [ -f "${BACKUP_DIR}/prefix.json" ] && cp -a "${BACKUP_DIR}/prefix.json" prefix.json
  for dynamic_file in generated_work_minigames.json quiz_questions.json shopee.json emojis.json discordAppEmojis.json themeEmojis.json embedTheme.json; do
    if [ -f "${BACKUP_DIR}/src_data/${dynamic_file}" ]; then
      cp -a "${BACKUP_DIR}/src_data/${dynamic_file}" "src/data/${dynamic_file}"
    fi
  done

  log "🛡️ Rollback concluído. O bot permanece online na versão estável anterior."
  exit 1
fi
rm -rf "${TEST_DATA_DIR}"
log "✅ Quality Gate aprovado: 100% dos testes passaram."

# 11.1. Proteção Absoluta de Produção: Restaura snapshot de data/ pós-testes para garantia de zero efeitos colaterais
cp -a "${BACKUP_DIR}/data/." data/

# 12. Instalação inteligente de dependências (apenas se package.json mudou)
if git diff "${LOCAL_REV}" "${REMOTE_REV}" --name-only | grep -qE '^package(-lock)?\.json$'; then
  log "📦 Alterações em dependências detectadas. Executando 'npm ci --omit=dev'..."
  npm ci --omit=dev
else
  log "⚡ Dependências inalteradas. Pulando npm ci."
fi

# 12.1. Compila o frontend React/Vite quando client/ mudar
if [ -d "client" ] && [ -f "client/package.json" ]; then
  if [ "${FORCE_DEPLOY}" = true ] || git diff "${LOCAL_REV}" "${REMOTE_REV}" --name-only | grep -qE '^client/'; then
    log "⚛️ Compilando frontend React/Vite..."
    if [ ! -d "client/node_modules" ] || git diff "${LOCAL_REV}" "${REMOTE_REV}" --name-only | grep -qE '^client/package(-lock)?\.json$'; then
      (cd client && npm install --silent)
    fi
    (cd client && npm run build) || log "⚠️ Aviso: falha não-fatal ao compilar frontend (mantendo dist anterior)."
  fi
fi

# 13. Registro de comandos slash (sempre compara hash e só envia se mudou)
log "📜 Verificando slash commands novos ou alterados..."
node src/registerSlashCommands.js || log "⚠️ Aviso: Falha não-fatal ao registrar slash commands."

# 14. Reinício gracioso do processo no PM2
log "🔄 Reiniciando Pyxie via PM2 (reload gracioso)..."
pm2 reload ecosystem.config.js --update-env || pm2 restart ecosystem.config.js --update-env || pm2 startOrReload ecosystem.config.js --update-env
pm2 save --force 2>/dev/null || true

# 15. Limpeza de backups antigos (mantém apenas os últimos 15 backups para não encher o disco)
(cd "${HOME}/backups/kuromi" && ls -dt [0-9]* auto-* 2>/dev/null | tail -n +16 | xargs -r rm -rf) || true

log "🎉 Deploy automático concluído com sucesso para ${REMOTE_REV:0:7}!"
log "Status atual da Pyxie:"
pm2 status | grep -E 'pyxie|name' || true
