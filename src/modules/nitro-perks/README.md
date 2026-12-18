# 🌠 Vantagens Nitro

Exclusivo da Cringelândia. Quem dá boost ganha um cargo personalizado, sem trabalho manual da staff.

## Como funciona para o membro
- `/py-nitro cargo` — criar/editar o cargo (nome, cor em hex, ícone emoji ou imagem quadrada até 256KB) ou remover (o próprio, ou sair do cargo de um amigo).
- `/py-nitro convidar @amigo` — no canal de comandos; o amigo clica em Aceitar/Recusar. Convite vale 24h.
- `/py-nitro remover-amigo @amigo` — o dono libera a vaga.
- Até **3 amigos** por cargo; **1 cargo Nitro por pessoa** (próprio OU compartilhado).
- O cargo fica **acima das cores**, abaixo do cargo de booster, e libera Embed Links (GIF), Attach Files (imagem) e Send Voice Messages nos canais configurados, via overwrite.
- Boost caiu → cargo apagado automaticamente (sai do dono e dos amigos).
- Boost novo → DM de tutorial. Aviso na DM 3 dias antes do aniversário mensal do boost (o Discord não expõe a data de expiração), uma vez por ciclo.
- Ícone de cargo só aparece com o servidor no nível 2 de boost; antes disso fica guardado.

## Dashboard
Painel → Cringelândia → **Vantagens Nitro**: liga/desliga, canais liberados, canal de comandos, lista de cargos (dono/amigos), limpar órfãos e textos das DMs editáveis.

## Dados
`data/cringelandia/nitroPerks.json` (config, cargos, convites, boosts, log). A página `/cringelandia` lê o mesmo arquivo via `/api/cringelandia/nitro-apoiadores` para o letreiro sutil de apoiadores.
