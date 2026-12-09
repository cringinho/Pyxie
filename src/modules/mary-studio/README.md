# Estúdio de Loja (`mary-studio`)

Nasceu como a lojinha de Robux da Mary. O servidor dela foi excluído: a zona `mary` e o passe próprio da Mary saíram do código. Hoje o módulo vale só nos servidores com o extra `lojinha` ativo (`storeAccess.canUseStore`), operado pelos admins de cada servidor no painel. No Discord, a equipe da loja é quem tem Gerenciar Mensagens ou Gerenciar Servidor, mais o dono da Pyxie (`securityGuard.isStoreStaff`).

## Onde fica cada coisa

- **Telas no `/dashboard`** (login com Discord; só aparecem com o extra `lojinha`, conferido ao vivo pelo bot):
  - **Lojinha** (`#/guild/<id>/maryStore`): status, estoque, preço do 1k, PIX, tickets de compra, canal das avaliações, cargo de cliente, filtro de convites, respostas rápidas, variáveis e modelos prontos.
  - **Ferramentas Robux** (`#/guild/<id>/maryTools`): calculadora dos 30%, conferir gamepass, conferir nick do Roblox, recibo de entrega (com botão de avaliação) e sorteios.
  - **Aparência da Pyxie** (`#/guild/<id>/maryProfile`): apelido, foto, banner e bio da Pyxie só nesse servidor (`PATCH /guilds/{id}/members/@me`), com envio de imagem.
  - **Mensagens** (estúdio geral, `src/services/messageStudio.js`): nos servidores com a lojinha os botões ganham a ação **Ação da lojinha** (calculadora, conferir nick, ticket, avaliação → `customId` `mary_btn:<tipo>:<botão>`), e os textos aceitam `{estoque}`, `{preco_1k}`, `{status_loja}`, `{total_avaliacoes}`, `{nota_media}`, `{pix_key}`, `{pix_name}`, `{bio}` e `{loja}` (nome salvo no painel; sem nome, "Lojinha"/"Shop"). Sem o extra a API recusa essa ação (`addon_required`).
- **API**: `/api/dashboard/guilds/:guildId/mary/*` em `src/routes/dashboardRoutes.js` (sempre `requireSession, requireGuild` e o extra `lojinha`); regras em `maryDashboard.js`.
- **Discord**:
  - Sem comandos de barra. `/py-mary`, `/py-gamepass` e o menu **✏️ Editar na Pyxie** eram registrados só no servidor da Mary e saíram com ele.
  - Vitrine (menu de produtos e compra) e handlers dos botões `mary_btn:*` (calculadora, conferir nick, ticket, avaliação), tickets com macros, avaliações, sorteios e filtro de convites. Só respondem nos servidores com o extra.
- **Textos**: tudo que o bot escreve (ticket, avaliação, sorteio, calculadora, conferir nick, recibo, aviso de convite) sai das chaves `lojinha.*` de `src/utils/i18n.js` via `utils/storeText.js`, no idioma do servidor (o que só a pessoa vê segue o idioma dela) e assinado com o nome da loja. Os modelos prontos (`utils/templatesCatalog.js`) têm versão PT e EN e usam `{loja}`.
- **Dados**: tickets, avaliações e sorteios ficam em `data/guilds/<id>/store/data.json`; a varredura dos sorteios passa por todos os servidores com loja (`listStoreGuildIds`).
- **Imagens**: `data/uploads/store/<servidor>/`, servidas em `/api/store/media/<servidor>/<arquivo>`; o legado da Mary segue em `data/uploads/mary/` e `/api/mary/media/<arquivo>`. Upload pelo painel até 8 MB, só PNG, JPG, GIF ou WebP de verdade.
- **Endereços antigos**: `/mary` e `/mary/auth/magic` redirecionam para o `/dashboard`. Não há mais app web próprio, link mágico nem `MARY_STUDIO_SECRET`.

## Dados (`data/`, escrita atômica)

- `guilds/<id>/store/config.json` e `data.json`: configuração e tickets/avaliações de cada servidor com o extra.

Legado da Mary (só leitura na prática; chamada sem servidor):

- `maryStudioConfig.json`: configuração da lojinha, perfil local, macros e `migratedToDashboard` (registros do estúdio antigo já levados ao painel).
- `maryStoreData.json`: tickets, avaliações, cupons, sorteios.
- `marySavedMessages.json`: mensagens do estúdio antigo. Não é apagado. Já foi levado ao estúdio do painel do servidor da Mary (a migração rodava na subida do bot e saiu junto com o servidor). Cada registro virou uma mensagem do estúdio do painel (`data/guilds/<id>/messages.json`, id `mary-<registro>`) ligada à mensagem já postada, para editar e atualizar de lá. Os cards explicativos viram abas privadas; enquanto a mensagem não é atualizada pelo painel, os botões antigos continuam respondendo pelo arquivo antigo.
- `marySecurity.json` (sessões do app antigo): não é mais lido.

## Ciclo de vida

`onLoad` registra os listeners por `ctx.registerListener`, o verificador de sorteios e o alerta de estoque baixo por `ctx.registerInterval` (só no processo do bot). `onUnload` solta o cliente.
