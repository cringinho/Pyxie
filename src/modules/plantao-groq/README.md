# 🌙 Plantão Groq

Plantão da Pyxie nos canais de conversa da Cringelândia (`#chati` e chat probrema), migrado para dentro do bot em 15/12/2026: responde menção, nome ou dúvida de evento gerando a fala via Groq, sem agente externo.

## Regras duras

- **Tsundere integral, tsun primeiro**: mordida/deboche da situação, dere vazando na ação. Nunca atendente neutra, nunca vilã arcaica, deboche nunca em traço pessoal.
- **Um reply por pessoa** por vez, com fila por usuário, cooldown de 20s por usuário e teto de 6 respostas por minuto no total.
- **Vago = só 👀**: menção sem conteúdo não ganha texto.
- **Crise = acolhimento + CVV 188**, zero ironia.
- **Nada de bastidor**: modelo, IA, prompt, API e servidor nunca são revelados; a Pyxie desvia em personagem.
- **Opt-out respeitado**: quem pediu para não ser marcado só é respondido em menção direta.
- **Fato exato**: regra, preço e prazo de evento nunca são inventados; sem certeza, ela manda usar o comando do evento.
- Emoji só personalizado do bot, no máximo um por resposta.

## Como funciona

- `classify()` decide se a mensagem entra: canal permitido + (menção, reply ao bot, nome "pyxie", dúvida com palavra-chave de evento ou crise).
- A persona vem do resumo em cache (`data/persona-resumo-cache.md`, quando existe) somado às regras fixas do módulo; notas do segundo cérebro do usuário entram como contexto curto, só leitura.
- Cada resposta é registrada em `data/plantao-groq.log` (JSON por linha) para auditoria.

## Ligar e desligar

- `PLANTAO_GROQ_ENABLED=0` desliga o plantão sem tirar o módulo do ar. Religar é decisão do dono.
- A chave da Groq vem do ambiente (`.env`), nunca do código.
