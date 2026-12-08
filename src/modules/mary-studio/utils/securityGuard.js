// Quem opera a lojinha no Discord (macros dos tickets, entrega, mensagens fixas).
// No painel, o acesso é o login com Discord do /dashboard (src/services/panelAccess.js).
// A Mary tinha passe próprio aqui; o servidor dela foi excluído, então a equipe agora é a de
// cada servidor: quem gerencia mensagens ou o servidor, mais o dono da Pyxie.
const { PermissionFlagsBits } = require('discord.js');
const { OWNER_SNOWFLAKE } = require('../../../config/scopes');

function isAuthorizedUser(userId) {
  if (!userId || typeof userId !== 'string') return false;
  return userId === OWNER_SNOWFLAKE;
}

/** Equipe da loja neste servidor: o dono da Pyxie ou quem tem Gerenciar Mensagens/Servidor. */
function isStoreStaff(userId, member) {
  if (isAuthorizedUser(userId)) return true;
  const perms = member?.permissions;
  if (!perms || typeof perms.has !== 'function') return false;
  return (
    perms.has(PermissionFlagsBits.Administrator) ||
    perms.has(PermissionFlagsBits.ManageGuild) ||
    perms.has(PermissionFlagsBits.ManageMessages)
  );
}

module.exports = {
  OWNER_SNOWFLAKE,
  isAuthorizedUser,
  isStoreStaff,
};
