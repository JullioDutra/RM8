-- Busca mais precisa (substitui a expansão por média da 0003).
-- Com fotos reais, a média entre selfie e "sementes" de pessoas diferentes caía perto
-- do "rosto médio" e puxava gente que não tinha nada a ver. Agora:
--   * direto: rosto a até max_distance da selfie;
--   * vizinho: rosto um pouco mais longe (até link_max) só entra se for MUITO parecido
--     (até link_distance) com algum rosto-semente (até seed_distance da selfie).
-- A 0003 continua existindo para a versão anterior do site (rollback).
create or replace function public.match_faces_precise(
  query          extensions.vector(128),
  event_slug     text,
  max_distance   float default 0.52,
  seed_distance  float default 0.45,
  link_distance  float default 0.40,
  link_max       float default 0.58,
  max_seeds      int   default 12,
  max_results    int   default 300
)
returns table (drive_file_id text, name text, width int, height int, thumb_path text, distance float, linked boolean)
language sql stable
set search_path = public, extensions
as $$
  with cand as (
    select f.id, f.photo_id, f.descriptor, f.descriptor <-> query as d
    from faces f
    where f.event = event_slug
      and (f.descriptor <-> query) <= greatest(max_distance, link_max)
  ),
  seeds as (
    select id, descriptor from cand where d <= seed_distance order by d limit max_seeds
  ),
  scored as (
    select c.photo_id, c.d,
           c.d > max_distance as linked
    from cand c
    where c.d <= max_distance
       or exists (
         select 1 from seeds s
         where s.id <> c.id and (c.descriptor <-> s.descriptor) <= link_distance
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

revoke execute on function public.match_faces_precise from public, anon, authenticated;
