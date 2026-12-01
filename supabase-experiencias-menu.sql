-- ============================================================
--  EL JARDÍN DEL TÉ — Franjas, cupos, secciones del menú
--                     y datos de contacto editables
--
--  Pegar TODO esto en Supabase → SQL Editor → Run.
--  Se puede correr varias veces sin romper nada ni borrar datos.
-- ============================================================


-- ============================================================
--  1. SECCIONES (PÁGINAS) DEL MENÚ
--
--  Hasta ahora las cuatro hojas del librito estaban escritas a
--  mano dentro de menu.html, así que agregar una quinta obligaba
--  a tocar el código. Con esta tabla las hojas se crean desde el
--  panel de admin.
-- ============================================================
create table if not exists public.menu_categorias (
    id         bigint generated always as identity primary key,
    nombre     text    not null unique,   -- debe coincidir con menu_items.categoria
    subtitulo  text,                      -- el renglón bajo el título de la hoja
    emoji      text,                      -- el iconito de la pestaña
    orden      int     not null default 0,
    activa     boolean not null default true,
    creado_en  timestamptz not null default now()
);

alter table public.menu_categorias enable row level security;

drop policy if exists "categorias_leer_todos" on public.menu_categorias;
create policy "categorias_leer_todos"
    on public.menu_categorias for select to anon, authenticated using (true);

drop policy if exists "categorias_escribir_admin" on public.menu_categorias;
create policy "categorias_escribir_admin"
    on public.menu_categorias for all to authenticated
    using (true) with check (true);

-- Se siembran las cuatro hojas que ya existían, con el mismo
-- nombre exacto que usa menu_items.categoria. Si ya están, no
-- se tocan.
insert into public.menu_categorias (nombre, subtitulo, emoji, orden) values
    ('Tés e Infusiones',  'Tés Puros e Infusiones Botánicas',      '🍵', 1),
    ('Cafés y Latte',     'Cafés, Chai y Bebidas Calientes',       '☕', 2),
    ('Fríos y Cacao',     'Bebidas Frías, Chocobombas y Cacao',    '🧊', 3),
    ('Brunch y Postres',  'Para Acompañar: Brunch y Postres',      '🥐', 4)
on conflict (nombre) do nothing;


-- ============================================================
--  2. FRANJAS DE HORARIO DE CADA EXPERIENCIA
--
--  Una fila = una sesión concreta: "Pinta & Crea, sábado 13 de
--  diciembre, 3:00 a 5:00 PM, 12 cupos".
--
--  on delete cascade: si se borra una experiencia, se van con
--  ella sus sesiones. Si no, quedarían sesiones huérfanas
--  apuntando a una actividad que ya no existe.
-- ============================================================
create table if not exists public.sesiones_experiencia (
    id            bigint generated always as identity primary key,
    actividad_id  bigint  not null references public.actividades(id) on delete cascade,
    fecha         date    not null,
    hora_inicio   time    not null,
    hora_fin      time,
    cupo_total    int     not null default 10 check (cupo_total > 0),
    nota          text,
    estado        text    not null default 'abierta'
                  check (estado in ('abierta', 'cerrada', 'cancelada')),
    creado_en     timestamptz not null default now(),
    -- no tiene sentido la misma experiencia dos veces el mismo
    -- día a la misma hora
    unique (actividad_id, fecha, hora_inicio)
);

create index if not exists idx_sesiones_fecha
    on public.sesiones_experiencia (fecha, hora_inicio);

alter table public.sesiones_experiencia enable row level security;

drop policy if exists "sesiones_leer_todos" on public.sesiones_experiencia;
create policy "sesiones_leer_todos"
    on public.sesiones_experiencia for select to anon, authenticated using (true);

drop policy if exists "sesiones_escribir_admin" on public.sesiones_experiencia;
create policy "sesiones_escribir_admin"
    on public.sesiones_experiencia for all to authenticated
    using (true) with check (true);


-- ============================================================
--  3. RESERVAS DE EXPERIENCIAS
--
--  Llegan como 'pendiente'. El cupo NO se descuenta todavía: solo
--  cuenta cuando el admin la pasa a 'confirmada' desde el panel.
--  Así nadie bloquea cupos sin haber hablado con el café.
-- ============================================================
create table if not exists public.reservas_experiencia (
    id             bigint generated always as identity primary key,
    sesion_id      bigint  not null references public.sesiones_experiencia(id) on delete cascade,
    nombre         text    not null,
    telefono       text    not null,
    correo         text,
    personas       int     not null default 1 check (personas > 0),
    notas          text,
    autoriza_datos boolean not null default false,
    estado         text    not null default 'pendiente'
                   check (estado in ('pendiente', 'confirmada', 'cancelada')),
    creado_en      timestamptz not null default now()
);

create index if not exists idx_reservas_sesion
    on public.reservas_experiencia (sesion_id, estado);

alter table public.reservas_experiencia enable row level security;

-- Cualquiera puede pedir un cupo...
drop policy if exists "reservas_insertar_publico" on public.reservas_experiencia;
create policy "reservas_insertar_publico"
    on public.reservas_experiencia for insert to anon, authenticated
    with check (estado = 'pendiente');   -- nadie llega auto-confirmado

-- ...pero los nombres y teléfonos solo los ve un admin con sesión.
drop policy if exists "reservas_leer_admin" on public.reservas_experiencia;
create policy "reservas_leer_admin"
    on public.reservas_experiencia for select to authenticated using (true);

drop policy if exists "reservas_actualizar_admin" on public.reservas_experiencia;
create policy "reservas_actualizar_admin"
    on public.reservas_experiencia for update to authenticated
    using (true) with check (true);

drop policy if exists "reservas_borrar_admin" on public.reservas_experiencia;
create policy "reservas_borrar_admin"
    on public.reservas_experiencia for delete to authenticated using (true);


-- ============================================================
--  4. CUPOS DISPONIBLES (lo único público de las reservas)
--
--  El visitante necesita saber cuántos cupos quedan, pero NO
--  puede ver quién reservó. Esta vista entrega solo números.
--
--  Una vista corre con los permisos de quien la creó, no de quien
--  la consulta, así que puede contar filas de reservas_experiencia
--  aunque la política de arriba le prohíba leerlas directamente.
--  Es justo lo que se busca: el conteo sí, los datos no.
-- ============================================================
create or replace view public.cupos_experiencia as
select
    s.id            as sesion_id,
    s.actividad_id,
    s.fecha,
    s.hora_inicio,
    s.hora_fin,
    s.cupo_total,
    s.nota,
    s.estado,
    coalesce(sum(r.personas) filter (where r.estado = 'confirmada'), 0)::int
                    as cupos_tomados,
    greatest(
        s.cupo_total - coalesce(sum(r.personas) filter (where r.estado = 'confirmada'), 0),
        0
    )::int          as cupos_disponibles,
    coalesce(count(r.id) filter (where r.estado = 'pendiente'), 0)::int
                    as solicitudes_pendientes
from public.sesiones_experiencia s
left join public.reservas_experiencia r on r.sesion_id = s.id
group by s.id;

grant select on public.cupos_experiencia to anon, authenticated;


-- ============================================================
--  5. CONFIRMAR UNA RESERVA SIN PASARSE DEL CUPO
--
--  Si el admin confirma dos reservas casi al tiempo (dos pestañas,
--  o dos personas del café), leer el cupo y después actualizar en
--  dos pasos deja pasar las dos aunque solo quepa una. Aquí la
--  comprobación y la actualización van en una sola instrucción,
--  así que la base de datos no puede quedar en un estado imposible.
-- ============================================================
create or replace function public.confirmar_reserva(p_reserva_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
    v_sesion     bigint;
    v_personas   int;
    v_total      int;
    v_tomados    int;
    v_estado     text;
begin
    select r.sesion_id, r.personas, r.estado
      into v_sesion, v_personas, v_estado
      from reservas_experiencia r
     where r.id = p_reserva_id
     for update;

    if not found then
        return json_build_object('ok', false, 'motivo', 'La reserva no existe.');
    end if;

    if v_estado = 'confirmada' then
        return json_build_object('ok', true, 'motivo', 'Ya estaba confirmada.');
    end if;

    select s.cupo_total into v_total
      from sesiones_experiencia s
     where s.id = v_sesion
     for update;

    select coalesce(sum(r.personas), 0) into v_tomados
      from reservas_experiencia r
     where r.sesion_id = v_sesion and r.estado = 'confirmada';

    if v_tomados + v_personas > v_total then
        return json_build_object(
            'ok', false,
            'motivo', format('No alcanza: quedan %s cupos y la reserva pide %s.',
                             v_total - v_tomados, v_personas));
    end if;

    update reservas_experiencia set estado = 'confirmada' where id = p_reserva_id;

    return json_build_object('ok', true, 'motivo', 'Reserva confirmada.',
                             'cupos_restantes', v_total - v_tomados - v_personas);
end;
$$;

-- OJO con esta línea: en Postgres el permiso de ejecutar una función
-- se le concede a PUBLIC automáticamente, y anon hereda de PUBLIC.
-- Quitárselo solo a anon no sirve de nada: hay que quitárselo a
-- PUBLIC. Sin esto, cualquier visitante podría llamar la función y
-- confirmarse su propia reserva saltándose al admin por completo.
revoke all on function public.confirmar_reserva(bigint) from public;
revoke all on function public.confirmar_reserva(bigint) from anon;
grant execute on function public.confirmar_reserva(bigint) to authenticated;


-- ============================================================
--  6. DATOS DE CONTACTO EDITABLES
--
--  Dirección, horarios, teléfono y redes estaban escritos dentro
--  del HTML, repetidos en varias páginas. Ahora viven aquí y las
--  páginas los leen al cargar.
-- ============================================================
create table if not exists public.configuracion (
    clave        text primary key,
    valor        text not null default '',
    descripcion  text,
    orden        int  not null default 0
);

alter table public.configuracion enable row level security;

drop policy if exists "config_leer_todos" on public.configuracion;
create policy "config_leer_todos"
    on public.configuracion for select to anon, authenticated using (true);

drop policy if exists "config_escribir_admin" on public.configuracion;
create policy "config_escribir_admin"
    on public.configuracion for all to authenticated
    using (true) with check (true);

-- Se siembran con los valores que hoy están en el HTML, para que
-- al correr esto el sitio siga viéndose exactamente igual.
insert into public.configuracion (clave, valor, descripcion, orden) values
    ('direccion',        'Bogotá, Colombia (Chapinero). Calle 71 # 11-12, Quinta Camacho.',
                         'Dirección que sale en Nosotros', 1),
    ('mapa_url',         'https://www.google.com/maps/place/El+Jard%C3%ADn+del+T%C3%A9+-+Quinta+Camacho/@4.6566023,-74.0596281,17z',
                         'Enlace del botón Google Maps', 2),
    ('horario_semana',   'Lunes a domingos: 09:00 AM – 8:00 PM',
                         'Primera línea de horario', 3),
    ('horario_festivos', 'Festivos entre semana: 11:00 AM – 8:00 PM',
                         'Segunda línea de horario', 4),
    ('whatsapp',         '573001365169',
                         'Número de WhatsApp SIN + ni espacios (con el 57 de Colombia)', 5),
    ('instagram_url',    'https://www.instagram.com/el_jardin_del_te/?hl=es',
                         'Enlace de Instagram', 6),
    ('tiktok_url',       'https://www.tiktok.com/@el_jardin_del_te?_r=1&_t=ZS-9BLulRtzYN4',
                         'Enlace de TikTok', 7),
    ('resenas_url',      'https://share.google/7ezLyxmduYvV16g8F',
                         'Enlace de reseñas de Google', 8)
on conflict (clave) do nothing;


-- ============================================================
--  7. COMPROBACIÓN
-- ============================================================
select 'menu_categorias'       as tabla, count(*) as filas from public.menu_categorias
union all select 'sesiones_experiencia', count(*) from public.sesiones_experiencia
union all select 'reservas_experiencia', count(*) from public.reservas_experiencia
union all select 'configuracion',        count(*) from public.configuracion;
