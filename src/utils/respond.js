/**
 * Responde a quem chamou um comando, seja qual for a origem, e devolve a mensagem enviada:
 * - interação ainda sem resposta: `reply`;
 * - interação já em "pensando" (o despachante de barras adia todas antes de executar): `editReply`.
 *   Sem isso o jogo saía como mensagem solta no canal e o "pensando…" ficava preso até expirar;
 * - mensagem de prefixo: `reply` na própria mensagem;
 * - último caso: envia no canal.
 */
async function respond(target, payload) {
  if (!target) return null;
  if (typeof target.reply === 'function' && !target.replied && !target.deferred) return target.reply(payload);
  if (typeof target.editReply === 'function') {
    // Resposta já adiada: a visibilidade foi definida no "pensando" e `editReply` devolve a mensagem.
    const { ephemeral, fetchReply, flags, ...rest } = payload || {};
    return target.editReply(rest);
  }
  if (target.channel && typeof target.channel.send === 'function') return target.channel.send(payload);
  return null;
}

module.exports = { respond };
