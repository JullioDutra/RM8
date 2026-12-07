-- Desempenho da busca de fotos

-- 1) Busca exata em vez de HNSW.
--    Com o filtro por evento + limite de distância o índice HNSW não é usado, e
--    ele ainda limita os resultados (ef_search = 40). Para dezenas de milhares de
--    rostos a varredura exata leva poucos milissegundos e não perde fotos.
drop index if exists public.faces_descriptor_idx;

-- 2) Miniaturas pré-geradas na indexação (servidas pela CDN do Supabase Storage)
alter table public.photos add column if not exists thumb_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('thumbs', 'thumbs', true, 524288, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- 3) A busca passa a devolver o caminho da miniatura
drop function if exists public.match_faces(extensions.vector, text, float, int);

create function public.match_faces(
  query        extensions.vector(128),
  event_slug   text,
  max_distance float default 0.6,
  max_results  int   default 300
)
returns table (drive_file_id text, name text, width int, height int, thumb_path text, distance float)
language sql stable
set search_path = public, extensions
as $$
  select p.drive_file_id, p.name, p.width, p.height, p.thumb_path, m.distance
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
