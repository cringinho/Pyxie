// Textos da lojinha em PT/EN (chaves "lojinha.*" de src/utils/i18n.js) e o nome que cada servidor
// deu à loja no painel. Antes os textos eram fixos em português e diziam "Mary Store" em todo servidor.
const { t, getLanguage } = require('../../../utils/i18n');

// source: a interação (idioma da pessoa, depois o do servidor) ou o ID do servidor (mensagem no canal).
function tl(key, source, vars = {}) {
  return t(`lojinha.${key}`, source, vars);
}

function storeName(manager, guildId, source = guildId) {
  const cfg = manager.loadConfig(guildId);
  const name = String(cfg?.storeName || '').trim().slice(0, 60);
  return name || tl('defaultName', source);
}

function fmtNum(n, source) {
  return (Number(n) || 0).toLocaleString(getLanguage(source) === 'pt' ? 'pt-BR' : 'en-US');
}

// O PIX é em real: o valor sai no formato brasileiro em qualquer idioma (R$ 37,00).
function fmtBRL(v) {
  return `R$ ${(Number(v) || 0).toFixed(2).replace('.', ',')}`;
}

module.exports = { tl, storeName, fmtNum, fmtBRL };
