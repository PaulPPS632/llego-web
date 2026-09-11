-- LLEGO · esquema base
--
-- Todo lo que NO son posiciones de buses en tiempo real vive aquí. Las
-- posiciones las publica el microservicio llego-telemetry-sync en Redis y las
-- sirve su API; esta base guarda el catálogo (líneas, rutas, sentidos,
-- paraderos, trazados) y los datos de cada persona (perfil, favoritos).

-- ---------------------------------------------------------------- utilidades

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at is
  'Trigger BEFORE UPDATE: mantiene updated_at al día.';

-- ------------------------------------------------------------------ perfiles

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Copia pública del usuario de auth.users, poblada por trigger al iniciar sesión con Google.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Google entrega el nombre y la foto en raw_user_meta_data. El trigger corre
-- con security definer porque auth.users no es accesible para los roles del
-- cliente; search_path vacío obliga a nombres calificados.
create or replace function public.handle_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    )
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_auth_user();

create trigger on_auth_user_updated
  after update of email, raw_user_meta_data on auth.users
  for each row execute function public.handle_auth_user();

-- -------------------------------------------------------------------- líneas

create table public.lines (
  id text primary key,
  name text not null,
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.lines is
  'Líneas del corredor (Amarilla, Roja, Azul, Morada). color es el hex que usa la web.';

create trigger lines_set_updated_at
  before update on public.lines
  for each row execute function public.set_updated_at();

-- --------------------------------------------------------------------- rutas

-- id es el COD_RUTA del origen AVL ('209', '3090', …). Es el mismo valor que
-- usa llego-telemetry-sync en sus claves de Redis y en /v1/rutas/{id}/buses,
-- así que la web puede cruzar catálogo y telemetría sin tabla de mapeo.
create table public.routes (
  id text primary key,
  name text not null,
  full_name text not null,
  line_id text references public.lines (id) on delete set null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.routes is
  'Catálogo de rutas. id = COD_RUTA del AVL, el mismo que consume la API de telemetría.';

create index routes_line_idx on public.routes (line_id);
create index routes_active_order_idx on public.routes (is_active, sort_order, id);

create trigger routes_set_updated_at
  before update on public.routes
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------ sentidos

create table public.route_directions (
  route_id text not null references public.routes (id) on delete cascade,
  direction smallint not null check (direction in (1, 2)),
  label text not null,
  headsign text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (route_id, direction)
);

comment on table public.route_directions is
  'Sentido 1 = ida, 2 = vuelta, igual que el parámetro ?sentido= de la API de telemetría.';

create trigger route_directions_set_updated_at
  before update on public.route_directions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------- paraderos

create table public.stops (
  id bigint generated always as identity primary key,
  route_id text not null references public.routes (id) on delete cascade,
  direction smallint not null check (direction in (1, 2)),
  sequence integer not null check (sequence >= 0),
  name text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (route_id, direction, sequence)
);

comment on table public.stops is
  'Paraderos por ruta y sentido, en orden de recorrido. Se cargan desde el AVL, no cambian por minuto.';

create index stops_route_direction_idx on public.stops (route_id, direction, sequence);

create trigger stops_set_updated_at
  before update on public.stops
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------ trazados

create table public.route_shapes (
  route_id text not null references public.routes (id) on delete cascade,
  direction smallint not null check (direction in (1, 2)),
  path jsonb not null check (jsonb_typeof(path) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (route_id, direction)
);

comment on table public.route_shapes is
  'Trazado del recorrido como arreglo JSON de pares [latitud, longitud].';

create trigger route_shapes_set_updated_at
  before update on public.route_shapes
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------- favoritos

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  route_id text not null references public.routes (id) on delete cascade,
  preferred_direction smallint check (preferred_direction in (1, 2)),
  created_at timestamptz not null default now(),
  primary key (user_id, route_id)
);

comment on table public.favorites is
  'Rutas guardadas por cada persona. preferred_direction recuerda el sentido que abre por defecto.';

create index favorites_user_recent_idx on public.favorites (user_id, created_at desc);

-- ----------------------------------------------------------- row level security

alter table public.profiles enable row level security;
alter table public.lines enable row level security;
alter table public.routes enable row level security;
alter table public.route_directions enable row level security;
alter table public.stops enable row level security;
alter table public.route_shapes enable row level security;
alter table public.favorites enable row level security;

-- El perfil solo lo ve y edita su dueño. No hay policy de insert: lo crea el
-- trigger on_auth_user_created, y tampoco de delete: se borra en cascada.
create policy "perfil propio visible"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "perfil propio editable"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- El catálogo es público de lectura: la portada y el listado de rutas
-- funcionan sin iniciar sesión. La escritura queda para el service role, que
-- salta RLS.
create policy "líneas de lectura pública"
  on public.lines for select to anon, authenticated using (true);

create policy "rutas de lectura pública"
  on public.routes for select to anon, authenticated using (true);

create policy "sentidos de lectura pública"
  on public.route_directions for select to anon, authenticated using (true);

create policy "paraderos de lectura pública"
  on public.stops for select to anon, authenticated using (true);

create policy "trazados de lectura pública"
  on public.route_shapes for select to anon, authenticated using (true);

create policy "favoritos propios visibles"
  on public.favorites for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "favoritos propios creables"
  on public.favorites for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "favoritos propios editables"
  on public.favorites for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "favoritos propios borrables"
  on public.favorites for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- --------------------------------------------------------------------- grants

grant select on public.lines, public.routes, public.route_directions,
  public.stops, public.route_shapes to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.favorites to authenticated;
