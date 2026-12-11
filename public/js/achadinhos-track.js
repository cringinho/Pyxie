/*
 * Evento GA4 `click_achadinho_shopee` em todo clique de saída para a Shopee.
 * Lê os atributos dos links marcados com data-achadinho (item, categoria e origem da página).
 * Respeita o Consent Mode: o gtag já está configurado pela página; sem gtag, não faz nada.
 */
(function () {
  if (window.__pyxieAchadinhoTrack) return;
  window.__pyxieAchadinhoTrack = true;
  document.addEventListener('click', function (ev) {
    var link = ev.target && ev.target.closest ? ev.target.closest('a[data-achadinho]') : null;
    if (!link || typeof window.gtag !== 'function') return;
    window.gtag('event', 'click_achadinho_shopee', {
      item_name: link.getAttribute('data-item-name') || '',
      categoria: link.getAttribute('data-categoria') || '',
      origem_pagina: link.getAttribute('data-origem') || '',
      transport_type: 'beacon',
    });
  }, true);
})();
