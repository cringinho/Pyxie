/**
 * Ferramentas interativas gratuitas sem login do Pyxie Hyperfokus:
 * 1. /hyperfokus/ferramentas                     — Hub das ferramentas
 * 2. /hyperfokus/ferramentas/cartao-crise        — Gerador de Cartão de Crise / Sobrecarga Sensorial (PNG 1080x1920)
 * 3. /hyperfokus/ferramentas/bateria-social      — Termômetro de Bateria Social + Card PNG Story (1080x1350)
 * 4. /hyperfokus/ferramentas/foco-tdah           — Timer Foco TDAH + Ruído Marrom/Rosa + Destravador em 3 Passos
 */
const { escapeHtml } = require('../../utils/htmlEscape');
const { renderAchadinhosContextuais } = require('../../achadinhos/contextual');
const { contextualInviteHref } = require('../../utils/contextualInvite');

const SITE_URL = (process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');

const TOOLS_CATALOG = [
  {
    slug: 'cartao-crise',
    icon: '🪪',
    badge: 'PNG Tela de Bloqueio',
    titlePt: 'Gerador de Cartão de Crise e Sobrecarga Sensorial',
    titleEn: 'Sensory Overload & Crisis Card Generator',
    seoTitlePt: 'Gerador de Cartão de Crise (TEA/TDAH) Grátis em PNG • Pyxie',
    seoDescPt: 'Crie gratuitamente um Cartão de Crise e Sobrecarga Sensorial em PNG para salvar na tela de bloqueio do celular. Ideal para autistas, TDAH e ansiedade.',
    shortPt: 'Monte um cartão visual para salvar na tela de bloqueio e mostrar sem precisar falar durante uma crise sensorial.',
    forWhoPt: 'Para autistas e quem tem sobrecarga, shutdown ou crise de ansiedade e perde a fala.',
    howPt: 'Escolha o modelo, toque em Baixar PNG e salve como tela de bloqueio.',
  },
  {
    slug: 'bateria-social',
    icon: '🔋',
    badge: 'Card PNG pro Story',
    titlePt: 'Termômetro de Bateria Social',
    titleEn: 'Social Battery Meter',
    seoTitlePt: 'Termômetro de Bateria Social: Teste + Card PNG • Pyxie',
    seoDescPt: 'Descubra em 30 segundos como está sua bateria social hoje e gere um Card PNG pronto para compartilhar nos Stories, WhatsApp ou Discord.',
    shortPt: '5 perguntas rápidas para medir sua energia social hoje e gerar um Card PNG estiloso pro Story ou Status.',
    forWhoPt: 'Para quem precisa avisar amigos e família que está sem energia para conversar.',
    howPt: 'Responda 5 perguntas de toque único e baixe o card pro Story ou status.',
  },
  {
    slug: 'foco-tdah',
    icon: '🎧',
    badge: 'Ruído Marrom + Timer',
    titlePt: 'Timer de Foco TDAH & Destravador',
    titleEn: 'ADHD Focus Timer & Paralysis Unblocker',
    seoTitlePt: 'Timer de Foco TDAH com Ruído Marrom Online Grátis • Pyxie',
    seoDescPt: 'Timer visual gentil para TDAH com gerador de ruído marrom e rosa no navegador + checklist de 3 micro-passos para vencer a paralisia de tarefas.',
    shortPt: 'Cronômetro sem pressão, ruído marrom/rosa nativo no navegador e checklist de 3 micro-passos para sair da paralisia.',
    forWhoPt: 'Para quem tem TDAH e trava para começar ou manter uma tarefa.',
    howPt: 'Escolha 15 min, toque em Iniciar e ligue o ruído marrom.',
  },
];

function renderToolsLayout({ title, description, canonical, schema, bodyHtml, extraScript = '' }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <script src="/js/consent.js"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-T4CBHKWHH6"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-T4CBHKWHH6');</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#080410">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Pyxie Hyperfokus">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${SITE_URL}/assets/pyxie/og_banner_hd.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <link rel="icon" href="/favicon.ico">
  <script type="application/ld+json">${JSON.stringify(schema)}</script>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root {
      --bg: #080410; --surface: #120924; --surface-2: #1b0f33;
      --border: rgba(168,85,247,0.32); --pink: #E60067; --violet: #8B5CF6;
      --gold: #fde047; --text: #f8fafc; --muted: #cbd5e1;
    }
    body {
      margin: 0; background: radial-gradient(circle at 20% 0%, #1d0c38 0%, var(--bg) 55%);
      background-color: var(--bg); color: var(--text);
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; line-height: 1.6;
    }
    a { color: #f472b6; }
    .topbar {
      position: sticky; top: 0; z-index: 40; backdrop-filter: blur(12px);
      background: rgba(8,4,16,0.86); border-bottom: 1px solid var(--border);
      padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    }
    .brand { font-weight: 900; font-size: 1.05rem; color: #fff; text-decoration: none; display: inline-flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; gap: 10px; flex-wrap: wrap; font-size: 0.88rem; }
    .nav-links a { color: var(--muted); text-decoration: none; padding: 6px 12px; border-radius: 999px; border: 1px solid transparent; }
    .nav-links a:hover, .nav-links a.active { color: #fff; border-color: var(--border); background: rgba(139,92,246,0.16); }
    .wrap { max-width: 980px; margin: 0 auto; padding: 26px 16px 64px; }
    .crumbs { font-size: 0.86rem; color: #94a3b8; margin-bottom: 14px; }
    .crumbs a { color: #cbd5e1; text-decoration: none; }
    h1 { font-size: clamp(1.65rem, 4.5vw, 2.45rem); line-height: 1.15; margin: 0 0 10px; font-weight: 900; }
    .lead { color: var(--muted); font-size: 1.04rem; margin: 0 0 22px; max-width: 68ch; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 20px;
      padding: 20px; margin-bottom: 18px; box-shadow: 0 18px 46px rgba(0,0,0,0.45);
    }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 18px; align-items: start; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
    .badge {
      display: inline-block; padding: 4px 11px; border-radius: 999px; font-size: 0.76rem; font-weight: 800;
      background: rgba(230,0,103,0.2); border: 1px solid rgba(230,0,103,0.5); color: #fbcfe8; margin-bottom: 10px;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 12px 18px; border-radius: 12px; border: 0; cursor: pointer;
      font-weight: 800; font-size: 0.96rem; text-decoration: none; color: #fff;
      background: linear-gradient(135deg, var(--pink), var(--violet));
    }
    .btn-ghost { background: rgba(255,255,255,0.06); border: 1px solid var(--border); color: #f8fafc; }
    .btn-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
    label { display: block; font-size: 0.86rem; font-weight: 700; color: #e2e8f0; margin: 12px 0 6px; }
    input[type="text"], textarea, select {
      width: 100%; padding: 11px 13px; border-radius: 12px; border: 1px solid var(--border);
      background: #0b0518; color: #fff; font: inherit; font-size: 0.95rem;
    }
    canvas.preview { width: 100%; max-width: 340px; height: auto; border-radius: 18px; border: 2px solid var(--border); display: block; margin: 0 auto; }
    .pill-group { display: flex; flex-wrap: wrap; gap: 8px; }
    .pill-btn {
      padding: 8px 13px; border-radius: 999px; border: 1px solid var(--border);
      background: rgba(139,92,246,0.12); color: #e2e8f0; cursor: pointer; font-weight: 700; font-size: 0.86rem;
    }
    .pill-btn.active { background: var(--pink); border-color: var(--pink); color: #fff; }
    .footer-links { margin-top: 38px; padding-top: 18px; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.88rem; color: #94a3b8; }
    .footer-links a { color: #cbd5e1; text-decoration: none; }
  </style>
</head>
<body>
  <header class="topbar">
    <a class="brand" href="/hyperfokus">✦ Pyxie Hyperfokus</a>
    <nav class="nav-links" aria-label="Navegação">
      <a href="/hyperfokus">Artigos</a>
      <a href="/hyperfokus/ferramentas" class="active">Ferramentas</a>
      <a href="/hyperfokus/glossario">Glossário ND</a>
      <a href="/cringelandia">Cringelândia</a>
      <a href="/tarot">Tarot</a>
    </nav>
  </header>
  <main class="wrap">
    ${bodyHtml}
    <footer class="footer-links">
      <span>Pyxie Hyperfokus • Ferramentas Acessíveis Gratuitas</span>
      <a href="/hyperfokus">Portal de Artigos</a>
      <a href="/hyperfokus/glossario">Glossário Neurodivergente</a>
      <a href="/cringelandia">Entrar na Cringelândia (Discord 13+)</a>
      <a href="/privacidade">Privacidade</a>
    </footer>
  </main>
  ${extraScript ? `<script>${extraScript}</script>` : ''}
</body>
</html>`;
}

// Ordem do hub: a ferramenta mais procurada primeiro.
const HUB_ORDER = ['foco-tdah', 'cartao-crise', 'bateria-social'];

function renderToolsHubPage() {
  const canonical = `${SITE_URL}/hyperfokus/ferramentas`;
  const title = 'Ferramentas Grátis para TDAH e Autismo (Sem Cadastro)';
  const description = 'Timer de foco TDAH com ruído marrom, Cartão de Crise em PNG e Termômetro de Bateria Social. Grátis, sem cadastro e prontos em 10 segundos no celular.';
  const tools = HUB_ORDER.map((slug) => TOOLS_CATALOG.find((t) => t.slug === slug)).filter(Boolean);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: canonical,
    inLanguage: 'pt-BR',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: tools.length,
      itemListElement: tools.map((t, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: t.titlePt,
        url: `${canonical}/${t.slug}`,
      })),
    },
  };
  const cards = tools.map((t) => `
    <article class="card tool-card" data-tool="${t.slug}">
      <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
        <span aria-hidden="true" style="font-size:1.9rem; line-height:1;">${t.icon}</span>
        <h2 style="margin:0; font-size:1.16rem; line-height:1.25;"><a href="/hyperfokus/ferramentas/${t.slug}" style="color:#fff; text-decoration:none;">${escapeHtml(t.titlePt)}</a></h2>
      </div>
      <p class="tool-line"><strong>Para quem:</strong> ${escapeHtml(t.forWhoPt)}</p>
      <p class="tool-line"><strong>Em 10 segundos:</strong> ${escapeHtml(t.howPt)}</p>
      <a class="btn" href="/hyperfokus/ferramentas/${t.slug}" style="margin-top:auto;">Abrir agora, grátis →</a>
    </article>
  `).join('');

  return renderToolsLayout({
    title,
    description,
    canonical,
    schema,
    bodyHtml: `
      <style>
        .tool-card { display:flex; flex-direction:column; gap:6px; margin:0; }
        .tool-line { margin:0; color:#cbd5e1; font-size:0.95rem; }
        .tool-line strong { color:#fde047; }
      </style>
      <nav class="crumbs"><a href="/">Pyxie</a> › <a href="/hyperfokus">Hyperfokus</a> › <span>Ferramentas</span></nav>
      <h1>Ferramentas grátis para TDAH e autismo</h1>
      <p class="lead">Três ferramentas que abrem direto no celular, sem login e sem guardar seus dados. Escolha pela necessidade de agora:</p>
      <div class="grid-3">${cards}</div>
      <section class="card" style="margin-top:22px;">
        <h2 style="margin:0 0 8px;">Quer entender o que está sentindo?</h2>
        <p style="color:#cbd5e1; margin:0 0 14px;">O <a href="/hyperfokus/glossario">Glossário Neurodivergente</a> explica termos como <a href="/hyperfokus/glossario/hipersensibilidade-auditiva">ouvido sensível</a>, <a href="/hyperfokus/glossario/meltdown">meltdown</a>, <a href="/hyperfokus/glossario/stimming">stimming</a> e <a href="/hyperfokus/glossario/bateria-social">bateria social</a>, e o <a href="/hyperfokus/guia-ciptea-laudo-tea-tdah">guia da CIPTEA</a> mostra como tirar a carteira.</p>
        <div class="btn-row">
          <a class="btn btn-ghost" href="/hyperfokus/glossario">📚 Explorar o Glossário ND</a>
          <a class="btn btn-ghost" href="/hyperfokus/guia-ciptea-laudo-tea-tdah">🪪 Guia CIPTEA &amp; laudo</a>
        </div>
      </section>
      <section class="card">
        <h2 style="margin:0 0 6px; font-size:1.08rem;">Prefere usar acompanhado?</h2>
        <p style="color:#cbd5e1; margin:0 0 12px;">Na Cringelândia tem sala de foco em call muda (body doubling) e gente que entende sobrecarga sem julgamento.</p>
        <a class="btn btn-ghost" href="${escapeHtml(contextualInviteHref('ferramentas_nd'))}" target="_blank" rel="noopener noreferrer">💜 Entrar na Cringelândia (Discord 13+)</a>
      </section>
      ${renderAchadinhosContextuais({ page: 'ferramentas', path: '/hyperfokus/ferramentas' })}
    `,
  });
}

function renderCrisisCardTool() {
  const tool = TOOLS_CATALOG[0];
  const canonical = `${SITE_URL}/hyperfokus/ferramentas/${tool.slug}`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.titlePt,
    applicationCategory: 'HealthApplication',
    operatingSystem: 'All',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    url: canonical,
    description: tool.seoDescPt,
  };

  const bodyHtml = `
    <nav class="crumbs"><a href="/hyperfokus">Hyperfokus</a> › <a href="/hyperfokus/ferramentas">Ferramentas</a> › <span>Cartão de Crise</span></nav>
    <span class="badge">🪪 100% gratuito • Roda offline no seu celular</span>
    <h1>Gerador de Cartão de Crise e Sobrecarga Sensorial (PNG)</h1>
    <p class="lead">Crie um wallpaper legível (1080×1920) para salvar na tela de bloqueio do celular e mostrar em momentos de shutdown, sobrecarga sensorial ou crise de ansiedade sem precisar falar.</p>

    <div class="grid-2">
      <section class="card" style="text-align:center;">
        <div style="font-size:0.86rem; font-weight:800; color:#fde047; margin-bottom:8px;">✨ Cartão pronto para uso imediato (1080×1920)</div>
        <div class="pill-group" style="justify-content:center; margin-bottom:12px;" id="presets">
          <button type="button" class="pill-btn active" data-preset="tea">Autismo / Sobrecarga</button>
          <button type="button" class="pill-btn" data-preset="shutdown">Mutismo / Shutdown</button>
          <button type="button" class="pill-btn" data-preset="ansiedade">Crise de Ansiedade</button>
        </div>
        <div id="cc-ssr-preview" style="max-width:340px;margin:0 auto;padding:20px 18px;border-radius:18px;border:2px solid #E60067;background:linear-gradient(155deg,#090314,#1a0936);text-align:left;box-shadow:0 14px 34px rgba(0,0,0,0.45);">
          <div style="font-size:0.72rem;font-weight:800;letter-spacing:0.04em;color:#fde047;margin-bottom:6px;">CARTÃO DE APOIO • ACESSIBILIDADE</div>
          <div style="height:4px;background:#E60067;border-radius:99px;margin-bottom:12px;"></div>
          <div style="font-size:1.18rem;font-weight:900;line-height:1.18;color:#fff;margin-bottom:10px;">ESTOU EM SOBRECARGA SENSORIAL</div>
          <p style="font-size:0.86rem;line-height:1.45;color:#e2e8f0;background:rgba(255,255,255,0.06);padding:10px 12px;border-radius:10px;margin:0 0 12px;">Sou uma pessoa autista/neurodivergente. Não estou em perigo médico, mas agora não consigo falar bem. Preciso de alguns minutos em silêncio para me regular.</p>
          <div style="font-size:0.74rem;font-weight:800;color:#fde047;margin-bottom:4px;">COMO VOCÊ PODE AJUDAR:</div>
          <ul style="margin:0;padding-left:16px;font-size:0.82rem;color:#fff;line-height:1.45;">
            <li>Fale baixo e com frases curtas</li>
            <li>Não me toque sem avisar antes</li>
            <li>Me ajude a ir para um lugar mais calmo</li>
          </ul>
        </div>
        <canvas id="cc-canvas" class="preview" width="1080" height="1920" style="display:none;"></canvas>
        <div class="btn-row" style="justify-content:center;">
          <button type="button" id="cc-download-top" class="btn">⬇️ Baixar PNG pronto</button>
          <a href="#cc-editor" id="cc-edit-btn" class="btn btn-ghost">✏️ Editar meu cartão</a>
        </div>
      </section>

      <section class="card" id="cc-editor">
        <h2 style="margin:0 0 8px; font-size:1.12rem;">✏️ Personalizar texto e contato</h2>
        <label for="cc-title">Título do cartão</label>
        <input id="cc-title" type="text" value="ESTOU EM SOBRECARGA SENSORIAL" maxlength="44">

        <label for="cc-msg">Mensagem principal (o que está acontecendo)</label>
        <textarea id="cc-msg" rows="3" maxlength="220">Sou uma pessoa autista/neurodivergente. Não estou em perigo médico, mas agora não consigo falar bem. Preciso de alguns minutos em silêncio para me regular.</textarea>

        <label for="cc-help">Como você pode ajudar (3 passos curtos)</label>
        <textarea id="cc-help" rows="3" maxlength="220">• Fale baixo e com frases curtas
• Não me toque sem avisar antes
• Me ajude a ir para um lugar mais calmo</textarea>

        <label for="cc-contact">Contato de emergência (opcional)</label>
        <input id="cc-contact" type="text" placeholder="Ex.: Mãe / Parceiro(a): (11) 99999-0000" maxlength="60">

        <label for="cc-theme">Tema de contraste</label>
        <select id="cc-theme">
          <option value="dark">Escuro Neon (Alto Contraste)</option>
          <option value="high">Preto & Amarelo (Máxima Legibilidade)</option>
          <option value="calm">Azul Calmo (Baixo Estímulo)</option>
        </select>

        <div class="btn-row">
          <button type="button" id="cc-download" class="btn">⬇️ Baixar PNG (Tela de Bloqueio)</button>
        </div>
      </section>
    </div>

    <section class="card">
      <h2 style="margin:0 0 8px;">Leituras, guias e ferramentas relacionadas</h2>
      <div class="btn-row">
        <a class="btn btn-ghost" href="/hyperfokus/glossario/hipersensibilidade-auditiva">🎧 Hipersensibilidade Auditiva</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/sobrecarga-sensorial">📚 O que é Sobrecarga Sensorial?</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/shutdown">📚 O que é Shutdown?</a>
        <a class="btn btn-ghost" href="/hyperfokus/guia-ciptea-laudo-tea-tdah">📖 Guia Completo CIPTEA &amp; Laudo</a>
        <a class="btn btn-ghost" href="/cringelandia#ciptea">🗺️ Portais CIPTEA (27 Estados)</a>
        <a class="btn btn-ghost" href="/hyperfokus/ferramentas/foco-tdah">🎧 Timer Foco TDAH</a>
        <a class="btn btn-ghost" href="${escapeHtml(contextualInviteHref('ferramentas_nd'))}" target="_blank" rel="noopener noreferrer">💜 Comunidade Cringelândia (Discord)</a>
      </div>
    </section>
  `;

  const extraScript = `
    (function(){
      var PRESETS = {
        tea: {
          title: 'ESTOU EM SOBRECARGA SENSORIAL',
          msg: 'Sou uma pessoa autista/neurodivergente. Não estou em perigo médico, mas agora não consigo falar bem. Preciso de alguns minutos em silêncio para me regular.',
          help: '• Fale baixo e com frases curtas\\n• Não me toque sem avisar antes\\n• Me ajude a ir para um lugar mais calmo'
        },
        shutdown: {
          title: 'ESTOU EM SHUTDOWN (SEM FALA)',
          msg: 'Estou consciente e te ouvindo, mas perdi temporariamente a capacidade de falar por sobrecarga. Posso responder por texto ou gestos.',
          help: '• Não faça muitas perguntas ao mesmo tempo\\n• Me dê espaço e reduza luzes/barulho\\n• Aguarde comigo sem pressa'
        },
        ansiedade: {
          title: 'ESTOU EM CRISE DE ANSIEDADE',
          msg: 'Estou passando por um pico de ansiedade agora. Vai passar em alguns minutos, só preciso respirar em um ambiente tranquilo.',
          help: '• Fale em tom calmo e pausado\\n• Ofereça água se possível\\n• Evite aglomeração ao meu redor'
        }
      };
      var THEMES = {
        dark: { bg1: '#090314', bg2: '#1a0936', border: '#E60067', accent: '#fde047', text: '#ffffff', sub: '#e2e8f0', box: 'rgba(255,255,255,0.06)' },
        high: { bg1: '#000000', bg2: '#0a0a0a', border: '#facc15', accent: '#facc15', text: '#ffffff', sub: '#f8fafc', box: 'rgba(250,204,21,0.10)' },
        calm: { bg1: '#0c192c', bg2: '#132a46', border: '#38bdf8', accent: '#7dd3fc', text: '#f8fafc', sub: '#e0f2fe', box: 'rgba(56,189,248,0.10)' }
      };
      var canvas = document.getElementById('cc-canvas');
      var ctx = canvas.getContext('2d');
      function wrap(text, maxW, maxLines) {
        var out = [];
        String(text || '').split('\\n').forEach(function(para) {
          var words = para.trim().split(/\\s+/).filter(Boolean);
          var cur = '';
          words.forEach(function(w) {
            var cand = cur ? cur + ' ' + w : w;
            if (ctx.measureText(cand).width <= maxW) cur = cand;
            else { if (cur) out.push(cur); cur = w; }
          });
          if (cur) out.push(cur);
        });
        return out.slice(0, maxLines);
      }
      function draw() {
        var t = THEMES[document.getElementById('cc-theme').value] || THEMES.dark;
        var g = ctx.createLinearGradient(0, 0, 1080, 1920);
        g.addColorStop(0, t.bg1); g.addColorStop(1, t.bg2);
        ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1920);
        ctx.strokeStyle = t.border; ctx.lineWidth = 10;
        ctx.strokeRect(42, 42, 996, 1836);

        ctx.fillStyle = t.border;
        ctx.fillRect(90, 210, 900, 14);
        ctx.fillStyle = t.accent;
        ctx.font = '800 34px system-ui, sans-serif';
        ctx.fillText('CARTÃO DE APOIO • ACESSIBILIDADE', 90, 178);

        ctx.fillStyle = t.text;
        ctx.font = '900 68px system-ui, sans-serif';
        var y = 320;
        wrap(document.getElementById('cc-title').value, 900, 3).forEach(function(l) {
          ctx.fillText(l, 90, y); y += 84;
        });

        y += 26;
        ctx.fillStyle = t.box;
        ctx.fillRect(90, y, 900, 420);
        ctx.fillStyle = t.sub;
        ctx.font = '600 40px system-ui, sans-serif';
        var my = y + 72;
        wrap(document.getElementById('cc-msg').value, 820, 6).forEach(function(l) {
          ctx.fillText(l, 130, my); my += 56;
        });

        y += 460;
        ctx.fillStyle = t.accent;
        ctx.font = '800 38px system-ui, sans-serif';
        ctx.fillText('COMO VOCÊ PODE AJUDAR:', 90, y);
        y += 66;
        ctx.fillStyle = t.text;
        ctx.font = '700 38px system-ui, sans-serif';
        wrap(document.getElementById('cc-help').value, 900, 6).forEach(function(l) {
          ctx.fillText(l, 90, y); y += 58;
        });

        var contact = document.getElementById('cc-contact').value.trim();
        if (contact) {
          ctx.fillStyle = t.box;
          ctx.fillRect(90, 1560, 900, 128);
          ctx.fillStyle = t.accent;
          ctx.font = '800 30px system-ui, sans-serif';
          ctx.fillText('CONTATO DE EMERGÊNCIA:', 126, 1608);
          ctx.fillStyle = t.text;
          ctx.font = '800 38px system-ui, sans-serif';
          ctx.fillText(contact.slice(0, 42), 126, 1660);
        }

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('pyxie.com.br/hyperfokus/ferramentas/cartao-crise', 90, 1816);
        var ssrPreview = document.getElementById('cc-ssr-preview');
        if (ssrPreview) ssrPreview.style.display = 'none';
        canvas.style.display = 'block';
      }
      document.querySelectorAll('#presets .pill-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          document.querySelectorAll('#presets .pill-btn').forEach(function(b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var p = PRESETS[btn.dataset.preset];
          if (p) {
            document.getElementById('cc-title').value = p.title;
            document.getElementById('cc-msg').value = p.msg;
            document.getElementById('cc-help').value = p.help;
            draw();
          }
        });
      });
      ['cc-title', 'cc-msg', 'cc-help', 'cc-contact', 'cc-theme'].forEach(function(id) {
        document.getElementById(id).addEventListener('input', draw);
        document.getElementById(id).addEventListener('change', draw);
      });
      function triggerPngDownload() {
        var a = document.createElement('a');
        a.download = 'cartao-crise-pyxie.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      }
      document.getElementById('cc-download').addEventListener('click', triggerPngDownload);
      var topBtn = document.getElementById('cc-download-top');
      if (topBtn) topBtn.addEventListener('click', triggerPngDownload);
      var editBtn = document.getElementById('cc-edit-btn');
      if (editBtn) editBtn.addEventListener('click', function() { setTimeout(function() { document.getElementById('cc-title').focus(); }, 180); });
      draw();
    })();
  `;

  return renderToolsLayout({
    title: tool.seoTitlePt,
    description: tool.seoDescPt,
    canonical,
    schema,
    bodyHtml,
    extraScript,
  });
}

function renderSocialBatteryTool() {
  const tool = TOOLS_CATALOG[1];
  const canonical = `${SITE_URL}/hyperfokus/ferramentas/${tool.slug}`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.titlePt,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'All',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    url: canonical,
    description: tool.seoDescPt,
  };

  const bodyHtml = `
    <nav class="crumbs"><a href="/hyperfokus">Hyperfokus</a> › <a href="/hyperfokus/ferramentas">Ferramentas</a> › <span>Bateria Social</span></nav>
    <span class="badge">🔋 Resultado em 30s • Card PNG 1080×1350 pro Story</span>
    <h1>Termômetro de Bateria Social</h1>
    <p class="lead">Responda 5 pontos rápidos sobre como sua mente está hoje e gere um Card PNG pronto para mandar nos Stories, Status do WhatsApp ou Discord avisando seu ritmo.</p>

    <div class="grid-2">
      <section class="card">
        <label for="sb-name">Seu nome ou @ (opcional)</label>
        <input id="sb-name" type="text" placeholder="Ex.: @seuusuario" maxlength="32">

        <label for="sb-q1">1. Como está sua energia para responder mensagens?</label>
        <select id="sb-q1">
          <option value="0">Zero — só de ver notificação já canso</option>
          <option value="10" selected>Baixa — só respondo o essencial</option>
          <option value="20">Boa — topo conversar com calma</option>
        </select>

        <label for="sb-q2">2. Barulho, luz e gente ao redor hoje:</label>
        <select id="sb-q2">
          <option value="0">Tudo está alto demais (sobrecarga)</option>
          <option value="10" selected>Aguento um pouco, mas preciso de pausas</option>
          <option value="20">Tranquilo, estou regulado(a)</option>
        </select>

        <label for="sb-q3">3. Quanto você precisou mascarar/performar hoje?</label>
        <select id="sb-q3">
          <option value="0">O dia inteiro — modo ator/atriz exausto</option>
          <option value="10" selected>Um pouco na escola/trabalho</option>
          <option value="20">Quase nada, fui eu mesmo(a)</option>
        </select>

        <label for="sb-q4">4. Vontade de call ou rolê presencial agora:</label>
        <select id="sb-q4">
          <option value="0">Nem pensar — modo caverna ativado</option>
          <option value="10" selected>Só call muda ou ficar perto sem falar</option>
          <option value="20">Bora! Estou com energia social</option>
        </select>

        <label for="sb-q5">5. Como está seu sono e descanso mental?</label>
        <select id="sb-q5">
          <option value="0">Virado(a) ou mente a mil por hora</option>
          <option value="10" selected>Mais ou menos</option>
          <option value="20">Dormi bem e recarreguei</option>
        </select>

        <div class="btn-row">
          <button type="button" id="sb-download" class="btn">⬇️ Baixar Card PNG pro Story</button>
        </div>
      </section>

      <section class="card" style="text-align:center;">
        <div style="font-size:0.84rem; color:#94a3b8; margin-bottom:10px;">Seu Card PNG (1080×1350)</div>
        <canvas id="sb-canvas" class="preview" width="1080" height="1350"></canvas>
      </section>
    </div>

    <section class="card">
      <h2 style="margin:0 0 8px;">Continue explorando</h2>
      <div class="btn-row">
        <a class="btn btn-ghost" href="/hyperfokus/ferramentas/cartao-crise">🪪 Gerador de Cartão de Crise</a>
        <a class="btn btn-ghost" href="/hyperfokus/ferramentas/foco-tdah">🎧 Timer Foco TDAH</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/bateria-social">📚 O que é Bateria Social?</a>
      </div>
    </section>
  `;

  const extraScript = `
    (function(){
      var canvas = document.getElementById('sb-canvas');
      var ctx = canvas.getContext('2d');
      function statusFor(pct) {
        if (pct <= 20) return { label: 'MODO CAVERNA ATIVADO', color: '#f43f5e', tip: 'Sem culpa por sumir hoje. Fone, silêncio e água primeiro.' };
        if (pct <= 45) return { label: 'SÓ MENSAGEM DE TEXTO', color: '#fb923c', tip: 'Energia no modo economia. Posso demorar pra responder, não é pessoal.' };
        if (pct <= 75) return { label: 'MODO OBSERVADOR', color: '#facc15', tip: 'Topo companhia calma, call muda ou papo sobre hiperfoco.' };
        return { label: 'BATERIA CARREGADA!', color: '#34d399', tip: 'Energia social boa hoje — mas ainda respeitando meus limites.' };
      }
      function draw() {
        var total = 0;
        ['sb-q1','sb-q2','sb-q3','sb-q4','sb-q5'].forEach(function(id){ total += Number(document.getElementById(id).value || 0); });
        var pct = Math.max(5, Math.min(100, total));
        var st = statusFor(pct);
        var handle = document.getElementById('sb-name').value.trim();

        var g = ctx.createLinearGradient(0, 0, 1080, 1350);
        g.addColorStop(0, '#0a0416'); g.addColorStop(0.5, '#190a36'); g.addColorStop(1, '#260824');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 1080, 1350);

        ctx.strokeStyle = st.color; ctx.lineWidth = 8;
        ctx.strokeRect(42, 42, 996, 1266);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f472b6';
        ctx.font = '800 32px system-ui, sans-serif';
        ctx.fillText('TERMÔMETRO DE BATERIA SOCIAL', 540, 148);

        if (handle) {
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '700 34px system-ui, sans-serif';
          ctx.fillText(handle, 540, 206);
        }

        // Bateria visual grande
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
        ctx.strokeRect(210, 290, 620, 230);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(830, 360, 34, 90);
        var fillW = Math.round((592 * pct) / 100);
        ctx.fillStyle = st.color;
        ctx.fillRect(224, 304, fillW, 202);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 132px system-ui, sans-serif';
        ctx.fillText(pct + '%', 540, 690);

        ctx.fillStyle = st.color;
        ctx.font = '900 46px system-ui, sans-serif';
        ctx.fillText(st.label, 540, 780);

        // Caixa de legenda
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(100, 860, 880, 220);
        ctx.fillStyle = '#f1f5f9';
        ctx.font = '600 36px system-ui, sans-serif';
        var words = st.tip.split(' ');
        var lines = [], cur = '';
        words.forEach(function(w){
          var c = cur ? cur + ' ' + w : w;
          if (ctx.measureText(c).width <= 780) cur = c;
          else { lines.push(cur); cur = w; }
        });
        if (cur) lines.push(cur);
        lines.forEach(function(l, i){ ctx.fillText(l, 540, 945 + i * 52); });

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('Faça o seu em pyxie.com.br/hyperfokus/ferramentas/bateria-social', 540, 1230);
      }
      ['sb-name','sb-q1','sb-q2','sb-q3','sb-q4','sb-q5'].forEach(function(id){
        document.getElementById(id).addEventListener('input', draw);
        document.getElementById(id).addEventListener('change', draw);
      });
      document.getElementById('sb-download').addEventListener('click', function(){
        var a = document.createElement('a');
        a.download = 'bateria-social-pyxie.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      });
      draw();
    })();
  `;

  return renderToolsLayout({
    title: tool.seoTitlePt,
    description: tool.seoDescPt,
    canonical,
    schema,
    bodyHtml,
    extraScript,
  });
}

function renderAdhdFocusTool() {
  const tool = TOOLS_CATALOG[2];
  const canonical = `${SITE_URL}/hyperfokus/ferramentas/${tool.slug}`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.titlePt,
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'All',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    url: canonical,
    description: tool.seoDescPt,
  };

  const bodyHtml = `
    <nav class="crumbs"><a href="/hyperfokus">Hyperfokus</a> › <a href="/hyperfokus/ferramentas">Ferramentas</a> › <span>Timer Foco TDAH</span></nav>
    <span class="badge">🎧 Ruído Marrom/Rosa nativo + Destravador de Paralisia</span>
    <h1>Timer de Foco TDAH &amp; Destravador em 3 Micro-Passos</h1>
    <p class="lead">Sem alarmes agressivos. Escolha um bloco curto, ligue o ruído marrom direto no navegador e quebre a tarefa travada em 3 ações minúsculas de 2 minutos.</p>

    <div class="grid-2">
      <section class="card" style="text-align:center;">
        <div class="pill-group" style="justify-content:center; margin-bottom:14px;" id="tm-presets">
          <button type="button" class="pill-btn" data-min="5">5 min (Destravar)</button>
          <button type="button" class="pill-btn active" data-min="15">15 min (TDAH)</button>
          <button type="button" class="pill-btn" data-min="25">25 min (Foco)</button>
          <button type="button" class="pill-btn" data-min="45">45 min (Hiperfoco)</button>
        </div>
        <div id="tm-display" style="font-size:clamp(3.2rem,10vw,4.8rem); font-weight:900; letter-spacing:0.04em; color:#fde047; margin:12px 0;">15:00</div>
        <div id="tm-status" style="color:#cbd5e1; margin-bottom:16px;">Pronto para começar sem pressão.</div>
        <div class="btn-row" style="justify-content:center;">
          <button type="button" id="tm-start" class="btn">▶ Iniciar</button>
          <button type="button" id="tm-reset" class="btn btn-ghost">↺ Resetar</button>
        </div>

        <hr style="border:0; border-top:1px solid rgba(168,85,247,0.25); margin:22px 0;">
        <div style="font-weight:800; margin-bottom:10px;">🎧 Som Ambiente (Web Audio — 0 MB de download)</div>
        <div class="pill-group" style="justify-content:center;" id="noise-btns">
          <button type="button" class="pill-btn active" data-noise="off">Desligado</button>
          <button type="button" class="pill-btn" data-noise="brown">Ruído Marrom (Foco TDAH)</button>
          <button type="button" class="pill-btn" data-noise="pink">Ruído Rosa (Calmo)</button>
        </div>
      </section>

      <section class="card">
        <h2 style="margin:0 0 8px;">⚡ Destravador de Paralisia (3 micro-passos)</h2>
        <p style="color:#cbd5e1; font-size:0.92rem; margin:0 0 12px;">Quando o cérebro trava, a tarefa está grande demais. Escreva 3 passos ridiculamente pequenos:</p>
        <div style="display:flex; flex-direction:column; gap:10px;">
          <label style="display:flex; align-items:center; gap:10px; margin:0;"><input type="checkbox"> <input type="text" placeholder="Passo 1: ex. só abrir o arquivo/caderno"></label>
          <label style="display:flex; align-items:center; gap:10px; margin:0;"><input type="checkbox"> <input type="text" placeholder="Passo 2: ex. escrever apenas a primeira linha"></label>
          <label style="display:flex; align-items:center; gap:10px; margin:0;"><input type="checkbox"> <input type="text" placeholder="Passo 3: ex. revisar por 3 minutos e beber água"></label>
        </div>
        <p style="color:#94a3b8; font-size:0.86rem; margin-top:14px;">Dica: faça body doubling em call muda com outras pessoas neurodivergentes na <a href="/cringelandia">Cringelândia</a>.</p>
      </section>
    </div>

    <section class="card" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:14px; background:linear-gradient(135deg, rgba(230,0,103,0.14), rgba(139,92,246,0.16));">
      <div style="flex:1; min-width:240px;">
        <h2 style="margin:0 0 4px; font-size:1.12rem;">Quer focar em grupo / body doubling?</h2>
        <p style="margin:0; color:#cbd5e1; font-size:0.92rem;">Entre na sala de foco da Cringelândia no Discord para estudar ou trabalhar em companhia gentil, sem pressão.</p>
      </div>
      <a class="btn" href="${escapeHtml(contextualInviteHref('ferramentas_nd'))}" target="_blank" rel="noopener noreferrer">💜 Entrar na sala de foco no Discord</a>
    </section>

    <section class="card">
      <h2 style="margin:0 0 8px;">Guias da Cringelândia &amp; Leituras relacionadas</h2>
      <div class="btn-row">
        <a class="btn btn-ghost" href="/hyperfokus/guia-ciptea-laudo-tea-tdah">📖 Guia Completo CIPTEA &amp; Laudo</a>
        <a class="btn btn-ghost" href="/cringelandia#ciptea">🪪 Guia CIPTEA</a>
        <a class="btn btn-ghost" href="/cringelandia#laudo">📋 Laudo Válido (TEA/TDAH)</a>
        <a class="btn btn-ghost" href="/cringelandia#autoajuda">🆘 Rede de Autoajuda</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario">📚 Glossário ND (32 termos)</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/disfuncao-executiva">📚 Disfunção Executiva</a>
        <a class="btn btn-ghost" href="/hyperfokus/funcionamento-e-mecanica-do-cortex-pre-frontal-c-p-f">🧠 Córtex Pré-Frontal (Guia)</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/body-doubling">📚 O que é Body Doubling?</a>
        <a class="btn btn-ghost" href="/hyperfokus/ferramentas/cartao-crise">🪪 Cartão de Crise PNG</a>
      </div>
    </section>
    ${renderAchadinhosContextuais({ page: 'ferramentas/foco-tdah', path: '/hyperfokus/ferramentas/foco-tdah' })}
  `;

  const extraScript = `
    (function(){
      var seconds = 15 * 60, initial = 15 * 60, timer = null;
      var disp = document.getElementById('tm-display');
      var st = document.getElementById('tm-status');
      var btnStart = document.getElementById('tm-start');
      function fmt(s){ var m = Math.floor(s/60), r = s%60; return (m<10?'0':'')+m+':'+(r<10?'0':'')+r; }
      function render(){ disp.textContent = fmt(seconds); }
      document.querySelectorAll('#tm-presets .pill-btn').forEach(function(b){
        b.addEventListener('click', function(){
          document.querySelectorAll('#tm-presets .pill-btn').forEach(function(x){ x.classList.remove('active'); });
          b.classList.add('active');
          clearInterval(timer); timer = null; btnStart.textContent = '▶ Iniciar';
          initial = Number(b.dataset.min) * 60; seconds = initial; st.textContent = 'Bloco ajustado. No seu ritmo!'; render();
        });
      });
      btnStart.addEventListener('click', function(){
        if (timer) { clearInterval(timer); timer = null; btnStart.textContent = '▶ Retomar'; st.textContent = 'Pausado.'; return; }
        btnStart.textContent = '⏸ Pausar'; st.textContent = 'Foco gentil em andamento...';
        timer = setInterval(function(){
          if (seconds > 0) { seconds--; render(); }
          else { clearInterval(timer); timer = null; btnStart.textContent = '▶ Iniciar'; st.textContent = '✨ Bloco concluído! Beba água e faça uma pausa curta.'; }
        }, 1000);
      });
      document.getElementById('tm-reset').addEventListener('click', function(){
        clearInterval(timer); timer = null; seconds = initial; btnStart.textContent = '▶ Iniciar'; st.textContent = 'Pronto para recomeçar.'; render();
      });

      var audioCtx = null, noiseNode = null;
      function stopNoise(){ if (noiseNode) { try { noiseNode.disconnect(); } catch(_){} noiseNode = null; } }
      function startNoise(kind){
        stopNoise();
        if (kind === 'off') return;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        var bufSize = audioCtx.sampleRate * 2;
        var buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
        var data = buf.getChannelData(0);
        var lastOut = 0.0, b0=0,b1=0,b2=0;
        for (var i=0; i<bufSize; i++) {
          var white = Math.random() * 2 - 1;
          if (kind === 'brown') {
            data[i] = (lastOut + (0.02 * white)) / 1.02;
            lastOut = data[i];
            data[i] *= 3.2;
          } else {
            b0 = 0.99765 * b0 + white * 0.0990460;
            b1 = 0.96300 * b1 + white * 0.2965164;
            b2 = 0.57000 * b2 + white * 1.0526913;
            data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
          }
        }
        var src = audioCtx.createBufferSource();
        src.buffer = buf; src.loop = true;
        var gain = audioCtx.createGain(); gain.gain.value = 0.22;
        src.connect(gain); gain.connect(audioCtx.destination);
        src.start(); noiseNode = src;
      }
      document.querySelectorAll('#noise-btns .pill-btn').forEach(function(b){
        b.addEventListener('click', function(){
          document.querySelectorAll('#noise-btns .pill-btn').forEach(function(x){ x.classList.remove('active'); });
          b.classList.add('active');
          startNoise(b.dataset.noise);
        });
      });
    })();
  `;

  return renderToolsLayout({
    title: tool.seoTitlePt,
    description: tool.seoDescPt,
    canonical,
    schema,
    bodyHtml,
    extraScript,
  });
}

function renderToolBySlug(slug) {
  if (slug === 'cartao-crise') return renderCrisisCardTool();
  if (slug === 'bateria-social') return renderSocialBatteryTool();
  if (slug === 'foco-tdah') return renderAdhdFocusTool();
  return null;
}

module.exports = {
  TOOLS_CATALOG,
  renderToolsHubPage,
  renderToolBySlug,
};
