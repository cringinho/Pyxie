// Fonte única dos IDs de escopo (zonas Global e Cringelândia).
// A zona da Mary acabou: o servidor dela foi excluído. A lojinha segue como extra `lojinha`.
// Os valores do .env têm prioridade; os padrões são os IDs oficiais.
require('dotenv').config();

const OWNER_SNOWFLAKE = '214153735281180673';
const CRINGELANDIA_GUILD_ID = process.env.CRINGELANDIA_GUILD_ID || '1453890868980482090';
const HOMOLOGATION_CHANNEL_ID = process.env.HOMOLOGATION_CHANNEL_ID || '1461937203214024891';
// Cringelândia: canal padrão dos pedidos de Remoção de Conteúdo do Museu (tickets).
const MUSEUM_REMOVAL_CHANNEL_ID = process.env.MUSEUM_REMOVAL_CHANNEL_ID || '1557534749310976141';

module.exports = {
  OWNER_SNOWFLAKE,
  CRINGELANDIA_GUILD_ID,
  HOMOLOGATION_CHANNEL_ID,
  MUSEUM_REMOVAL_CHANNEL_ID,
};
