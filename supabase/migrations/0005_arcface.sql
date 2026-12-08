-- Reconhecimento facial com ArcFace (512 dimensões, similaridade de cosseno).
-- O descritor antigo (128, face-api) continua na tabela para a versão anterior do site;
-- fotos reindexadas com o modelo novo ficam com photos.model = 'arcface'.
alter table public.faces add column if not exists embedding extensions.vector(512);
alter table public.faces alter column descriptor drop not null;
alter table public.photos add column if not exists model text;

-- Mesma lógica da 0004, agora com distância de cosseno (<=>, = 1 - similaridade):
--   * direto: rosto a até max_distance da selfie;
--   * vizinho: rosto até link_max só entra se for muito parecido (até link_distance)
--     com um rosto-semente (até seed_distance da selfie).
create or replace function public.match_faces_arc(
  query          extensions.vector(512),
  event_slug     text,
  max_distance   float default 0.70,
  seed_distance  float default 0.55,
  link_distance  float default 0.50,
  link_max       float default 0.78,
  max_seeds      int   default 12,
  max_results    int   default 300
)
returns table (drive_file_id text, name text, width int, height int, thumb_path text, distance float, linked boolean)
language sql stable
set search_path = public, extensions
as $$
  with cand as (
    select f.id, f.photo_id, f.embedding, f.embedding <=> query as d
    from faces f
    where f.event = event_slug
      and f.embedding is not null
      and (f.embedding <=> query) <= greatest(max_distance, link_max)
  ),
  seeds as (
    select id, embedding from cand where d <= seed_distance order by d limit max_seeds
  ),
  scored as (
    select c.photo_id, c.d, c.d > max_distance as linked
    from cand c
    where c.d <= max_distance
       or exists (
         select 1 from seeds s
         where s.id <> c.id and (c.embedding <=> s.embedding) <= link_distance
       )
  )
  select p.drive_file_id, p.name, p.width, p.height, p.thumb_path, m.distance, m.linked
  from (
    select distinct on (photo_id) photo_id, d as distance, linked
    from scored
    order by photo_id, d
  ) m
  join photos p on p.id = m.photo_id
  order by m.distance
  limit max_results;
$$;

revoke execute on function public.match_faces_arc from public, anon, authenticated;
