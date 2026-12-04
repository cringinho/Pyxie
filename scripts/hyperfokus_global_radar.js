#!/usr/bin/env node
/**
 * Pyxie Hyperfokus — Radar Científico & Cultural Global (115+ Fontes Únicas).
 *
 * Varre APIs abertas e feeds RSS reais (Europe PMC, OpenAlex, ClinicalTrials.gov v2,
 * periódicos OA e portais de neurodivergência/arte/animais) com foco em:
 *   1. Estudos recentes ainda não noticiados em PT-BR (verificação no Google News BR).
 *   2. Pesquisas da China e da Rússia em neurociência, TDAH, autismo, foco e terapias.
 *   3. Janela de extrema atualidade (últimos 7 dias = mesma semana da publicação).
 *   4. Rastreio anti-fake-news (peer-reviewed vs preprint vs ensaio clínico NCT).
 *   5. Política segura de imagem (CC BY 4.0 reutilizável com crédito vs capa própria).
 *   6. Grafo de links diretamente relacionados entre estudos, fontes e artigos da Pyxie.
 *
 * Uso:
 *   node scripts/hyperfokus_global_radar.js                # roda radar completo (janela 7d + fallback 30d)
 *   node scripts/hyperfokus_global_radar.js --days=7       # força janela de 7 dias no destaque
 *   node scripts/hyperfokus_global_radar.js --no-ptbr      # pula checagem Google News BR
 *   node scripts/hyperfokus_global_radar.js --validate-only
 */
require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const { readJson, writeJsonAtomic } = require('../src/utils/atomicJson');

const ROOT_DIR = path.join(__dirname, '..');
const DEFAULT_SOURCES_FILE = path.join(ROOT_DIR, 'src', 'data', 'hyperfokus_global_sources.json');
const USER_AGENT = 'PyxieHyperfokusRadar/1.0 (+https://pyxie.com.br/hyperfokus)';

const TOPIC_KEYWORDS = {
  'tdah': /\b(adhd|attention[- ]deficit|hyperactivity|tdah|ritalin|methylphenidate|atomoxetine|impulsiv|hiperativ|disfun[çc][aã]o executiva)/i,
  'autismo': /\b(autis[mt]|asd\b|tea\b|neurodivergen|neurodivers|sensory|sensorial|masking|camuflagem|asperger|shutdown|meltdown|stimming|hiperfoco)/i,
  'cortex-prefrontal': /\b(prefrontal|pr[eé]-frontal|frontal lobe|executive function|fun[çc][oõ]es executivas|inhibitory control|dorsolateral|dlpfc)/i,
  'foco-atencao': /\b(attention|aten[çc][aã]o|focus|foco|concentrat|concentra[çc][aã]o|sustained attention|vigilance|distract|working memory|mem[oó]ria de trabalho|cognitive control)/i,
  'estudo-aprendizagem': /\b(learning|aprendiz|education|educa[çc][aã]o|academic|school|escola|student|estudante|memory consolidation|retrieval|reading|dyslexia|dislexia)/i,
  'neuromodulacao': /\b(tms\b|rtms|tdcs|tacs|neuromodulat|transcranial|deep brain|neurofeedback|vagus nerve)/i,
  'terapias-clinicas': /\b(clinical trial|randomized|therapy|terapia|intervention|treatment|tratamento|rehabilitation|cbt\b|pharmacotherap|drug|gene therapy)/i,
  'neuroimagem-eeg': /\b(fmri|eeg|meg\b|connectom|functional connectivity|brain network|resting[- ]state|dynamic brain states|synap|neurogenesis|neural)/i,
  'sono-circadiano': /\b(sleep|sono|circadian|melatonin|insomnia|rem sleep|sleep deprivation)/i,
  'eixo-intestino-cerebro': /\b(gut[- ]brain|microbiome|microbiota|probiotic|inflammation|cytokine|neuroinflamm)/i,
  'neurogenetica': /\b(gene|genetic|genomic|mutation|transcriptom|organoid|ipsc|crispr|epigenetic|biomarker|dopamine)/i,
  'cognicao-animal': /\b(animal|bird|corvid|crow|dog|canine|primate|ape|dolphin|octopus|whale|rodent|zebrafish|animal-assisted|equine)/i,
  'arte-neurodivergente': /\b(art\b|artist|museum|exhibition|gallery|painting|sculpture|outsider art|music|creative|arte)/i,
  'conquistas-marcos': /\b(workplace|employment|rights|direitos|policy|guideline|milestone|award|accessibility|inclusion|WHO|legislation|assistive)/i,
};

function getDataDir() {
  return process.env.PYXIE_DATA_DIR || path.join(ROOT_DIR, 'data');
}

function loadSourcesCatalog(filePath = DEFAULT_SOURCES_FILE) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function validateCatalogIntegrity(catalog) {
  const sources = Array.isArray(catalog?.sources) ? catalog.sources : [];
  const ids = new Set();
  const hostnames = new Set();
  const coveredTopics = new Set();
  const brokenRelations = [];

  for (const src of sources) {
    if (!src.id || !src.url) {
      throw new Error(`Fonte inválida no catálogo: ${JSON.stringify(src)}`);
    }
    ids.add(src.id);
    const host = new URL(src.url).hostname.replace(/^www\./, '').toLowerCase();
    hostnames.add(host);
    for (const t of (src.topics || [])) coveredTopics.add(t);
  }

  for (const src of sources) {
    for (const relId of (src.relatedSourceIds || [])) {
      if (!ids.has(relId)) brokenRelations.push(`${src.id} -> ${relId}`);
    }
  }

  const expectedTopics = Array.isArray(catalog?.topics) ? catalog.topics : [];
  const missingTopics = expectedTopics.filter((t) => !coveredTopics.has(t));

  return {
    totalSources: sources.length,
    uniqueHostnames: hostnames.size,
    topicsCovered: coveredTopics.size,
    expectedTopics: expectedTopics.length,
    missingTopics,
    brokenRelations,
    ok: hostnames.size >= 100 && brokenRelations.length === 0 && missingTopics.length === 0,
  };
}

function parseDateMs(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Verifica se a data de publicação é real (não futura beyond +1 dia) e está dentro da janela de `days`.
 */
function isWithinWindow(dateStr, nowMs = Date.now(), days = 7) {
  const ms = parseDateMs(dateStr);
  if (!ms) return false;
  const maxFutureMs = nowMs + 24 * 60 * 60 * 1000;
  if (ms > maxFutureMs) return false;
  const ageMs = nowMs - ms;
  return ageMs <= days * 24 * 60 * 60 * 1000;
}

function isSameWeek(dateStr, nowMs = Date.now()) {
  return isWithinWindow(dateStr, nowMs, 7);
}

/**
 * Classificação rigorosa anti-fake-news e política de imagem.
 */
function classifyEvidence(item) {
  const kind = String(item?.kind || '').toLowerCase();
  const license = String(item?.license || '').toLowerCase();
  const sourceName = String(item?.sourceName || item?.journal || '').toLowerCase();
  const isPreprint = kind === 'preprint' || /biorxiv|medrxiv|chinaxiv|arxiv|preprint/i.test(sourceName) || Boolean(item?.isPreprint);
  const isClinicalTrial = kind === 'clinical_trial' || /^NCT\d+/i.test(String(item?.identifier || ''));
  const isNews = kind === 'news' || kind === 'rss_news';
  const isCcByCommercial = Boolean(item?.openAccess) && /\b(cc[- ]?by(?!-nc)|cc0|creative commons attribution)\b/i.test(license) && !/-nc\b/i.test(license);
  const isCcByNc = Boolean(item?.openAccess) && /-nc\b/i.test(license);

  if (isClinicalTrial) {
    return {
      evidenceLevel: 'clinical_trial',
      badge: 'Ensaio Clínico Registrado (NCT)',
      allowMedicalClaim: false,
      cautionNote: 'Protocolo clínico registrado; reportar como pesquisa em andamento ou recrutamento, nunca como cura comprovada.',
      imagePolicy: 'Usar capa editorial própria (não copiar imagens externas)',
    };
  }
  if (isPreprint) {
    return {
      evidenceLevel: 'preprint',
      badge: 'Preprint (Sem Revisão por Pares)',
      allowMedicalClaim: false,
      cautionNote: 'Estudo preliminar sem revisão por pares: contextualizar como hipótese inicial e evitar linguagem conclusiva.',
      imagePolicy: isCcByCommercial
        ? 'Figuras CC-BY reutilizáveis com crédito explícito (DOI/autor) e selo de preprint'
        : (isCcByNc ? 'Open Access CC BY-NC (site com afiliados deve usar capa própria ou pedir permissão)' : 'Usar capa editorial própria'),
    };
  }
  if (isNews) {
    return {
      evidenceLevel: 'institutional_news',
      badge: 'Divulgação Científica / Cultural',
      allowMedicalClaim: false,
      cautionNote: 'Checar o artigo original citado antes de afirmar eficácia clínica.',
      imagePolicy: 'Usar capa editorial própria (somente link e citação — fotos editoriais têm copyright)',
    };
  }
  if (isCcByCommercial) {
    return {
      evidenceLevel: 'peer_reviewed_oa_ccby',
      badge: 'Peer-Reviewed Open Access (CC-BY)',
      allowMedicalClaim: true,
      cautionNote: 'Estudo revisado por pares; manter precisão sobre amostra, limitações e espécie (humano vs animal).',
      imagePolicy: 'Figuras/gráficos do artigo (PMC/DOI) podem ser reutilizados com crédito obrigatório ao autor, periódico e licença CC BY',
    };
  }
  if (isCcByNc) {
    return {
      evidenceLevel: 'peer_reviewed_oa_nc',
      badge: 'Peer-Reviewed Open Access (CC BY-NC)',
      allowMedicalClaim: true,
      cautionNote: 'Estudo revisado por pares; licença CC BY-NC restringe uso comercial — preferir capa própria no blog.',
      imagePolicy: 'Licença CC BY-NC: usar capa editorial própria no portal comercial/afiliados',
    };
  }
  return {
    evidenceLevel: 'peer_reviewed',
    badge: item?.openAccess ? 'Peer-Reviewed (Open Access)' : 'Peer-Reviewed (Resumo / DOI)',
    allowMedicalClaim: true,
    cautionNote: 'Estudo revisado por pares; não extrapolar achados pré-clínicos para cura humana.',
    imagePolicy: 'Usar capa editorial própria (verificar licença específica antes de reproduzir figuras)',
  };
}

function extractSemanticTags(item) {
  const hay = `${item?.title || ''} ${item?.summary || ''} ${(item?.topics || []).join(' ')} ${item?.country || ''}`;
  const tags = new Set();
  for (const [tag, regex] of Object.entries(TOPIC_KEYWORDS)) {
    if (regex.test(hay)) tags.add(tag);
  }
  if (item?.country === 'CN') tags.add('china');
  if (item?.country === 'RU') tags.add('russia');
  return [...tags];
}

function loadPublishedHyperfokusLinks() {
  const base = [];
  try {
    const articlesFile = path.join(getDataDir(), 'hyperfokus', 'articles.json');
    const store = readJson(articlesFile, { articles: {} });
    for (const a of Object.values(store.articles || {})) {
      if (a && a.status === 'PUBLISHED' && a.slug) {
        base.push({
          title: a.title,
          url: `https://pyxie.com.br/hyperfokus/${a.slug}`,
          tags: extractSemanticTags({ title: a.title, summary: a.metaDescription || '', topics: a.categoryTags || [] }),
        });
      }
    }
  } catch (_) {}

  try {
    const { GLOSSARY_TERMS } = require('../src/modules/hyperfokus/glossaryPages');
    for (const g of (GLOSSARY_TERMS || []).slice(0, 32)) {
      const label = g.term || g.termPt || g.slug;
      const desc = `${g.category || ''} ${g.short || g.shortAnswerPt || ''} ${g.detail || ''}`;
      base.push({
        title: `Glossário: ${label}`,
        url: `https://pyxie.com.br/hyperfokus/glossario/${g.slug}`,
        tags: extractSemanticTags({ title: label, summary: desc }),
      });
    }
  } catch (_) {}

  try {
    const { TOOLS_CATALOG } = require('../src/modules/hyperfokus/toolsPages');
    for (const t of (TOOLS_CATALOG || [])) {
      base.push({
        title: `Ferramenta: ${t.titlePt || t.slug}`,
        url: `https://pyxie.com.br/hyperfokus/ferramentas/${t.slug}`,
        tags: extractSemanticTags({ title: `${t.titlePt} ${t.subtitlePt}`, summary: `${t.descPt || ''}` }),
      });
    }
  } catch (_) {}

  return base;
}

/**
 * Conecta cada item aos estudos/notícias diretamente relacionados, às fontes do catálogo e aos links internos do Hyperfokus.
 */
function computeDirectRelations(items, catalog, hyperfokusLinks = []) {
  const sources = Array.isArray(catalog?.sources) ? catalog.sources : [];
  const enriched = items.map((item) => ({
    ...item,
    semanticTags: item.semanticTags && item.semanticTags.length > 0 ? item.semanticTags : extractSemanticTags(item),
    evidence: item.evidence || classifyEvidence(item),
  }));

  for (const item of enriched) {
    const myTags = new Set(item.semanticTags);

    const relatedItems = enriched
      .filter((other) => other.id !== item.id)
      .map((other) => {
        const shared = other.semanticTags.filter((t) => myTags.has(t));
        const nonCountryShared = shared.filter((t) => t !== 'china' && t !== 'russia');
        const score = nonCountryShared.length * 2 + (shared.length - nonCountryShared.length);
        return { other, shared, score };
      })
      .filter((x) => x.score >= 2 || (x.other.country !== item.country && x.shared.length >= 1 && x.score >= 2))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => ({
        id: x.other.id,
        title: x.other.title,
        url: x.other.url,
        country: x.other.country || 'INTL',
        sharedTags: x.shared,
      }));

    const relatedSources = sources
      .map((src) => {
        const srcText = `${src.country} ${(src.topics || []).join(' ')}`;
        const srcTags = extractSemanticTags({ title: src.name, summary: srcText, topics: src.topics, country: src.country });
        const overlap = srcTags.filter((t) => myTags.has(t));
        return { src, overlap, score: overlap.length + (src.country === item.country ? 1 : 0) };
      })
      .filter((x) => x.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => ({ id: x.src.id, name: x.src.name, url: x.src.url, country: x.src.country }));

    const hyperfokusInternalLinks = hyperfokusLinks
      .map((lnk) => {
        const overlap = (lnk.tags || []).filter((t) => myTags.has(t));
        return { lnk, score: overlap.length };
      })
      .filter((x) => x.score >= 1)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => ({ title: x.lnk.title, url: x.lnk.url }));

    item.relatedItems = relatedItems;
    item.relatedSources = relatedSources;
    item.hyperfokusInternalLinks = hyperfokusInternalLinks;
  }

  return enriched;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml, maxItems = 12) {
  const out = [];
  const itemBlocks = String(xml || '').match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const block of itemBlocks.slice(0, maxItems)) {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return m ? decodeXmlEntities(m[1]) : '';
    };
    let link = pick('link');
    if (!link) {
      const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (hrefMatch) link = hrefMatch[1];
    }
    const pubDate = pick('pubDate') || pick('published') || pick('updated') || pick('dc:date');
    const title = pick('title');
    const summary = (pick('description') || pick('summary')).slice(0, 360);
    if (title && link) {
      out.push({ title, url: link.trim(), pubDate, summary });
    }
  }
  return out;
}

async function fetchJsonSafe(url, timeoutMs = 22000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchTextSafe(url, timeoutMs = 12000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/xml, text/xml, */*' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function fmtDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

async function queryEuropePmc({ query, countryTag, pillarLabel, limit = 15, daysBack = 14 }) {
  const today = fmtDate(Date.now());
  const start = fmtDate(Date.now() - daysBack * 86400000);
  const fullQuery = `(${query}) AND FIRST_PDATE:[${start} TO ${today}]`;
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(fullQuery)}&sort=P_PDATE_D%20desc&resultType=core&format=json&pageSize=${limit}`;
  const data = await fetchJsonSafe(url);
  const rows = data?.resultList?.result || [];
  return rows.map((r) => {
    const id = r.pmcid || r.pmid || r.doi || `epmc-${Math.random().toString(36).slice(2, 8)}`;
    const link = r.pmcid
      ? `https://europepmc.org/article/PMC/${r.pmcid.replace(/^PMC/i, '')}`
      : (r.doi ? `https://doi.org/${r.doi}` : `https://europepmc.org/article/MED/${r.pmid}`);
    return {
      id: `epmc:${id}`,
      identifier: r.pmcid || r.doi || r.pmid || id,
      doi: r.doi || null,
      pmcid: r.pmcid || null,
      title: String(r.title || '').replace(/\.$/, '').trim(),
      url: link,
      publishedAt: r.firstPublicationDate || null,
      sourceName: r.journalTitle || 'Europe PMC',
      affiliation: r.affiliation || null,
      country: countryTag,
      pillar: pillarLabel,
      kind: /biorxiv|medrxiv|chinaxiv|research square/i.test(r.journalTitle || r.bookOrReportDetails?.publisher || '') ? 'preprint' : 'journal',
      openAccess: r.isOpenAccess === 'Y',
      license: r.license || (r.isOpenAccess === 'Y' ? 'cc-by' : ''),
      summary: String(r.abstractText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420),
    };
  }).filter((x) => x.title && x.publishedAt);
}

async function queryOpenAlexCountry({ countryCode, search, pillarLabel, daysBack = 21, limit = 10 }) {
  const today = fmtDate(Date.now());
  const start = fmtDate(Date.now() - daysBack * 86400000);
  const filter = `authorships.institutions.country_code:${countryCode},from_publication_date:${start},to_publication_date:${today}`;
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(search)}&filter=${encodeURIComponent(filter)}&sort=publication_date:desc&per-page=${limit}&select=id,doi,title,publication_date,type,open_access,primary_location,authorships`;
  const data = await fetchJsonSafe(url);
  return (data.results || []).map((w) => {
    const src = w.primary_location?.source?.display_name || 'OpenAlex';
    const license = w.primary_location?.license || (w.open_access?.oa_status === 'gold' ? 'cc-by' : '');
    const insts = [];
    for (const a of (w.authorships || []).slice(0, 3)) {
      for (const i of (a.institutions || [])) {
        if (i.country_code === countryCode && i.display_name && !insts.includes(i.display_name)) {
          insts.push(i.display_name);
        }
      }
    }
    const cleanUrl = w.primary_location?.landing_page_url || w.doi || w.id;
    return {
      id: `oalex:${String(w.id || '').split('/').pop()}`,
      identifier: w.doi ? w.doi.replace(/^https?:\/\/doi\.org\//i, '') : String(w.id || '').split('/').pop(),
      doi: w.doi ? w.doi.replace(/^https?:\/\/doi\.org\//i, '') : null,
      title: String(w.title || '').trim(),
      url: cleanUrl,
      publishedAt: w.publication_date,
      sourceName: src,
      affiliation: insts.join(' · ') || null,
      country: countryCode,
      pillar: pillarLabel,
      kind: w.type === 'preprint' || /arxiv|biorxiv|medrxiv|chinaxiv/i.test(src) ? 'preprint' : 'journal',
      openAccess: Boolean(w.open_access?.is_oa),
      license: String(license || ''),
      summary: insts.length > 0 ? `Instituição: ${insts.join(', ')}. Publicado em ${src}.` : `Publicado em ${src}.`,
    };
  }).filter((x) => x.title && x.publishedAt);
}

async function queryClinicalTrials({ term, locn = null, countryTag = 'INTL', limit = 8 }) {
  const params = new URLSearchParams({
    'query.term': term,
    sort: 'LastUpdatePostDate:desc',
    pageSize: String(limit),
  });
  if (locn) params.set('query.locn', locn);
  const url = `https://clinicaltrials.gov/api/v2/studies?${params.toString()}`;
  const data = await fetchJsonSafe(url);
  return (data.studies || []).map((s) => {
    const p = s.protocolSection || {};
    const idMod = p.identificationModule || {};
    const stMod = p.statusModule || {};
    const descMod = p.descriptionModule || {};
    const locs = p.contactsLocationsModule?.locations || [];
    const countries = [...new Set(locs.map((l) => l.country).filter(Boolean))];
    const inferredCountry = countries.includes('China') ? 'CN' : (countries.includes('Russia') || countries.includes('Russian Federation') ? 'RU' : countryTag);
    const nctId = idMod.nctId;
    const updatedDate = stMod.lastUpdatePostDateStruct?.date || stMod.studyFirstPostDateStruct?.date || null;
    return {
      id: `nct:${nctId}`,
      identifier: nctId,
      title: String(idMod.briefTitle || idMod.officialTitle || '').trim(),
      url: `https://clinicaltrials.gov/study/${nctId}`,
      publishedAt: updatedDate,
      sourceName: `ClinicalTrials.gov (${idMod.organization?.fullName || 'NIH'})`,
      affiliation: countries.slice(0, 3).join(', ') || null,
      country: inferredCountry,
      pillar: inferredCountry === 'CN' ? 'China — Neurociência & Clínica' : 'Ensaios Clínicos, Terapias & Descobertas',
      kind: 'clinical_trial',
      trialStatus: stMod.overallStatus || null,
      openAccess: true,
      license: 'public-domain',
      summary: String(descMod.briefSummary || '').replace(/\s+/g, ' ').trim().slice(0, 380),
    };
  }).filter((x) => x.title && x.publishedAt);
}

async function queryRssSource(rssConfig) {
  const xml = await fetchTextSafe(rssConfig.feedUrl, 10000);
  const parsed = parseRssItems(xml, 10);
  return parsed.map((p, idx) => ({
    id: `rss:${rssConfig.id}:${idx}:${Buffer.from(p.url).toString('base64').slice(0, 10)}`,
    identifier: p.url,
    title: p.title,
    url: p.url,
    publishedAt: parseDateMs(p.pubDate) ? fmtDate(parseDateMs(p.pubDate)) : null,
    sourceName: rssConfig.name,
    country: rssConfig.country || 'INTL',
    pillar: rssConfig.pillar,
    kind: rssConfig.kind || 'rss_news',
    topics: rssConfig.topics || [],
    openAccess: Boolean(rssConfig.openAccess),
    license: rssConfig.license || '',
    summary: p.summary || '',
  })).filter((x) => x.publishedAt);
}

async function checkPtBrCoverage(title) {
  try {
    const cleanWords = String(title || '')
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !/^(with|from|that|this|into|study|among|based|during|between|using|human|brain)$/i.test(w))
      .slice(0, 5)
      .join(' ');
    if (!cleanWords) return null;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(cleanWords)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
    const xml = await fetchTextSafe(url, 8000);
    const items = parseRssItems(xml, 5);
    return { query: cleanWords, ptBrHits: items.length, sampleTitle: items[0]?.title || null };
  } catch (_) {
    return null;
  }
}

function deduplicateItems(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const keyDoi = item.doi ? `doi:${item.doi.toLowerCase()}` : null;
    const keyTitle = `t:${String(item.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 64)}`;
    if ((keyDoi && seen.has(keyDoi)) || seen.has(keyTitle)) continue;
    if (keyDoi) seen.add(keyDoi);
    seen.add(keyTitle);
    out.push(item);
  }
  return out;
}

function renderMarkdownDossier(report) {
  const { generatedAt, windowDays, stats, sameWeekItems = [], recentBackupItems = [], catalogSummary, sources = [] } = report;
  const formatItem = (it, idx) => {
    const ev = it.evidence || classifyEvidence(it);
    const ptStatus = it.ptBrCoverage
      ? (it.ptBrCoverage.ptBrHits === 0 ? 'Inédito no Google News PT-BR (`0` resultados)' : `${it.ptBrCoverage.ptBrHits} menção(ões) em PT-BR`)
      : 'Checagem PT-BR não executada';
    const relStudies = (it.relatedItems || []).map((r) => `- [${r.title}](${r.url}) (${r.country} • tags: ${r.sharedTags.join(', ')})`).join('\n');
    const relSrcs = (it.relatedSources || []).map((s) => `[${s.name}](${s.url})`).join(' · ');
    const relInternal = (it.hyperfokusInternalLinks || []).map((l) => `[${l.title}](${l.url})`).join(' · ');

    return [
      `#### ${idx + 1}. ${it.title}`,
      `- **Fonte:** ${it.sourceName} (${it.country}) • **Data:** \`${it.publishedAt}\` • **ID:** \`${it.identifier || it.id}\``,
      `- **Link original:** ${it.url}`,
      it.affiliation ? `- **Instituição / Local:** ${it.affiliation}` : null,
      `- **Selo Anti-Fake-News:** **${ev.badge}** — ${ev.cautionNote}`,
      `- **Ineditismo PT-BR:** ${ptStatus}`,
      `- **Imagem / Direitos:** ${ev.imagePolicy}`,
      it.summary ? `- **Resumo factual:** ${it.summary}` : null,
      relStudies ? `- **Estudos diretamente relacionados desta coleta:**\n${relStudies}` : null,
      relSrcs ? `- **Fontes relacionadas no radar:** ${relSrcs}` : null,
      relInternal ? `- **Links internos sugeridos (Pyxie Hyperfokus):** ${relInternal}` : null,
    ].filter(Boolean).join('\n');
  };

  const cnWeek = sameWeekItems.filter((i) => i.country === 'CN');
  const ruWeek = sameWeekItems.filter((i) => i.country === 'RU');
  const intlWeek = sameWeekItems.filter((i) => i.country !== 'CN' && i.country !== 'RU');
  const ruBackup = recentBackupItems.filter((i) => i.country === 'RU');
  const otherBackup = recentBackupItems.filter((i) => i.country !== 'RU');

  const lines = [
    `# Pyxie Hyperfokus — Radar Científico & Cultural Global`,
    ``,
    `> Gerado em **${generatedAt}** • Janela prioritária: **últimos ${windowDays} dias (mesma semana)** • Fontes monitoradas: **${catalogSummary.uniqueHostnames} domínios únicos** (${catalogSummary.topicsCovered}/14 tópicos).`,
    ``,
    `## Resumo Executivo da Coleta`,
    `- **Itens desta semana (<= ${windowDays} dias):** \`${sameWeekItems.length}\` (China: \`${cnWeek.length}\`, Rússia: \`${ruWeek.length}\`, Internacional/Cultura/Animais: \`${intlWeek.length}\`)`,
    `- **Itens recentes de apoio (8–30 dias):** \`${recentBackupItems.length}\` (Rússia: \`${ruBackup.length}\`, outros: \`${otherBackup.length}\`)`,
    `- **Fontes no diretório:** \`${stats.catalogSources}\` entradas em \`${catalogSummary.uniqueHostnames}\` hostnames distintos.`,
    ``,
    `---`,
    ``,
    `## 1. China — Mesma Semana (Sem Cobertura Local PT-BR)`,
    cnWeek.length > 0 ? cnWeek.map((it, i) => formatItem(it, i)).join('\n\n') : '_Nenhum estudo chinês adicional nos últimos 7 dias para estes termos._',
    ``,
    `## 2. Rússia — Mesma Semana & Janela 30 Dias (Sem Cobertura Local PT-BR)`,
    ruWeek.length > 0 ? `### Esta semana (<= 7 dias)\n\n${ruWeek.map((it, i) => formatItem(it, i)).join('\n\n')}` : '_Indexação russa desta exata semana (<= 7d) sem novos registros nos termos base; veja registros russos mais recentes de até 30 dias abaixo._',
    ruBackup.length > 0 ? `\n### Recentes (8–30 dias)\n\n${ruBackup.map((it, i) => formatItem(it, i)).join('\n\n')}` : '',
    ``,
    `## 3. Estudos Clínicos, Cérebro Humano, TDAH, Concentração, Animais & Cultura — Mesma Semana`,
    intlWeek.length > 0 ? intlWeek.map((it, i) => formatItem(it, i)).join('\n\n') : '_Sem itens internacionais na janela de 7 dias._',
    ``,
    otherBackup.length > 0 ? `## 4. Apoio Recente (8–30 dias)\n\n${otherBackup.slice(0, 12).map((it, i) => formatItem(it, i)).join('\n\n')}` : '',
    ``,
    `---`,
    ``,
    `## 5. Diretório Verificado (${catalogSummary.uniqueHostnames} Domínios Únicos & Links Diretos)`,
    ``,
  ];

  const byPillar = new Map();
  for (const s of sources) {
    if (!byPillar.has(s.pillar)) byPillar.set(s.pillar, []);
    byPillar.get(s.pillar).push(s);
  }
  for (const [pillar, list] of byPillar.entries()) {
    lines.push(`### ${pillar} (${list.length} fontes)`);
    for (const s of list) {
      lines.push(`- **${s.name}** (${s.country}, \`${s.imageReuse}\`) — ${s.url} | Temas: ${(s.topics || []).join(', ')} | Relacionadas: ${(s.relatedSourceIds || []).join(', ')}`);
    }
    lines.push('');
  }

  return lines.filter((l) => l !== null).join('\n');
}

async function runGlobalRadar({
  days = 7,
  checkPtBr = true,
  saveFiles = true,
  nowMs = Date.now(),
  sourcesFile = DEFAULT_SOURCES_FILE,
} = {}) {
  const catalog = loadSourcesCatalog(sourcesFile);
  const catalogSummary = validateCatalogIntegrity(catalog);
  if (!catalogSummary.ok) {
    throw new Error(`Catálogo inválido: ${JSON.stringify(catalogSummary)}`);
  }

  const rssFeeds = [
    { id: 'neuro-nature', name: 'Nature Neuroscience', feedUrl: 'https://www.nature.com/neuro.rss', country: 'INTL', pillar: 'Neurologia & Cérebro Humano', kind: 'journal', openAccess: false },
    { id: 'neuro-elife', name: 'eLife Neuroscience (CC-BY)', feedUrl: 'https://elifesciences.org/rss/subject/neuroscience.xml', country: 'INTL', pillar: 'Neurologia & Cérebro Humano', kind: 'journal', openAccess: true, license: 'cc-by' },
    { id: 'clin-neurosciencenews', name: 'Neuroscience News', feedUrl: 'https://neurosciencenews.com/feed/', country: 'US', pillar: 'Ensaios Clínicos, Terapias & Descobertas', kind: 'rss_news' },
    { id: 'clin-sciencedaily', name: 'ScienceDaily Mind & Brain', feedUrl: 'https://www.sciencedaily.com/rss/mind_brain.xml', country: 'US', pillar: 'Ensaios Clínicos, Terapias & Descobertas', kind: 'rss_news' },
    { id: 'clin-medicalxpress', name: 'Medical Xpress Neuroscience', feedUrl: 'https://medicalxpress.com/rss-feed/neuroscience-news/', country: 'INTL', pillar: 'Ensaios Clínicos, Terapias & Descobertas', kind: 'rss_news' },
    { id: 'ani-physorg', name: 'Phys.org Animals', feedUrl: 'https://phys.org/rss-feed/biology-news/animals/', country: 'INTL', pillar: 'Animais & Cognição', kind: 'rss_news', topics: ['animais', 'descobertas'] },
    { id: 'neuro-thetransmitter', name: 'The Transmitter (Autism & Neuroscience)', feedUrl: 'https://www.thetransmitter.org/feed/', country: 'US', pillar: 'Neurologia & Cérebro Humano', kind: 'rss_news', topics: ['neurologia', 'cerebro_humano', 'pesquisas'] },
    { id: 'art-disabilityarts', name: 'Disability Arts Online', feedUrl: 'https://disabilityarts.online/feed/', country: 'UK', pillar: 'Arte Neurodivergente', kind: 'rss_news', topics: ['arte_neurodivergente', 'conquistas_marcos'] },
    { id: 'art-artofautism', name: 'The Art of Autism', feedUrl: 'https://the-art-of-autism.com/feed/', country: 'US', pillar: 'Arte Neurodivergente', kind: 'rss_news', topics: ['arte_neurodivergente', 'conquistas_marcos'] },
    { id: 'marco-autismeurope', name: 'Autism-Europe', feedUrl: 'https://www.autismeurope.org/feed/', country: 'EU', pillar: 'Conquistas, Direitos & Marcos', kind: 'rss_news', topics: ['conquistas_marcos'] },
    { id: 'marco-asan', name: 'ASAN (Autistic Self Advocacy Network)', feedUrl: 'https://autisticadvocacy.org/feed/', country: 'US', pillar: 'Conquistas, Direitos & Marcos', kind: 'rss_news', topics: ['conquistas_marcos'] },
    { id: 'tdah-additude', name: 'ADDitude Magazine', feedUrl: 'https://www.additudemag.com/feed/', country: 'US', pillar: 'TDAH, Concentração & Estudo', kind: 'rss_news', topics: ['tdah', 'concentracao', 'estudo'] },
  ];

  const tasks = [
    queryEuropePmc({ query: '(autism OR ADHD OR "prefrontal cortex" OR "working memory" OR "executive function") AND AFF:China', countryTag: 'CN', pillarLabel: 'China — Neurociência & Clínica', limit: 25, daysBack: 14 }),
    queryEuropePmc({ query: '(neuroscience OR autism OR ADHD OR cognition OR EEG OR tACS OR neuroplasticity) AND AFF:Russia', countryTag: 'RU', pillarLabel: 'Rússia — Neurociência & Autismo', limit: 12, daysBack: 30 }),
    queryEuropePmc({ query: '("ADHD" OR "attention-deficit" OR "autism spectrum" OR "sustained attention" OR "prefrontal cortex") AND OPEN_ACCESS:y', countryTag: 'INTL', pillarLabel: 'TDAH, Concentração & Cérebro Humano', limit: 15, daysBack: 10 }),
    queryEuropePmc({ query: '("animal cognition" OR corvid OR "canine cognition" OR cephalopod OR "animal-assisted") AND OPEN_ACCESS:y', countryTag: 'INTL', pillarLabel: 'Animais & Cognição', limit: 8, daysBack: 21 }),
    queryOpenAlexCountry({ countryCode: 'CN', search: 'autism ADHD prefrontal attention neuromodulation', pillarLabel: 'China — Neurociência & Clínica', daysBack: 14, limit: 12 }),
    queryOpenAlexCountry({ countryCode: 'RU', search: 'neuroscience cognitive attention EEG autism brain', pillarLabel: 'Rússia — Neurociência & Autismo', daysBack: 30, limit: 10 }),
    queryClinicalTrials({ term: 'ADHD OR Autism OR Neuromodulation', locn: 'China', countryTag: 'CN', limit: 8 }),
    queryClinicalTrials({ term: 'ADHD OR Autism OR Executive Function', countryTag: 'INTL', limit: 8 }),
    ...rssFeeds.map((f) => queryRssSource(f)),
  ];

  const settled = await Promise.allSettled(tasks);
  const rawItems = [];
  const errors = [];
  for (const res of settled) {
    if (res.status === 'fulfilled' && Array.isArray(res.value)) {
      rawItems.push(...res.value);
    } else if (res.status === 'rejected') {
      errors.push(res.reason?.message || 'fetch_error');
    }
  }

  const deduped = deduplicateItems(rawItems)
    .filter((it) => isWithinWindow(it.publishedAt, nowMs, 35))
    .sort((a, b) => (parseDateMs(b.publishedAt) || 0) - (parseDateMs(a.publishedAt) || 0));

  const hyperfokusLinks = loadPublishedHyperfokusLinks();
  const withRelations = computeDirectRelations(deduped, catalog, hyperfokusLinks);

  const sameWeekItems = withRelations.filter((it) => isWithinWindow(it.publishedAt, nowMs, days));
  const recentBackupItems = withRelations.filter((it) => !isWithinWindow(it.publishedAt, nowMs, days));

  if (checkPtBr) {
    const candidates = [
      ...sameWeekItems.filter((i) => i.country === 'CN').slice(0, 8),
      ...sameWeekItems.filter((i) => i.country === 'RU').slice(0, 5),
      ...recentBackupItems.filter((i) => i.country === 'RU').slice(0, 5),
      ...sameWeekItems.filter((i) => i.country !== 'CN' && i.country !== 'RU').slice(0, 12),
    ];
    for (let i = 0; i < candidates.length; i += 4) {
      const batch = candidates.slice(i, i + 4);
      const checks = await Promise.allSettled(batch.map((c) => checkPtBrCoverage(c.title)));
      checks.forEach((c, idx) => {
        if (c.status === 'fulfilled' && c.value) {
          batch[idx].ptBrCoverage = c.value;
        }
      });
    }
  }

  const report = {
    generatedAt: new Date(nowMs).toISOString(),
    windowDays: days,
    catalogSummary,
    stats: {
      catalogSources: catalog.sources.length,
      collectedRaw: rawItems.length,
      deduplicated: withRelations.length,
      sameWeekCount: sameWeekItems.length,
      recentBackupCount: recentBackupItems.length,
      feedErrorsCount: errors.length,
    },
    sameWeekItems,
    recentBackupItems,
    sources: catalog.sources,
  };

  if (saveFiles) {
    const monthKey = new Date(nowMs).toISOString().slice(0, 7);
    const dataDir = path.join(getDataDir(), 'hyperfokus');
    const latestFile = path.join(dataDir, 'global_radar_latest.json');
    const monthFile = path.join(dataDir, `radar_${monthKey}.json`);
    const docsFile = path.join(ROOT_DIR, 'docs', 'hyperfokus-radar-mensal.md');

    writeJsonAtomic(latestFile, report);
    writeJsonAtomic(monthFile, report);
    fs.mkdirSync(path.dirname(docsFile), { recursive: true });
    fs.writeFileSync(docsFile, renderMarkdownDossier(report), 'utf8');
  }

  return report;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--validate-only')) {
    const summary = validateCatalogIntegrity(loadSourcesCatalog());
    console.log(JSON.stringify(summary, null, 2));
    process.exit(summary.ok ? 0 : 1);
  }
  const daysArg = args.find((a) => a.startsWith('--days='));
  const days = daysArg ? Math.max(1, Number(daysArg.split('=')[1]) || 7) : 7;
  const checkPtBr = !args.includes('--no-ptbr');

  runGlobalRadar({ days, checkPtBr, saveFiles: true })
    .then((report) => {
      console.log(JSON.stringify({
        generatedAt: report.generatedAt,
        catalogSummary: report.catalogSummary,
        stats: report.stats,
        sameWeekChina: report.sameWeekItems.filter((i) => i.country === 'CN').length,
        sameWeekRussia: report.sameWeekItems.filter((i) => i.country === 'RU').length,
        backupRussia: report.recentBackupItems.filter((i) => i.country === 'RU').length,
      }, null, 2));
    })
    .catch((err) => {
      console.error('[GlobalRadar] Erro:', err);
      process.exit(1);
    });
}

module.exports = {
  DEFAULT_SOURCES_FILE,
  loadSourcesCatalog,
  validateCatalogIntegrity,
  isWithinWindow,
  isSameWeek,
  classifyEvidence,
  extractSemanticTags,
  computeDirectRelations,
  parseRssItems,
  renderMarkdownDossier,
  runGlobalRadar,
};
