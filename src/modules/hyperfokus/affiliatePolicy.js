/**
 * Onde entram os Achadinhos da Shopee (plano de SEO, Fase 4).
 *
 * Regra: afiliado só aparece em página de dor prática, e só com produto que resolve aquela dor.
 * - glossario/hipersensibilidade-auditiva → abafadores
 * - glossario/stimming e glossario/meltdown → fidgets
 * - ferramentas/foco-tdah → timers
 *
 * Fora dessa lista (artigos, hubs, /cringelandia, /devs, páginas institucionais e artigos sensíveis
 * como o de mascaramento) não há bloco de afiliado. O catálogo é o `src/data/shopee.json` real: se
 * nenhum produto ativo casar com as palavras do espaço, o bloco simplesmente não aparece (zero mock,
 * nada de pelúcia no lugar de abafador).
 */
const shopeeManager = require('../../services/shopeeManager');
const { buildTrackedLink } = require('./shopeeContext');

function norm(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

const AFFILIATE_SLOTS = {
  'glossario/hipersensibilidade-auditiva': {
    kind: 'abafadores',
    keywords: ['abafador', 'protetor auricular', 'protetor de ouvido', 'tampao de ouvido', 'plug de ouvido', 'cancelamento de ruido', 'antirruido', 'anti-ruido', 'earplug', 'earmuff'],
    campaign: 'glossario_hipersensibilidade',
    title: { pt: '🎧 Abafadores para ouvido sensível', en: '🎧 Ear defenders for sound sensitivity' },
  },
  'glossario/stimming': {
    kind: 'fidgets',
    keywords: ['fidget', 'pop it', 'anti estresse', 'antiestresse', 'anti-stress', 'squishy', 'spinner', 'cubo anti', 'brinquedo sensorial'],
    campaign: 'glossario_stimming',
    title: { pt: '🌀 Fidgets para stims seguros', en: '🌀 Fidgets for safe stimming' },
  },
  'glossario/meltdown': {
    kind: 'fidgets',
    keywords: ['fidget', 'pop it', 'anti estresse', 'antiestresse', 'anti-stress', 'squishy', 'spinner', 'cubo anti', 'brinquedo sensorial'],
    campaign: 'glossario_meltdown',
    title: { pt: '🌀 Fidgets para regular antes da sobrecarga', en: '🌀 Fidgets to regulate before overload' },
  },
  'ferramentas/foco-tdah': {
    kind: 'timers',
    keywords: ['timer', 'temporizador', 'cronometro', 'relogio visual', 'pomodoro'],
    campaign: 'foco_tdah_timer',
    title: { pt: '⏱️ Timers visuais para o foco', en: '⏱️ Visual timers for focus' },
  },
};

function slotFor(pageKey) {
  return AFFILIATE_SLOTS[String(pageKey || '')] || null;
}

function isAffiliateAllowed(pageKey) {
  return Boolean(slotFor(pageKey));
}

/**
 * Produtos reais do catálogo que casam com as palavras do espaço. Sem casamento, lista vazia.
 */
function getPracticalPicks(pageKey, { limit = 3 } = {}) {
  const slot = slotFor(pageKey);
  if (!slot) return [];
  let active = [];
  try {
    active = shopeeManager.getActiveItems({ shuffle: false, limit: 500 }) || [];
  } catch (_) {
    return [];
  }
  const keywords = slot.keywords.map(norm);
  return active
    .filter((item) => {
      const text = norm(`${item.titulo || ''} ${item.tag || ''} ${item.categoria || ''}`);
      return keywords.some((kw) => text.includes(kw));
    })
    .slice(0, Math.max(1, Number(limit) || 3))
    .map((item) => ({
      id: item.id,
      titulo: item.titulo,
      preco: item.preco || '',
      imagem: item.imagem || '',
      link: buildTrackedLink(item.link || item.productLink || '', slot.campaign),
    }));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Bloco HTML pronto (ou string vazia quando não há produto que resolva a dor da página). */
function renderPracticalPicks(pageKey, { lang = 'pt' } = {}) {
  const slot = slotFor(pageKey);
  const items = getPracticalPicks(pageKey);
  if (!slot || items.length === 0) return '';
  const isEn = lang === 'en';
  const note = isEn
    ? 'Ad: affiliate links. Pyxie earns a commission at no extra cost to you.'
    : 'Publi: links de afiliado. A Pyxie recebe comissão, sem custo extra para você.';
  return `
    <section class="card" data-affiliate-slot="${escapeHtml(slot.kind)}">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
        <h2 style="margin:0;font-size:1.12rem;">${escapeHtml(slot.title[isEn ? 'en' : 'pt'])}</h2>
        <span style="font-size:0.76rem;color:#94a3b8;">${escapeHtml(note)}</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;">
        ${items.map((p) => `
        <a href="${escapeHtml(p.link)}" target="_blank" rel="sponsored nofollow noopener noreferrer" style="display:flex;gap:12px;align-items:center;padding:12px;border-radius:14px;background:#0b0518;border:1px solid rgba(168,85,247,0.28);text-decoration:none;color:#f8fafc;">
          ${p.imagem ? `<img src="${escapeHtml(p.imagem)}" alt="${escapeHtml(p.titulo)}" width="56" height="56" loading="lazy" style="border-radius:10px;object-fit:cover;flex:none;" />` : ''}
          <span style="min-width:0;display:block;">
            <strong style="display:block;font-size:0.88rem;line-height:1.3;color:#fff;">${escapeHtml(p.titulo)}</strong>
            ${p.preco ? `<span style="display:inline-block;margin-top:4px;font-size:0.84rem;font-weight:800;color:#4ade80;">${escapeHtml(p.preco)}</span>` : ''}
          </span>
        </a>`).join('')}
      </div>
    </section>`;
}

module.exports = {
  AFFILIATE_SLOTS,
  isAffiliateAllowed,
  getPracticalPicks,
  renderPracticalPicks,
};
