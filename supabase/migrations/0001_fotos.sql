-- Busca de fotos por reconhecimento facial
create extension if not exists vector with schema extensions;

create table public.photos (
  id             uuid primary key default gen_random_uuid(),
  event          text not null,
  drive_file_id  text not null unique,
  name           text not null,
  width          int,
  height         int,
  face_count     int not null default 0,
  indexed_at     timestamptz not null default now()
);
create index photos_event_idx on public.photos (event);

create table public.faces (
  id          bigint generated always as identity primary key,
  photo_id    uuid not null references public.photos (id) on delete cascade,
  event       text not null,
  descriptor  extensions.vector(128) not null,
  box         jsonb
);
create index faces_photo_idx on public.faces (photo_id);
create index faces_event_idx on public.faces (event);
create index faces_descriptor_idx on public.faces
  using hnsw (descriptor extensions.vector_l2_ops);

-- Sem políticas: só o servidor (service_role) lê e escreve.
alter table public.photos enable row level security;
alter table public.faces  enable row level security;

-- Retorna as fotos de um evento que têm um rosto parecido com o da selfie,
-- uma linha por foto, com a menor distância encontrada.
create or replace function public.match_faces(
  query      extensions.vector(128),
  event_slug text,
  max_distance float default 0.6,
  max_results  int   default 300
)
returns table (drive_file_id text, name text, width int, height int, distance float)
language sql stable
set search_path = public, extensions
as $$
  select p.drive_file_id, p.name, p.width, p.height, m.distance
  from (
    select f.photo_id, min(f.descriptor <-> query) as distance
    from faces f
    where f.event = event_slug
      and (f.descriptor <-> query) <= max_distance
    group by f.photo_id
  ) m
  join photos p on p.id = m.photo_id
  order by m.distance
  limit max_results;
$$;

revoke execute on function public.match_faces from public, anon, authenticated;
