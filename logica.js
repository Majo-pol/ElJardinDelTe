(function () {
    'use strict';

    // Valor de arranque. Si la tabla "configuracion" trae otro, lo
    // reemplaza al cargar la página (ver aplicarConfiguracion).
    let NUMERO_WHATSAPP = "573001365169";

    // Lo que venga de la tabla de configuración, ya cargado.
    let configuracionSitio = {};

    // Las categorías e ítems del menú, guardados para que el
    // buscador no tenga que volver a pedirlos a la base de datos.
    let categoriasMenu = [];
    let itemsMenu = [];

    // Datos de RESPALDO por si aún no se ha conectado Supabase
    let inventarioProductos = [
        {
            identificador: 1,
            nombre: "Chocolate Especial con Tostada Francesa",
            descripcion: "Delicioso chocolate caliente con una tostada francesa.",
            precio: 38000,
            imagenUrl: "imagenes/producto-01.jpg"
        },
        {
            identificador: 2,
            nombre: "Capuccino con Tostada Italiana",
            descripcion: "Delicioso capuccino caliente con una tostada italiana.",
            precio: 38000,
            imagenUrl: "imagenes/producto-02.jpg"
        },
        {
            identificador: 3,
            nombre: "Latte con Tostada Francesa",
            descripcion: "Delicioso latte caliente con una tostada francesa.",
            precio: 32000,
            imagenUrl: "imagenes/producto-03.jpg"
        }
    ];

    let calendarioActividades = [
        {
            identificador: 1,
            titulo: "Pinta & Crea",
            horario: "Por definir",
            descripcion: "Puedes seleccionar entre ceramicas, lienzos y tote bags. Puedes escoger este plan con o sin brunch. Cupos limitados, reserva con anticipación.",
            imagenUrl: "imagenes/actividad-01.jpg"
        },
        {
            identificador: 2,
            titulo: "Brunch astrológico",
            horario: "Por definir",
            descripcion: "Disfruta de un brunch con un toque astrológico. Prepárate con la energía de cada mes y no te dejes sorprender por los astros. Cupos limitados, reserva con anticipación.",
            imagenUrl: "imagenes/ceramica6.jpg"
        },
        {
            identificador: 3,
            titulo: "Decora & disfruta",
            horario: "Por definir",
            descripcion: "Disfruta de un taller de decoración Diseña tu propia torta y disfruta una experiencia deliciosa y creativa. Puedes escoger este plan con o sin brunch. Cupos limitados, reserva con anticipación.",
            imagenUrl: "imagenes/decora-y-disfruta.jpeg"
        }
    ];

    function enlaceWhatsApp(mensaje) {
        return 'https://wa.me/' + NUMERO_WHATSAPP + '?text=' + encodeURIComponent(mensaje);
    }

    // CARGAR DATOS DESDE SUPABASE
    async function cargarDatosDesdeSupabase() {
        if (typeof clienteSupabase === 'undefined' || !clienteSupabase) {
            mostrarCatalogoProductos();
            mostrarActividades();
            llenarSelectorActividades();
            return;
        }

        // 1. Consultar Productos en Supabase
        if (document.getElementById('contenedor-productos')) {
            const { data: prodBD, error: errProd } = await clienteSupabase
                .from('productos')
                .select('*')
                .order('id', { ascending: true });

            if (!errProd && prodBD && prodBD.length > 0) {
                inventarioProductos = prodBD.map(function (p) {
                    return {
                        identificador: p.id,
                        nombre: p.nombre,
                        descripcion: p.descripcion,
                        precio: p.precio,
                        imagenUrl: p.imagen_url
                    };
                });
            }
            mostrarCatalogoProductos();
        }

        // 2. Consultar Actividades en Supabase (para actividades.html y contacto.html)
        if (document.getElementById('contenedor-actividades') || document.getElementById('actividad-reserva')) {
            const { data: actBD, error: errAct } = await clienteSupabase
                .from('actividades')
                .select('*')
                .order('id', { ascending: true });

            if (!errAct && actBD && actBD.length > 0) {
                calendarioActividades = actBD.map(function (a) {
                    return {
                        identificador: a.id,
                        titulo: a.titulo,
                        horario: a.horario,
                        descripcion: a.descripcion,
                        imagenUrl: a.imagen_url
                    };
                });
            }
            mostrarActividades();
            llenarSelectorActividades();
        }

        // 3. Consultar Menú en Supabase (para menu.html)
        if (document.querySelector('[data-categoria]')) {
            const [resCat, resItems] = await Promise.all([
                clienteSupabase.from('menu_categorias').select('*')
                    .eq('activa', true).order('orden', { ascending: true }),
                clienteSupabase.from('menu_items').select('*')
                    .order('id', { ascending: true })
            ]);

            if (!resItems.error && resItems.data) itemsMenu = resItems.data;

            // Las hojas del librito salen de la base; si esa consulta
            // falla se deja el librito del HTML y solo se rellenan
            // los ítems, que es como funcionaba antes.
            if (!resCat.error && resCat.data && resCat.data.length) {
                categoriasMenu = resCat.data;
                construirLibroMenu();
            } else if (itemsMenu.length) {
                mostrarMenuDinamico(itemsMenu);
            }
        }

        // 4. Consultar Fotos del Carrusel en Supabase
        const trackCarrusel = document.getElementById('carrusel-track');
        if (trackCarrusel) {
            const { data: fotosBD, error: errFotos } = await clienteSupabase
                .from('carrusel_fotos')
                .select('*')
                .order('id', { ascending: true });

            if (!errFotos && fotosBD && fotosBD.length > 0) {
                trackCarrusel.textContent = '';
                fotosBD.forEach(function (f) {
                    const img = document.createElement('img');
                    img.src = f.imagen_url;
                    img.alt = f.descripcion || 'El Jardín del Té - Salón';
                    img.className = 'carrusel-img';
                    img.loading = 'lazy';
                    trackCarrusel.appendChild(img);
                });
                trackCarrusel.style.transform = 'translateX(0px)';
            }
        }
    }

    function mostrarCatalogoProductos() {
        const contenedorProductos = document.getElementById('contenedor-productos');
        if (!contenedorProductos) return;

        while (contenedorProductos.firstChild) {
            contenedorProductos.removeChild(contenedorProductos.firstChild);
        }

        inventarioProductos.forEach(function (producto) {
            const tarjetaDiv = document.createElement('div');
            tarjetaDiv.className = 'tarjeta-producto';

            if (producto.imagenUrl) {
                const imagenTarjeta = document.createElement('img');
                imagenTarjeta.src = producto.imagenUrl;
                imagenTarjeta.alt = producto.nombre;
                imagenTarjeta.className = 'tarjeta-imagen';
                imagenTarjeta.loading = 'lazy';
                tarjetaDiv.appendChild(imagenTarjeta);
            }

            const contenidoTarjeta = document.createElement('div');
            contenidoTarjeta.className = 'tarjeta-contenido';

            const infoDiv = document.createElement('div');
            const tituloProducto = document.createElement('h3');
            tituloProducto.textContent = producto.nombre;
            const descripcionProducto = document.createElement('p');
            descripcionProducto.textContent = producto.descripcion;
            infoDiv.appendChild(tituloProducto);
            infoDiv.appendChild(descripcionProducto);
            contenidoTarjeta.appendChild(infoDiv);

            const precioYDetalle = document.createElement('div');
            precioYDetalle.className = 'precio-y-accion';

            const etiquetaPrecio = document.createElement('span');
            etiquetaPrecio.className = 'precio';
            etiquetaPrecio.textContent = '$' + Number(producto.precio).toLocaleString('es-CO');
            precioYDetalle.appendChild(etiquetaPrecio);

            const etiquetaSitio = document.createElement('span');
            etiquetaSitio.className = 'etiqueta-sitio';
            etiquetaSitio.textContent = 'Consumo en mesa';
            precioYDetalle.appendChild(etiquetaSitio);

            contenidoTarjeta.appendChild(precioYDetalle);
            tarjetaDiv.appendChild(contenidoTarjeta);
            contenedorProductos.appendChild(tarjetaDiv);
        });
    }

    function mostrarActividades() {
        const contenedorActividades = document.getElementById('contenedor-actividades');
        if (!contenedorActividades) return;

        while (contenedorActividades.firstChild) {
            contenedorActividades.removeChild(contenedorActividades.firstChild);
        }

        calendarioActividades.forEach(function (actividad) {
            const tarjeta = document.createElement('div');
            tarjeta.className = 'tarjeta-actividad';

            if (actividad.imagenUrl) {
                const foto = document.createElement('img');
                foto.src = actividad.imagenUrl;
                foto.alt = actividad.titulo;
                foto.className = 'actividad-imagen';
                foto.loading = 'lazy';
                tarjeta.appendChild(foto);
            }

            const cuerpo = document.createElement('div');
            cuerpo.className = 'actividad-cuerpo';

            const infoDiv = document.createElement('div');

            // La etiqueta de horario en texto libre ("Por definir") era
            // lo único que había antes de tener fechas de verdad. Si la
            // experiencia ya tiene franjas publicadas sobra, y puesta al
            // lado de las fechas reales confunde más que ayuda.
            const tieneFranjas = (sesionesPorActividad[actividad.identificador] || []).length > 0;
            if (!tieneFranjas && actividad.horario) {
                const fechaSpan = document.createElement('span');
                fechaSpan.className = 'fecha-evento';
                fechaSpan.textContent = actividad.horario;
                infoDiv.appendChild(fechaSpan);
            }

            const tituloH3 = document.createElement('h3');
            tituloH3.textContent = actividad.titulo;
            infoDiv.appendChild(tituloH3);

            const descripcionP = document.createElement('p');
            descripcionP.textContent = actividad.descripcion;
            infoDiv.appendChild(descripcionP);

            cuerpo.appendChild(infoDiv);

            // Franjas de horario con sus cupos. Si la experiencia aún
            // no tiene fechas publicadas, se deja el botón de siempre
            // para que la persona igual pueda escribir por WhatsApp.
            const bloqueFranjas = document.createElement('div');
            bloqueFranjas.className = 'bloque-franjas';
            const hayFranjas = pintarFranjas(bloqueFranjas, actividad.identificador);
            cuerpo.appendChild(bloqueFranjas);

            if (!hayFranjas) {
                const botonInscribirse = document.createElement('button');
                botonInscribirse.className = 'boton-actividad-wa';
                botonInscribirse.type = 'button';
                botonInscribirse.setAttribute('data-idactividad', actividad.identificador);
                botonInscribirse.textContent = 'Preguntar por WhatsApp';
                cuerpo.appendChild(botonInscribirse);
            }
            tarjeta.appendChild(cuerpo);
            contenedorActividades.appendChild(tarjeta);
        });
    }

    function llenarSelectorActividades() {
        const selector = document.getElementById('actividad-reserva');
        if (!selector) return;

        selector.innerHTML = '';

        const optMesa = document.createElement('option');
        optMesa.value = 'Solo reserva de mesa';
        optMesa.textContent = 'Solo reserva de mesa (Sin actividad)';
        selector.appendChild(optMesa);

        calendarioActividades.forEach(function (actividad) {
            const opcion = document.createElement('option');
            const texto = actividad.titulo + ' (' + actividad.horario + ')';
            opcion.value = texto;
            opcion.textContent = texto;
            selector.appendChild(opcion);
        });

        const optOtro = document.createElement('option');
        optOtro.value = 'Otro';
        optOtro.textContent = 'Otro (Especificar)';
        selector.appendChild(optOtro);
    }

    function mostrarMenuDinamico(itemsBD) {
        const listas = document.querySelectorAll('.lista-menu[data-categoria]');
        if (!listas.length) return;

        listas.forEach(function (ul) {
            const categoria = ul.getAttribute('data-categoria');
            const itemsCategoria = itemsBD.filter(function (item) {
                return item.categoria === categoria;
            });

            if (itemsCategoria.length === 0) return;

            ul.textContent = '';

            itemsCategoria.forEach(function (item) {
                const li = document.createElement('li');
                const span = document.createElement('span');
                span.textContent = item.nombre;

                // Si el detalle tiene opciones separadas por "|" (ej: Pequeño:9000 | Tetera:33000)
                if (item.detalle && item.detalle.includes('|')) {
                    li.className = 'item-bebida';
                    const select = document.createElement('select');
                    select.className = 'selector-tamano';

                    const opciones = item.detalle.split('|');
                    opciones.forEach(function (op) {
                        const partes = op.split(':');
                        const option = document.createElement('option');
                        option.textContent = partes[0].trim();
                        option.value = partes[1] ? partes[1].trim() : item.precio;
                        select.appendChild(option);
                    });

                    const strong = document.createElement('strong');
                    strong.className = 'precio-bebida';
                    const precioInicial = select.options[0] ? select.options[0].value : item.precio;
                    strong.textContent = '$' + Number(precioInicial).toLocaleString('es-CO');

                    li.appendChild(span);
                    li.appendChild(select);
                    li.appendChild(strong);
                } else {
                    if (item.detalle) {
                        span.textContent = item.nombre + ' (' + item.detalle + ')';
                    }
                    const strong = document.createElement('strong');
                    strong.textContent = '$' + Number(item.precio).toLocaleString('es-CO');

                    li.appendChild(span);
                    li.appendChild(strong);
                }

                ul.appendChild(li);
            });
        });
    }

    function mostrarMensajeFlotante(mensajeTexto) {
        const elementoNotificacion = document.getElementById('notificacion');
        if (!elementoNotificacion) return;

        elementoNotificacion.textContent = mensajeTexto;
        elementoNotificacion.classList.add('visible');
        setTimeout(function () {
            elementoNotificacion.classList.remove('visible');
        }, 3000);
    }

    function activarMenuResponsive() {
        const boton = document.getElementById('menu-boton');
        const lista = document.getElementById('menu-navegacion');
        if (!boton || !lista) return;

        function cerrarMenu() {
            lista.classList.remove('abierto');
            boton.setAttribute('aria-expanded', 'false');
            boton.textContent = '☰';
        }

        boton.addEventListener('click', function () {
            const abierto = lista.classList.toggle('abierto');
            boton.setAttribute('aria-expanded', abierto ? 'true' : 'false');
            boton.textContent = abierto ? '✕' : '☰';
        });

        lista.addEventListener('click', function (evento) {
            if (evento.target.tagName === 'A') cerrarMenu();
        });

        window.addEventListener('resize', function () {
            if (window.innerWidth > 900) cerrarMenu();
        });
    }

    function activarBotonesDeLaPagina() {
        document.body.addEventListener('click', function (evento) {
            const objetivo = evento.target;

            if (objetivo.classList.contains('boton-actividad-wa')) {
                const id = parseInt(objetivo.getAttribute('data-idactividad'), 10);
                const actividadElegida = calendarioActividades.find(function (a) {
                    return a.identificador === id;
                });

                if (actividadElegida) {
                    mostrarMensajeFlotante('Redirigiendo a WhatsApp para: ' + actividadElegida.titulo);
                    const mensaje = '¡Hola El Jardín del Té! Me gustaría consultar disponibilidad y reservar cupo para la actividad: *' +
                        actividadElegida.titulo + '* (' + actividadElegida.horario + ').';

                    setTimeout(function () {
                        window.open(enlaceWhatsApp(mensaje), '_blank');
                    }, 800);
                }
            }

            const franja = objetivo.closest ? objetivo.closest('.franja') : null;
            if (franja && !franja.disabled) {
                abrirFormularioCupo(
                    franja.getAttribute('data-sesion'),
                    franja.getAttribute('data-actividad')
                );
                return;
            }

            if (objetivo.id === 'boton-inicio-logo' || objetivo.closest('#boton-inicio-logo')) {
                window.location.href = 'index.html';
            }
        });

        const formularioReserva = document.getElementById('form-reserva');
        if (formularioReserva) {
            const inputTelefono = document.getElementById('telefono-reserva');
            const inputFecha = document.getElementById('fecha-reserva');
            const selectActividad = document.getElementById('actividad-reserva');
            const contenedorOtra = document.getElementById('contenedor-otra-actividad');
            const inputOtra = document.getElementById('otra-actividad-reserva');

            // 1. Solo números enteros y máximo 10 dígitos
            if (inputTelefono) {
                inputTelefono.addEventListener('input', function () {
                    this.value = this.value.replace(/\D/g, '').slice(0, 10);
                });
            }

            // 2. Bloquear fechas anteriores al día actual (hora local)
            function obtenerFechaHoyLocal() {
                const hoy = new Date();
                const anio = hoy.getFullYear();
                const mes = String(hoy.getMonth() + 1).padStart(2, '0');
                const dia = String(hoy.getDate()).padStart(2, '0');
                return anio + '-' + mes + '-' + dia;
            }

            if (inputFecha) {
                inputFecha.setAttribute('min', obtenerFechaHoyLocal());
            }

            // 3. Mostrar u ocultar el campo extra cuando elige "Otro"
            if (selectActividad && contenedorOtra && inputOtra) {
                selectActividad.addEventListener('change', function () {
                    if (this.value === 'Otro') {
                        contenedorOtra.style.display = 'flex';
                        inputOtra.required = true;
                        inputOtra.focus();
                    } else {
                        contenedorOtra.style.display = 'none';
                        inputOtra.required = false;
                        inputOtra.value = '';
                    }
                });
            }

            // 4. Validación final y envío a WhatsApp
            formularioReserva.addEventListener('submit', function (evento) {
                evento.preventDefault();

                const nombre = document.getElementById('nombre-reserva').value.trim();
                const telefono = inputTelefono.value.trim();
                const fecha = inputFecha.value;
                const personas = document.getElementById('personas-reserva').value;
                const notas = document.getElementById('notas-reserva').value.trim();

                if (!/^\d{10}$/.test(telefono)) {
                    mostrarMensajeFlotante('El teléfono debe tener exactamente 10 dígitos numéricos.');
                    inputTelefono.focus();
                    return;
                }

                if (fecha < obtenerFechaHoyLocal()) {
                    mostrarMensajeFlotante('No puedes seleccionar una fecha anterior a hoy.');
                    inputFecha.focus();
                    return;
                }

                let actividadElegida = selectActividad ? selectActividad.value : 'Solo reserva de mesa';
                if (actividadElegida === 'Otro' && inputOtra) {
                    actividadElegida = 'Otro: ' + inputOtra.value.trim();
                }

                let textoReserva = '¡Hola El Jardín del Té! Quiero reservar:\n\n' +
                    '• *Nombre:* ' + nombre + '\n' +
                    '• *Teléfono:* ' + telefono + '\n' +
                    '• *Fecha:* ' + fecha + '\n' +
                    '• *Personas:* ' + personas + '\n' +
                    '• *Plan / Actividad:* ' + actividadElegida;

                if (notas) {
                    textoReserva += '\n• *Notas:* ' + notas;
                }

                mostrarMensajeFlotante('¡Abriendo WhatsApp para confirmar tu reserva!');
                setTimeout(function () {
                    window.open(enlaceWhatsApp(textoReserva), '_blank');
                    formularioReserva.reset();
                    if (contenedorOtra) contenedorOtra.style.display = 'none';
                    if (inputOtra) inputOtra.required = false;
                }, 1000);
            });
        }
    }

    // ========================================================
    //  DIAGNÓSTICO DE ERRORES DE LA BASE DE DATOS
    //
    //  Antes, cuando algo fallaba al guardar, la persona veía
    //  "no pudimos, intenta más tarde" y nadie se enteraba del
    //  motivo real. Eso ya nos costó semanas de formularios que
    //  no guardaban nada sin que se notara.
    //
    //  Ahora el motivo real queda en la consola del navegador
    //  (F12), y los dos errores que de verdad pasan en un
    //  proyecto nuevo tienen su propio mensaje.
    // ========================================================
    function explicarError(donde, error) {
        console.error('[El Jardín del Té] Falló ' + donde + ':', error);

        if (!error) return 'No pudimos guardar. Intenta de nuevo en un momento.';

        const codigo = error.code || '';
        const texto = (error.message || '') + ' ' + (error.details || '');

        // La tabla no existe todavía: falta correr el script SQL
        if (codigo === 'PGRST205' || codigo === '42P01' ||
            texto.indexOf('schema cache') !== -1 ||
            texto.indexOf('does not exist') !== -1) {
            return 'Esta sección todavía no está configurada en la base de datos. ' +
                   'Avísale al equipo del café (falta correr el script de Supabase).';
        }

        // La tabla existe pero las políticas no dejan escribir
        if (codigo === '42501' || texto.indexOf('row-level security') !== -1) {
            return 'No tenemos permiso para guardar esto. Avísale al equipo del café ' +
                   '(faltan los permisos de la tabla en Supabase).';
        }

        // Sin internet o el servicio caído
        if (texto.indexOf('Failed to fetch') !== -1 || texto.indexOf('NetworkError') !== -1) {
            return 'No hay conexión con el servidor. Revisa tu internet e intenta otra vez.';
        }

        return 'No pudimos guardar tu solicitud. Intenta de nuevo en un momento.';
    }

    // ========================================================
    //  PQRS
    // ========================================================

    function generarRadicado() {
        const hoy = new Date();
        const fecha = hoy.getFullYear() +
            String(hoy.getMonth() + 1).padStart(2, '0') +
            String(hoy.getDate()).padStart(2, '0');

        const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let aleatorio = '';
        for (let i = 0; i < 6; i++) {
            aleatorio += letras.charAt(Math.floor(Math.random() * letras.length));
        }
        return 'PQRS-' + fecha + '-' + aleatorio;
    }

    function responderEnFormulario(idElemento, texto, tipo) {
        const caja = document.getElementById(idElemento);
        if (!caja) return;
        caja.textContent = texto;
        caja.className = 'mensaje-formulario ' + (tipo || '');
    }

    // ========================================================
    //  EVIDENCIAS DE UNA PQRS
    // ========================================================
    const MAX_EVIDENCIAS = 3;
    const TAMANO_MAXIMO_EVIDENCIA = 5 * 1024 * 1024;   // 5 MB
    const EXTENSIONES_EVIDENCIA = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.pdf'];

    // Devuelve un texto con el problema, o null si los archivos sirven.
    function revisarEvidencias(archivos) {
        if (archivos.length > MAX_EVIDENCIAS) {
            return 'Puedes adjuntar máximo ' + MAX_EVIDENCIAS + ' archivos. ' +
                   'Escogiste ' + archivos.length + '.';
        }
        for (let i = 0; i < archivos.length; i++) {
            const a = archivos[i];
            const nombre = a.name.toLowerCase();
            const sirve = EXTENSIONES_EVIDENCIA.some(function (ext) {
                return nombre.endsWith(ext);
            });
            if (!sirve) {
                return '«' + a.name + '» no es una imagen ni un PDF.';
            }
            if (a.size > TAMANO_MAXIMO_EVIDENCIA) {
                return '«' + a.name + '» pesa ' + (a.size / 1024 / 1024).toFixed(1) +
                       ' MB y el máximo son 5 MB.';
            }
        }
        return null;
    }

    // El nombre original puede traer tildes, espacios o eñes que rompen
    // la ruta, así que dentro del bucket se guarda con un nombre neutro.
    // El original queda aparte, en la columna "nombre".
    function rutaParaEvidencia(radicado, nombreOriginal) {
        const punto = nombreOriginal.lastIndexOf('.');
        const extension = punto > -1 ? nombreOriginal.slice(punto).toLowerCase() : '.jpg';
        const unico = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        return radicado + '/' + unico + extension;
    }

    // Sube los adjuntos y registra cada uno. Devuelve cuántos fallaron.
    async function subirEvidencias(radicado, archivos) {
        let fallaron = 0;

        for (let i = 0; i < archivos.length; i++) {
            const archivo = archivos[i];
            const ruta = rutaParaEvidencia(radicado, archivo.name);

            const { error: errSubida } = await clienteSupabase
                .storage.from('evidencias-pqrs')
                .upload(ruta, archivo, { contentType: archivo.type, upsert: false });

            if (errSubida) {
                console.error('[El Jardín del Té] Falló subir la evidencia:', errSubida);
                fallaron = fallaron + 1;
                continue;
            }

            const { error: errFila } = await clienteSupabase
                .from('pqrs_archivos')
                .insert([{
                    radicado: radicado,
                    ruta: ruta,
                    nombre: archivo.name,
                    tipo: archivo.type || null,
                    bytes: archivo.size
                }]);

            if (errFila) {
                console.error('[El Jardín del Té] Falló registrar la evidencia:', errFila);
                // El archivo quedó arriba pero sin registro: nadie lo
                // vería nunca, así que se borra para no dejar basura.
                await clienteSupabase.storage.from('evidencias-pqrs').remove([ruta]);
                fallaron = fallaron + 1;
            }
        }

        return fallaron;
    }

    function activarFormularioPQRS() {
        const formulario = document.getElementById('form-pqrs');
        if (!formulario) return;

        const boton = document.getElementById('pqrs-enviar');
        const campoArchivos = document.getElementById('pqrs-archivos');

        formulario.addEventListener('submit', async function (evento) {
            evento.preventDefault();

            if (typeof clienteSupabase === 'undefined' || !clienteSupabase) {
                responderEnFormulario('pqrs-resultado',
                    'No hay conexión con la base de datos. Escríbenos por WhatsApp mientras lo revisamos.', 'error');
                return;
            }

            // Los adjuntos se revisan ANTES de guardar nada: no tiene
            // sentido radicar y después avisar que el archivo no servía.
            const archivos = campoArchivos ? Array.prototype.slice.call(campoArchivos.files) : [];
            const problema = revisarEvidencias(archivos);
            if (problema) {
                responderEnFormulario('pqrs-resultado', problema, 'error');
                return;
            }

            boton.disabled = true;
            boton.textContent = 'Radicando...';
            responderEnFormulario('pqrs-resultado', '', '');

            const radicado = generarRadicado();
            const solicitud = {
                radicado: radicado,
                tipo: document.getElementById('pqrs-tipo').value,
                nombre: document.getElementById('pqrs-nombre').value.trim(),
                correo: document.getElementById('pqrs-correo').value.trim(),
                telefono: document.getElementById('pqrs-telefono').value.trim() || null,
                mensaje: document.getElementById('pqrs-mensaje').value.trim(),
                autoriza_datos: document.getElementById('pqrs-autoriza').checked
            };

            // La PQRS se guarda PRIMERO y los adjuntos después. El orden
            // importa: lo que no se puede perder es la queja. Si falla un
            // archivo, la solicitud igual quedó radicada y se le avisa;
            // al revés, un archivo huérfano no le sirve a nadie.
            const { error } = await clienteSupabase.from('pqrs').insert([solicitud]);

            if (error) {
                boton.disabled = false;
                boton.textContent = 'Radicar solicitud';
                responderEnFormulario('pqrs-resultado',
                    explicarError('radicar la PQRS', error), 'error');
                return;
            }

            let fallaron = 0;
            if (archivos.length) {
                boton.textContent = 'Subiendo evidencias...';
                fallaron = await subirEvidencias(radicado, archivos);
            }

            boton.disabled = false;
            boton.textContent = 'Radicar solicitud';
            formulario.reset();

            let mensaje = '¡Listo! Tu solicitud quedó radicada con el número ' + radicado +
                          '. Guárdalo: con ese número puedes preguntarnos por tu caso.';
            if (fallaron > 0) {
                mensaje += ' Eso sí, ' + (fallaron === 1 ? 'un archivo no se pudo subir'
                                                        : fallaron + ' archivos no se pudieron subir') +
                           '. Tu solicitud ya está registrada; si quieres mándanos las fotos ' +
                           'por WhatsApp con ese número.';
            }
            responderEnFormulario('pqrs-resultado', mensaje, fallaron ? 'error' : 'exito');
            mostrarMensajeFlotante('Solicitud radicada: ' + radicado);
        });
    }

    // ========================================================
    //  TRABAJA CON NOSOTROS
    // ========================================================

    const TAMANO_MAXIMO_HV = 5 * 1024 * 1024; // 5 MB

    function rutaParaHojaDeVida(nombreOriginal) {
        const punto = nombreOriginal.lastIndexOf('.');
        const extension = punto > -1 ? nombreOriginal.slice(punto).toLowerCase() : '.pdf';
        const hoy = new Date();
        const carpeta = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0');
        const unico = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        return carpeta + '/' + unico + extension;
    }

    function activarFormularioEmpleo() {
        const formulario = document.getElementById('form-empleo');
        if (!formulario) return;

        const boton = document.getElementById('empleo-enviar');
        const campoArchivo = document.getElementById('empleo-archivo');

        formulario.addEventListener('submit', async function (evento) {
            evento.preventDefault();

            if (typeof clienteSupabase === 'undefined' || !clienteSupabase) {
                responderEnFormulario('empleo-resultado',
                    'No hay conexión con la base de datos. Intenta más tarde.', 'error');
                return;
            }

            const archivo = campoArchivo.files[0];
            if (!archivo) {
                responderEnFormulario('empleo-resultado', 'Falta adjuntar tu hoja de vida.', 'error');
                return;
            }

            if (archivo.size > TAMANO_MAXIMO_HV) {
                const pesa = (archivo.size / 1024 / 1024).toFixed(1);
                responderEnFormulario('empleo-resultado',
                    'Tu archivo pesa ' + pesa + ' MB y el máximo son 5 MB. Puedes guardarlo de nuevo en PDF para que pese menos.', 'error');
                return;
            }

            const extensionesOk = ['.pdf', '.doc', '.docx'];
            const nombreMinuscula = archivo.name.toLowerCase();
            const extensionValida = extensionesOk.some(function (ext) {
                return nombreMinuscula.endsWith(ext);
            });
            if (!extensionValida) {
                responderEnFormulario('empleo-resultado',
                    'La hoja de vida debe ser un PDF o un documento de Word.', 'error');
                return;
            }

            boton.disabled = true;
            boton.textContent = 'Enviando...';
            responderEnFormulario('empleo-resultado', 'Subiendo tu hoja de vida...', '');

            const ruta = rutaParaHojaDeVida(archivo.name);
            const { error: errorArchivo } = await clienteSupabase
                .storage
                .from('hojas-de-vida')
                .upload(ruta, archivo, { contentType: archivo.type, upsert: false });

            if (errorArchivo) {
                boton.disabled = false;
                boton.textContent = 'Enviar postulación';
                console.error('[El Jardín del Té] Falló subir la hoja de vida:', errorArchivo);
                responderEnFormulario('empleo-resultado',
                    'No pudimos subir tu hoja de vida. Revisa que sea PDF o Word y que pese menos de 5 MB.', 'error');
                return;
            }

            const postulacion = {
                nombre: document.getElementById('empleo-nombre').value.trim(),
                correo: document.getElementById('empleo-correo').value.trim(),
                telefono: document.getElementById('empleo-telefono').value.trim(),
                cargo: document.getElementById('empleo-cargo').value,
                mensaje: document.getElementById('empleo-mensaje').value.trim() || null,
                archivo_ruta: ruta,
                archivo_nombre: archivo.name,
                autoriza_datos: document.getElementById('empleo-autoriza').checked
            };

            const { error: errorDatos } = await clienteSupabase
                .from('postulaciones')
                .insert([postulacion]);

            boton.disabled = false;
            boton.textContent = 'Enviar postulación';

            if (errorDatos) {
                await clienteSupabase.storage.from('hojas-de-vida').remove([ruta]);
                responderEnFormulario('empleo-resultado',
                    explicarError('guardar la postulación', errorDatos), 'error');
                return;
            }

            formulario.reset();
            responderEnFormulario('empleo-resultado',
                '¡Gracias! Recibimos tu postulación y tu hoja de vida. Te escribimos si se abre una vacante que encaje contigo.', 'exito');
            mostrarMensajeFlotante('¡Postulación enviada!');
        });
    }

    function iniciarCarrusel() {
        const track = document.getElementById('carrusel-track');
        const botonNext = document.getElementById('carrusel-next');
        const botonPrev = document.getElementById('carrusel-prev');
        if (!track || !botonNext || !botonPrev) return;

        let indiceActual = 0;

        function actualizarPosicionCarrusel() {
            const imagenes = track.children;
            if (!imagenes.length) return;
            if (indiceActual >= imagenes.length) indiceActual = 0;
            const anchoImagen = imagenes[0].getBoundingClientRect().width;
            track.style.transform = 'translateX(-' + (indiceActual * anchoImagen) + 'px)';
        }

        botonNext.addEventListener('click', function () {
            const total = track.children.length;
            if (!total) return;
            indiceActual = (indiceActual + 1) % total;
            actualizarPosicionCarrusel();
        });

        botonPrev.addEventListener('click', function () {
            const total = track.children.length;
            if (!total) return;
            indiceActual = (indiceActual - 1 + total) % total;
            actualizarPosicionCarrusel();
        });

        window.addEventListener('resize', actualizarPosicionCarrusel);
    }

    function activarSelectoresTamano() {
        document.addEventListener('change', function (evento) {
            if (!evento.target.classList.contains('selector-tamano')) return;
            const nuevoPrecio = evento.target.value;
            const contenedorBebida = evento.target.closest('li');
            if (contenedorBebida) {
                const precioElemento = contenedorBebida.querySelector('strong');
                if (precioElemento) {
                    precioElemento.textContent = '$' + Number(nuevoPrecio).toLocaleString('es-CO');
                }
            }
        });
    }

    // LIBRITO INTERACTIVO DEL MENÚ
    function iniciarLibroMenu() {
        const paginas = document.querySelectorAll('.pagina-libro');
        const pestanas = document.querySelectorAll('.pestana-btn');
        const btnPrev = document.getElementById('libro-prev');
        const btnNext = document.getElementById('libro-next');
        const indicador = document.getElementById('libro-indicador');

        if (!paginas.length) return;

        let paginaActual = 0;

        function mostrarPagina(indice) {
            paginaActual = indice;
            paginas.forEach(function (pag, i) {
                pag.classList.toggle('activa', i === paginaActual);
            });
            pestanas.forEach(function (pest, i) {
                pest.classList.toggle('activa', i === paginaActual);
            });
            if (indicador) {
                indicador.textContent = 'Página ' + (paginaActual + 1) + ' de ' + paginas.length;
            }
        }

        pestanas.forEach(function (pestana) {
            pestana.addEventListener('click', function () {
                const indice = parseInt(this.getAttribute('data-pagina'), 10);
                mostrarPagina(indice);
            });
        });

        if (btnNext) {
            btnNext.addEventListener('click', function () {
                const siguiente = (paginaActual + 1) % paginas.length;
                mostrarPagina(siguiente);
            });
        }

        if (btnPrev) {
            btnPrev.addEventListener('click', function () {
                const anterior = (paginaActual - 1 + paginas.length) % paginas.length;
                mostrarPagina(anterior);
            });
        }
    }

    // ========================================================
    //  DATOS DE CONTACTO QUE SE EDITAN DESDE EL ADMIN
    //
    //  La dirección, los horarios, el WhatsApp y las redes ya no
    //  están escritos dentro del HTML: viven en la tabla
    //  "configuracion". Cada sitio del HTML donde van lleva un
    //  data-config="clave" y aquí se rellena.
    // ========================================================
    async function cargarConfiguracion() {
        if (typeof clienteSupabase === 'undefined' || !clienteSupabase) return;

        const { data, error } = await clienteSupabase
            .from('configuracion')
            .select('clave, valor');

        if (error || !data) return;   // se quedan los valores del HTML

        data.forEach(function (fila) {
            configuracionSitio[fila.clave] = fila.valor;
        });
        aplicarConfiguracion();
    }

    function aplicarConfiguracion() {
        if (configuracionSitio.whatsapp) {
            NUMERO_WHATSAPP = String(configuracionSitio.whatsapp).replace(/\D/g, '');
        }

        // Texto suelto: <span data-config="direccion">
        document.querySelectorAll('[data-config]').forEach(function (el) {
            const valor = configuracionSitio[el.getAttribute('data-config')];
            if (valor) el.textContent = valor;
        });

        // Enlaces: <a data-config-href="mapa_url">
        document.querySelectorAll('[data-config-href]').forEach(function (el) {
            const valor = configuracionSitio[el.getAttribute('data-config-href')];
            if (valor) el.setAttribute('href', valor);
        });

        // Los enlaces directos a wa.me que están sueltos en el HTML
        if (configuracionSitio.whatsapp) {
            document.querySelectorAll('a[href*="wa.me/"]').forEach(function (a) {
                a.setAttribute('href', 'https://wa.me/' + NUMERO_WHATSAPP);
            });
        }
    }

    // ========================================================
    //  EL LIBRITO DEL MENÚ, ARMADO DESDE LA BASE DE DATOS
    //
    //  Antes las cuatro hojas estaban escritas a mano en menu.html.
    //  Ahora las hojas salen de "menu_categorias", así que agregar
    //  una quinta se hace desde el admin sin tocar código.
    //
    //  Si la base no responde, no se borra nada: se queda el librito
    //  que viene en el HTML, que sirve de respaldo.
    // ========================================================
    function construirLibroMenu() {
        const contenedorPestanas = document.getElementById('libro-pestanas');
        const libro = document.getElementById('libro-menu');
        if (!contenedorPestanas || !libro || !categoriasMenu.length) return;

        const controles = libro.querySelector('.libro-controles');

        contenedorPestanas.textContent = '';
        libro.querySelectorAll('.pagina-libro').forEach(function (p) { p.remove(); });

        categoriasMenu.forEach(function (cat, indice) {
            const pestana = document.createElement('button');
            pestana.type = 'button';
            pestana.className = 'pestana-btn' + (indice === 0 ? ' activa' : '');
            pestana.setAttribute('data-pagina', indice);
            pestana.textContent = (cat.emoji ? cat.emoji + ' ' : '') + (indice + 1) + '. ' + cat.nombre;
            contenedorPestanas.appendChild(pestana);

            const pagina = document.createElement('div');
            pagina.className = 'pagina-libro' + (indice === 0 ? ' activa' : '');

            const encabezado = document.createElement('div');
            encabezado.className = 'pagina-encabezado';
            const h3 = document.createElement('h3');
            h3.textContent = cat.subtitulo || cat.nombre;
            encabezado.appendChild(h3);
            if (cat.subtitulo && cat.subtitulo !== cat.nombre) {
                const span = document.createElement('span');
                span.textContent = cat.nombre;
                encabezado.appendChild(span);
            }
            pagina.appendChild(encabezado);

            const ul = document.createElement('ul');
            ul.className = 'lista-menu';
            ul.setAttribute('data-categoria', cat.nombre);
            pagina.appendChild(ul);

            // Las páginas van antes de los controles de pasar hoja
            if (controles) libro.insertBefore(pagina, controles);
            else libro.appendChild(pagina);
        });

        mostrarMenuDinamico(itemsMenu);
        iniciarLibroMenu();          // vuelve a enganchar pestañas y flechas
        activarSelectoresTamano();
    }

    // ========================================================
    //  BUSCADOR DEL MENÚ
    //
    //  Busca en TODAS las hojas, no solo en la abierta: alguien que
    //  escribe "matcha" no tiene por qué saber en qué página está.
    //  Mientras hay búsqueda, el librito se esconde y se muestra una
    //  lista plana con la hoja a la que pertenece cada resultado.
    // ========================================================
    function sinTildes(texto) {
        return String(texto || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '');   // "té" encuentra "te"
    }

    function activarBuscadorMenu() {
        const campo = document.getElementById('buscar-menu');
        if (!campo) return;

        const caja = document.getElementById('resultados-menu');
        const aviso = document.getElementById('aviso-busqueda');
        const libro = document.getElementById('libro-menu');
        const pestanas = document.getElementById('libro-pestanas');
        const btnLimpiar = document.getElementById('limpiar-busqueda');

        function mostrarLibro(visible) {
            if (libro) libro.hidden = !visible;
            if (pestanas) pestanas.hidden = !visible;
            if (caja) caja.hidden = visible;
        }

        function buscar() {
            const texto = sinTildes(campo.value.trim());
            if (btnLimpiar) btnLimpiar.hidden = texto.length === 0;

            if (texto.length < 2) {
                mostrarLibro(true);
                if (aviso) aviso.textContent = '';
                return;
            }

            const encontrados = itemsMenu.filter(function (item) {
                return sinTildes(item.nombre).includes(texto) ||
                       sinTildes(item.detalle).includes(texto) ||
                       sinTildes(item.categoria).includes(texto);
            });

            mostrarLibro(false);
            if (caja) caja.textContent = '';

            if (!encontrados.length) {
                if (aviso) aviso.textContent = 'No encontramos nada con “' + campo.value.trim() + '”.';
                const vacio = document.createElement('p');
                vacio.className = 'sin-resultados';
                vacio.textContent = 'Prueba con otra palabra, o mira el menú completo quitando la búsqueda.';
                if (caja) caja.appendChild(vacio);
                return;
            }

            if (aviso) {
                aviso.textContent = encontrados.length === 1
                    ? '1 resultado para “' + campo.value.trim() + '”.'
                    : encontrados.length + ' resultados para “' + campo.value.trim() + '”.';
            }

            const ul = document.createElement('ul');
            ul.className = 'lista-menu';
            encontrados.forEach(function (item) {
                const li = document.createElement('li');

                const izquierda = document.createElement('div');
                const nombre = document.createElement('span');
                nombre.textContent = item.detalle && !String(item.detalle).includes('|')
                    ? item.nombre + ' (' + item.detalle + ')'
                    : item.nombre;
                izquierda.appendChild(nombre);

                // De qué hoja del librito salió, para ubicarse
                const origen = document.createElement('small');
                origen.className = 'origen-resultado';
                origen.textContent = item.categoria;
                izquierda.appendChild(origen);

                const precio = document.createElement('strong');
                precio.textContent = '$' + Number(precioDeItem(item)).toLocaleString('es-CO');

                li.appendChild(izquierda);
                li.appendChild(precio);
                ul.appendChild(li);
            });
            if (caja) caja.appendChild(ul);
        }

        // Cuando hay varios tamaños ("Pequeño:9000 | Tetera:33000")
        // se muestra el más barato, que es el precio "desde".
        function precioDeItem(item) {
            if (item.detalle && String(item.detalle).includes('|')) {
                const precios = String(item.detalle).split('|')
                    .map(function (op) { return parseInt(String(op).split(':')[1], 10); })
                    .filter(function (n) { return !isNaN(n); });
                if (precios.length) return Math.min.apply(null, precios);
            }
            return item.precio;
        }

        campo.addEventListener('input', buscar);
        if (btnLimpiar) {
            btnLimpiar.addEventListener('click', function () {
                campo.value = '';
                campo.focus();
                buscar();
            });
        }
        campo.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { campo.value = ''; buscar(); }
        });
    }

    // ========================================================
    //  FRANJAS DE HORARIO Y CUPOS DE LAS EXPERIENCIAS
    // ========================================================
    let sesionesPorActividad = {};

    const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
                   'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    // La fecha viene como "2026-12-13". Si se le pasa esa cadena a
    // new Date() se interpreta como UTC y en Colombia (UTC-5) se
    // muestra el día anterior. Por eso se parte a mano.
    function fechaDesdeTexto(texto) {
        const p = String(texto).split('-');
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    function fechaLarga(texto) {
        const d = fechaDesdeTexto(texto);
        return DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()];
    }

    function horaBonita(hora) {
        if (!hora) return '';
        const partes = String(hora).split(':');
        let h = Number(partes[0]);
        const m = partes[1] || '00';
        const sufijo = h >= 12 ? 'PM' : 'AM';
        h = h % 12; if (h === 0) h = 12;
        return h + ':' + m + ' ' + sufijo;
    }

    function franjaBonita(sesion) {
        const inicio = horaBonita(sesion.hora_inicio);
        return sesion.hora_fin ? inicio + ' a ' + horaBonita(sesion.hora_fin) : inicio;
    }

    async function cargarSesionesExperiencias() {
        if (typeof clienteSupabase === 'undefined' || !clienteSupabase) return;
        if (!document.getElementById('contenedor-actividades')) return;

        // Solo de hoy en adelante: nadie quiere inscribirse a algo
        // que ya pasó. toISOString da la fecha en UTC, así que se
        // arma a mano con la fecha local.
        const hoy = new Date();
        const hoyTexto = hoy.getFullYear() + '-' +
            String(hoy.getMonth() + 1).padStart(2, '0') + '-' +
            String(hoy.getDate()).padStart(2, '0');

        const { data, error } = await clienteSupabase
            .from('cupos_experiencia')
            .select('*')
            .gte('fecha', hoyTexto)
            .neq('estado', 'cancelada')
            .order('fecha', { ascending: true })
            .order('hora_inicio', { ascending: true });

        if (error || !data) return;

        sesionesPorActividad = {};
        data.forEach(function (s) {
            if (!sesionesPorActividad[s.actividad_id]) sesionesPorActividad[s.actividad_id] = [];
            sesionesPorActividad[s.actividad_id].push(s);
        });
        mostrarActividades();
    }

    function pintarFranjas(contenedor, actividadId) {
        const sesiones = sesionesPorActividad[actividadId] || [];

        const titulo = document.createElement('p');
        titulo.className = 'titulo-franjas';
        titulo.textContent = 'Próximas fechas';
        contenedor.appendChild(titulo);

        if (!sesiones.length) {
            const vacio = document.createElement('p');
            vacio.className = 'sin-franjas';
            vacio.textContent = 'Todavía no hay fechas publicadas. Escríbenos por WhatsApp y te contamos.';
            contenedor.appendChild(vacio);
            return false;
        }

        const lista = document.createElement('div');
        lista.className = 'lista-franjas';

        sesiones.forEach(function (s) {
            const libres = Number(s.cupos_disponibles);
            const agotada = libres <= 0 || s.estado === 'cerrada';

            const fila = document.createElement('button');
            fila.type = 'button';
            fila.className = 'franja' + (agotada ? ' agotada' : '');
            fila.disabled = agotada;
            fila.setAttribute('data-sesion', s.sesion_id);
            fila.setAttribute('data-actividad', actividadId);

            const cuando = document.createElement('span');
            cuando.className = 'franja-cuando';
            cuando.textContent = fechaLarga(s.fecha) + ' · ' + franjaBonita(s);
            fila.appendChild(cuando);

            const cupos = document.createElement('span');
            cupos.className = 'franja-cupos' + (!agotada && libres <= 3 ? ' pocos' : '');
            if (s.estado === 'cerrada') {
                cupos.textContent = 'Inscripciones cerradas';
            } else if (libres <= 0) {
                cupos.textContent = 'Sin cupos';
            } else if (libres === 1) {
                cupos.textContent = '¡Último cupo!';
            } else {
                cupos.textContent = libres + ' cupos';
            }
            fila.appendChild(cupos);

            if (s.nota) {
                const nota = document.createElement('small');
                nota.className = 'franja-nota';
                nota.textContent = s.nota;
                fila.appendChild(nota);
            }

            lista.appendChild(fila);
        });

        contenedor.appendChild(lista);
        return true;
    }

    // ========================================================
    //  FORMULARIO PARA PEDIR UN CUPO
    //
    //  Se guarda como "pendiente" y además se abre WhatsApp. El cupo
    //  NO se descuenta aquí: solo cuando el café confirma desde el
    //  panel. Así nadie bloquea cupos sin haber hablado con nadie.
    // ========================================================
    function abrirFormularioCupo(sesionId, actividadId) {
        const anterior = document.getElementById('panel-cupo');
        if (anterior) anterior.remove();

        const sesiones = sesionesPorActividad[actividadId] || [];
        const sesion = sesiones.filter(function (s) {
            return String(s.sesion_id) === String(sesionId);
        })[0];
        if (!sesion) return;

        const actividad = calendarioActividades.filter(function (a) {
            return String(a.identificador) === String(actividadId);
        })[0];
        const nombreActividad = actividad ? actividad.titulo : 'la experiencia';

        const fondo = document.createElement('div');
        fondo.className = 'fondo-panel';
        fondo.id = 'panel-cupo';

        const panel = document.createElement('div');
        panel.className = 'panel-cupo';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-label', 'Pedir cupo para ' + nombreActividad);

        panel.appendChild(crearTitulo('h3', nombreActividad));
        const cuando = crearTitulo('p', fechaLarga(sesion.fecha) + ' · ' + franjaBonita(sesion));
        cuando.className = 'panel-cuando';
        panel.appendChild(cuando);

        const disponibles = crearTitulo('p', 'Quedan ' + sesion.cupos_disponibles + ' cupos.');
        disponibles.className = 'panel-cupos';
        panel.appendChild(disponibles);

        const form = document.createElement('form');
        form.className = 'formulario-reserva formulario-cupo';
        form.id = 'form-cupo';

        form.appendChild(crearCampo('text', 'cupo-nombre', 'Nombre completo', 'Tu nombre completo', true));
        form.appendChild(crearCampo('tel', 'cupo-telefono', 'Teléfono / WhatsApp (10 dígitos)', 'Ej: 3115811518', true, {
            inputmode: 'numeric', pattern: '[0-9]{10}', minlength: '10', maxlength: '10',
            title: 'Ingresa exactamente 10 dígitos, sin espacios ni guiones'
        }));
        form.appendChild(crearCampo('email', 'cupo-correo', 'Correo electrónico (opcional)', 'correo@ejemplo.com', false));

        const etiquetaPersonas = document.createElement('label');
        etiquetaPersonas.setAttribute('for', 'cupo-personas');
        etiquetaPersonas.textContent = '¿Para cuántas personas?';
        form.appendChild(etiquetaPersonas);

        const selectPersonas = document.createElement('select');
        selectPersonas.id = 'cupo-personas';
        selectPersonas.required = true;
        const tope = Math.min(Number(sesion.cupos_disponibles), 8);
        for (let i = 1; i <= tope; i++) {
            const op = document.createElement('option');
            op.value = i;
            op.textContent = i === 1 ? '1 persona' : i + ' personas';
            selectPersonas.appendChild(op);
        }
        form.appendChild(selectPersonas);

        const etiquetaNotas = document.createElement('label');
        etiquetaNotas.setAttribute('for', 'cupo-notas');
        etiquetaNotas.textContent = 'Algo que debamos saber (opcional)';
        form.appendChild(etiquetaNotas);
        const notas = document.createElement('textarea');
        notas.id = 'cupo-notas';
        notas.rows = 2;
        notas.placeholder = 'Alergias, celebración, si vienes con niños…';
        form.appendChild(notas);

        const casilla = document.createElement('label');
        casilla.className = 'campo-casilla';
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.id = 'cupo-autoriza';
        check.required = true;
        const textoCasilla = document.createElement('span');
        textoCasilla.appendChild(document.createTextNode(
            'Autorizo a El Jardín del Té a usar mis datos para gestionar esta inscripción, según su '));
        const enlacePolitica = document.createElement('a');
        enlacePolitica.href = 'politica-datos.html';
        enlacePolitica.target = '_blank';
        enlacePolitica.rel = 'noopener';
        enlacePolitica.textContent = 'política de tratamiento de datos';
        textoCasilla.appendChild(enlacePolitica);
        textoCasilla.appendChild(document.createTextNode('.'));
        casilla.appendChild(check);
        casilla.appendChild(textoCasilla);
        form.appendChild(casilla);

        const acciones = document.createElement('div');
        acciones.className = 'acciones-panel';
        const enviar = document.createElement('button');
        enviar.type = 'submit';
        enviar.className = 'boton-primario';
        enviar.id = 'cupo-enviar';
        enviar.textContent = 'Pedir mi cupo';
        const cancelar = document.createElement('button');
        cancelar.type = 'button';
        cancelar.className = 'btn-cancelar';
        cancelar.textContent = 'Cancelar';
        acciones.appendChild(enviar);
        acciones.appendChild(cancelar);
        form.appendChild(acciones);

        const resultado = document.createElement('p');
        resultado.className = 'mensaje-formulario';
        resultado.id = 'cupo-resultado';
        form.appendChild(resultado);

        panel.appendChild(form);
        fondo.appendChild(panel);
        document.body.appendChild(fondo);
        document.body.classList.add('sin-scroll');

        const cerrar = function () {
            fondo.remove();
            document.body.classList.remove('sin-scroll');
            document.removeEventListener('keydown', alEscape);
        };
        const alEscape = function (e) { if (e.key === 'Escape') cerrar(); };
        document.addEventListener('keydown', alEscape);
        cancelar.addEventListener('click', cerrar);
        fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(); });

        document.getElementById('cupo-nombre').focus();

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            enviarSolicitudCupo(sesion, nombreActividad, enviar, cerrar);
        });
    }

    function crearTitulo(etiqueta, texto) {
        const el = document.createElement(etiqueta);
        el.textContent = texto;
        return el;
    }

    function crearCampo(tipo, id, etiquetaTexto, marcador, obligatorio, extras) {
        const envoltura = document.createDocumentFragment();
        const etiqueta = document.createElement('label');
        etiqueta.setAttribute('for', id);
        etiqueta.textContent = etiquetaTexto;
        const campo = document.createElement('input');
        campo.type = tipo;
        campo.id = id;
        campo.placeholder = marcador || '';
        if (obligatorio) campo.required = true;
        if (extras) {
            Object.keys(extras).forEach(function (k) { campo.setAttribute(k, extras[k]); });
        }
        envoltura.appendChild(etiqueta);
        envoltura.appendChild(campo);
        return envoltura;
    }

    async function enviarSolicitudCupo(sesion, nombreActividad, boton, cerrar) {
        const decir = function (texto, tipo) {
            const caja = document.getElementById('cupo-resultado');
            if (!caja) return;
            caja.textContent = texto;
            caja.className = 'mensaje-formulario ' + (tipo || '');
        };

        if (typeof clienteSupabase === 'undefined' || !clienteSupabase) {
            decir('No hay conexión con la base de datos. Escríbenos por WhatsApp.', 'error');
            return;
        }

        const personas = Number(document.getElementById('cupo-personas').value);

        boton.disabled = true;
        boton.textContent = 'Enviando...';
        decir('', '');

        // Se vuelve a mirar el cupo justo antes de guardar: entre que
        // la persona abrió el formulario y le dio enviar, alguien más
        // pudo haberse llevado los últimos puestos.
        const { data: fresca } = await clienteSupabase
            .from('cupos_experiencia')
            .select('cupos_disponibles, estado')
            .eq('sesion_id', sesion.sesion_id)
            .single();

        if (fresca && (fresca.estado === 'cerrada' || Number(fresca.cupos_disponibles) < personas)) {
            boton.disabled = false;
            boton.textContent = 'Pedir mi cupo';
            decir('Se acaban de ocupar cupos: ahora quedan ' + (fresca.cupos_disponibles || 0) +
                  '. Cambia el número de personas o escoge otra fecha.', 'error');
            cargarSesionesExperiencias();
            return;
        }

        const solicitud = {
            sesion_id: sesion.sesion_id,
            nombre: document.getElementById('cupo-nombre').value.trim(),
            telefono: document.getElementById('cupo-telefono').value.trim(),
            correo: document.getElementById('cupo-correo').value.trim() || null,
            personas: personas,
            notas: document.getElementById('cupo-notas').value.trim() || null,
            autoriza_datos: document.getElementById('cupo-autoriza').checked,
            estado: 'pendiente'
        };

        const { error } = await clienteSupabase.from('reservas_experiencia').insert([solicitud]);

        boton.disabled = false;
        boton.textContent = 'Pedir mi cupo';

        if (error) {
            decir(explicarError('registrar la solicitud de cupo', error), 'error');
            return;
        }

        decir('¡Listo! Tu solicitud quedó registrada. Te confirmamos el cupo por WhatsApp.', 'exito');
        mostrarMensajeFlotante('Solicitud enviada para ' + nombreActividad);

        const mensaje = '¡Hola El Jardín del Té! Quiero reservar cupo para *' + nombreActividad + '*:\n\n' +
            '• *Fecha:* ' + fechaLarga(sesion.fecha) + '\n' +
            '• *Hora:* ' + franjaBonita(sesion) + '\n' +
            '• *Nombre:* ' + solicitud.nombre + '\n' +
            '• *Teléfono:* ' + solicitud.telefono + '\n' +
            '• *Personas:* ' + solicitud.personas +
            (solicitud.notas ? '\n• *Notas:* ' + solicitud.notas : '');

        setTimeout(function () {
            window.open(enlaceWhatsApp(mensaje), '_blank');
            cerrar();
            cargarSesionesExperiencias();
        }, 1200);
    }

    function iniciarPagina() {
        cargarConfiguracion();
        cargarDatosDesdeSupabase();
        cargarSesionesExperiencias();
        iniciarCarrusel();
        iniciarLibroMenu();
        activarMenuResponsive();
        activarBotonesDeLaPagina();
        activarSelectoresTamano();
        activarFormularioPQRS();
        activarFormularioEmpleo();
        activarBuscadorMenu();
    }

    document.addEventListener('DOMContentLoaded', iniciarPagina);
})();