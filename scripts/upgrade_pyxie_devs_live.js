/**
 * Atualiza o servidor Pyxie Devs (1564375898851909653) usando o bot OFICIAL (DISCORD_TOKEN):
 * 1) Remove canais desnecessários (Dev Talks, CREATORS/creators-corner, off-topic, events, Lounges estáticos).
 * 2) Estiliza categorias com fonte Unicode e canais com prefixo `emoji┃nome`.
 * 3) Remove mensagens postadas pelo bot de teste (1566136805206659123) em welcome/rules/safety/faq
 *    e republica + fixa com o bot oficial da Pyxie.
 */
require('dotenv').config();
const { REST, Routes } = require('discord.js');
const bp = require('./lib/pyxieDevsBlueprint');

const GUILD_ID = '1564375898851909653';
const TEST_BOT_ID = '1566136805206659123';

const DELETE_IDS = [
  '1571906055485784296', // Dev Talks
  '1571906039064952952', // creators-corner
  '1571906037529710626', // CREATORS (category)
  '1571906036053315637', // off-topic
  '1571906028222546080', // events
  '1571906049764491386', // Lounge EN
  '1571906052406906930', // Lounge ES
  '1571906053627584573', // Lounge PT-BR
];

const RENAME_MAP = {
  // Categories
  '1571905999030456392': '✦ 𝐒𝐓𝐀𝐑𝐓 𝐇𝐄𝐑𝐄 ✦',
  '1571906020522065930': '✦ 𝐀𝐍𝐍𝐎𝐔𝐍𝐂𝐄𝐌𝐄𝐍𝐓𝐒 ✦',
  '1571906028713279601': '✦ 𝐂𝐎𝐌𝐌𝐔𝐍𝐈𝐓𝐘 ✦',
  '1571906042659606548': '✦ 𝐇𝐄𝐋𝐏 & 𝐅𝐄𝐄𝐃𝐁𝐀𝐂𝐊 ✦',
  '1571906048015466640': '✦ 𝐕𝐎𝐈𝐂𝐄 ✦',
  '1571906056441827479': '✦ 𝐒𝐓𝐀𝐅𝐅 ✦',
  // START HERE
  '1571906000829685905': '🎀┃welcome',
  '1571906006282145864': '📜┃rules',
  '1571906010338169015': '🛡️┃safety',
  '1571906016285687890': '❓┃faq',
  // ANNOUNCEMENTS
  '1571906021595545612': '📢┃announcements',
  '1571906022963155155': '🇪🇸┃anuncios-es',
  '1571906023940300914': '🇧🇷┃anuncios-pt-br',
  '1571906025756299334': '🛠️┃game-updates',
  '1571906027119583333': '🧪┃devlog',
  '1576276466629615636': '🎁┃giveaways',
  // COMMUNITY
  '1571906030223495208': '💬┃general',
  '1571906031280201929': '🇪🇸┃comunidad-es',
  '1571906032421179462': '🇧🇷┃comunidade-pt-br',
  '1571906033897578496': '🖼️┃showcase',
  '1571906035143278603': '🎮┃looking-for-group',
  '1576276467921326341': '📣┃bump',
  // HELP & FEEDBACK
  '1571906043615645789': '💡┃support',
  '1571906044630798507': '🐞┃bug-reports',
  '1571906045612400672': '✨┃suggestions',
  '1571906047017222287': '🚨┃report-an-issue',
  // VOICE
  '1576276469041332354': '➕┃Create Voice',
  '1571906054479024138': '🎧┃Game Party',
  // STAFF
  '1571906057352118352': '🔒┃staff-chat',
  '1571906058400694442': '📋┃mod-log',
  '1571906060707569844': '📥┃reports-inbox',
};

const OFFICIAL_POSTS = [
  { channelId: '1571906000829685905', title: '🎀 ✧ Welcome to 𝐏𝐲𝐱𝐢𝐞 𝐃𝐞𝐯𝐬 ✧ 🎀', content: bp.WELCOME_TEXT },
  { channelId: '1571906006282145864', title: '📜 ✧ 𝐒𝐞𝐫𝐯𝐞𝐫 𝐑𝐮𝐥𝐞𝐬 · 𝐑𝐞𝐠𝐥𝐚𝐬 · 𝐑𝐞𝐠𝐫𝐚𝐬 ✧ 📜', content: bp.RULES_TEXT },
  { channelId: '1571906010338169015', title: '🛡️ ✧ 𝐒𝐭𝐚𝐲 𝐒𝐚𝐟𝐞 · 𝐒𝐞𝐠𝐮𝐫𝐢𝐝𝐚𝐝 · 𝐒𝐞𝐠𝐮𝐫𝐚𝐧𝐜̧𝐚 ✧ 🛡️', content: bp.SAFETY_TEXT },
  { channelId: '1571906016285687890', title: '❓ ✧ 𝐅𝐀𝐐 · 𝐏𝐞𝐫𝐠𝐮𝐧𝐭𝐚𝐬 𝐅𝐫𝐞𝐪𝐮𝐞𝐧𝐭𝐞𝐬 ✧ ❓', content: bp.FAQ_TEXT },
];

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  if (!process.env.DISCORD_TOKEN) throw new Error('DISCORD_TOKEN ausente no .env');
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
  const me = await rest.get(Routes.user('@me'));
  console.log(`[PyxieDevs] Conectado como bot oficial: ${me.username} (${me.id})`);
  if (me.id === TEST_BOT_ID) throw new Error('Abortado: token atual pertence ao bot de teste!');

  // 1) Remove canais desnecessários
  for (const id of DELETE_IDS) {
    try {
      await rest.delete(Routes.channel(id));
      console.log(`  🗑️ Removido canal ${id}`);
      await sleep(350);
    } catch (err) {
      if (err.status === 404) console.log(`  ↪️ Canal ${id} já removido.`);
      else console.warn(`  ⚠️ Falha ao remover ${id}:`, err.message);
    }
  }

  // 2) Renomeia categorias e canais com estilização Unicode + emojis
  for (const [id, name] of Object.entries(RENAME_MAP)) {
    try {
      await rest.patch(Routes.channel(id), { body: { name } });
      console.log(`  ✨ Renomeado ${id} -> ${name}`);
      await sleep(400);
    } catch (err) {
      console.warn(`  ⚠️ Falha ao renomear ${id} (${name}):`, err.message);
    }
  }

  // 3) Limpa mensagens do bot de teste em START HERE e publica com o bot oficial
  for (const item of OFFICIAL_POSTS) {
    const msgs = await rest.get(Routes.channelMessages(item.channelId), { query: new URLSearchParams({ limit: '25' }) });
    for (const m of msgs) {
      if (m.author?.id === TEST_BOT_ID || (m.author?.id === me.id && m.type === 6)) {
        await rest.delete(Routes.channelMessage(item.channelId, m.id)).catch(() => null);
        console.log(`  🧹 Apagada msg ${m.id} (autor ${m.author?.id}) em ${item.channelId}`);
        await sleep(300);
      }
    }
    const alreadyOfficial = msgs.some((m) => m.author?.id === me.id && m.embeds?.length > 0);
    if (!alreadyOfficial) {
      const sent = await rest.post(Routes.channelMessages(item.channelId), {
        body: {
          embeds: [
            {
              color: 0xe60067,
              title: item.title,
              description: item.content,
              footer: { text: '✦ Pyxie Devs • Official Studio Server ✦' },
            },
          ],
          allowed_mentions: { parse: [] },
        },
      });
      await rest.put(Routes.channelPin(item.channelId, sent.id)).catch(() => null);
      console.log(`  📌 Publicado e fixado pelo bot oficial em ${item.channelId} (msg ${sent.id})`);
      await sleep(500);
    } else {
      console.log(`  ✅ Mensagem oficial já existe em ${item.channelId}`);
    }
  }

  console.log('[PyxieDevs] Concluído com sucesso!');
}

main().catch((err) => {
  console.error('[PyxieDevs] Erro:', err);
  process.exit(1);
});
