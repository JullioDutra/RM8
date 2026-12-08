#!/usr/bin/env bash
# Publica o site RM8 com HTTPS (obrigatório para a câmera funcionar no celular).
#
#   sudo bash /opt/rm8/current/deploy/https.sh rm8.seudominio.com.br [email]
#   sudo bash /opt/rm8/current/deploy/https.sh auto          # sem domínio: usa IP.sslip.io
#
# Usa nginx como porta de entrada e Let's Encrypt (certbot) para o certificado.
# Só ADICIONA um site novo no nginx; não altera os sites que já existem.
# Antes de recarregar o nginx, testa a configuração e desfaz se der erro.
set -euo pipefail

RM8_PORT="${RM8_PORT:-3100}"
SITE=/etc/nginx/sites-available/rm8.conf
LINK=/etc/nginx/sites-enabled/rm8.conf

info() { printf '\033[1;34m→\033[0m %s\n' "$*"; }
ok() { printf '\033[1;32m✓\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
ask() { read -r -p "$1 [s/N] " r </dev/tty; [[ "$r" =~ ^[sSyY]$ ]]; }

[ "$(id -u)" -eq 0 ] || die "Rode com sudo."
DOMAIN="${1:-}"
EMAIL="${2:-}"
[ -n "$DOMAIN" ] || die "Informe o domínio. Ex.: sudo bash $0 rm8.seudominio.com.br  (ou 'auto')"

if [ "$DOMAIN" = "auto" ]; then
  ip=$(curl -fsS --max-time 5 https://api.ipify.org) || die "Não consegui descobrir o IP público."
  DOMAIN="${ip}.sslip.io"
  info "Sem domínio próprio: usando $DOMAIN (aponta automaticamente para $ip)"
fi
[[ "$DOMAIN" =~ ^[a-zA-Z0-9.-]+$ ]] || die "Domínio inválido: $DOMAIN"

systemctl is-active --quiet rm8 || die "O serviço rm8 não está rodando. Rode o instalar.sh primeiro."
curl -fsS -o /dev/null "http://127.0.0.1:${RM8_PORT}/" || die "O site não responde em 127.0.0.1:${RM8_PORT}."

# ---------- quem está nas portas 80/443? ----------
web_owner=$(ss -ltnpH '( sport = :80 or sport = :443 )' 2>/dev/null | grep -o 'users:(("[^"]*' | sed 's/users:(("//' | sort -u | tr '\n' ' ' || true)
if grep -qw caddy <<<"$web_owner"; then
  die "As portas 80/443 são do Caddy. Use: sudo bash $(dirname "$0")/caddy.sh $DOMAIN --simular"
fi
if [ -n "$web_owner" ] && ! grep -qw nginx <<<"$web_owner"; then
  die "As portas 80/443 já são usadas por: $web_owner. Nesse caso a configuração precisa ser feita nesse programa – mande esta mensagem para o Claude."
fi

# ---------- nginx ----------
if ! command -v nginx >/dev/null; then
  warn "O nginx não está instalado. Ele vai receber as visitas (portas 80/443) e repassar para o site."
  ask "Instalar nginx agora (apt install nginx)?" || die "Cancelado."
  apt-get update -qq && apt-get install -y -qq nginx
fi

if grep -rlsE "server_name[^;]*\b${DOMAIN//./\\.}\b" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | grep -v "$LINK" | grep -q .; then
  die "Já existe outro site do nginx usando $DOMAIN. Verifique antes de continuar."
fi

info "Configurando nginx para $DOMAIN"
backup=""
[ -f "$SITE" ] && backup=$(mktemp) && cp "$SITE" "$backup"
cat > "$SITE" <<EOF
# Site RM8 – gerado por deploy/https.sh
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    client_max_body_size 2m;

    # Textos compactados (os modelos .bin já vêm compactados pelo site)
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    location / {
        proxy_pass http://127.0.0.1:$RM8_PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }
}
EOF
ln -sfn "$SITE" "$LINK"

if ! nginx -t 2>/tmp/rm8-nginx-test.log; then
  cat /tmp/rm8-nginx-test.log
  if [ -n "$backup" ]; then cp "$backup" "$SITE"; else rm -f "$LINK" "$SITE"; fi
  die "Configuração do nginx inválida – desfeito, nada foi alterado."
fi
systemctl reload nginx   # reload: não derruba conexões nem outros sites
ok "nginx configurado (http://$DOMAIN)"

# ---------- firewall ----------
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  if ! ufw status | grep -qE '^(80|443|Nginx Full)'; then
    warn "O firewall (ufw) está ativo e as portas 80/443 parecem fechadas."
    if ask "Liberar 80 e 443 (ufw allow 'Nginx Full')?"; then ufw allow 'Nginx Full' >/dev/null; ok "Portas liberadas"; fi
  fi
fi

# ---------- certificado HTTPS ----------
if ! command -v certbot >/dev/null; then
  warn "O certbot (certificado HTTPS grátis da Let's Encrypt) não está instalado."
  ask "Instalar certbot agora (apt install certbot python3-certbot-nginx)?" || die "Sem HTTPS a câmera não funciona no celular. Cancelado."
  apt-get install -y -qq certbot python3-certbot-nginx
fi

info "Emitindo certificado HTTPS para $DOMAIN"
if [ -n "$EMAIL" ]; then mail_opt=(-m "$EMAIL"); else mail_opt=(--register-unsafely-without-email); fi
certbot --nginx -d "$DOMAIN" --redirect --non-interactive --agree-tos "${mail_opt[@]}"

ok "Pronto! Acesse: https://$DOMAIN"
echo "   Fotos do Metamorfose: https://$DOMAIN/fotos/metamorfose"
echo "   Painel de indexação:  https://$DOMAIN/admin"
