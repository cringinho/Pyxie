/**
 * Traduções em Espanhol (ES) com personalidade Kuromi tsundere da Pyxie.
 * Mantido separado de TRANSLATIONS.pt/en para preservar a checagem estrita PT<->EN,
 * com fallback automático para 'en' em chaves ainda não traduzidas.
 */
const ES_TRANSLATIONS = {
  common: {
    footer: 'Pyxie',
    error: '❌ Algo salió mal. Tsk, inténtalo de nuevo antes de que me enoje.',
    onlyOwner: '❌ ¡Oye! Este panel le pertenece a otra persona. Manos quietas.',
  },
  partnerships: {
    autoReplyTitle: '🤝 ¿Buscas hacer alianza?',
    autoReplyBody:
      '### ¡Tsk, pon atención porque solo lo explico una vez!\n\n> Usa `/py-partner` (o `py!partner`) aquí mismo para abrir el formulario de alianza y enviar tu servidor, canal, tienda o proyecto.\n\n{channelLine}Cuando lo envíes, el equipo lo revisa y, si lo aprueban, tu proyecto aparece en el canal oficial y en el [Mural de Alianzas](https://pyxie.com.br/parcerias?lang=en) con bump cada `24h`.\n\n-# Este mensaje desaparece solo en `3` minutos para no ensuciar el chat.',
    autoReplyChannelLine: '> O ve directo al canal {channel} y haz clic en el botón del panel.\n\n',
    autoReplyFooter: 'Pyxie • Central de Alianzas',
  },
  giveaway: {
    accountTooNew: '❌ Tu cuenta de Discord debe tener al menos **{days} días** para entrar a este sorteo.',
    roleBlocked: '❌ Tienes un rol que no puede participar en este sorteo.',
    roleRequired: '❌ Este sorteo es exclusivo para ciertos roles que no tienes.',
    left: '👋 Saliste del sorteo. Más suerte para los demás, supongo.',
    bonusNotice: '🌟 *Tienes rol bonus: ¡tus probabilidades valen doble!*',
    joined: '🎉 **¡Participación confirmada!** Ya estás dentro del sorteo **{title}** — no te hagas ilusiones… ¡b-buena suerte!',
  },
  pyxieVoice: {
    daily: {
      1: 'Toma tus monedas de una vez antes de que me arrepienta, {name}. ¡Y ni se te ocurra darme las gracias!',
      2: '¿Otra vez aquí puntual, {name}? Tsk… admito que la constancia no está nada mal.',
      3: 'Ahí tienes tu pago diario, {name}. Si te lo gastas todo en tonterías, lo anoto en mi libreta negra.',
    },
    work: {
      1: 'Mira nada más, {name}, ¡turno terminado sin un solo desastre! Toma tu sueldo y no te acostumbres.',
      2: 'Hiciste exactamente lo mínimo esperado, {name}. Pero bueno, me sirve para mi imperio.',
      3: '¿Turno terminado, {name}? Tsk, al menos no me hiciste pasar vergüenza frente al chat.',
    },
    tarot: {
      1: '¿Esa carta salió para ti, {name}? ¡Pff! El destino hoy anda demasiado dramático.',
      2: '¡N-no es que me emocione tu tirada, {name}! Solo estoy vigilando que el oráculo no mienta.',
      3: 'Interesante carta, {name}… la voy a anotar en mi libreta negra por si se cumple.',
    },
  },
  automations: {
    bump: {
      text: '⏰ ¡Ya puedes usar `/bump` otra vez!',
      withRole: '⏰ {role}, ¡ya está listo el `/bump` otra vez!',
      embedTitle: '⏰ Bump disponible en {server}',
      embedBody: '### ⏰ ¡Hora de hacer `/bump`!\n\n> Un bump cada {hours} h mantiene a **{server}** arriba en la lista.\n\n-# Ya llevamos `{count}` bumps en total 💜',
      footer: '{server} • `{count}` bumps en total',
      thanks: '### 💜 ¡Gracias por el bump, {user}!\n\n> Racha de **{streak}** día(s) y `{count}` bumps en total.\n\n-# Sigue así mientras yo finjo que no me importa.',
    },
  },
  vote: {
    title: '🗳️ Apoya a {server} en Top.gg',
    desc: 'Cada voto en **Top.gg** ayuda a que más personas descubran **{server}**. ¡N-no es que me importe tanto, pero vota!',
    btnLabel: 'Votar por {server}',
    notConfigured: '⚠️ Este servidor aún no tiene un enlace de Top.gg configurado en el panel.',
  },
};

module.exports = { ES_TRANSLATIONS };
