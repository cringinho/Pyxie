# 3. Arquitetura de Subsistemas & Módulos Dinâmicos (`src/services/moduleManager.js`)
A Pyxie utiliza uma arquitetura de **Monólito Modular** com subsistemas isolados gerenciados pelo `moduleManager`:
1. **Módulos Opcionais Nativos do Bot (`src/modules/*`)**:
   - Módulos como Matrimônio (`marriage`) e Eventos Sazonais (`seasonal`) pertencem ao ecossistema global do bot, mas operam desacoplados com ciclo de vida próprio (`onLoad`, `onUnload`, listeners dedicados e crons).
   - Podem ser ligados ou desligados dinamicamente em tempo de execução sem reinicializar o processo e sem interferir nos comandos principais.
2. **Estúdio de Loja (`src/modules/mary-studio/`, extra `lojinha`)**:
   - Nasceu como a lojinha da Mary. O servidor dela foi excluído e a zona `mary` acabou: o módulo vale só nos servidores com o extra `lojinha` ativo (`storeAccess.canUseStore`), cada um com os próprios dados em `data/guilds/<id>/store/`. Não registra comandos de barra.
   - As telas ficam no `/dashboard` (Lojinha, Ferramentas Robux, Aparência da Pyxie e os botões da lojinha no estúdio de mensagens), com login pelo Discord e o acesso de admin de qualquer servidor. A API é `/api/dashboard/guilds/<id>/mary/*`. Os arquivos `data/mary*.json` são o legado da Mary (chamada sem servidor).
   - Permite personalizar o perfil local da Pyxie (`PATCH /guilds/{guildId}/members/@me` para nick, avatar e banner) só no servidor da loja, sem mexer na identidade global.
3. **Monitoramento e Condição dos Subsistemas**:
   - A condição operacional, status de ativação e saúde de cada módulo são monitorados e expostos via `moduleManager.getStatus()`, rota `/api/status`, painel `/admin` e comando `/py-status`.
