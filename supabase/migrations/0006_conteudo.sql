-- Conteúdo editável pelo /admin: encontros, fotos da página inicial/galeria e logo.
create table if not exists public.meetings (
  id           uuid primary key default gen_random_uuid(),
  starts_at    timestamptz not null,
  theme        text not null,
  description  text,
  place        text,
  href         text,
  photos       text,
  created_at   timestamptz not null default now()
);
create index if not exists meetings_starts_idx on public.meetings (starts_at);

create table if not exists public.site_photos (
  id          uuid primary key default gen_random_uuid(),
  path        text not null,           -- arquivo no bucket "site"
  alt         text not null default '',
  width       int,
  height      int,
  position    int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.site_settings (
  key    text primary key,
  value  text
);

-- Sem políticas: só o servidor (service_role) lê e escreve.
alter table public.meetings      enable row level security;
alter table public.site_photos   enable row level security;
alter table public.site_settings enable row level security;

-- Imagens do site (fotos e logo): leitura pública pela CDN, escrita só pelo servidor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Encontros que estavam fixos no código
insert into public.meetings (starts_at, theme, description, place, photos)
select * from (values
  ('2026-12-12T17:00:00-03:00'::timestamptz, 'Tema a definir', 'Encontro semanal do RM8 – venha e traga um amigo!', 'Salão da Paróquia São José Operário', null),
  ('2026-12-05T08:00:00-03:00'::timestamptz, 'Metamorfose', 'Nosso encontro de jovens. As fotos já estão disponíveis!', null, '/fotos/metamorfose'),
  ('2025-11-08T17:00:00-03:00'::timestamptz, 'Caridade – o próximo é Cristo', null, 'Salão da Paróquia São José Operário', null)
) v
where not exists (select 1 from public.meetings);
