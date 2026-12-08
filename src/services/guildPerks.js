// Estado efetivo do plano de um servidor (ativo, vencido, até quando), usado para liberar recursos.
// O plano não mexe em moedinhas: o bônus do /py-daily por servidor acabou quando a Pyxie virou
// privada (só servidores autorizados), porque deixava a economia desigual entre quem usa a mesma Pyxie.
const plans = require('./guildPlans');

function forGuild(guildId, now = Date.now()) {
  const plan = plans.getPlan(guildId, now);
  return {
    guildId: String(guildId || ''),
    plan: plan.plan,
    active: plan.active,
    expired: plan.expired,
    paidUntil: plan.paidUntil,
  };
}

module.exports = { forGuild };
