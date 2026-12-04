# Playbook do Administrador-Geral — Pyxie Hyperfokus

Documento operacional da automação editorial autônoma para crescimento em **Google Discover**, **SEO orgânico** e **renda passiva ética** (afiliados Shopee contextuais + retenção para AdSense/comunidade).

## 1. Cadência e Ritmo de Publicação (Discover)
- **Fase 1 — Sprint de Entrada (até atingir >= 15 publicados no ar):** **1 artigo/dia (6/semana)**, sempre com **1 dia de descanso semanal** e horários/minutos orgânicos quebrados em BRT (`09:00–21:59`, **jamais** `:00`, `:15`, `:30` ou `:45`).
- **Fase 2 — Manutenção e Picos de Tráfego (15+ artigos no ar):** **4 a 5 artigos/semana (18–22/mês)** sem rajadas artificiais no mesmo dia.
- **Mix obrigatório:**
  - **50% Notícias da Mesma Semana (`<= 7 dias`):** estudos clínicos internacionais inéditos em PT-BR (prioridade para **China**, **Rússia**, Europa e EUA via `scripts/hyperfokus_global_radar.js`), descobertas sobre cérebro, TDAH, foco, animais, arte neurodivergente e conquistas/marcos.
  - **30% Guias Evergreen SEO:** buscas de intenção contínua em PT-BR conectadas ao glossário (`/hyperfokus/glossario/:slug`) e às ferramentas gratuitas (`/hyperfokus/ferramentas/...`).
  - **20% Comunidade, Cultura & Criadores:** alinhados ao Museu de Artes, Tarot e fórum da Cringelândia, com layout e acabamento idênticos aos artigos de membros.

## 2. Gate Anti-Fake News (Inegociável)
1. Toda notícia científica deve conter **link direto + identificador real** (`DOI`, `PMCID` ou `NCT` do ClinicalTrials.gov) e instituição pesquisadora.
2. **Preprints** (`bioRxiv`, `medRxiv`, `Research Square`, `ChinaXiv`) devem declarar explicitamente no texto: *estudo preliminar ainda sem revisão por pares*.
3. **Modelos animais e ensaios registrados (`NCT`)** nunca podem ser noticiados como "cura comprovada" ou efeito já validado em pacientes humanos.
4. Em temas de saúde mental/crise, manter zero ironia e citar o **CVV 188** quando aplicável (`AGENTS.md §12`).

## 3. Gate de Imagens & Pertinência Visual Literal (Discover & Pinterest — Inegociável)
1. **PERTINÊNCIA LITERAL OBRIGATÓRIA (PROIBIÇÃO ABSOLUTA DE PAISAGENS E FOTOS GENÉRICAS):**
   - **JAMAIS** utilize paisagens naturais (lagos, montanhas, praias, pôr do sol), nebulosas espaciais, cristais abstratos ou fotos de banco desconexas do tema central do artigo.
   - Toda capa deve ser uma **ilustração editorial figurativa** estilo *Quanta Magazine / Aeon / The New Yorker* (via subagente `image-generator`, 1 a 2 capas por ciclo para nunca esgotar cota) que traduza **literalmente** o objeto científico ou humano da pauta (ex.: eixo intestino-cérebro ➔ silhueta anatômica conectando microbioma intestinal luminoso ao córtex pré-frontal; dor crônica e sono ➔ ondas respiratórias dissolvendo espículas de dor cervical na cama à noite).
   - Antes de commitar, **sempre inspecione visualmente o arquivo final via `read_file`** e preencha `coverConcept` no rascunho para passar pelo gate `validateArticleDraft`.
2. Toda capa deve existir em `public/assets/hyperfokus/covers/<slug>.jpg` com exatos **`1200×675` px (16:9)**, JPEG progressivo otimizado via `sharp`, **ZERO texto sobreposto**, **ZERO mascotes pixel art** e **ZERO metadados EXIF/XMP/C2PA**.
3. Figuras/gráficos retirados de papers só podem entrar no corpo se o artigo possuir licença **Open Access `CC BY 4.0` comercial** (`peer_reviewed_oa_ccby`), sempre com crédito completo (autor, periódico, DOI e licença). Artigos `CC BY-NC` ou fechados e notícias de imprensa usam apenas capa própria.

## 4. Gate de Sigilo Editorial, Paridade Humana e Sincronia VPS
1. **Zero menção pública ou em metadados** a inteligência artificial, automação, `agent_api`, `scheduledPublishAt`, `"sem IA"` / `"no AI"` ou horários cravados de cron.
2. Artigos da redação Pyxie e artigos submetidos por membros seguem exatamente o mesmo padrão visual, proporção de capa, estrutura de H2/H3, FAQ e sem badges diferenciadores.
3. **Sincronia Direta com a VPS (`--remote-audit` e `--remote-enqueue`):** como o estado vivo (`articles.json`, `scheduled_articles.json`, `seo_pulses.json` e `PENDING_REVIEW` de membros) reside na VPS (`https://pyxie.com.br`), sempre consulte `node scripts/hyperfokus_editorial_cli.js --remote-audit` no início do ciclo, publique a capa no Git (`git push` + deploy) e agende na VPS via `--remote-enqueue` (ou `POST /api/hyperfokus/agent/schedule`).

## 5. Loop de Renda Passiva e Melhoria Contínua de CTR
1. **Links internos obrigatórios (`3 a 5` por artigo):** ligar cada novo texto a artigos já publicados, termos de `/hyperfokus/glossario/:slug` e ferramentas gratuitas (`/hyperfokus/ferramentas/cartao-crise`, `bateria-social`, `foco-tdah`) para elevar páginas por sessão e tempo ativo.
2. **Monetização contextual limpa:** escolher `categoryTags` e vocabulário alinhados a `src/modules/hyperfokus/shopeeContext.js` (que prioriza itens reais com maior comissão por relevância semântica), mantendo `/devs` e `/privacy` estritamente livres de afiliados.
3. **Recalibração por `seo_pulses.json`:** a cada ciclo do Administrador-Geral, inspecionar `data/hyperfokus/seo_pulses.json` (alimentado pelo Pulso Diário GSC+GA4) para ajustar `seoTitle` (<= 60 car.) e `metaDescription` (140–155 car.) de artigos em posição 4–20 com CTR baixo.
