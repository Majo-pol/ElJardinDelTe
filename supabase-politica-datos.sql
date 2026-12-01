-- ============================================================
--  EL JARDÍN DEL TÉ — Datos para la política de tratamiento
--
--  Pegar en Supabase → SQL Editor → New query → Run.
--  Se puede correr varias veces sin romper nada.
--
--  Solo agrega cuatro campos a la tabla "configuracion" que ya
--  existe. Son los datos del responsable que la Ley 1581 de 2012
--  exige publicar y que solo el emprendimiento conoce.
--
--  Después de correrlo, los llenas desde el panel de admin,
--  pestaña 8 (Datos de Contacto), y la página de la política se
--  completa sola.
-- ============================================================

insert into public.configuracion (clave, valor, descripcion, orden) values
    ('razon_social',
     'El Jardín del Té',
     'Nombre legal del negocio tal como está registrado (para la política de datos)',
     20),

    ('nit',
     'PENDIENTE POR COMPLETAR',
     'NIT o cédula del responsable (para la política de datos)',
     21),

    ('correo_datos',
     'PENDIENTE POR COMPLETAR',
     'Correo al que la gente escribe para conocer, corregir o borrar sus datos',
     22),

    ('politica_vigencia',
     'Vigente desde el 30 de noviembre de 2026',
     'Fecha desde la que rige la política de tratamiento de datos',
     23)
on conflict (clave) do nothing;

-- Comprobación: deben aparecer los cuatro.
select clave, valor
from public.configuracion
where clave in ('razon_social', 'nit', 'correo_datos', 'politica_vigencia')
order by orden;
