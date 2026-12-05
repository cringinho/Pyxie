/**
 * Guia-Âncora de Alta Autoridade SEO (PT-BR) para busca informacional:
 * - Passo a passo da CIPTEA (Lei Romeo Mion nº 13.977/2020)
 * - Checklist do Laudo Permanente de Autismo (Lei nº 14.624/2023) e TDAH
 * Interligado a /, /cringelandia, /hyperfokus/glossario e /hyperfokus/ferramentas.
 */
const { escapeHtml } = require('../../utils/htmlEscape');

const SITE_URL = (process.env.PUBLIC_BASE_URL || 'https://pyxie.com.br').replace(/\/+$/, '');
const ANCHOR_GUIDE_PATH = '/hyperfokus/guia-ciptea-laudo-tea-tdah';

function renderCipteaLaudoAnchorGuide() {
  const canonical = `${SITE_URL}${ANCHOR_GUIDE_PATH}`;
  const title = 'Guia CIPTEA & Laudo TEA/TDAH Válido: Passo a Passo | Pyxie';
  const description = 'Como tirar a CIPTEA grátis em qualquer estado do Brasil e checklist oficial do laudo permanente de autismo (Lei 14.624/2023) e TDAH sem erros.';
  const publishedIso = '2026-12-05T19:00:00-03:00';
  const modifiedIso = '2026-12-05T19:00:00-03:00';

  const schemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'Guia Completo da CIPTEA e do Laudo Válido de Autismo (TEA) e TDAH no Brasil',
      description,
      inLanguage: 'pt-BR',
      datePublished: publishedIso,
      dateModified: modifiedIso,
      url: canonical,
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      image: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/assets/pyxie/og_banner_hd.png`,
        width: 1200,
        height: 630,
      },
      author: { '@type': 'Organization', name: 'Pyxie & Cringelândia', url: SITE_URL },
      publisher: {
        '@type': 'Organization',
        name: 'Pyxie',
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/assets/pyxie/pyxie_mascot.png` },
      },
      about: [
        { '@type': 'Thing', name: 'CIPTEA — Carteira de Identificação da Pessoa com Transtorno do Espectro Autista' },
        { '@type': 'Thing', name: 'Laudo Médico Permanente de Autismo (Lei 14.624/2023)' },
        { '@type': 'Thing', name: 'Direitos de Pessoas Neurodivergentes (TEA e TDAH)' },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Pyxie', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Hyperfokus', item: `${SITE_URL}/hyperfokus` },
        { '@type': 'ListItem', position: 3, name: 'Guia CIPTEA & Laudo Válido', item: canonical },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'A emissão da CIPTEA custa algum valor ou vence rápido?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'A CIPTEA é 100% gratuita pela Lei Federal nº 13.977/2020 (Lei Romeo Mion). Pela regra nacional, tem validade de 5 anos apenas para manter foto e endereço atualizados, sem exigir novo diagnóstico.',
          },
        },
        {
          '@type': 'Question',
          name: 'O laudo de autismo (TEA) realmente não precisa ser renovado todo ano?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Sim. A Lei nº 14.624/2023 e a Lei Brasileira de Inclusão (13.146/2015) garantem validade por prazo indeterminado para o laudo de Transtorno do Espectro Autista na rede pública e privada.',
          },
        },
        {
          '@type': 'Question',
          name: 'Qual profissional pode assinar um laudo médico válido de TEA ou TDAH?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Psiquiatra, neurologista ou neuropediatra com CRM ativo (e preferencialmente RQE). Avaliações neuropsicológicas ajudam na investigação clínica, mas o laudo legal para benefícios, escolas e CIPTEA exige assinatura médica com CID.',
          },
        },
        {
          '@type': 'Question',
          name: 'Quais códigos CID costumam constar no laudo de autismo e TDAH?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No autismo, CID-10 F84 (ou subtipos como F84.0 / F84.5) e CID-11 6A02 com nível de suporte (1, 2 ou 3). No TDAH, CID-10 F90 (ou F90.0) e CID-11 6A05.',
          },
        },
        {
          '@type': 'Question',
          name: 'Quem tem TDAH também tem direito à CIPTEA?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'A CIPTEA federal é voltada especificamente para pessoas com diagnóstico de TEA (autismo). Pessoas com TDAH têm direitos próprios na educação (Lei 14.254/2021 — acompanhamento integral na escola) e podem verificar leis municipais/estaduais de identificação ou acomodações.',
          },
        },
      ],
    },
  ];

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
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Pyxie Hyperfokus">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${SITE_URL}/assets/pyxie/og_banner_hd.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${SITE_URL}/assets/pyxie/og_banner_hd.png">
  <link rel="icon" href="/favicon.ico">
  ${schemas.map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n  ')}
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root { --bg:#080410; --surface:#120924; --border:rgba(168,85,247,0.32); --pink:#E60067; --violet:#8B5CF6; --teal:#2dd4bf; --gold:#fde047; --text:#f8fafc; --muted:#cbd5e1; }
    body { margin:0; background:radial-gradient(circle at 20% 0%, #1d0c38 0%, var(--bg) 55%); background-color:var(--bg); color:var(--text); font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif; line-height:1.7; }
    a { color:#f472b6; }
    .topbar { position:sticky; top:0; z-index:40; backdrop-filter:blur(12px); background:rgba(8,4,16,0.9); border-bottom:1px solid var(--border); padding:12px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
    .brand { font-weight:900; color:#fff; text-decoration:none; }
    .nav-links { display:flex; gap:10px; flex-wrap:wrap; font-size:0.88rem; }
    .nav-links a { color:var(--muted); text-decoration:none; padding:6px 12px; border-radius:999px; border:1px solid transparent; }
    .nav-links a:hover { color:#fff; border-color:var(--border); background:rgba(139,92,246,0.16); }
    .wrap { max-width:900px; margin:0 auto; padding:26px 16px 64px; }
    .crumbs { font-size:0.86rem; color:#94a3b8; margin-bottom:12px; }
    .crumbs a { color:#cbd5e1; text-decoration:none; }
    h1 { font-size:clamp(1.7rem,4.4vw,2.45rem); line-height:1.18; margin:8px 0 12px; font-weight:900; }
    h2 { font-size:clamp(1.22rem,3vw,1.5rem); margin:0 0 10px; color:#fff; }
    h3 { font-size:1.06rem; margin:16px 0 6px; color:var(--gold); }
    .lead { color:var(--muted); font-size:1.06rem; margin:0 0 20px; }
    .badge { display:inline-block; padding:4px 12px; border-radius:999px; font-size:0.78rem; font-weight:800; background:rgba(230,0,103,0.2); border:1px solid rgba(230,0,103,0.5); color:#fbcfe8; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:18px; padding:22px; margin-bottom:18px; }
    .callout { padding:14px 16px; border-radius:12px; background:rgba(45,212,191,0.1); border-left:4px solid var(--teal); color:#ccfbf1; margin:14px 0; }
    ul.check { padding-left:20px; margin:10px 0; color:#e2e8f0; }
    ul.check li { margin-bottom:8px; }
    .btn-row { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }
    .btn { display:inline-flex; align-items:center; gap:6px; padding:10px 16px; border-radius:12px; text-decoration:none; font-weight:800; font-size:0.92rem; color:#fff; background:linear-gradient(135deg,var(--pink),var(--violet)); }
    .btn-ghost { background:rgba(255,255,255,0.06); border:1px solid var(--border); }
    details { border-top:1px solid var(--border); padding:12px 0; }
    details:first-of-type { border-top:none; padding-top:4px; }
    summary { cursor:pointer; font-weight:700; color:#fff; }
    details p { margin:8px 0 0; color:var(--muted); }
    footer { margin-top:36px; padding-top:16px; border-top:1px solid var(--border); display:flex; flex-wrap:wrap; gap:14px; font-size:0.88rem; color:#94a3b8; }
    footer a { color:#cbd5e1; text-decoration:none; }
  </style>
</head>
<body>
  <header class="topbar">
    <a class="brand" href="/hyperfokus">✦ Pyxie Hyperfokus</a>
    <nav class="nav-links" aria-label="Navegação">
      <a href="/hyperfokus">Artigos</a>
      <a href="/cringelandia">Cringelândia</a>
      <a href="/hyperfokus/ferramentas">Ferramentas ND</a>
      <a href="/hyperfokus/glossario">Glossário ND</a>
    </nav>
  </header>

  <main class="wrap">
    <nav class="crumbs" aria-label="breadcrumb"><a href="/">Pyxie</a> › <a href="/hyperfokus">Hyperfokus</a> › <span>Guia CIPTEA &amp; Laudo Válido</span></nav>
    <span class="badge">🪪 Guia Prático de Direitos · TEA &amp; TDAH no Brasil</span>
    <h1>Guia Completo da CIPTEA e do Laudo Válido de Autismo (TEA) e TDAH</h1>
    <p class="lead">Passo a passo direto para solicitar sua Carteira de Identificação da Pessoa com Transtorno do Espectro Autista de graça e conferir os 6 itens obrigatórios que impedem escolas, planos de saúde ou concursos de recusarem seu laudo médico.</p>

    <section class="card" aria-label="Resumo em 10 segundos">
      <h2>⚡ Em 10 segundos: o que diz a lei hoje</h2>
      <ul class="check">
        <li><strong>CIPTEA gratuita em todo o Brasil:</strong> garantida pela Lei Federal nº 13.977/2020 (Lei Romeo Mion) com emissão pelos portais estaduais ou prefeituras conveniadas.</li>
        <li><strong>Laudo de autismo (TEA) não vence:</strong> a Lei Federal nº 14.624/2023 tornou o laudo de TEA válido por prazo indeterminado em todo o país.</li>
        <li><strong>Acompanhamento escolar no TDAH:</strong> a Lei nº 14.254/2021 assegura identificação e apoio educacional específico para estudantes com TDAH e dislexia.</li>
      </ul>
      <div class="btn-row">
        <a class="btn" href="/cringelandia#ciptea">🗺️ Escolher meu Estado (27 portais CIPTEA)</a>
        <a class="btn btn-ghost" href="/hyperfokus/ferramentas/cartao-crise">🪪 Gerar Cartão de Crise PNG</a>
        <a class="btn btn-ghost" href="/hyperfokus/ferramentas/foco-tdah">⏱️ Abrir Timer Foco TDAH</a>
      </div>
    </section>

    <section class="card" id="passo-a-passo-ciptea">
      <h2>1. Como tirar a CIPTEA passo a passo (grátis nos 27 estados)</h2>
      <p>A CIPTEA facilita o acesso ao atendimento prioritário em bancos, supermercados, aeroportos, clínicas e órgãos públicos sem que você precise carregar ou expor seu laudo completo na fila.</p>
      <h3>Documentos geralmente pedidos nos portais estaduais</h3>
      <ul class="check">
        <li><strong>Laudo médico legível</strong> assinado por psiquiatra, neurologista ou médico habilitado contendo o código CID-10 (ex.: F84.0) e/ou CID-11 (6A02).</li>
        <li><strong>Documento de identidade e CPF</strong> da pessoa autista (e do responsável legal, quando menor de idade ou curatelado).</li>
        <li><strong>Comprovante de residência</strong> recente no estado emissor e <strong>tipo sanguíneo</strong> (alguns estados solicitam o exame ou declaração simples).</li>
        <li><strong>Foto 3x4 digital</strong> em fundo claro para estampar a carteira digital ou física.</li>
      </ul>
      <h3>Onde enviar a solicitação?</h3>
      <p>Cada estado brasileiro opera seu próprio sistema (como o Poupatempo/CIPTEA em SP, SEDS em MG, Portal CIPTEA RJ, Bahia, Paraná e demais UFs). Reunimos os links diretos, órgãos responsáveis e regras locais dos 27 estados no seletor interativo da comunidade:</p>
      <div class="btn-row">
        <a class="btn" href="/cringelandia#ciptea">🗺️ Abrir Guia CIPTEA dos 27 Estados em /cringelandia</a>
      </div>
    </section>

    <section class="card" id="checklist-laudo-valido">
      <h2>2. Checklist: o que torna um Laudo de TEA ou TDAH válido perante a lei</h2>
      <p>Grande parte das recusas em matrículas, pedidos de BPC/LOAS, isenções ou planos de saúde acontece porque faltam dados formais no documento médico. Antes de sair do consultório, confira estes 6 pontos:</p>
      <ul class="check">
        <li><strong>1. Médico habilitado com CRM ativo:</strong> emitido por psiquiatra, neurologista, neuropediatra (ou médico especialista responsável pelo acompanhamento), com carimbo e, idealmente, número de RQE.</li>
        <li><strong>2. Identificação civil completa:</strong> nome completo sem abreviações, CPF, RG e data de nascimento exata do paciente.</li>
        <li><strong>3. Código CID explícito e nível de suporte:</strong> no TEA, CID-10 (F84, F84.0, F84.5) e/ou CID-11 (6A02) acompanhado do nível de suporte (1, 2 ou 3). No TDAH, CID-10 F90 / F90.0 ou CID-11 6A05.</li>
        <li><strong>4. Descrição funcional e clínica:</strong> resumo claro dos impactos práticos na comunicação social, regulação sensorial, função executiva e histórico do desenvolvimento — não basta escrever apenas "portador de CID X".</li>
        <li><strong>5. Data, assinatura física ou certificação digital ICP-Brasil:</strong> em laudos digitais/telemedicina, exige QR Code ou código verificador válido no portal do CFM ou Gov.br.</li>
        <li><strong>6. Caráter permanente no TEA:</strong> é ilegal exigir "laudo atualizado dos últimos 6 meses" para autismo quando há laudo definitivo emitido conforme a Lei nº 14.624/2023.</li>
      </ul>
      <div class="callout">
        <strong>Atenção sobre relatório neuropsicológico:</strong> o parecer da psicologia/neuropsicologia detalha os testes cognitivos e ajuda muito na investigação, porém órgãos públicos e emissores da CIPTEA exigem o <strong>laudo médico com CRM e CID</strong> assinado pelo médico.
      </div>
    </section>

    <section class="card" id="recusa-e-apoio">
      <h2>3. E se recusarem seu laudo válido ou sua prioridade?</h2>
      <p>Quando uma escola, empresa ou serviço público impõe exigência ilegal ou pratica capacitismo (Lei Brasileira de Inclusão nº 13.146/2015, Art. 88), você pode registrar protocolo gratuito nos canais oficiais:</p>
      <ul class="check">
        <li><strong>Fala.BR / Ouvidorias Públicas:</strong> para órgãos federais, estaduais, vestibulares e universidades.</li>
        <li><strong>Defensoria Pública (DPU / DPE) e Ministério Público:</strong> para negativa de matrícula, terapias, mediador escolar ou benefícios.</li>
        <li><strong>Canal oficial de rede de apoio e acolhimento gratuito:</strong> reunimos todos os links oficiais (CVV 188, CAPS, Pode Falar, DPU, MPF e Fala.BR) na central segura da Cringelândia.</li>
      </ul>
      <div class="btn-row">
        <a class="btn btn-ghost" href="/cringelandia#autoajuda">🆘 Abrir Rede Oficial de Autoajuda e Direitos</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/ciptea">📚 Ver verbete CIPTEA no Glossário</a>
        <a class="btn btn-ghost" href="/hyperfokus/glossario/laudo-permanente-autismo">📚 Ver verbete Laudo Permanente</a>
      </div>
    </section>

    <section class="card" id="faq">
      <h2>❓ Perguntas Frequentes sobre CIPTEA e Laudo TEA/TDAH</h2>
      <details>
        <summary>A emissão da CIPTEA custa algum valor ou vence rápido?</summary>
        <p>Não. A emissão da CIPTEA é 100% gratuita pela Lei Federal nº 13.977/2020. O cartão tem renovação a cada 5 anos apenas para atualizar foto e dados cadastrais, sem precisar refazer o diagnóstico de autismo.</p>
      </details>
      <details>
        <summary>Escolas ou concursos podem pedir laudo de autismo atualizado todo ano?</summary>
        <p>Não. Pela Lei nº 14.624/2023, o laudo médico que atesta o Transtorno do Espectro Autista tem validade por prazo indeterminado em serviços públicos e estabelecimentos privados.</p>
      </details>
      <details>
        <summary>Quem tem apenas TDAH (sem TEA) consegue tirar a CIPTEA?</summary>
        <p>A CIPTEA da Lei Romeo Mion é específica para pessoas com TEA (autismo). Quem tem TDAH conta com direitos previstos na Lei nº 14.254/2021 para acompanhamento educacional e adaptações em provas e ambientes de estudo.</p>
      </details>
      <details>
        <summary>Diagnóstico na vida adulta também dá direito à CIPTEA?</summary>
        <p>Sim. Não há limite de idade na lei: adultos diagnosticados tardiamente com autismo têm exatamente o mesmo direito à CIPTEA gratuita e à prioridade de atendimento mediante laudo médico válido.</p>
      </details>
      <details>
        <summary>Este guia substitui orientação médica ou jurídica individual?</summary>
        <p>Não. Este material resume a legislação federal vigente para facilitar o acesso à informação. Para casos judiciais específicos ou avaliação clínica, consulte seu médico assistente ou a Defensoria Pública do seu estado.</p>
      </details>
    </section>

    <footer>
      <span>Pyxie &amp; Cringelândia • Guia Público de Acessibilidade e Direitos</span>
      <a href="/">Início</a>
      <a href="/cringelandia">Comunidade Cringelândia</a>
      <a href="/hyperfokus">Blog Hyperfokus</a>
      <a href="/hyperfokus/glossario">Glossário ND (32 termos)</a>
      <a href="/hyperfokus/ferramentas">Ferramentas Gratuitas</a>
    </footer>
  </main>
</body>
</html>`;
}

module.exports = {
  ANCHOR_GUIDE_PATH,
  renderCipteaLaudoAnchorGuide,
};
