#!/usr/bin/env bash
# Instala ou ATUALIZA o site do RM8 num servidor Ubuntu, isolado do que já roda nele.
#
#   curl -fsSLo /tmp/rm8-instalar.sh https://raw.githubusercontent.com/JullioDutra/RM8/ccr-ba61d9ec-yny4ra/deploy/instalar.sh
#   sudo bash /tmp/rm8-instalar.sh
#
# O que este script faz (e só isso):
#   - cria o usuário de sistema "rm8" (sem login) e a pasta /opt/rm8
#   - baixa um Node.js próprio para /opt/rm8/node (não mexe no Node do sistema/bot)
#   - baixa o pacote do site já compilado pelo GitHub (não compila no servidor)
#   - cria o serviço systemd "rm8" escutando SÓ em 127.0.0.1:${RM8_PORT}
#     com limite de memória e prioridade menor que o resto do servidor
#   - se a nova versão não subir, volta sozinho para a anterior
# O que ele NÃO faz: não instala pacotes do sistema, não mexe em nginx/firewall,
# não reinicia nem altera nenhum outro serviço.
set -euo pipefail

RM8_DIR=/opt/rm8
RM8_USER=rm8
RM8_PORT="${RM8_PORT:-3100}"
RM8_MEMORY_MAX="${RM8_MEMORY_MAX:-320M}"
PACOTE_URL="${PACOTE_URL:-https://github.com/JullioDutra/RM8/releases/download/latest/rm8.tar.gz}"
NODE_MAJOR=22
KEEP_RELEASES=3

info() { printf '\033[1;34m→\033[0m %s\n' "$*"; }
ok() { printf '\033[1;32m✓\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Rode com sudo."
command -v systemctl >/dev/null || die "systemd não encontrado."
command -v curl >/dev/null || die "curl não encontrado."
command -v tar >/dev/null || die "tar não encontrado."

case "$(uname -m)" in
  x86_64) NODE_ARCH=x64 ;;
  aarch64) NODE_ARCH=arm64 ;;
  *) die "Arquitetura não suportada: $(uname -m)" ;;
esac

# ---------- verificações antes de mexer em qualquer coisa ----------
info "Verificando o servidor"

# Porta: precisa estar livre (ou já ser nossa)
port_in_use() {
  if command -v ss >/dev/null; then ss -ltnH "( sport = :$1 )" | grep -q .
  else (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; fi
}
if port_in_use "$RM8_PORT"; then
  if ! systemctl is-active --quiet rm8 2>/dev/null; then
    command -v ss >/dev/null && ss -ltnpH "( sport = :${RM8_PORT} )" || true
    die "A porta ${RM8_PORT} já está em uso por outro programa. Escolha outra: RM8_PORT=3105 sudo -E bash $0"
  fi
fi

# Memória: o site usa ~100 MB; não instala se o servidor estiver no limite
avail_mb=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
if [ "$avail_mb" -lt 200 ] && [ "${FORCE:-0}" != "1" ]; then
  die "Só ${avail_mb} MB de RAM disponível. Para não prejudicar o bot, parei aqui (FORCE=1 para ignorar)."
fi
ok "Porta ${RM8_PORT} livre, ${avail_mb} MB de RAM disponível"

# ---------- usuário e pastas ----------
if ! id "$RM8_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$RM8_DIR" --no-create-home --shell /usr/sbin/nologin "$RM8_USER"
  ok "Usuário de sistema '$RM8_USER' criado"
fi
install -d -m 755 "$RM8_DIR" "$RM8_DIR/releases" "$RM8_DIR/shared"

# ---------- Node.js próprio (isolado) ----------
if [ ! -x "$RM8_DIR/node/bin/node" ] || [ "$("$RM8_DIR/node/bin/node" -p 'process.versions.node.split(".")[0]')" != "$NODE_MAJOR" ]; then
  info "Baixando Node.js ${NODE_MAJOR} só para o site (em $RM8_DIR/node)"
  tmp=$(mktemp -d)
  base="https://nodejs.org/dist/latest-v${NODE_MAJOR}.x"
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  file=$(grep -o "node-v[0-9.]*-linux-${NODE_ARCH}.tar.xz" "$tmp/SHASUMS256.txt" | head -1)
  [ -n "$file" ] || die "Não achei o Node.js para linux-${NODE_ARCH}"
  curl -fsSL "$base/$file" -o "$tmp/$file"
  (cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c --quiet -) || die "Checksum do Node.js não confere"
  rm -rf "$RM8_DIR/node.new"
  mkdir "$RM8_DIR/node.new"
  tar -xJf "$tmp/$file" -C "$RM8_DIR/node.new" --strip-components=1
  rm -rf "$RM8_DIR/node"
  mv "$RM8_DIR/node.new" "$RM8_DIR/node"
  rm -rf "$tmp"
fi
ok "Node.js $("$RM8_DIR/node/bin/node" -v)"

# ---------- pacote do site ----------
info "Baixando a versão mais recente do site"
release="$RM8_DIR/releases/$(date +%Y%m%d-%H%M%S)"
tmp=$(mktemp -d)
curl -fSL --retry 3 --progress-bar "$PACOTE_URL" -o "$tmp/rm8.tar.gz"
mkdir -p "$release"
tar -xzf "$tmp/rm8.tar.gz" -C "$release"
rm -rf "$tmp"
[ -f "$release/server.js" ] || { rm -rf "$release"; die "Pacote inválido (sem server.js)"; }
chown -R "$RM8_USER:$RM8_USER" "$release"
ok "Versão $(cut -c1-7 "$release/VERSION" 2>/dev/null || echo '?') em $release"

# Contexto para quem usar o Claude Code no servidor (lido ao abrir em /opt/rm8)
[ -f "$release/deploy/CLAUDE.md" ] && install -m 644 "$release/deploy/CLAUDE.md" "$RM8_DIR/CLAUDE.md"

# ---------- configuração (.env) ----------
ENV_FILE="$RM8_DIR/shared/env"
if [ ! -f "$ENV_FILE" ]; then
  cat > "$ENV_FILE" <<'EOF'
# Configuração do site RM8 – preencha e rode o instalador de novo.
GOOGLE_API_KEY=
DRIVE_FOLDER_METAMORFOSE=1iw8E70aMeVEZjKORk3ZQW5yCrtSg5fgZ
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_PASSWORD=
EOF
  ok "Arquivo de configuração criado: $ENV_FILE"
fi
chmod 600 "$ENV_FILE"
chown root:root "$ENV_FILE"

# ---------- serviço systemd ----------
cat > /etc/systemd/system/rm8.service <<EOF
[Unit]
Description=Site RM8 - Jovens Herdeiros de Cristo
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$RM8_USER
Group=$RM8_USER
WorkingDirectory=$RM8_DIR/current
EnvironmentFile=$ENV_FILE
Environment=NODE_ENV=production
Environment=PORT=$RM8_PORT
Environment=HOSTNAME=127.0.0.1
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=$RM8_DIR/node/bin/node --max-old-space-size=192 server.js
Restart=on-failure
RestartSec=5

# Não disputar recursos com o bot
MemoryMax=$RM8_MEMORY_MAX
CPUWeight=50
Nice=5

# Segurança
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ReadWritePaths=$RM8_DIR/releases

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable rm8 >/dev/null 2>&1

# ---------- troca de versão ----------
previous=$(readlink -f "$RM8_DIR/current" 2>/dev/null || true)
ln -sfn "$release" "$RM8_DIR/current"

missing=$(grep -E '^(GOOGLE_API_KEY|SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|ADMIN_PASSWORD)=$' "$ENV_FILE" | cut -d= -f1 | tr '\n' ' ' || true)
if [ -n "$missing" ]; then
  warn "Faltam configurações: $missing"
  warn "Edite com:  sudo nano $ENV_FILE   e depois rode este script de novo."
  warn "O site ainda NÃO foi iniciado."
  exit 0
fi

info "Reiniciando só o serviço rm8"
systemctl restart rm8

healthy=0
for _ in $(seq 1 20); do
  if curl -fsS -o /dev/null "http://127.0.0.1:${RM8_PORT}/api/search"; then healthy=1; break; fi
  sleep 1
done

if [ "$healthy" != 1 ]; then
  warn "A nova versão não respondeu. Últimas linhas do log:"
  journalctl -u rm8 -n 20 --no-pager || true
  if [ -n "$previous" ] && [ -d "$previous" ] && [ "$previous" != "$release" ]; then
    warn "Voltando para a versão anterior"
    ln -sfn "$previous" "$RM8_DIR/current"
    systemctl restart rm8
  fi
  rm -rf "$release"
  die "Instalação não concluída."
fi

# Limpa versões antigas (mantém as últimas $KEEP_RELEASES)
ls -1dt "$RM8_DIR"/releases/*/ 2>/dev/null | tail -n +$((KEEP_RELEASES + 1)) | xargs -r rm -rf

ok "Site rodando em http://127.0.0.1:${RM8_PORT} (uso de memória: $(systemctl show rm8 -p MemoryCurrent --value | awk '{printf "%d MB", $1/1048576}'))"
echo
echo "Próximo passo (só na primeira vez): publicar com HTTPS"
if command -v docker >/dev/null && docker ps --format '{{.Image}}' 2>/dev/null | grep -q '^caddy'; then
  echo "  (o servidor já tem Caddy no Docker – use o caddy.sh)"
  echo "  sudo bash $RM8_DIR/current/deploy/caddy.sh seu-dominio.com.br --simular"
else
  echo "  sudo bash $RM8_DIR/current/deploy/https.sh seu-dominio.com.br"
fi
echo "Comandos úteis:"
echo "  systemctl status rm8        # situação"
echo "  journalctl -u rm8 -f        # logs"
echo "  sudo bash $0                # atualizar para a versão mais recente"
