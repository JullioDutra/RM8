# RM8 · Jovens Herdeiros de Cristo

Site do grupo de jovens RM8 (Paróquia São José Operário).

## Funcionalidades

- **Página inicial** – apresentação do grupo com a identidade visual (azul royal + amarelo).
- **Minhas fotos (`/fotos/metamorfose`)** – o encontrista tira uma selfie e o site mostra só as
  fotos do encontro em que ele aparece, direto do Google Drive.
- **Admin (`/admin`)** – o núcleo edita encontros, fotos da página inicial/galeria e a logo, e
  indexa as fotos da pasta do Drive (detecta e salva os rostos).

## Páginas

- `/` – início: próximo encontro, atalhos, galeria e "quem somos"
- `/encontros` – próximos encontros e os que já aconteceram
- `/galeria` – fotos fixas do grupo
- `/fotos/metamorfose` – busca de fotos por selfie
- `/admin` – encontros, fotos, logo e indexação (senha `ADMIN_PASSWORD`)

O conteúdo é editado no `/admin` e fica no Supabase (tabelas `meetings`, `site_photos`,
`site_settings`; imagens no bucket `site`). `src/content/site.ts` só tem o conteúdo padrão,
usado se o banco não responder.

## Como funciona a busca por rosto

1. **Indexação (admin):** a página `/admin` lista as fotos da pasta do Drive, baixa cada uma
   (miniatura de 1600 px), detecta todos os rostos com `face-api` **no navegador** e salva um
   descritor (128 números) por rosto no Supabase (`pgvector`).
2. **Busca (encontrista):** a selfie é analisada **no celular** da pessoa; só o descritor é
   enviado para `/api/search`, que procura os rostos mais próximos no banco. A selfie não sai do
   aparelho e nada é armazenado.
3. O vetor do rosto vem do **ArcFace** (InsightFace MobileFaceNet, 512-d, `src/lib/arcface.ts`,
   pesos em `models/arcface`); o face-api só detecta e alinha o rosto.
4. Busca (`match_faces_arc`, similaridade de cosseno): ≥ 0,40 → "fotos com você"; ≥ 0,30 →
   "talvez seja você"; um rosto um pouco abaixo só entra se for quase idêntico a um rosto bem
   parecido com a selfie. Ajuste com `MATCH_SURE` / `MATCH_MAYBE` / `MATCH_SEED` / `MATCH_LINK`
   no env, sem recompilar.

### Desempenho

- Selfie usa o detector leve (TinyFaceDetector, 0,2 MB); a indexação usa o SSD (mais preciso
  para fotos de grupo). Os descritores são compatíveis.
- Modelos servidos já compactados com gzip (selfie: 7,0 MB → 4,5 MB) e com cache de 30 dias;
  a página inicial já pré-carrega em segundo plano.
- A GPU é "aquecida" assim que a página abre; a câmera analisa ao vivo e captura sozinha.
- Miniaturas geradas na indexação ficam no Supabase Storage (CDN).
- Adicione `?debug=1` em `/fotos/metamorfose` para ver o tempo de cada etapa no celular.
- Use o Supabase na região **São Paulo (sa-east-1)**; as funções da Vercel rodam em `gru1`.

## Configuração

1. **Google Drive**
   - Compartilhe a pasta das fotos como *"Qualquer pessoa com o link – Leitor"*.
   - No Google Cloud Console, ative a **Google Drive API** e crie uma **chave de API**.
2. **Supabase** – crie um projeto (região São Paulo) e rode os arquivos de
   `supabase/migrations/` em ordem no SQL Editor.
3. Copie `.env.example` para `.env.local` e preencha as variáveis.
4. Rode:
   ```bash
   npm install
   npm run dev
   ```
5. Acesse `/admin`, digite a senha (`ADMIN_PASSWORD`) e clique em **Indexar**.
   Sempre que subirem novas fotos no Drive, rode de novo: só as novas são processadas.

## Deploy (VPS)

O site roda numa VPS junto com outros serviços, **isolado** deles:

- O **GitHub Actions** compila a cada push e publica `rm8.tar.gz` na release `latest`
  (o build usa ~800 MB de RAM; o servidor só baixa o pacote pronto).
- No servidor o site usa ~100 MB, roda como usuário `rm8`, com Node próprio em
  `/opt/rm8/node`, serviço systemd `rm8` limitado a 320 MB e só em `127.0.0.1:3100`.

```bash
# 1) diagnóstico (só leitura)
curl -fsSL https://raw.githubusercontent.com/JullioDutra/RM8/ccr-ba61d9ec-yny4ra/deploy/diagnostico.sh | sudo bash
# 2) instalar / atualizar (volta sozinho se a nova versão falhar)
curl -fsSLo /tmp/rm8-instalar.sh https://raw.githubusercontent.com/JullioDutra/RM8/ccr-ba61d9ec-yny4ra/deploy/instalar.sh
sudo bash /tmp/rm8-instalar.sh
sudo nano /opt/rm8/shared/env        # preencher chaves e rodar o passo 2 de novo
# 3) HTTPS (obrigatório para a câmera): domínio próprio ou "auto" (IP.sslip.io)
#    servidor com Caddy no Docker (caso atual): acrescenta um bloco no Caddyfile do bot
sudo bash /opt/rm8/current/deploy/caddy.sh rm8.seudominio.com.br --simular   # mostra e valida
sudo bash /opt/rm8/current/deploy/caddy.sh rm8.seudominio.com.br             # aplica
#    servidor sem servidor web: nginx + certbot
sudo bash /opt/rm8/current/deploy/https.sh rm8.seudominio.com.br
```

### Convivência com o bot (duelo-de-craques)

O RM8 usa o Caddy do bot: `caddy.sh` acrescenta um bloco marcado "RM8" em
`/opt/duelo-de-craques/deploy/vps/Caddyfile`, que é versionado no repositório do bot.
Se um dia o `atualizar.sh` do bot falhar no `git pull` reclamando de alterações locais
no Caddyfile:

```bash
sudo bash /opt/rm8/current/deploy/caddy.sh --remover      # tira o bloco do RM8
sh /opt/duelo-de-craques/deploy/vps/atualizar.sh          # atualiza o bot normalmente
sudo bash /opt/rm8/current/deploy/caddy.sh rm8.191.252.92.187.sslip.io   # recoloca o RM8
```

Solução definitiva (quando for conveniente): `import sites/*.caddy` no Caddyfile do bot +
volume `./sites:/etc/caddy/sites:ro` no compose, e o RM8 vira um arquivo fora do git.

## Novo encontro

Adicione um item em `src/lib/events.ts` (com a variável de ambiente da pasta do Drive). A página
fica em `/fotos/<slug>`.
