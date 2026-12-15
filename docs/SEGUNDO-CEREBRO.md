# Segundo cérebro da Pyxie

Índice local da comunidade da Cringelândia, criado em 15/12/2026 a pedido do Leandro:
guardar informações e manias de quem já interagiu com a Pyxie — quem mais fala,
em que canais e horários, o que pergunta, palavras que mais usa, profissão/economia
e participação em eventos — pra ela entender melhor a própria comunidade.

## Desenho (e por quê)

- **SQLite + FTS5 (BM25), um arquivo só**: `data/segundo-cerebro.db`, fora do git
  e dentro do backup diário criptografado. Sem servidor novo, sem custo, busca em
  milissegundos. Vetores/embeddings só se a busca por palavra um dia falhar de verdade
  em paráfrase; pra nome, canal e assunto exato, índice lexical é melhor e auditável.
- **Por índice**: tabela `users` (uma linha por pessoa, com resumo em texto),
  tabela `notes` (notas livres) e índice de texto completo `notes_fts` sobre resumos
  e notas. `export-index` gera `data/segundo-cerebro-indice.md`, a lista legível.
- **Fontes da ingestão**: mensagens públicas recentes dos canais de texto da guild
  (agregadas, sem arquivar conversa), `economy.json`, `achievements.json`,
  `battlePass.json` e participantes do Natal 2026 em `holidayEventsState.json`.

## Regras

- Só dados públicos do servidor. Nada de DM, nada de inferir atributo sensível
  (saúde, idade, orientação, religião, política), nada de dossiê: é memória de
  convivência, não vigilância.
- Quem pedir pra sair, sai: `python3 scripts/segundo-cerebro.py forget <user_id>`.
- Nunca expor o banco nem o índice fora da VPS; resumo de pessoa só pra uso interno
  da Pyxie ao responder, sem recitar ficha pra comunidade.

## Uso

```bash
python3 scripts/segundo-cerebro.py ingest          # atualiza a partir do Discord + data/
python3 scripts/segundo-cerebro.py stats
python3 scripts/segundo-cerebro.py top 15          # quem mais fala
python3 scripts/segundo-cerebro.py user <nome|id>  # ficha de uma pessoa
python3 scripts/segundo-cerebro.py search <termo>  # busca no índice (FTS5)
python3 scripts/segundo-cerebro.py note <user_id> <texto>   # nota manual ("mania")
python3 scripts/segundo-cerebro.py forget <user_id>
python3 scripts/segundo-cerebro.py export-index
```
