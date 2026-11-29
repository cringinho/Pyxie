const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} = require('discord.js');
const { getLanguage, t } = require('../utils/i18n');
const { getThemeEmojiUrl } = require('../utils/themeEmojis');


function getModuleIconUrl(categoryKey) {
  switch (categoryKey) {
    case 'todos':
      return getThemeEmojiUrl('helpCommands') || 'https://cdn.discordapp.com/emojis/1551356640782057502.gif';
    case 'economia':
      return getThemeEmojiUrl('economyCareers') || getThemeEmojiUrl('coins') || 'https://cdn.discordapp.com/emojis/1548444230588956683.gif';
    case 'tarot':
      return getThemeEmojiUrl('tarot') || 'https://cdn.discordapp.com/emojis/1551356087611957269.gif';
    case 'social':
      return getThemeEmojiUrl('marriage') || getThemeEmojiUrl('ship') || 'https://cdn.discordapp.com/emojis/1551356415543742554.gif';
    case 'utilidades':
    default:
      return getThemeEmojiUrl('helpCommands') || 'https://cdn.discordapp.com/emojis/1548444319730499664.gif';
  }
}

const MODULE_ICONS = new Proxy({}, {
  get: (_target, prop) => getModuleIconUrl(prop),
});

const COMMAND_ICONS = {
  // Utilidades & Enciclopédia & Setup
  setup: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-setup': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  config: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-config': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  wiki: 'https://cdn.discordapp.com/emojis/1551356435521339452.gif',
  'py-wiki': 'https://cdn.discordapp.com/emojis/1551356435521339452.gif',

  // Economia & Carreiras
  daily: 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  diario: 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  wallet: 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  carteira: 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  profession: 'https://cdn.discordapp.com/emojis/1551356441112084641.gif',
  profissao: 'https://cdn.discordapp.com/emojis/1551356441112084641.gif',
  work: 'https://cdn.discordapp.com/emojis/1548444173747621918.gif',
  trabalho: 'https://cdn.discordapp.com/emojis/1548444173747621918.gif',
  daily: getThemeEmojiUrl('dailyBonus') || 'https://cdn.discordapp.com/emojis/1548443978414817331.png',
  diario: getThemeEmojiUrl('dailyBonus') || 'https://cdn.discordapp.com/emojis/1548443978414817331.png',
  wallet: getThemeEmojiUrl('coins') || 'https://cdn.discordapp.com/emojis/1548443880066777098.gif',
  carteira: getThemeEmojiUrl('coins') || 'https://cdn.discordapp.com/emojis/1548443880066777098.gif',
  profession: getThemeEmojiUrl('economyCareers') || 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  profissao: getThemeEmojiUrl('economyCareers') || 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  work: getThemeEmojiUrl('economyCareers') || 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  trabalho: getThemeEmojiUrl('economyCareers') || 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  rank: 'https://cdn.discordapp.com/emojis/1548443887025266739.gif',
  ranking: 'https://cdn.discordapp.com/emojis/1548443887025266739.gif',
  vote: 'https://cdn.discordapp.com/emojis/1551356493050413159.gif',
  votar: 'https://cdn.discordapp.com/emojis/1551356493050413159.gif',
  bonus: 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  recompensa: 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  bonus: getThemeEmojiUrl('dailyBonus') || 'https://cdn.discordapp.com/emojis/1548443978414817331.png',
  recompensa: getThemeEmojiUrl('dailyBonus') || 'https://cdn.discordapp.com/emojis/1548443978414817331.png',
  seteco: 'https://cdn.discordapp.com/emojis/1548444225635483672.png',
  setareconomia: 'https://cdn.discordapp.com/emojis/1548444225635483672.png',
  reseteco: 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  resetareconomia: 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  ecoconfig: 'https://cdn.discordapp.com/emojis/1548444225635483672.png',
  configeconomia: 'https://cdn.discordapp.com/emojis/1548444225635483672.png',

  // Tarot Místico & Álbum
  tarot: 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  album: 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  'py-album': 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  albumdetarot: 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  'py-albumdetarot': 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  tarot: getThemeEmojiUrl('tarot') || 'https://cdn.discordapp.com/emojis/1548444111319605330.gif',
  album: getThemeEmojiUrl('tarotAlbum') || 'https://cdn.discordapp.com/emojis/1551355436890857512.gif',
  'py-album': getThemeEmojiUrl('tarotAlbum') || 'https://cdn.discordapp.com/emojis/1551355436890857512.gif',
  albumdetarot: getThemeEmojiUrl('tarotAlbum') || 'https://cdn.discordapp.com/emojis/1551355436890857512.gif',
  'py-albumdetarot': getThemeEmojiUrl('tarotAlbum') || 'https://cdn.discordapp.com/emojis/1551355436890857512.gif',

  // Social & Casamentos & Minigames
  ship: 'https://cdn.discordapp.com/emojis/1548444199970545756.gif',
  casal: 'https://cdn.discordapp.com/emojis/1548444199970545756.gif',
  marriage: 'https://cdn.discordapp.com/emojis/1551355484131299439.gif',
  marry: 'https://cdn.discordapp.com/emojis/1551355484131299439.gif',
  casamento: 'https://cdn.discordapp.com/emojis/1551355484131299439.gif',
  ship: getThemeEmojiUrl('ship') || 'https://cdn.discordapp.com/emojis/1551355720874725386.gif',
  casal: getThemeEmojiUrl('ship') || 'https://cdn.discordapp.com/emojis/1551355720874725386.gif',
  marriage: getThemeEmojiUrl('ship') || 'https://cdn.discordapp.com/emojis/1551355720874725386.gif',
  marry: getThemeEmojiUrl('ship') || 'https://cdn.discordapp.com/emojis/1551355720874725386.gif',
  casamento: getThemeEmojiUrl('ship') || 'https://cdn.discordapp.com/emojis/1551355720874725386.gif',
  divorce: 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  divorcio: 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  child: 'https://cdn.discordapp.com/emojis/1548444199970545756.gif',
  filho: 'https://cdn.discordapp.com/emojis/1548444199970545756.gif',
  'py-child': 'https://cdn.discordapp.com/emojis/1548444199970545756.gif',
  'py-filho': 'https://cdn.discordapp.com/emojis/1548444199970545756.gif',
  profile: 'https://cdn.discordapp.com/emojis/1551356277194625224.gif',
  perfil: 'https://cdn.discordapp.com/emojis/1551356277194625224.gif',
  profile: getThemeEmojiUrl('userProfile') || 'https://cdn.discordapp.com/emojis/1551355544185344112.png',
  perfil: getThemeEmojiUrl('userProfile') || 'https://cdn.discordapp.com/emojis/1551355544185344112.png',
  cookie: 'https://cdn.discordapp.com/emojis/1551356672260444220.gif',
  biscoito: 'https://cdn.discordapp.com/emojis/1551356672260444220.gif',
  jokenpo: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  likely: 'https://cdn.discordapp.com/emojis/1548444134443065446.gif',
  provavel: 'https://cdn.discordapp.com/emojis/1548444134443065446.gif',
  dados: 'https://cdn.discordapp.com/emojis/1551356333272596572.gif',
  dice: 'https://cdn.discordapp.com/emojis/1551356333272596572.gif',
  coinflip: 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  moeda: 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  dados: getThemeEmojiUrl('dice') || 'https://cdn.discordapp.com/emojis/1551355542700822538.png',
  dice: getThemeEmojiUrl('dice') || 'https://cdn.discordapp.com/emojis/1551355542700822538.png',
  coinflip: getThemeEmojiUrl('coins') || 'https://cdn.discordapp.com/emojis/1548443880066777098.gif',
  moeda: getThemeEmojiUrl('coins') || 'https://cdn.discordapp.com/emojis/1548443880066777098.gif',
  quiz: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-quiz': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  trivia: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-trivia': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-duel': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-challenge': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-anime': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-dungeon': 'https://cdn.discordapp.com/emojis/1556461956192538774.png',
  'py-home': 'https://cdn.discordapp.com/emojis/1552114992952909844.gif',
  'py-boss': 'https://cdn.discordapp.com/emojis/1556461956192538774.png',
  'py-market': 'https://cdn.discordapp.com/emojis/1552114992952909844.gif',
  'py-festival': 'https://cdn.discordapp.com/emojis/1551355734577381447.png',
  'py-pass': 'https://cdn.discordapp.com/emojis/1548444140532928642.png',
  'py-loja': 'https://cdn.discordapp.com/emojis/1552114992952909844.gif',
  home: 'https://cdn.discordapp.com/emojis/1552114992952909844.gif',
  'py-achievements': 'https://cdn.discordapp.com/emojis/1548444305507487754.gif',
  achievements: 'https://cdn.discordapp.com/emojis/1548444305507487754.gif',
  dungeon: 'https://cdn.discordapp.com/emojis/1556461956192538774.png',
  math: 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  'py-math': 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  matematica: 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  'py-matematica': 'https://cdn.discordapp.com/emojis/1551356087611957269.gif',
  tictactoe: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-tictactoe': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  velha: 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  'py-velha': 'https://cdn.discordapp.com/emojis/1548444319730499664.gif',
  minesweeper: 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  'py-minesweeper': 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  campominado: 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',
  'py-campominado': 'https://cdn.discordapp.com/emojis/1548444230588956683.gif',

  // Utilidades & Sistema
  help: 'https://cdn.discordapp.com/emojis/1551355882447704124.gif',
  ajuda: 'https://cdn.discordapp.com/emojis/1551355882447704124.gif',
  help: getThemeEmojiUrl('helpCommands') || 'https://cdn.discordapp.com/emojis/1548444173747621918.gif',
  ajuda: getThemeEmojiUrl('helpCommands') || 'https://cdn.discordapp.com/emojis/1548444173747621918.gif',
  ping: 'https://cdn.discordapp.com/emojis/1552115213594001509.gif',
  info: 'https://cdn.discordapp.com/emojis/1551355784124825731.gif',
  invite: 'https://cdn.discordapp.com/emojis/1548444149785694238.gif',
  welcome: 'https://cdn.discordapp.com/emojis/1548443766799732837.gif',
  boasvindas: 'https://cdn.discordapp.com/emojis/1548443766799732837.gif',
  set: 'https://cdn.discordapp.com/emojis/1548443766799732837.gif',
  'py-set': 'https://cdn.discordapp.com/emojis/1548443766799732837.gif',
  schedule: 'https://cdn.discordapp.com/emojis/1548444158245736481.gif',
  agenda: 'https://cdn.discordapp.com/emojis/1548444158245736481.gif',
  emojis: 'https://cdn.discordapp.com/emojis/1548444202621214840.gif',
  language: 'https://cdn.discordapp.com/emojis/1551356365065166998.gif',
  idioma: 'https://cdn.discordapp.com/emojis/1551356365065166998.gif',
  sixseven: 'https://cdn.discordapp.com/emojis/1551356116481482754.gif',
  admin: 'https://cdn.discordapp.com/emojis/1551356439736352878.png',
  gamepass: 'https://cdn.discordapp.com/emojis/1548444225635483672.png',
  'py-gamepass': 'https://cdn.discordapp.com/emojis/1548444225635483672.png',
  giveaway: 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  sorteio: 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  'py-giveaway': 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  'py-sorteio': 'https://cdn.discordapp.com/emojis/1548444204202459136.gif',
  close: 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  fechar: 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  'py-close': 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
  'py-fechar': 'https://cdn.discordapp.com/emojis/1548444272628465694.png',
};

const MODULE_METADATA = {
  todos: {
    id: 'todos',
    label: 'Visão Geral',
    labelEn: 'Overview',
    emoji: '📖',
    iconUrl: MODULE_ICONS.todos,
    desc: 'Visão geral e índice de todas as categorias',
    descEn: 'Overview and index of all command categories',
  },
  economia: {
    id: 'economia',
    label: 'Economia & Carreiras',
    labelEn: 'Economy & Careers',
    emoji: '🪙',
    iconUrl: MODULE_ICONS.economia,
    desc: 'Moedinhas, trabalho, profissões, rankings e recompensas diárias',
    descEn: 'Coins, work, professions, rankings, and daily rewards',
  },
  tarot: {
    id: 'tarot',
    label: 'Tarot Místico',
    labelEn: 'Mystic Tarot',
    emoji: '🔮',
    iconUrl: MODULE_ICONS.tarot,
    desc: 'Tiragens diárias, 78 arcanos e oráculo do destino',
    descEn: 'Daily card readings, 78 arcana, and destiny oracle',
  },
  social: {
    id: 'social',
    label: 'Social & Casamentos',
    labelEn: 'Social & Marriages',
    emoji: '💑',
    iconUrl: MODULE_ICONS.social,
    desc: 'Casamentos, divórcios, perfil de aventureiro e afinidade',
    descEn: 'Marriages, divorces, adventurer profile, and affinity',
  },
  utilidades: {
    id: 'utilidades',
    label: 'Utilidades & Sistema',
    labelEn: 'Utilities & System',
    emoji: '⚙️',
    iconUrl: MODULE_ICONS.utilidades,
    desc: 'Status operacional, setup autônomo, ping, agenda, idioma e configurações',
    descEn: 'Operational status, autonomous setup, ping, invite, schedule, language, and configs',
  },
};

const MODULE_KEYS = ['todos', 'economia', 'tarot', 'social', 'utilidades'];
const MODULE_EMOJIS = {
  todos: '📖',
  economia: '🪙',
  tarot: '🔮',
  social: '💑',
  utilidades: '⚙️',
};

const COMMAND_CATEGORY_MAP = {
  // Economia & Carreiras
  daily: 'economia',
  'py-daily': 'economia',
  diario: 'economia',
  'py-diario': 'economia',
  wallet: 'economia',
  'py-wallet': 'economia',
  carteira: 'economia',
  'py-carteira': 'economia',
  profession: 'economia',
  'py-profession': 'economia',
  profissao: 'economia',
  'py-profissao': 'economia',
  work: 'economia',
  'py-work': 'economia',
  trabalho: 'economia',
  'py-trabalho': 'economia',
  rank: 'economia',
  'py-rank': 'economia',
  ranking: 'economia',
  'py-ranking': 'economia',
  vote: 'economia',
  'py-vote': 'economia',
  votar: 'economia',
  'py-votar': 'economia',
  ecoconfig: 'economia',
  'py-ecoconfig': 'economia',
  natal: 'social',
  'py-natal': 'social',
  christmas: 'social',
  passaporte: 'social',
  arvore: 'social',
  'py-arvore': 'social',
  tree: 'social',
  cartinhas: 'social',
  configeconomia: 'economia',
  'py-configeconomia': 'economia',
  seteco: 'economia',
  'py-seteco': 'economia',
  setareconomia: 'economia',
  'py-setareconomia': 'economia',
  reseteco: 'economia',
  'py-reseteco': 'economia',
  resetareconomia: 'economia',
  'py-resetareconomia': 'economia',
  bonus: 'economia',
  'py-bonus': 'economia',
  recompensa: 'economia',
  'py-recompensa': 'economia',
  infoevento: 'economia',
  'py-infoevento': 'economia',
  pyinfoevento: 'economia',
  'info-evento': 'economia',
  'py-info-evento': 'economia',
  evento: 'economia',
  'py-evento': 'economia',
  pyevento: 'economia',
  infoeventos: 'economia',
  'py-infoeventos': 'economia',
  pyinfoeventos: 'economia',
  'info-eventos': 'economia',
  'py-info-eventos': 'economia',
  eventos: 'economia',
  'py-eventos': 'economia',
  pyeventos: 'economia',

  // Tarot Místico & Álbum
  tarot: 'tarot',
  'py-tarot': 'tarot',
  'py-oracle': 'tarot',
  oracle: 'tarot',
  oraculo: 'tarot',
  album: 'tarot',
  'py-album': 'tarot',
  albumdetarot: 'tarot',
  'py-albumdetarot': 'tarot',
  'tarot-album': 'tarot',
  'py-tarot-album': 'tarot',

  // Social & Casamentos
  ship: 'social',
  'py-ship': 'social',
  casal: 'social',
  'py-casal': 'social',
  marriage: 'social',
  'py-marriage': 'social',
  marry: 'social',
  'py-marry': 'social',
  casamento: 'social',
  'py-casamento': 'social',
  divorce: 'social',
  'py-divorce': 'social',
  divorcio: 'social',
  'py-divorcio': 'social',
  child: 'social',
  'py-child': 'social',
  filho: 'social',
  'py-filho': 'social',
  children: 'social',
  'py-children': 'social',
  filhos: 'social',
  'py-filhos': 'social',
  profile: 'social',
  'py-profile': 'social',
  perfil: 'social',
  'py-perfil': 'social',
  jokenpo: 'social',
  'py-jokenpo': 'social',
  rps: 'social',
  'py-rps': 'social',
  likely: 'social',
  'py-likely': 'social',
  provavel: 'social',
  'py-provavel': 'social',
  dice: 'social',
  'py-dice': 'social',
  dado: 'social',
  'py-dado': 'social',
  'py-museum': 'social',
  museum: 'social',
  'py-museu': 'social',
  museu: 'social',
  // Pyxie Hyperfokus (Fórum Editorial)
  'py-add': 'social',
  add: 'social',
  coautor: 'social',
  coauthor: 'social',
  'py-coautor': 'social',
  'py-concluir': 'social',
  concluir: 'social',
  postar: 'social',
  conclude: 'social',
  'publish-draft': 'social',
  'py-conclude': 'social',

  'py-partner': 'social',
  partner: 'social',
  'py-parceria': 'social',
  parceria: 'social',
  'py-partnership': 'social',
  partnership: 'social',
  math: 'social',
  'py-math': 'social',
  matematica: 'social',
  'py-matematica': 'social',
  arcanemath: 'social',
  tictactoe: 'social',
  'py-tictactoe': 'social',
  velha: 'social',
  'py-velha': 'social',
  jogodavelha: 'social',
  'py-jogodavelha': 'social',
  minesweeper: 'social',
  'py-minesweeper': 'social',
  campominado: 'social',
  'py-campominado': 'social',
  minas: 'social',
  'py-minas': 'social',
  afk: 'social',
  'py-afk': 'social',
  ausente: 'social',
  voltoja: 'social',
  brb: 'social',
  birthday: 'social',
  'py-birthday': 'social',
  aniversario: 'social',
  'py-aniversario': 'social',
  niver: 'social',
  bday: 'social',
  cookie: 'economia',
  'py-cookie': 'economia',
  biscoito: 'economia',
  'py-biscoito': 'economia',
  coinflip: 'economia',
  'py-coinflip': 'economia',
  caraoucoroa: 'economia',
  'py-caraoucoroa': 'economia',
  quiz: 'economia',
  'py-quiz': 'economia',
  trivia: 'economia',
  'py-trivia': 'economia',
  perguntas: 'economia',
  'py-perguntas': 'economia',
  challenge: 'economia',
  'py-challenge': 'economia',
  desafio: 'economia',
  'py-desafio': 'economia',
  dailychallenge: 'economia',
  desafiodiario: 'economia',
  'py-desafiodiario': 'economia',
  anime: 'economia',
  'py-anime': 'economia',
  otaku: 'economia',
  'py-otaku': 'economia',
  animequiz: 'economia',
  'py-animequiz': 'economia',
  maratona: 'economia',
  'py-maratona': 'economia',
  dungeon: 'economia',
  'py-dungeon': 'economia',
  masmorra: 'economia',
  'py-masmorra': 'economia',
  catacumbas: 'economia',
  'py-catacumbas': 'economia',
  catacombs: 'economia',
  'py-catacombs': 'economia',
  cripta: 'economia',
  'py-cripta': 'economia',
  crypt: 'economia',
  'py-crypt': 'economia',
  home: 'economia',
  'py-home': 'economia',
  'py-loja': 'economia',
  loja: 'economia',
  shop: 'economia',
  'py-shop': 'economia',
  store: 'economia',
  'py-store': 'economia',
  'py-boss': 'economia',
  'py-market': 'economia',
  market: 'economia',
  mercado: 'economia',
  'py-mercado': 'economia',
  feira: 'economia',
  'py-feira': 'economia',
  trade: 'economia',
  'py-trade': 'economia',
  negociar: 'economia',
  'py-negociar': 'economia',
  'py-festival': 'economia',
  festival: 'economia',
  festa: 'economia',
  'py-festa': 'economia',
  temporada: 'economia',
  'py-temporada': 'economia',
  season: 'economia',
  'py-season': 'economia',
  fagulhas: 'economia',
  'py-fagulhas': 'economia',
  sparks: 'economia',
  'py-sparks': 'economia',
  'py-pass': 'economia',
  pass: 'economia',
  passe: 'economia',
  'py-passe': 'economia',
  battlepass: 'economia',
  'battle-pass': 'economia',
  'passe-batalha': 'economia',
  'py-passe-batalha': 'economia',
  bp: 'economia',
  'py-craft': 'economia',
  craft: 'economia',
  criar: 'economia',
  'py-criar': 'economia',
  oficina: 'economia',
  'py-oficina': 'economia',
  artesanato: 'economia',
  'py-artesanato': 'economia',
  workshop: 'economia',
  'py-workshop': 'economia',
  boss: 'economia',
  chefe: 'economia',
  'py-chefe': 'economia',
  chefao: 'economia',
  'py-chefao': 'economia',
  raid: 'economia',
  'py-raid': 'economia',
  casa: 'economia',
  'py-casa': 'economia',
  casinha: 'economia',
  'py-casinha': 'economia',
  house: 'economia',
  'py-house': 'economia',
  quarto: 'economia',
  'py-quarto': 'economia',
  room: 'economia',
  'py-room': 'economia',
  achievements: 'economia',
  'py-achievements': 'economia',
  conquistas: 'economia',
  'py-conquistas': 'economia',
  conquista: 'economia',
  'py-conquista': 'economia',
  duel: 'social',
  'py-duel': 'social',
  duelo: 'social',
  'py-duelo': 'social',
  quizduel: 'social',
  'py-quizduel': 'social',
  duelquiz: 'social',

  // Utilidades & Sistema
  help: 'utilidades',
  'py-help': 'utilidades',
  ajuda: 'utilidades',
  'py-ajuda': 'utilidades',
  ping: 'utilidades',
  'py-ping': 'utilidades',
  status: 'utilidades',
  'py-status': 'utilidades',
  setup: 'utilidades',
  'py-setup': 'utilidades',
  config: 'utilidades',
  'py-config': 'utilidades',
  configurar: 'utilidades',
  'py-configurar': 'utilidades',
  servidor: 'utilidades',
  'py-servidor': 'utilidades',
  welcome: 'utilidades',
  'py-welcome': 'utilidades',
  boasvindas: 'utilidades',
  'py-boasvindas': 'utilidades',
  set: 'utilidades',
  'py-set': 'utilidades',
  schedule: 'utilidades',
  'py-schedule': 'utilidades',
  agenda: 'utilidades',
  'py-agenda': 'utilidades',
  emojis: 'utilidades',
  'py-emojis': 'utilidades',
  language: 'utilidades',
  'py-language': 'utilidades',
  idioma: 'utilidades',
  'py-idioma': 'utilidades',
  sixseven: 'utilidades',
  'py-sixseven': 'utilidades',
  admin: 'utilidades',
  'py-admin': 'utilidades',
  wiki: 'utilidades',
  'py-wiki': 'utilidades',
  'py-exportar': 'utilidades',
  exportar: 'utilidades',
  'py-export': 'utilidades',
  export: 'utilidades',
  'export-messages': 'utilidades',
  'py-export-messages': 'utilidades',
  terms: 'utilidades',
  'py-terms': 'utilidades',
  termos: 'utilidades',
  'py-termos': 'utilidades',
  regras: 'utilidades',
  'py-regras': 'utilidades',
  mary: 'utilidades',
  'py-mary': 'utilidades',
  'estudio-mary': 'utilidades',
  'py-estudio-mary': 'utilidades',
  'mary-studio': 'utilidades',
  'py-mary-studio': 'utilidades',
  'py-mary-edit-context': 'utilidades',
  gamepass: 'utilidades',
  'py-gamepass': 'utilidades',
  'checar-gamepass': 'utilidades',
  'check-gamepass': 'utilidades',
  sorteio: 'utilidades',
  'py-sorteio': 'utilidades',
  giveaway: 'utilidades',
  'py-giveaway': 'utilidades',
  sorteios: 'utilidades',
  'py-sorteios': 'utilidades',
  fechar: 'utilidades',
  'py-fechar': 'utilidades',
  close: 'utilidades',
  'py-close': 'utilidades',
  closeticket: 'utilidades',
  fecharticket: 'utilidades',
  'ticket-close': 'utilidades',
  privacy: 'utilidades',
  'py-privacy': 'utilidades',
  privacidade: 'utilidades',
  'py-privacidade': 'utilidades',
  lgpd: 'utilidades',
  'py-lgpd': 'utilidades',
  apagardados: 'utilidades',
  deletedata: 'utilidades',
  diagnose: 'utilidades',
  'py-diagnose': 'utilidades',
  diagnostico: 'utilidades',
  'py-diagnostico': 'utilidades',
  diagnosticar: 'utilidades',
  warn: 'utilidades',
  'py-warn': 'utilidades',
  advertir: 'utilidades',
  'py-advertir': 'utilidades',
  advertencia: 'utilidades',
  'py-advertencia': 'utilidades',
  aviso: 'utilidades',
  warnings: 'utilidades',
  advertencias: 'utilidades',
  case: 'utilidades',
  'py-case': 'utilidades',
  caso: 'utilidades',
  'py-caso': 'utilidades',
  casos: 'utilidades',
  'py-casos': 'utilidades',
  cases: 'utilidades',
  modcase: 'utilidades',
  emergency: 'utilidades',
  'py-emergency': 'utilidades',
  emergencia: 'utilidades',
  'py-emergencia': 'utilidades',
  lockdown: 'utilidades',
  'py-lockdown': 'utilidades',
  reminder: 'utilidades',
  'py-reminder': 'utilidades',
  lembrete: 'utilidades',
  'py-lembrete': 'utilidades',
  lembrar: 'utilidades',
  remind: 'utilidades',
  lembretes: 'utilidades',
  reminders: 'utilidades',
};

let _loadedCommands = null;

function setLoadedCommands(cmds) {
  _loadedCommands = cmds;
}

const OWNER_ONLY_COMMANDS = new Set([
  'py-seteco',
  'seteco',
  'py-setareconomia',
  'setareconomia',
  'py-reseteco',
  'reseteco',
  'py-resetareconomia',
  'resetareconomia',
  'py-ecoconfig',
  'ecoconfig',
  'py-configeconomia',
  'configeconomia',
  'py-admin',
  'admin',
]);

const { OWNER_SNOWFLAKE } = require('../services/adminAuth');

function isOwnerUser(source) {
  if (!source) return false;
  if (typeof source === 'object') {
    if (source.isOwner === true) return true;
    const uid = source.user?.id || source.author?.id || source.userId;
    if (uid === OWNER_SNOWFLAKE) return true;
  }
  if (typeof source === 'string' && source === OWNER_SNOWFLAKE) {
    return true;
  }
  return false;
}

function getHelpModules(customCommands = null, source = null) {
  let commandsList = customCommands || _loadedCommands;
  if (!commandsList) {
    try {
      commandsList = require('./index').commands || [];
    } catch (e) {
      commandsList = [];
    }
  }

  // Mescla dinamicamente comandos de módulos ativos (Cog Pattern)
  if (!customCommands) {
    try {
      const moduleManager = require('../services/moduleManager');
      const activeModuleCmds = moduleManager.getActiveCommands();
      if (Array.isArray(activeModuleCmds) && activeModuleCmds.length > 0) {
        commandsList = [...commandsList, ...activeModuleCmds];
      }
    } catch (_) {}
  }

  const isEn = getLanguage(source) === 'en';
  const isOwner = isOwnerUser(source);

  const moduleCommands = {
    economia: [],
    tarot: [],
    social: [],
    utilidades: [],
  };

  const seen = new Set();
  for (const cmd of commandsList) {
    const name = cmd.data?.name || cmd.name;
    if (!name || seen.has(name)) continue;
    seen.add(name);

    const bareName = name.startsWith('py-') ? name.slice(3) : name;
    if (!isOwner && (OWNER_ONLY_COMMANDS.has(name) || OWNER_ONLY_COMMANDS.has(bareName))) {
      continue;
    }

    let desc = '';
    if (isEn) {
      desc = cmd.data?.description || cmd.description || 'Pyxie command';
    } else {
      desc = cmd.data?.description_localizations?.['pt-BR'] ||
        cmd.data?.descriptionLocalizations?.['pt-BR'] ||
        cmd.description ||
        cmd.data?.description ||
        'Comando da Pyxie';
    }

    // Zonas (plano 5.1): comandos da Mary nunca aparecem; os da Cringelândia aparecem marcados (é vitrine do servidor).
    const { CRINGELANDIA_GUILD_ID, MARY_GUILD_ID } = require('../config/scopes');
    const scope = Array.isArray(cmd.guildScope) ? cmd.guildScope.map(String) : [];
    if (scope.includes(MARY_GUILD_ID)) continue;
    const cringelandiaOnly = scope.length === 1 && scope[0] === CRINGELANDIA_GUILD_ID;
    if (cringelandiaOnly) desc = `${desc} · ${t('help.cringelandiaTag', source)}`;

    const category = cmd.category || COMMAND_CATEGORY_MAP[name] || 'utilidades';
    const targetBucket = moduleCommands[category] || moduleCommands.utilidades;
    const iconUrl = getModuleIconUrl(category) || null;
    const emoji = MODULE_EMOJIS[category] || '⚙️';

    // Recarga e permissão só quando o próprio comando declara (o site esconde o campo se for null).
    const cooldownRaw = Number(cmd.cooldown);
    const cooldownSeconds = Number.isFinite(cooldownRaw) && cooldownRaw > 0 ? cooldownRaw : null;
    const perms = cmd.data?.default_member_permissions;
    const permission = perms !== undefined && perms !== null ? 'staff' : 'everyone';

    targetBucket.push({
      name: `/${String(name).replace(/^\/+/, '')}`,
      desc,
      cringelandiaOnly,
      aliases: cmd.aliases || [],
      category,
      emoji,
      iconUrl,
      cooldownSeconds,
      permission,
    });
  }

  return MODULE_KEYS.map((key) => {
    const label = t(`help.categories.${key}.label`, source) || MODULE_METADATA[key]?.label || key;
    const desc = t(`help.categories.${key}.desc`, source) || MODULE_METADATA[key]?.desc || '';
    const emoji = MODULE_EMOJIS[key] || '📖';
    const iconUrl = MODULE_ICONS[key] || MODULE_METADATA[key]?.iconUrl || null;
    if (key === 'todos') {
      return { id: key, label, emoji, iconUrl, desc };
    }
    return { id: key, label, emoji, iconUrl, desc, commands: moduleCommands[key] || [] };
  });
}

function buildModularHelpEmbed(moduleId = 'todos', guildName = '', source = null) {
  const isEn = getLanguage(source) === 'en';
  const modules = getHelpModules(null, source);
  const mod = modules.find((m) => m.id === moduleId) || modules[0];

  const embed = new EmbedBuilder()
    .setColor('#E60067')
    .setTitle(t('help.title', source, { emoji: mod.emoji, label: mod.label }))
    .setFooter({ text: 'Pyxie' })
    .setTimestamp();

  if (mod.id === 'todos') {
    const moduleLines = modules
      .filter((m) => m.id !== 'todos')
      .map((m) => `**${m.emoji} ${m.label}** (${(m.commands || []).length} ${isEn ? 'commands' : 'comandos'})\n> *${m.desc}*`);

    const serverPrefix = guildName ? ` (**${guildName}**)` : '';
    const desc = [
      t('help.welcome', source, { server: serverPrefix }),
      '',
      t('help.modulesHeader', source),
      '',
      moduleLines.join('\n\n'),
      '',
      t('help.tipDropdown', source),
    ].join('\n');

    embed.setDescription(desc);
  } else {
    const cmdLines = (mod.commands || []).length > 0
      ? mod.commands.map((cmd) => `**\`${cmd.name}\`**\n> *${cmd.desc}*`)
      : [t('help.noCommands', source)];

    const desc = [
      `*« ${mod.desc} »*`,
      '',
      t('help.commandsHeader', source, { count: mod.commands?.length || 0 }),
      '',
      cmdLines.join('\n\n'),
      '',
      t('help.tipNav', source),
    ].join('\n');

    embed.setDescription(desc);
  }

  return embed;
}

function buildModularHelpComponents(currentModuleId = 'todos', userId = '', source = null) {
  const ctx = source || (userId ? { userId } : null);
  const modules = getHelpModules(null, ctx);
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`help_module_select:${userId}`)
    .setPlaceholder(t('help.selectPlaceholder', ctx))
    .addOptions(
      modules.map((m) => ({
        label: m.label,
        value: m.id,
        emoji: m.emoji,
        description: (m.desc || '').slice(0, 100),
        default: m.id === currentModuleId,
      }))
    );

  const selectRow = new ActionRowBuilder().addComponents(selectMenu);

  const baseUrl = process.env.PANEL_PUBLIC_URL || 'https://pyxie.com.br';
  const buttonRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel(t('help.btnInvite', ctx))
      .setEmoji('✨')
      .setStyle(ButtonStyle.Link)
      .setURL(`${baseUrl}/invite`),
    new ButtonBuilder()
      .setLabel(t('help.btnWebsite', ctx))
      .setEmoji('🌐')
      .setStyle(ButtonStyle.Link)
      .setURL(baseUrl),
    new ButtonBuilder()
      .setLabel(t('help.btnWiki', ctx))
      .setEmoji('📖')
      .setStyle(ButtonStyle.Link)
      .setURL(`${baseUrl}/wiki`),
    new ButtonBuilder()
      .setLabel(t('help.btnSupport', ctx))
      .setEmoji('💬')
      .setStyle(ButtonStyle.Link)
      .setURL('https://pyxie.com.br/discord?ref=bot')
  );

  return [selectRow, buttonRow];
}

function buildHelpMessage(requestedModule = 'todos', userId = '', source = null) {
  const embed = buildModularHelpEmbed(requestedModule, '', source);
  const components = buildModularHelpComponents(requestedModule, userId, source);
  return { embed, components, page: 1, totalPages: 1 };
}

module.exports = {
  MODULE_METADATA,
  COMMAND_CATEGORY_MAP,
  get HELP_MODULES() {
    return getHelpModules();
  },
  OWNER_ONLY_COMMANDS,
  setLoadedCommands,
  getHelpModules,
  buildModularHelpEmbed,
  buildModularHelpComponents,
  buildHelpMessage,
};
