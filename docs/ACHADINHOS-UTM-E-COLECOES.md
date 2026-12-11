# Achadinhos: coleções, bloco contextual, UTM e GA4

## Coleções temáticas

| Coleção | PT | EN | `categoria` no GA4 |
| --- | --- | --- | --- |
| Alívio Sensorial | `/achadinhos/colecao/alivio-sensorial` | `/en/achadinhos/collections/sensory-relief` | `sensorial` |
| Foco, Rotina e Stimming | `/achadinhos/colecao/foco-rotina-stimming` | `/en/achadinhos/collections/focus-routine-stimming` | `foco_tdah` |
| Tarot e Bem-estar | `/achadinhos/colecao/tarot-bem-estar` | `/en/achadinhos/collections/tarot-wellbeing` | `tarot` |

- Fonte: os posts reais do portal (`data/achadinhos/achadinhos.db`, alimentado pelo webhook do Muse). Nenhum produto é inventado.
- Um post entra de dois jeitos (`src/achadinhos/collections.js`):
  1. **Curadoria** (`CURATED`): slug do post → coleção, sub-tema e micro-review escrita em PT e EN.
  2. **Palavra-chave**: produto novo que casa com as palavras da coleção. A micro-review sai do próprio post (`whoShouldBuy`, `verdict`, primeiro item de `cons`) e só existe em PT. A página EN mostra essa review com o aviso "Review in Portuguese".
- A micro-review tem sempre 3 linhas: **Para quem ajuda**, **Por que entrou na curadoria** e **Ponto de atenção**.
- Uma coleção sem item real fica com `noindex, follow` e fora do `sitemap-achadinhos.xml`. Ela entra sozinha quando chega o primeiro item.
- Luz (abajur, fio de fada, vela) entra só pela curadoria: "branco quente" também casaria com pisca-pisca de Natal.

## Bloco `AchadinhosContextuais` (`src/achadinhos/contextual.js`)

| Página | Coleção / sub-tema | `origem_pagina` |
| --- | --- | --- |
| `/hyperfokus/glossario/hipersensibilidade-auditiva` | Alívio Sensorial | `glossario` |
| `/hyperfokus/glossario/stimming` e `/meltdown` | Foco, Rotina e Stimming / `fidgets` | `glossario` |
| `/hyperfokus/ferramentas` e `/ferramentas/foco-tdah` | Foco, Rotina e Stimming / `foco` | `ferramentas` |
| Cartas de Tarot em PT, abaixo do Conselho | Tarot e Bem-estar / `baralhos` | `carta` |

- O bloco mostra de 2 a 3 itens. Com menos de 2 itens reais, ele não aparece.
- A blacklist é fixa: `/devs*`, privacidade, termos, transparência, parcerias e outras páginas institucionais, além de artigo sensível (`mascaramento-adolescencia-genero-identidade`, crise, luto, abuso...).
- Todo link de saída é `/go/achado/:id` com `rel="sponsored nofollow noopener"`, perto do aviso de afiliado.

## Evento GA4 `click_achadinho_shopee`

`public/js/achadinhos-track.js` escuta os cliques em `a[data-achadinho]` e envia:

| Parâmetro | Origem |
| --- | --- |
| `item_name` | `data-item-name` (nome do produto) |
| `categoria` | `data-categoria` (`sensorial`, `foco_tdah`, `tarot` ou a categoria do portal) |
| `origem_pagina` | `data-origem` (`vitrine`, `review`, `glossario`, `ferramentas`, `carta`) |

O evento respeita o Consent Mode: sem consentimento, o GA4 só recebe o ping sem cookie. Para virar dimensão nos relatórios, registre `categoria` e `origem_pagina` como dimensões personalizadas (escopo de evento) no GA4.

## UTM para os links das redes

Formato: `https://pyxie.com.br/<página>?utm_source=<rede>&utm_medium=social&utm_campaign=achadinhos_<colecao>`

| Rede | `utm_source` |
| --- | --- |
| TikTok | `tiktok` |
| Instagram | `instagram` |
| Kwai | `kwai` |
| YouTube Shorts | `youtube_shorts` |
| Pinterest (feed RSS) | `pinterest_rss` |

`utm_campaign` segue a coleção: `achadinhos_sensorial`, `achadinhos_foco`, `achadinhos_tarot`. Para um produto avulso, use `achadinhos_<slug-curto>`.

Exemplos:

- `https://pyxie.com.br/achadinhos/colecao/alivio-sensorial?utm_source=tiktok&utm_medium=social&utm_campaign=achadinhos_sensorial`
- `https://pyxie.com.br/achadinhos/colecao/foco-rotina-stimming?utm_source=instagram&utm_medium=social&utm_campaign=achadinhos_foco`
- `https://pyxie.com.br/achadinhos/colecao/tarot-bem-estar?utm_source=youtube_shorts&utm_medium=social&utm_campaign=achadinhos_tarot`

Aponte a rede sempre para a página da Pyxie (coleção ou review), nunca direto para a Shopee: assim o clique de saída fica com `rel` correto e conta no evento GA4.

## Sentinela de link quebrado ou esgotado

`src/achadinhos/linkSentinel.js` roda a cada 6 h. Os 20 itens mais clicados entram em toda varredura (`SENTINEL_TOP_CLICKED` em `database.js`), e o resto segue em rodízio pelo mais antigo sem conferência. 403, 429, 5xx e timeout não derrubam nada. Duas falhas seguidas (404/410 ou "produto não existe") tiram o post da vitrine, das coleções e do bloco contextual.
