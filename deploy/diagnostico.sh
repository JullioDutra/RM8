#!/usr/bin/env bash
# Diagnóstico do servidor – SOMENTE LEITURA, não altera nada.
# Mostra o que já roda (o bot), portas ocupadas, memória e servidor web,
# para instalar o site do RM8 sem atrapalhar o que já existe.
#
#   curl -fsSL https://raw.githubusercontent.com/JullioDutra/RM8/ccr-ba61d9ec-yny4ra/deploy/diagnostico.sh | sudo bash

sec() { printf '\n===== %s =====\n' "$1"; }
has() { command -v "$1" >/dev/null 2>&1; }

sec "Sistema"
. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME"
uname -r
echo "Arquitetura: $(uname -m)"

sec "Memória e disco"
free -m
swapon --show 2>/dev/null || true
df -h / | tail -1

sec "Processos que mais usam memória"
ps -eo pid,user,rss,comm --sort=-rss | head -12 | awk 'NR==1{print; next} {printf "%-7s %-12s %6d MB  %s\n", $1, $2, $3/1024, $4}'

sec "Portas abertas (quem está escutando)"
ss -ltnp 2>/dev/null | awk 'NR==1 || /LISTEN/'

sec "Node.js"
if has node; then echo "node $(node -v) em $(command -v node)"; else echo "node: não instalado no PATH"; fi
ls -d /root/.nvm /home/*/.nvm 2>/dev/null || true

sec "PM2"
if has pm2; then pm2 list 2>/dev/null || true; else echo "pm2: não instalado"; fi

sec "Docker"
if has docker; then docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}\t{{.Status}}' 2>/dev/null || true; else echo "docker: não instalado"; fi

sec "Serviços systemd em execução (fora os do sistema)"
systemctl list-units --type=service --state=running --no-legend 2>/dev/null \
  | awk '{print $1}' \
  | grep -vE '^(systemd-|dbus|ssh|cron|rsyslog|polkit|getty|serial-getty|unattended|networkd|multipathd|udisks|ModemManager|snapd|packagekit|user@|qemu-guest|chrony|fwupd|irqbalance|rsync|thermald|upower|accounts-daemon|atd|lvm2|open-vm|vmtoolsd|apport|cloud|containerd|docker)' || true

sec "Servidor web / HTTPS"
for s in nginx apache2 caddy traefik certbot; do
  if has "$s"; then echo "$s: instalado"; else echo "$s: -"; fi
done
ls -1 /etc/nginx/sites-enabled 2>/dev/null | sed 's/^/nginx site: /' || true
ls -1 /etc/letsencrypt/live 2>/dev/null | grep -v README | sed 's/^/certificado: /' || true

sec "Firewall"
if has ufw; then ufw status 2>/dev/null | head -15; else echo "ufw: -"; fi

sec "Agendamentos (crontab do root)"
crontab -l 2>/dev/null | grep -v '^#' || echo "(vazio)"

sec "IP público"
curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || echo "não foi possível descobrir"
echo
echo
echo "Pronto. Copie tudo acima e mande para o Claude."
