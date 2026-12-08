# RM8 na VPS – contexto para o Claude

Esta VPS (Ubuntu, 1,6 GB de RAM, IP 191.252.92.187) roda **outro sistema em produção**:
o bot "Duelo de Craques" (repositório JullioDutra/JDC-Group, em `/opt/duelo-de-craques`).
O site do RM8 (repositório JullioDutra/RM8) foi instalado ao lado dele, isolado.

## Regras – não quebrar o bot

- **Nunca** pare, reinicie, recrie ou reconstrua os containers `duelo-bot` e `duelo-caddy`,
  nem rode `docker compose` em `/opt/duelo-de-craques`.
- **Nunca** faça commit, pull, reset ou checkout em `/opt/duelo-de-craques`.
- O único arquivo do bot que o RM8 altera é `deploy/vps/Caddyfile`, e **só** pelo script
  `deploy/caddy.sh` (bloco marcado "RM8", validado, com backup e `caddy reload`).
- Não instale pacotes do sistema nem mexa em firewall sem perguntar.
- RAM é curta (o bot usa ~370 MB). Não compile o site aqui: o GitHub Actions gera o pacote.
- **Não leia nem mostre** `/opt/rm8/shared/env`: tem chaves secretas. Para conferir o que
  falta, use: `sudo grep -E '^[A-Z_]+=$' /opt/rm8/shared/env | cut -d= -f1`.
  Quem digita as chaves é a pessoa, com `sudo nano /opt/rm8/shared/env`.

## Como o RM8 está montado

| Item | Onde |
|---|---|
| Pasta | `/opt/rm8` (`current` → versão ativa em `releases/`) |
| Node próprio | `/opt/rm8/node` (não usar o Node do sistema) |
| Serviço | systemd `rm8`, usuário `rm8`, `127.0.0.1:3100`, limite 320 MB |
| Configuração | `/opt/rm8/shared/env` (secreta) |
| Logs | `journalctl -u rm8 -n 50` |
| HTTPS | Caddy do bot, bloco RM8 no Caddyfile → `https://rm8.191.252.92.187.sslip.io` |
| Banco | Supabase, projeto `rm8` (dspyhyfvuxdpytlhlbex), região São Paulo – já criado e com as tabelas |
| Fotos | Drive, pasta "VIII METAMORFOSE" (1iw8E70aMeVEZjKORk3ZQW5yCrtSg5fgZ), fotos em HEIC |

Scripts (em `/opt/rm8/current/deploy/`): `instalar.sh` (instala/atualiza, volta sozinho se
falhar), `caddy.sh` (HTTPS; `--simular` e `--remover`), `diagnostico.sh` (só leitura).

## O que falta (em ordem)

1. A pessoa preenche no env: `GOOGLE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`
   (`SUPABASE_URL=https://dspyhyfvuxdpytlhlbex.supabase.co`). Confira com o grep acima.
2. `sudo bash /opt/rm8/current/deploy/instalar.sh` → deve terminar com "Site rodando".
   Teste: `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3100/` → 200.
3. Testar o Drive sem expor a chave:
   `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3100/api/drive/image/1e_LWbyg1vHUluNRIr-vtTq3pvYgBLx5r?w=400` → 200.
4. `sudo bash /opt/rm8/current/deploy/caddy.sh auto --simular`, mostrar a diferença à pessoa,
   e só então `sudo bash /opt/rm8/current/deploy/caddy.sh auto` (pede confirmação "s").
   Depois: `curl -sI https://rm8.191.252.92.187.sslip.io | head -1` e confirmar que o bot
   continua respondendo no domínio dele.
5. A pessoa abre `https://rm8.191.252.92.187.sslip.io/admin` num computador, entra com a
   senha, "Verificar Drive" e "Indexar". Depois testa a selfie em `/fotos/metamorfose?debug=1`.

## Se o `atualizar.sh` do bot falhar no `git pull` por causa do Caddyfile

```bash
sudo bash /opt/rm8/current/deploy/caddy.sh --remover
sh /opt/duelo-de-craques/deploy/vps/atualizar.sh
sudo bash /opt/rm8/current/deploy/caddy.sh rm8.191.252.92.187.sslip.io
```
