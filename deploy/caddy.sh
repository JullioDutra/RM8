#!/usr/bin/env bash
# Publica o site RM8 com HTTPS usando o Caddy que JÁ roda no servidor (container
# Docker do bot). Não instala nada e não mexe nos sites existentes: só acrescenta
# um bloco marcado "RM8" no Caddyfile e recarrega o Caddy sem derrubar conexões.
#
#   sudo bash /opt/rm8/current/deploy/caddy.sh rm8.seudominio.com.br --simular   # só mostra o que faria
#   sudo bash /opt/rm8/current/deploy/caddy.sh rm8.seudominio.com.br             # aplica
#   sudo bash /opt/rm8/current/deploy/caddy.sh auto                              # sem domínio: IP.sslip.io
#   sudo bash /opt/rm8/current/deploy/caddy.sh --remover                         # tira o bloco do RM8
#
# Segurança:
#   - valida a nova configuração com o próprio Caddy ANTES de gravar
#   - guarda um backup do Caddyfile ao lado do original
#   - grava no mesmo arquivo (mesmo inode), sem quebrar o volume do Docker
#   - se o recarregamento falhar, restaura o backup e recarrega de novo
set -euo pipefail

RM8_PORT="${RM8_PORT:-3100}"
BEGIN="# >>> RM8 – gerenciado por deploy/caddy.sh (não editar) >>>"
END="# <<< RM8 <<<"

info() { printf '\033[1;34m→\033[0m %s\n' "$*"; }
ok() { printf '\033[1;32m✓\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
# Conteúdo do Caddyfile sem o bloco do RM8
without_rm8() { awk -v b="$BEGIN" -v e="$END" '$0==b{skip=1} !skip{print} $0==e{skip=0}' "$1"; }

[ "$(id -u)" -eq 0 ] || die "Rode com sudo."
command -v docker >/dev/null || die "Docker não encontrado."

DOMAIN=""; SIMULAR=0; REMOVER=0
for a in "$@"; do
  case "$a" in
    --simular) SIMULAR=1 ;;
    --remover) REMOVER=1 ;;
    -*) die "Opção desconhecida: $a" ;;
    *) DOMAIN="$a" ;;
  esac
done
[ "$REMOVER" = 1 ] || [ -n "$DOMAIN" ] || die "Informe o domínio. Ex.: sudo bash $0 rm8.seudominio.com.br --simular"

# ---------- encontrar o container do Caddy ----------
C="${CADDY_CONTAINER:-$(docker ps --format '{{.Names}} {{.Image}}' | awk '$2 ~ /^caddy(:|$)/ {print $1; exit}')}"
[ -n "$C" ] || die "Nenhum container do Caddy rodando. Informe com CADDY_CONTAINER=nome."
ok "Caddy encontrado: container '$C'"

netmode=$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$C")
if [ "$netmode" = "host" ]; then
  UPSTREAM="127.0.0.1:${RM8_PORT}"
else
  die "O Caddy roda na rede '$netmode' (não 'host') e não enxerga 127.0.0.1 do servidor. Mande esta mensagem para o Claude."
fi

# Caminho do Caddyfile dentro do container (padrão da imagem oficial)
CONF_IN=""
prev=""
while IFS= read -r arg; do
  [ "$prev" = "--config" ] && CONF_IN="$arg"
  prev="$arg"
done < <(docker inspect -f '{{range .Config.Cmd}}{{println .}}{{end}}' "$C")
CONF_IN="${CONF_IN:-/etc/caddy/Caddyfile}"

# ...e no servidor: procura o volume que contém esse arquivo
CONF_HOST=""
while IFS='|' read -r src dst; do
  [ -z "$dst" ] && continue
  if [ "$dst" = "$CONF_IN" ]; then CONF_HOST="$src"; break; fi
  case "$CONF_IN" in "$dst"/*) CONF_HOST="$src/${CONF_IN#"$dst"/}"; break ;; esac
done < <(docker inspect -f '{{range .Mounts}}{{.Source}}|{{.Destination}}{{"\n"}}{{end}}' "$C")
[ -n "$CONF_HOST" ] && [ -f "$CONF_HOST" ] || die "Não achei o Caddyfile no servidor (no container: $CONF_IN)."
ok "Caddyfile: $CONF_HOST  (no container: $CONF_IN)"

# Aviso: se o Caddyfile faz parte do repositório do bot, um deploy do bot pode sobrescrevê-lo
repo=$(git -C "$(dirname "$CONF_HOST")" rev-parse --show-toplevel 2>/dev/null || true)
if [ -n "$repo" ] && git -C "$repo" ls-files --error-unmatch "$CONF_HOST" >/dev/null 2>&1; then
  GIT_TRACKED=1
  warn "Este Caddyfile está versionado no repositório do bot ($repo). Depois de aplicar:"
  warn "  - um 'git reset --hard' no deploy do bot apaga o bloco do RM8 (é só rodar este script de novo);"
  warn "  - um 'git pull' que traga mudança NESSE arquivo pode ser recusado pelo git por causa da"
  warn "    alteração local, e o deploy do bot falharia. Solução definitiva: fazer commit do bloco"
  warn "    do RM8 no repositório do bot."
fi

# ---------- montar a nova configuração ----------
if [ "$DOMAIN" = "auto" ]; then
  ip=$(curl -fsS --max-time 5 https://api.ipify.org) || die "Não consegui descobrir o IP público."
  DOMAIN="rm8.${ip}.sslip.io"
fi
if [ "$REMOVER" = 0 ]; then
  [[ "$DOMAIN" =~ ^[a-zA-Z0-9.-]+$ ]] || die "Domínio inválido: $DOMAIN"
  info "Domínio: $DOMAIN"

  # O domínio precisa apontar para este servidor, senão o certificado não sai
  ip=$(curl -fsS --max-time 5 https://api.ipify.org || true)
  resolved=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1 {print $1}' || true)
  if [ -n "$ip" ] && [ "$resolved" != "$ip" ]; then
    die "$DOMAIN aponta para '${resolved:-nada}', mas este servidor é $ip. Crie no DNS um registro A: $DOMAIN → $ip (e espere propagar)."
  fi
  ok "DNS ok: $DOMAIN → $resolved"

  # Não pode colidir com um site que já existe (fora do bloco do RM8)
  if without_rm8 "$CONF_HOST" | grep -vE '^[[:space:]]*#' | grep -qwF "$DOMAIN"; then
    die "$DOMAIN já aparece na configuração do bot. Escolha outro nome."
  fi

  curl -fsS -o /dev/null "http://${UPSTREAM}/" || warn "O site não responde em $UPSTREAM (rode o instalar.sh). O Caddy vai repassar assim mesmo."
fi

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
# remove bloco antigo do RM8 (se houver) e acrescenta o novo
without_rm8 "$CONF_HOST" > "$tmp"
sed -i -e :a -e '/^\n*$/{$d;N;ba' -e '}' "$tmp"   # tira linhas em branco do fim
if [ "$REMOVER" = 0 ]; then
  cat >> "$tmp" <<EOF

$BEGIN
$DOMAIN {
	encode zstd gzip
	reverse_proxy $UPSTREAM
}
$END
EOF
fi

echo
info "Diferença no Caddyfile:"
diff -u --label "atual" --label "novo" "$CONF_HOST" "$tmp" || true
echo

# ---------- validar com o próprio Caddy, sem gravar ----------
# Testa na mesma pasta (para "import" relativos funcionarem); se for só leitura, em /tmp
test_in="$(dirname "$CONF_IN")/.Caddyfile.rm8-teste"
if ! docker cp "$tmp" "$C:$test_in" >/dev/null 2>&1; then
  test_in="/tmp/.Caddyfile.rm8-teste"
  docker cp "$tmp" "$C:$test_in" >/dev/null || die "Não consegui copiar o arquivo de teste para o container."
fi
if ! docker exec "$C" caddy validate --config "$test_in" --adapter caddyfile >/tmp/rm8-caddy-validate.log 2>&1; then
  docker exec "$C" rm -f "$test_in" || true
  tail -20 /tmp/rm8-caddy-validate.log
  die "O Caddy recusou a nova configuração. Nada foi alterado."
fi
docker exec "$C" rm -f "$test_in" || true
ok "Configuração nova validada pelo Caddy"

if [ "$SIMULAR" = 1 ]; then
  ok "Modo simulação: nada foi gravado. Rode sem --simular para aplicar."
  exit 0
fi

# ---------- aplicar ----------
if [ "${GIT_TRACKED:-0}" = 1 ] && [ "${CONFIRMAR:-0}" != 1 ]; then
  read -r -p "Entendi o aviso sobre o repositório do bot. Aplicar mesmo assim? [s/N] " r </dev/tty
  [[ "$r" =~ ^[sSyY]$ ]] || die "Cancelado. Nada foi alterado."
fi
backup="${CONF_HOST}.bak-rm8-$(date +%Y%m%d-%H%M%S)-$$"
[ -e "$backup" ] && die "Backup já existe: $backup"
cp -p "$CONF_HOST" "$backup"
ok "Backup: $backup"

cat "$tmp" > "$CONF_HOST"   # mesmo arquivo (inode), o volume do Docker continua válido

if ! docker exec "$C" caddy reload --config "$CONF_IN" --adapter caddyfile 2>/tmp/rm8-caddy-reload.log; then
  tail -20 /tmp/rm8-caddy-reload.log
  warn "Recarregamento falhou – restaurando o backup"
  cat "$backup" > "$CONF_HOST"
  docker exec "$C" caddy reload --config "$CONF_IN" --adapter caddyfile || true
  die "Nada mudou no Caddy."
fi
ok "Caddy recarregado (sem reiniciar o container)"

if [ "$REMOVER" = 1 ]; then
  ok "Bloco do RM8 removido."
  exit 0
fi

info "Aguardando o certificado HTTPS (pode levar até 1 minuto)"
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null --max-time 5 "https://$DOMAIN/"; then
    ok "Pronto! https://$DOMAIN"
    echo "   Fotos do Metamorfose: https://$DOMAIN/fotos/metamorfose"
    echo "   Painel de indexação:  https://$DOMAIN/admin"
    exit 0
  fi
  sleep 3
done
warn "O HTTPS ainda não respondeu. Veja os logs: docker logs --tail 50 $C"
