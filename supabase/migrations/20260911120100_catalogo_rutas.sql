-- LLEGO · catálogo inicial de líneas, rutas y sentidos
--
-- Mismos IDs que llego-telemetry-sync/data/routes.json, exportado a su vez del
-- SQLite de script/. Es un upsert: volver a aplicarlo actualiza nombres y orden
-- sin tocar favoritos ni paraderos. Las rutas que desaparezcan del origen se
-- marcan is_active = false en lugar de borrarse, para no perder los favoritos
-- que apunten a ellas.

insert into public.lines (id, name, color, sort_order) values
  ('amarilla', 'Línea Amarilla', '#E0A800', 1),
  ('roja', 'Línea Roja', '#D92D20', 2),
  ('azul', 'Línea Azul', '#2563EB', 3),
  ('morada', 'Línea Morada', '#7C3AED', 4)
on conflict (id) do update set
  name = excluded.name,
  color = excluded.color,
  sort_order = excluded.sort_order,
  updated_at = now();

insert into public.routes (id, name, full_name, line_id, sort_order) values
  ('107', 'Ruta 107', 'Ruta 107 - Ruta Línea Amarilla', 'amarilla', 1),
  ('101', 'Ruta 101', 'Ruta 101 - Ruta Línea Amarilla', 'amarilla', 2),
  ('201', 'Ruta 201', 'Ruta 201 - Linea Roja', 'roja', 3),
  ('204', 'Ruta 204', 'Ruta 204 - Linea Roja', 'roja', 4),
  ('206', 'Ruta 206', 'Ruta 206 - Linea Roja', 'roja', 5),
  ('2011', 'Ruta 2011', 'Ruta 2011 - Linea Roja', 'roja', 6),
  ('209', 'Ruta 209', 'Ruta 209 - Linea Roja', 'roja', 7),
  ('257', 'Ruta 257', 'Ruta 257 - Linea Roja', 'roja', 8),
  ('301', 'Ruta 301', 'Ruta 301 - Linea Azul', 'azul', 9),
  ('302', 'Ruta 302', 'Ruta 302 - Linea Azul', 'azul', 10),
  ('303', 'Ruta 303', 'Ruta 303 - Linea Azul', 'azul', 11),
  ('304', 'Ruta 304', 'Ruta 304 - Linea Azul', 'azul', 12),
  ('305', 'Ruta 305', 'Ruta 305 - Linea Azul', 'azul', 13),
  ('306', 'Ruta 306', 'Ruta 306 - Linea Azul', 'azul', 14),
  ('336', 'Ruta 336', 'Ruta 336 - Linea Azul', 'azul', 15),
  ('370', 'Ruta 370', 'Ruta 370 - Linea Azul', 'azul', 16),
  ('371', 'Ruta 371', 'Ruta 371 - Linea Azul', 'azul', 17),
  ('3090', 'Ruta 3090 - Colegios', 'Ruta 3090 - Colegios - Linea Azul', 'azul', 18),
  ('3000', 'Ruta 3000 - Playas', 'Ruta 3000 - Playas - Linea Azul', 'azul', 19),
  ('3180', 'Ruta 3180 - 24 de Junio', 'Ruta 3180 - 24 de Junio - Linea Azul', 'azul', 20),
  ('3100', 'Ruta 3100', 'Ruta 3100 - Linea Azul', 'azul', 21),
  ('404', 'Ruta 404', 'Ruta 404 - Linea Morada', 'morada', 22),
  ('405', 'Ruta 405', 'Ruta 405 - Linea Morada', 'morada', 23),
  ('409', 'Ruta 409', 'Ruta 409 - Linea Morada', 'morada', 24),
  ('412', 'Ruta 412', 'Ruta 412 - Linea Morada', 'morada', 25),
  ('406', 'Ruta 406', 'Ruta 406 - Linea Morada', 'morada', 26),
  ('4006', 'Ruta Extraordinario 4006', 'Ruta Extraordinario 4006 - Linea Morada', 'morada', 27),
  ('357', 'Ruta 357', 'Ruta 357 - Linea Azul', 'azul', 28),
  ('358', 'Ruta 358', 'Ruta 358 - Linea Azul', 'azul', 29),
  ('401', 'Ruta 401', 'Ruta 401 - Linea Morada', 'morada', 30),
  ('3200', 'Ruta 3200', 'Ruta 3200 - Linea Azul', 'azul', 31)
on conflict (id) do update set
  name = excluded.name,
  full_name = excluded.full_name,
  line_id = excluded.line_id,
  sort_order = excluded.sort_order,
  is_active = true,
  updated_at = now();

-- Cada ruta activa tiene los dos sentidos que consulta el recolector.
insert into public.route_directions (route_id, direction, label)
select r.id, d.direction, d.label
from public.routes r
cross join (values (1::smallint, 'Ida'), (2::smallint, 'Vuelta')) as d (direction, label)
where r.is_active
on conflict (route_id, direction) do update set
  label = excluded.label,
  updated_at = now();
