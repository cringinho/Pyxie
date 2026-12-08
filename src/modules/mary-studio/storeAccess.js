/**
 * Quem pode usar o Estúdio de Loja num servidor.
 *
 * Vale em qualquer servidor com o extra `lojinha` ativo (`guildAddons`). A zona da Mary
 * acabou: o servidor dela foi excluído.
 *
 * Fonte única: rotas do painel, handlers do Discord e comandos usam esta mesma função,
 * para não existir um caminho que aceite o que o outro recusa (AGENTS §10).
 */
const addons = require('../../services/guildAddons');

function canUseStore(guildId) {
  const id = String(guildId || '');
  if (!id) return false;
  return addons.isActive(id, 'lojinha');
}

module.exports = { canUseStore };
