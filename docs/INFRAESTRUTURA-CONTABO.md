# ☁️ Infraestrutura de produção: VPS na Contabo

Onde a Pyxie roda desde novembro de 2026. A VM antiga da Oracle foi desativada; o que havia nela está descrito em [INFRAESTRUTURA-ORACLE.md](INFRAESTRUTURA-ORACLE.md), mantido só como histórico.

Os números abaixo foram medidos na própria máquina em 2026-12-08.

## 📌 Resumo da máquina

- **Provedor**: Contabo (VPS)
- **Recursos**: 4 vCPU AMD EPYC (x86_64), 7,8 GB de RAM, disco de 96 GB, swap de 2 GB em `/swapfile`
- **Sistema**: Ubuntu 24.04 LTS
- **IP público**: `173.212.195.160` (o domínio `pyxie.com.br` aponta para ele)
- **Usuário**: `pyxie`
- **Aplicação**: `/home/pyxie/kuromi`
- **Serviços**: PM2 (processo `pyxie`), PostgreSQL 16, Caddy na frente com HTTPS
- **Folga em uso normal**: carga perto de zero, cerca de 1,1 GB de RAM usada e 9% do disco

A máquina é x86. Ao trazer algo da VM antiga (ARM), reinstale `node_modules` em vez de copiar.

## 🔑 Acesso por SSH

```sshconfig
Host pyxie-vps pyxie-contabo
    HostName 173.212.195.160
    User pyxie
    IdentityFile ~/.ssh/kuromi_access
    IdentitiesOnly yes
```

```powershell
ssh pyxie-vps
```

Os atalhos antigos `oracle`, `kuromi` e `pyxie-oracle` apontam para o IP da VM desativada e dão timeout.

## 🧩 Processos

O PM2 sobe `server.js` (o site), e ele sobe `index.js` (o bot) como processo filho. São dois processos sem memória em comum: o que um grava em `data/` o outro só enxerga lendo o arquivo.

- O log do PM2 não mostra a saída do bot. Para saber se o bot está de pé: `curl -s http://127.0.0.1:3000/api/status`.
- Limites em `ecosystem.config.js`: reinício acima de 1 GB e heap do Node em 768 MB.

## ⏱️ Tarefas agendadas (cron do usuário `pyxie`)

| Quando | O que roda |
| :--- | :--- |
| a cada 3 minutos | `scripts/auto_deploy.sh`: publica a `main` quando há commit novo |
| a cada 15 minutos | `scripts/hyperfokus_auto_publisher.js` |
| todo dia às 06:15 | `/home/pyxie/backup/backup.sh` |

Não há timer do systemd para o deploy nesta máquina: é o cron acima. O histórico fica em `~/kuromi/logs/autodeploy.log`.

**Backup diário:** `data/`, o banco, `.env` e `prefix.json` viram um arquivo criptografado (`age`) que o `rclone` manda para `gdrive:pyxie-backups` (30 dias no Drive, 7 na VPS). O resultado de cada dia fica em `/home/pyxie/backup/backup.log`, e uma falha manda DM ao dono. Como o bot grava em `data/` o tempo todo, o `tar` avisa "file changed as we read it" e sai com código 1. O script trata o 1 como aviso e só o 2 ou mais como falha. Antes desse ajuste, os backups de 09 e 10/12/2026 não foram feitos.

**Fora de uso:** o conector do Muse com a VPS (o hub em `hub.pyxie.com.br`, serviço `muse-hub`, banco `musehub`, usuário `muse`) foi removido em 2026-12-11. O arquivo final ficou em `/root/arquivo-muse-hub-20261211`. **Continua valendo:** a entrada do Muse nos Achadinhos, o webhook `/api/achadinhos/webhook` protegido por `ACHADINHOS_WEBHOOK_SECRET` no `.env`.

## 🔒 Regras que não mudam

- Nunca copie `data/` nem `.env` do computador para a VPS.
- Um `git push` na `main` vira deploy em até 3 minutos. Só envie com o ok do dono.
- Segredos ficam só em `/home/pyxie/kuromi/.env`, nunca na documentação.

## ❓ Ainda não levantado neste documento

Regras de firewall, o conteúdo do `Caddyfile` e o plano contratado (banda, snapshots, backup automático) não foram conferidos linha a linha. Confira na máquina e no painel da Contabo antes de depender deles.
