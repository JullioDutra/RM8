# RM8 · Jovens Herdeiros de Cristo

Site do grupo de jovens RM8 (Paróquia São José Operário).

## Funcionalidades

- **Página inicial** – apresentação do grupo com a identidade visual (azul royal + amarelo).
- **Minhas fotos (`/fotos/metamorfose`)** – o encontrista tira uma selfie e o site mostra só as
  fotos do encontro em que ele aparece, direto do Google Drive.
- **Admin (`/admin`)** – indexa as fotos da pasta do Drive (detecta e salva os rostos).

## Como funciona a busca por rosto

1. **Indexação (admin):** a página `/admin` lista as fotos da pasta do Drive, baixa cada uma
   (miniatura de 1600 px), detecta todos os rostos com `face-api` **no navegador** e salva um
   descritor (128 números) por rosto no Supabase (`pgvector`).
2. **Busca (encontrista):** a selfie é analisada **no celular** da pessoa; só o descritor é
   enviado para `/api/search`, que procura os rostos mais próximos no banco. A selfie não sai do
   aparelho e nada é armazenado.
3. Distância ≤ 0,50 → "fotos com você"; até 0,58 → "talvez seja você"
   (ajuste em `src/lib/descriptor.ts`).

## Configuração

1. **Google Drive**
   - Compartilhe a pasta das fotos como *"Qualquer pessoa com o link – Leitor"*.
   - No Google Cloud Console, ative a **Google Drive API** e crie uma **chave de API**.
2. **Supabase** – crie um projeto e rode `supabase/migrations/0001_fotos.sql` no SQL Editor.
3. Copie `.env.example` para `.env.local` e preencha as variáveis.
4. Rode:
   ```bash
   npm install
   npm run dev
   ```
5. Acesse `/admin`, digite a senha (`ADMIN_PASSWORD`) e clique em **Indexar**.
   Sempre que subirem novas fotos no Drive, rode de novo: só as novas são processadas.

## Deploy

Pensado para a Vercel: importe o repositório e configure as mesmas variáveis de ambiente.

## Novo encontro

Adicione um item em `src/lib/events.ts` (com a variável de ambiente da pasta do Drive). A página
fica em `/fotos/<slug>`.
