# 🔊 Dynamic Voice Calls (`dynamic-voice`)

Módulo global de salas de voz dinâmicas (**Join-to-Create**):
- Quando um membro entra no canal hub configurado (ex.: `➕ Create Voice`), a Pyxie cria uma sala de voz temporária na mesma categoria, entrega permissões de gerenciamento ao criador e move o membro automaticamente.
- Quando todos os humanos saem da sala temporária, ela é removida automaticamente para manter o servidor limpo.
- Configuração persistida por servidor de forma atômica em `data/dynamicVoiceConfig.json` e exposta via `/api/dashboard/guilds/:guildId/dynamic-voice`.
