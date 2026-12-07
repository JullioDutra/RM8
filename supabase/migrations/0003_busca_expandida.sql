-- Busca com "expansão": os rostos que batem com muita confiança com a selfie
-- (outros ângulos, outra luz) entram na média e a busca é refeita. Assim aparecem
-- fotos em que a pessoa está de lado ou com expressão diferente da selfie.
create or replace function public.match_faces_expanded(
  query          extensions.vector(128),
  event_slug     text,
  max_distance   float default 0.62,
  seed_distance  float default 0.45,
  max_seeds      int   default 12,
  max_results    int   default 300
)
returns table (drive_file_id text, name text, width int, height int, thumb_path text, distance float)
language sql stable
set search_path = public, extensions
as $$
  with seeds as (
    select f.descriptor
    from faces f
    where f.event = event_slug
      and (f.descriptor <-> query) <= seed_distance
    order by f.descriptor <-> query
    limit max_seeds
  ),
  centroid as (
    -- média entre a selfie (peso 1) e os rostos-semente
    select (select avg(v) from (select query as v union all select descriptor from seeds) s) as c
  ),
  scored as (
    select f.photo_id,
           least(f.descriptor <-> query, f.descriptor <-> (select c from centroid)) as d
    from faces f
    where f.event = event_slug
  )
  select p.drive_file_id, p.name, p.width, p.height, p.thumb_path, m.distance
  from (
    select photo_id, min(d) as distance
    from scored
    where d <= max_distance
    group by photo_id
  ) m
  join photos p on p.id = m.photo_id
  order by m.distance
  limit max_results;
$$;

revoke execute on function public.match_faces_expanded from public, anon, authenticated;
