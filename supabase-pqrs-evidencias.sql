-- ============================================================
--  EL JARDÍN DEL TÉ — Evidencias, archivado y borrado de PQRS
--
--  Pegar en Supabase → SQL Editor → New query → Run.
--  Se puede correr varias veces sin romper nada.
--
--  Agrega tres cosas:
--    1. Que quien radica una PQRS pueda adjuntar evidencias
--    2. Un estado "Archivada" para sacarlas de la lista de trabajo
--       SIN perder el registro
--    3. Permiso de borrado, solo para basura (pruebas, spam) o
--       cuando el titular pide que borren sus datos
-- ============================================================


-- ============================================================
--  1. ARCHIVOS ADJUNTOS DE UNA PQRS
--
--  Se enlazan por RADICADO y no por el id de la fila. La razón es
--  de permisos: el visitante puede INSERTAR una PQRS pero no puede
--  LEERLA de vuelta (si pudiera, cualquiera leería las quejas de
--  los demás). Como no puede leerla, tampoco puede conocer el id
--  que le asignó la base. El radicado, en cambio, lo genera el
--  navegador antes de guardar, así que sí lo tiene a la mano.
-- ============================================================
create table if not exists public.pqrs_archivos (
    id         bigint generated always as identity primary key,
    radicado   text not null references public.pqrs(radicado) on delete cascade,
    ruta       text not null,          -- dónde quedó dentro del bucket
    nombre     text not null,          -- cómo se llamaba el archivo original
    tipo       text,
    bytes      bigint,
    creado_en  timestamptz not null default now()
);

create index if not exists idx_pqrs_archivos_radicado
    on public.pqrs_archivos (radicado);

alter table public.pqrs_archivos enable row level security;

-- Cualquiera puede adjuntar al radicar...
drop policy if exists "archivos_insertar_publico" on public.pqrs_archivos;
create policy "archivos_insertar_publico"
    on public.pqrs_archivos for insert to anon, authenticated
    with check (true);

-- ...pero solo un admin con sesión ve qué se adjuntó.
drop policy if exists "archivos_leer_admin" on public.pqrs_archivos;
create policy "archivos_leer_admin"
    on public.pqrs_archivos for select to authenticated using (true);

drop policy if exists "archivos_borrar_admin" on public.pqrs_archivos;
create policy "archivos_borrar_admin"
    on public.pqrs_archivos for delete to authenticated using (true);


-- ============================================================
--  2. BUCKET DE EVIDENCIAS
--
--  public = false. Una evidencia puede ser la foto de un pedido,
--  una captura de WhatsApp o un recibo: cosas que no pueden quedar
--  en una URL que cualquiera reenvíe. El panel pide un enlace
--  firmado y temporal cada vez que necesita abrir una.
--
--  El límite de 5 MB y la lista de tipos permitidos los revisa el
--  servidor. La validación del navegador es solo para avisar
--  rápido: la que de verdad protege es esta.
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'evidencias-pqrs',
    'evidencias-pqrs',
    false,
    5242880,
    array[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/heic',
        'application/pdf'
    ]
)
on conflict (id) do update
    set public             = excluded.public,
        file_size_limit    = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "evidencias_subir_publico" on storage.objects;
create policy "evidencias_subir_publico"
    on storage.objects for insert to anon, authenticated
    with check (bucket_id = 'evidencias-pqrs');

drop policy if exists "evidencias_leer_admin" on storage.objects;
create policy "evidencias_leer_admin"
    on storage.objects for select to authenticated
    using (bucket_id = 'evidencias-pqrs');

drop policy if exists "evidencias_borrar_admin" on storage.objects;
create policy "evidencias_borrar_admin"
    on storage.objects for delete to authenticated
    using (bucket_id = 'evidencias-pqrs');


-- ============================================================
--  3. BORRADO DE PQRS
--
--  Hasta ahora la tabla no tenía política de borrado a propósito:
--  una PQRS es la prueba de que ustedes respondieron, y perder ese
--  registro deja al emprendimiento sin con qué respaldarse.
--
--  Se habilita el borrado para los dos únicos casos en que de
--  verdad corresponde: basura (pruebas, spam) y cuando el titular
--  pide que borren sus datos, que es un derecho suyo según la
--  política de tratamiento que ya publicaron.
--
--  Para ordenar el buzón NO se usa esto: se usa "Archivada".
-- ============================================================
drop policy if exists "pqrs_borrar_admin" on public.pqrs;
create policy "pqrs_borrar_admin"
    on public.pqrs for delete to authenticated using (true);


-- ============================================================
--  4. ESTADO "ARCHIVADA"
--
--  No hace falta crear nada: la columna "estado" es texto libre y
--  ya acepta Recibida y Atendida. Esta consulta solo deja
--  constancia de los valores que el panel usa.
-- ============================================================
select estado, count(*) as cuantas
from public.pqrs
group by estado
order by estado;


-- ============================================================
--  5. COMPROBACIÓN
-- ============================================================
select 'pqrs'            as tabla, count(*) as filas from public.pqrs
union all select 'pqrs_archivos', count(*) from public.pqrs_archivos;

select id as bucket, public as es_publico, file_size_limit as limite_bytes
from storage.buckets
where id in ('evidencias-pqrs', 'hojas-de-vida');
