/**
 * Ponte automática entre novos artigos publicados no Pyxie Hyperfokus
 * e o canal #radar da Cringelândia (1564847297236434944).
 *
 * - Um anúncio por artigo: o registro `data/hyperfokus/radar_ledger.json` (por slug e por id) é
 *   gravado ANTES do envio. Se não der para gravar, não envia: perder um anúncio é melhor que
 *   repetir o mesmo post no #radar. `metadata.radarAnnouncedAt` no artigo continua valendo.
 * - Funciona tanto via cliente Discord.js (`bridge.client`) quanto via REST v10
 *   quando chamada a partir do processo web (`server.js`).
 */
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  REST,
  Routes,
} = require('discord.js');
const articleStore = require('./articleStore');
const { readJson, writeJsonAtomic } = require('../../utils/atomicJson');
const { dataPath } = require('../../utils/dataDir');

const CRINGELANDIA_RADAR_CHANNEL_ID = process.env.HYPERFOKUS_RADAR_CHANNEL_ID || '1564847297236434944';

// Registro dos anúncios: fora do artigo, para nenhuma regravação do artigo apagar a trava.
function ledgerFile() {
  return dataPath('hyperfokus', 'radar_ledger.json');
}

function readLedger() {
  const data = readJson(ledgerFile(), { announced: {} });
  if (!data || typeof data !== 'object' || !data.announced || typeof data.announced !== 'object') return { announced: {} };
  return data;
}

function writeLedger(data) {
  // writeJsonAtomic não lança: devolve false quando falha (disco cheio, permissão). Aqui isso é erro.
  if (!writeJsonAtomic(ledgerFile(), data)) throw new Error('radar_ledger_write_failed');
}

/** Chaves do artigo no registro: o slug (estável entre reenvios) e o id. */
function ledgerKeys(article) {
  return [article?.slug ? `slug:${article.slug}` : null, article?.id ? `id:${article.id}` : null].filter(Boolean);
}

function findInLedger(ledger, article) {
  for (const key of ledgerKeys(article)) if (ledger.announced[key]) return ledger.announced[key];
  return null;
}

function markLedger(article, entry) {
  const ledger = readLedger();
  for (const key of ledgerKeys(article)) ledger.announced[key] = entry;
  writeLedger(ledger);
}

function unmarkLedger(article) {
  try {
    const ledger = readLedger();
    for (const key of ledgerKeys(article)) delete ledger.announced[key];
    writeLedger(ledger);
  } catch (_) {}
}

function stripMarkdownToText(raw = '') {
  return String(raw || '')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildAttractiveSummary(article, customSummary = '') {
  const custom = stripMarkdownToText(customSummary);
  if (custom) {
    return custom.length > 280 ? `${custom.slice(0, 277).trimEnd()}…` : custom;
  }

  const meta = stripMarkdownToText(article?.metaDescription || '');
  const firstParagraph = String(article?.contentMarkdown || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith('#') && !p.startsWith('>') && !p.startsWith('-'));
  const hook = stripMarkdownToText(firstParagraph || '');

  const chosen = meta && hook && !hook.toLowerCase().startsWith(meta.slice(0, 25).toLowerCase())
    ? `${meta}\n\n${hook.slice(0, 170)}${hook.length > 170 ? '…' : ''}`
    : (meta || hook || 'Novo dossiê editorial fresquinho no portal da comunidade.');

  return chosen.length > 340 ? `${chosen.slice(0, 337).trimEnd()}…` : chosen;
}

function buildRadarAnnouncementPayload(article, { baseUrl = 'https://pyxie.com.br', summary = '' } = {}) {
  const cleanBase = String(baseUrl || 'https://pyxie.com.br').replace(/\/+$/, '');
  const slug = article.slug || article.id;
  const articleUrl = `${cleanBase}/hyperfokus/${slug}`;
  const ogUrl = `${cleanBase}/api/hyperfokus/og/${article.id}`;

  const rawTitle = String(article.title || 'Novo artigo no Hyperfokus').trim();
  const embedTitle = `📰 ${rawTitle}`.slice(0, 250);
  const hookSummary = buildAttractiveSummary(article, summary);
  const readingMin = Math.max(1, Number(article.readingTimeMinutes) || 1);
  const tags = Array.isArray(article.categoryTags) && article.categoryTags.length > 0
    ? article.categoryTags.slice(0, 4).map((t) => `\`#${t}\``).join(' ')
    : '`#Hyperfokus`';
  const authorNames = Array.isArray(article.authors) && article.authors.length > 0
    ? article.authors.map((a) => a.globalName || a.username).filter(Boolean).join(', ')
    : 'Comunidade Cringelândia';

  const quotedSummary = hookSummary
    .split('\n')
    .map((line) => (line.trim() ? `> ${line.trim()}` : '>'))
    .join('\n');

  const embed = new EmbedBuilder()
    .setColor(0xE60067)
    .setTitle(embedTitle)
    .setURL(articleUrl)
    .setDescription(
      `Tsc... saiu texto novo no **Pyxie Hyperfokus** e já vou logo avisando: esse aqui tá bom demais pra deixar passar!\n\n` +
      `${quotedSummary}\n\n` +
      `### 📖 Detalhes do Dossiê\n` +
      `• **Tempo de leitura:** \`${readingMin} min\`\n` +
      `• **Temas:** ${tags}\n` +
      `• **Autoria:** ${authorNames}\n` +
      `• **Acesso direto:** [Ler artigo completo no site](${articleUrl})\n\n` +
      `-# Curte e comenta lá no site — cada leitura ajuda a Cringelândia a crescer no Google!`
    )
    .setImage(ogUrl)
    .setFooter({ text: 'Pyxie Hyperfokus • Radar Editorial' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel('Ler no Hyperfokus')
      .setEmoji('📖')
      .setURL(articleUrl)
  );

  return {
    embeds: [embed],
    components: [row],
    allowedMentions: { parse: [] },
  };
}

/**
 * Envia o anúncio chamativo do artigo recém-publicado para o canal #radar da Cringelândia.
 */
async function announceToRadar(article, {
  bridge = null,
  client = null,
  baseUrl = process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br',
  channelId = CRINGELANDIA_RADAR_CHANNEL_ID,
  summary = '',
  force = false,
} = {}) {
  if (!article || !article.id) return { sent: false, reason: 'invalid_article' };
  if (article.status !== 'PUBLISHED' && !force) return { sent: false, reason: 'not_published' };

  const current = articleStore.getArticleById(article.id) || article;
  if (!force && current.metadata?.radarAnnouncedAt) {
    return { sent: false, reason: 'already_announced', messageId: current.metadata?.radarMessageId || null };
  }

  const targetChannelId = String(channelId || '').trim();
  if (!/^\d{17,20}$/.test(targetChannelId)) {
    return { sent: false, reason: 'invalid_channel' };
  }

  // Trava antes de enviar: se outro envio já registrou este artigo, não repete; se o registro
  // não puder ser gravado, não envia (sem registro não há como garantir um post só).
  try {
    const previous = findInLedger(readLedger(), current);
    if (!force && previous) {
      return { sent: false, reason: 'already_announced', messageId: previous.messageId || null };
    }
    markLedger(current, { status: 'sending', at: new Date().toISOString(), channelId: targetChannelId });
  } catch (err) {
    console.error('[Hyperfokus Radar] Registro de anúncios indisponível; anúncio cancelado para não repetir:', err.message);
    return { sent: false, reason: 'ledger_unavailable' };
  }

  const payload = buildRadarAnnouncementPayload(current, { baseUrl, summary });
  const discordClient = client || bridge?.client || null;

  let messageId = null;
  try {
    if (discordClient?.channels?.fetch) {
      const ch = await discordClient.channels.fetch(targetChannelId).catch(() => null);
      if (!ch || typeof ch.send !== 'function') {
        unmarkLedger(current);
        return { sent: false, reason: 'channel_not_found' };
      }
      const sent = await ch.send(payload);
      messageId = sent?.id || null;
    } else if (process.env.DISCORD_TOKEN) {
      const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
      const sent = await rest.post(Routes.channelMessages(targetChannelId), {
        body: {
          embeds: payload.embeds.map((e) => e.toJSON()),
          components: payload.components.map((c) => c.toJSON()),
          allowed_mentions: { parse: [] },
        },
      });
      messageId = sent?.id || null;
    } else {
      unmarkLedger(current);
      return { sent: false, reason: 'no_discord_transport' };
    }
  } catch (err) {
    // O Discord recusou: libera a reserva para a próxima tentativa poder anunciar.
    unmarkLedger(current);
    return { sent: false, reason: 'send_failed', error: err?.message || 'unknown_error' };
  }

  const announcedAt = new Date().toISOString();
  try {
    markLedger(current, { status: 'sent', at: announcedAt, channelId: targetChannelId, messageId });
  } catch (err) {
    console.error('[Hyperfokus Radar] Falha ao confirmar o registro do anúncio:', err.message);
  }

  // Persiste trava idempotente no artigo
  try {
    articleStore.updateArticle(current.id, {
      metadata: {
        ...(current.metadata || {}),
        radarAnnouncedAt: announcedAt,
        radarChannelId: targetChannelId,
        radarMessageId: messageId,
      },
    });
  } catch (_) {}

  return { sent: true, channelId: targetChannelId, messageId };
}

module.exports = {
  CRINGELANDIA_RADAR_CHANNEL_ID,
  ledgerFile,
  readLedger,
  buildAttractiveSummary,
  buildRadarAnnouncementPayload,
  announceToRadar,
};
