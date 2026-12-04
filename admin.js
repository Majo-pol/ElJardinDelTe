(function () {
    'use strict';

    const seccionLogin = document.getElementById('seccion-login');
    const seccionPanel = document.getElementById('seccion-panel');
    const btnCerrar = document.getElementById('btn-cerrar-sesion');
    const errorLogin = document.getElementById('error-login');

    let editandoProdId = null;
    let editandoActId = null;
    let editandoMenuId = null;
    let itemsMenuCache = [];
    let diapoActual = 0;

    function notificar(texto) {
        const n = document.getElementById('notificacion');
        n.textContent = texto;
        n.classList.add('visible');
        setTimeout(function () { n.classList.remove('visible'); }, 3000);
    }

    function formatoCOP(valor) {
        const num = parseInt(valor, 10);
        return isNaN(num) ? '$0' : '$' + num.toLocaleString('es-CO');
    }

    function fechaBonita(valor) {
        if (!valor) return '';
        return new Date(valor).toLocaleString('es-CO', {
            day: '2-digit', month: '2-digit', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    }

    function normalizarTexto(texto) {
        return (texto || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    // ====================================================
    //  NAVEGACIÓN POR DIAPOSITIVAS
    // ====================================================
    const diapositivas = document.querySelectorAll('.diapositiva-admin');
    const tabs = document.querySelectorAll('.diapo-tab');
    const indicadorDiapo = document.getElementById('diapo-indicador');

    function irADiapositiva(indice) {
        diapoActual = indice;
        diapositivas.forEach(function (d, i) {
            d.classList.toggle('activa', i === diapoActual);
        });
        tabs.forEach(function (t, i) {
            t.classList.toggle('activa', i === diapoActual);
        });
        indicadorDiapo.textContent = 'Diapositiva ' + (diapoActual + 1) + ' de ' + diapositivas.length;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            irADiapositiva(parseInt(this.getAttribute('data-diapo'), 10));
        });
    });

    document.getElementById('diapo-prev').addEventListener('click', function () {
        irADiapositiva((diapoActual - 1 + diapositivas.length) % diapositivas.length);
    });

    document.getElementById('diapo-next').addEventListener('click', function () {
        irADiapositiva((diapoActual + 1) % diapositivas.length);
    });

    // ====================================================
    //  VISTAS PREVIAS EN VIVO
    // ====================================================
    function actualizarPreviaProducto() {
        document.getElementById('prev-prod-nombre').textContent =
            document.getElementById('prod-nombre').value.trim() || 'Nombre de tu producto';
        document.getElementById('prev-prod-desc').textContent =
            document.getElementById('prod-desc').value.trim() || 'Aquí aparecerá la descripción apetitosa que escribas para tus clientes.';
        document.getElementById('prev-prod-precio').textContent =
            formatoCOP(document.getElementById('prod-precio').value);
        const urlImg = document.getElementById('prod-img').value.trim();
        document.getElementById('prev-prod-img').src = urlImg || 'imagenes/producto-01.jpg';
    }

    function actualizarPreviaActividad() {
        document.getElementById('prev-act-titulo').textContent =
            document.getElementById('act-titulo').value.trim() || 'Título del taller';
        document.getElementById('prev-act-horario').textContent =
            document.getElementById('act-horario').value.trim() || 'Fecha por definir';
        document.getElementById('prev-act-desc').textContent =
            document.getElementById('act-desc').value.trim() || 'Aquí verás los detalles de tu actividad tal como los leerán los clientes.';
        const urlImg = document.getElementById('act-img').value.trim();
        document.getElementById('prev-act-img').src = urlImg || 'imagenes/actividad-01.jpg';
    }

    function actualizarPreviaMenu() {
        document.getElementById('prev-menu-categoria').textContent =
            document.getElementById('menu-categoria').value;
        document.getElementById('prev-menu-nombre').textContent =
            document.getElementById('menu-nombre').value.trim() || 'Nombre del producto';
        document.getElementById('prev-menu-detalle').textContent =
            document.getElementById('menu-detalle').value.trim();
        document.getElementById('prev-menu-precio').textContent =
            formatoCOP(document.getElementById('menu-precio').value);
    }

    ['prod-nombre', 'prod-desc', 'prod-precio', 'prod-img'].forEach(function (id) {
        document.getElementById(id).addEventListener('input', actualizarPreviaProducto);
    });
    ['act-titulo', 'act-horario', 'act-desc', 'act-img'].forEach(function (id) {
        document.getElementById(id).addEventListener('input', actualizarPreviaActividad);
    });
    ['menu-categoria', 'menu-nombre', 'menu-detalle', 'menu-precio'].forEach(function (id) {
        document.getElementById(id).addEventListener('input', actualizarPreviaMenu);
        document.getElementById(id).addEventListener('change', actualizarPreviaMenu);
    });

    // ====================================================
    //  CRUD: PRODUCTOS, ACTIVIDADES Y MENÚ
    // ====================================================
    function crearFilaAdmin(textoPrincipal, alEditar, alBorrar) {
        const fila = document.createElement('div');
        fila.className = 'admin-item-fila';

        const texto = document.createElement('span');
        texto.textContent = textoPrincipal;

        const acciones = document.createElement('div');
        acciones.className = 'admin-item-acciones';

        const btnEd = document.createElement('button');
        btnEd.type = 'button';
        btnEd.className = 'btn-mini btn-mini-editar';
        btnEd.textContent = 'Editar';
        btnEd.onclick = alEditar;

        const btnDel = document.createElement('button');
        btnDel.type = 'button';
        btnDel.className = 'btn-mini btn-mini-borrar';
        btnDel.textContent = 'Eliminar';
        btnDel.onclick = alBorrar;

        acciones.appendChild(btnEd);
        acciones.appendChild(btnDel);
        fila.appendChild(texto);
        fila.appendChild(acciones);
        return fila;
    }

    async function cargarListasAdmin() {
        const listaProd = document.getElementById('lista-admin-productos');
        listaProd.textContent = '';
        const { data: prods } = await clienteSupabase.from('productos').select('*').order('id');
        if (prods) {
            prods.forEach(function (p) {
                const fila = crearFilaAdmin(
                    p.nombre + ' (' + formatoCOP(p.precio) + ')',
                    function () {
                        editandoProdId = p.id;
                        document.getElementById('prod-nombre').value = p.nombre || '';
                        document.getElementById('prod-desc').value = p.descripcion || '';
                        document.getElementById('prod-precio').value = p.precio || '';
                        document.getElementById('prod-img').value = p.imagen_url || '';
                        document.getElementById('btn-submit-prod').textContent = 'Actualizar Producto';
                        document.getElementById('btn-cancelar-prod').style.display = 'inline-block';
                        actualizarPreviaProducto();
                        window.scrollTo({ top: 140, behavior: 'smooth' });
                    },
                    async function () {
                        if (!confirm('¿Eliminar "' + p.nombre + '"?')) return;
                        await clienteSupabase.from('productos').delete().eq('id', p.id);
                        notificar('Producto eliminado');
                        cargarListasAdmin();
                    }
                );
                listaProd.appendChild(fila);
            });
        }

        const listaAct = document.getElementById('lista-admin-actividades');
        listaAct.textContent = '';
        const { data: acts } = await clienteSupabase.from('actividades').select('*').order('id');
        if (acts) {
            acts.forEach(function (a) {
                const fila = crearFilaAdmin(
                    a.titulo + ' — ' + a.horario,
                    function () {
                        editandoActId = a.id;
                        document.getElementById('act-titulo').value = a.titulo || '';
                        document.getElementById('act-horario').value = a.horario || '';
                        document.getElementById('act-desc').value = a.descripcion || '';
                        document.getElementById('act-img').value = a.imagen_url || '';
                        document.getElementById('btn-submit-act').textContent = 'Actualizar Actividad';
                        document.getElementById('btn-cancelar-act').style.display = 'inline-block';
                        actualizarPreviaActividad();
                        window.scrollTo({ top: 140, behavior: 'smooth' });
                    },
                    async function () {
                        if (!confirm('¿Eliminar "' + a.titulo + '"?')) return;
                        await clienteSupabase.from('actividades').delete().eq('id', a.id);
                        notificar('Actividad eliminada');
                        cargarListasAdmin();
                    }
                );
                listaAct.appendChild(fila);
            });
        }

        cargarListaMenu();
    }

    async function cargarListaMenu() {
        const { data, error } = await clienteSupabase
            .from('menu_items')
            .select('*')
            .order('categoria', { ascending: true })
            .order('id', { ascending: true });

        const contenedor = document.getElementById('lista-admin-menu');
        if (error) {
            contenedor.textContent = 'Ejecuta el script SQL de menu_items en Supabase para activar la edición del menú.';
            return;
        }
        itemsMenuCache = data || [];
        pintarListaMenu();
    }

    function pintarListaMenu() {
        const contenedor = document.getElementById('lista-admin-menu');
        const filtro = document.getElementById('filtro-menu-admin').value;
        const inputBuscador = document.getElementById('buscador-menu-admin');
        const termino = normalizarTexto(inputBuscador ? inputBuscador.value.trim() : '');
        contenedor.textContent = '';

        const filtrados = itemsMenuCache.filter(function (item) {
            const coincideCategoria = (filtro === 'Todas') || (item.categoria === filtro);
            if (!coincideCategoria) return false;

            if (!termino) return true;
            const textoItem = normalizarTexto(item.nombre + ' ' + (item.detalle || '') + ' ' + item.categoria);
            return textoItem.includes(termino);
        });

        if (filtrados.length === 0) {
            const vacio = document.createElement('p');
            vacio.style.color = 'var(--texto-secundario)';
            vacio.textContent = termino
                ? 'No se encontraron productos que coincidan con "' + inputBuscador.value.trim() + '".'
                : 'Aún no hay productos guardados en esta categoría.';
            contenedor.appendChild(vacio);
            return;
        }

        filtrados.forEach(function (item) {
            const etiqueta = '[' + item.categoria + '] ' + item.nombre +
                (item.detalle ? ' (' + item.detalle + ')' : '') + ' — ' + formatoCOP(item.precio);

            const fila = crearFilaAdmin(
                etiqueta,
                function () {
                    editandoMenuId = item.id;
                    document.getElementById('menu-categoria').value = item.categoria;
                    document.getElementById('menu-nombre').value = item.nombre;
                    document.getElementById('menu-detalle').value = item.detalle || '';
                    document.getElementById('menu-precio').value = item.precio;
                    document.getElementById('btn-submit-menu').textContent = 'Actualizar en Menú';
                    document.getElementById('btn-cancelar-menu').style.display = 'inline-block';
                    actualizarPreviaMenu();
                    window.scrollTo({ top: 140, behavior: 'smooth' });
                },
                async function () {
                    if (!confirm('¿Quitar "' + item.nombre + '" del menú?')) return;
                    await clienteSupabase.from('menu_items').delete().eq('id', item.id);
                    notificar('Eliminado del menú');
                    cargarListaMenu();
                }
            );
            contenedor.appendChild(fila);
        });
    }

    document.getElementById('filtro-menu-admin').addEventListener('change', pintarListaMenu);
    document.getElementById('buscador-menu-admin').addEventListener('input', pintarListaMenu);

    function resetearFormProd() {
        editandoProdId = null;
        document.getElementById('form-nuevo-producto').reset();
        document.getElementById('btn-submit-prod').textContent = 'Guardar Producto';
        document.getElementById('btn-cancelar-prod').style.display = 'none';
        actualizarPreviaProducto();
    }

    function resetearFormAct() {
        editandoActId = null;
        document.getElementById('form-nueva-actividad').reset();
        document.getElementById('btn-submit-act').textContent = 'Guardar Actividad';
        document.getElementById('btn-cancelar-act').style.display = 'none';
        actualizarPreviaActividad();
    }

    function resetearFormMenu() {
        editandoMenuId = null;
        document.getElementById('form-nuevo-menu').reset();
        document.getElementById('btn-submit-menu').textContent = 'Agregar al Menú';
        document.getElementById('btn-cancelar-menu').style.display = 'none';
        actualizarPreviaMenu();
    }

    document.getElementById('btn-cancelar-prod').addEventListener('click', resetearFormProd);
    document.getElementById('btn-cancelar-act').addEventListener('click', resetearFormAct);
    document.getElementById('btn-cancelar-menu').addEventListener('click', resetearFormMenu);

    document.getElementById('form-nuevo-producto').addEventListener('submit', async function (e) {
        e.preventDefault();
        const datos = {
            nombre: document.getElementById('prod-nombre').value.trim(),
            descripcion: document.getElementById('prod-desc').value.trim(),
            precio: parseInt(document.getElementById('prod-precio').value, 10),
            imagen_url: document.getElementById('prod-img').value.trim()
        };
        const res = editandoProdId
            ? await clienteSupabase.from('productos').update(datos).eq('id', editandoProdId)
            : await clienteSupabase.from('productos').insert([datos]);

        if (!res.error) {
            notificar(editandoProdId ? '¡Producto actualizado!' : '¡Producto guardado!');
            resetearFormProd();
            cargarListasAdmin();
        } else {
            notificar('Error al guardar: ' + res.error.message);
        }
    });

    document.getElementById('form-nueva-actividad').addEventListener('submit', async function (e) {
        e.preventDefault();
        const datos = {
            titulo: document.getElementById('act-titulo').value.trim(),
            horario: document.getElementById('act-horario').value.trim(),
            descripcion: document.getElementById('act-desc').value.trim(),
            imagen_url: document.getElementById('act-img').value.trim()
        };
        const res = editandoActId
            ? await clienteSupabase.from('actividades').update(datos).eq('id', editandoActId)
            : await clienteSupabase.from('actividades').insert([datos]);

        if (!res.error) {
            notificar(editandoActId ? '¡Actividad actualizada!' : '¡Actividad guardada!');
            resetearFormAct();
            cargarListasAdmin();
        } else {
            notificar('Error al guardar: ' + res.error.message);
        }
    });

    document.getElementById('form-nuevo-menu').addEventListener('submit', async function (e) {
        e.preventDefault();
        const datos = {
            categoria: document.getElementById('menu-categoria').value,
            nombre: document.getElementById('menu-nombre').value.trim(),
            detalle: document.getElementById('menu-detalle').value.trim() || null,
            precio: parseInt(document.getElementById('menu-precio').value, 10)
        };
        const res = editandoMenuId
            ? await clienteSupabase.from('menu_items').update(datos).eq('id', editandoMenuId)
            : await clienteSupabase.from('menu_items').insert([datos]);

        if (!res.error) {
            notificar(editandoMenuId ? '¡Ítem del menú actualizado!' : '¡Agregado al menú!');
            resetearFormMenu();
            cargarListaMenu();
        } else {
            notificar('Error al guardar: ' + res.error.message);
        }
    });

    // ====================================================
    //  BUZÓN: PQRS Y POSTULACIONES
    // ====================================================
    function filaPlegable(titulo, subtitulo) {
        const caja = document.createElement('details');
        caja.className = 'tarjeta-solicitud';
        const resumen = document.createElement('summary');

        const fuerte = document.createElement('strong');
        fuerte.textContent = titulo;
        resumen.appendChild(fuerte);

        const menor = document.createElement('span');
        menor.className = 'solicitud-meta';
        menor.textContent = subtitulo;
        resumen.appendChild(menor);

        caja.appendChild(resumen);
        return caja;
    }

    function lineaDato(etiqueta, valor) {
        const p = document.createElement('p');
        const b = document.createElement('strong');
        b.textContent = etiqueta + ': ';
        p.appendChild(b);
        p.appendChild(document.createTextNode(valor || '—'));
        return p;
    }

    async function cargarPQRS() {
        const contenedor = document.getElementById('lista-admin-pqrs');
        const contador = document.getElementById('contador-pqrs');
        const filtro = document.getElementById('filtro-pqrs-admin');
        if (!contenedor) return;
        contenedor.textContent = '';

        let consulta = clienteSupabase.from('pqrs').select('*');
        const cual = filtro ? filtro.value : 'activas';
        // "activas" es lo que uno quiere ver al abrir el panel: todo
        // menos lo archivado. Archivar no borra, solo quita de en medio.
        if (cual === 'activas') consulta = consulta.neq('estado', 'Archivada');
        else if (cual !== 'todas') consulta = consulta.eq('estado', cual);

        const { data, error } = await consulta.order('creado_en', { ascending: false });

        if (error) {
            contador.textContent = 'No se pudo cargar PQRS.';
            return;
        }
        if (!data || data.length === 0) {
            contador.textContent = 'No hay solicitudes en este filtro.';
            return;
        }

        // Los adjuntos de todas las PQRS de un solo viaje, en vez de
        // una consulta por cada una.
        const adjuntosPorRadicado = {};
        const { data: adjuntos } = await clienteSupabase
            .from('pqrs_archivos').select('*').order('creado_en');
        (adjuntos || []).forEach(function (a) {
            if (!adjuntosPorRadicado[a.radicado]) adjuntosPorRadicado[a.radicado] = [];
            adjuntosPorRadicado[a.radicado].push(a);
        });

        const pendientes = data.filter(function (s) { return s.estado === 'Recibida'; }).length;
        contador.textContent = data.length + ' en este filtro' +
            (pendientes ? ' · ' + pendientes + ' sin atender' : '');

        data.forEach(function (s) {
            const misArchivos = adjuntosPorRadicado[s.radicado] || [];
            const caja = filaPlegable(
                s.tipo + ' — ' + s.nombre + (misArchivos.length ? '  📎' + misArchivos.length : ''),
                s.radicado + ' · ' + fechaBonita(s.creado_en) + ' · ' +
                (s.estado === 'Recibida' ? 'SIN ATENDER' : s.estado)
            );

            caja.appendChild(lineaDato('Correo', s.correo));
            caja.appendChild(lineaDato('Teléfono', s.telefono));

            const mensaje = document.createElement('p');
            mensaje.className = 'solicitud-mensaje';
            mensaje.textContent = s.mensaje;
            caja.appendChild(mensaje);

            if (misArchivos.length) {
                const titulo = document.createElement('p');
                titulo.className = 'nota-admin';
                titulo.textContent = 'Evidencias adjuntas:';
                caja.appendChild(titulo);

                const fila = document.createElement('div');
                fila.className = 'acciones-fila-admin';
                misArchivos.forEach(function (a) {
                    const btn = botonMini('📎 ' + a.nombre, 'Abrir evidencia', async function () {
                        // El bucket es privado: no hay enlace fijo. Se pide
                        // uno firmado que sirve 60 segundos, para que la
                        // foto de un cliente no quede en una URL reenviable.
                        btn.disabled = true;
                        const { data: firmado, error: errF } = await clienteSupabase
                            .storage.from('evidencias-pqrs').createSignedUrl(a.ruta, 60);
                        btn.disabled = false;
                        if (errF || !firmado) { notificar('No se pudo abrir el archivo'); return; }
                        window.open(firmado.signedUrl, '_blank', 'noopener');
                    });
                    fila.appendChild(btn);
                });
                caja.appendChild(fila);
            }

            const acciones = document.createElement('div');
            acciones.className = 'acciones-fila-admin';

            if (s.estado === 'Recibida') {
                acciones.appendChild(botonMini('Marcar como atendida', 'Atendida', async function () {
                    const { error: err } = await clienteSupabase
                        .from('pqrs').update({ estado: 'Atendida' }).eq('id', s.id);
                    if (err) { notificar('No se pudo actualizar'); return; }
                    notificar('PQRS ' + s.radicado + ' marcada como atendida');
                    cargarPQRS();
                }, 'btn-mini-editar'));
            }

            if (s.estado !== 'Archivada') {
                acciones.appendChild(botonMini('Archivar', 'Sacarla de la lista sin borrarla',
                  async function () {
                    const { error: err } = await clienteSupabase
                        .from('pqrs').update({ estado: 'Archivada' }).eq('id', s.id);
                    if (err) { notificar('No se pudo archivar'); return; }
                    notificar('PQRS ' + s.radicado + ' archivada');
                    cargarPQRS();
                }, 'btn-mini-editar'));
            } else {
                acciones.appendChild(botonMini('Desarchivar', 'Devolverla a la lista',
                  async function () {
                    const { error: err } = await clienteSupabase
                        .from('pqrs').update({ estado: 'Atendida' }).eq('id', s.id);
                    if (err) { notificar('No se pudo desarchivar'); return; }
                    cargarPQRS();
                }, 'btn-mini-editar'));
            }

            acciones.appendChild(botonMini('Eliminar', 'Solo para pruebas, spam o si el titular lo pide',
              async function () {
                // Se avisa en serio: una PQRS borrada es la prueba de que
                // ustedes respondieron, y no se puede recuperar.
                const aviso = '¿Eliminar DEFINITIVAMENTE la PQRS ' + s.radicado + ' de ' + s.nombre + '?\n\n' +
                    'Esto no se puede deshacer y se pierde la constancia de que fue atendida.\n' +
                    'Para ordenar el buzón usa "Archivar", que la guarda igual.\n\n' +
                    'Eliminar solo si es una prueba, es spam, o la persona pidió que borraran sus datos.';
                if (!window.confirm(aviso)) return;

                // Primero los archivos del bucket: al borrar la PQRS la
                // base borra sus filas en cascada, y después ya no habría
                // forma de saber qué archivos quedaron sueltos.
                if (misArchivos.length) {
                    await clienteSupabase.storage.from('evidencias-pqrs')
                        .remove(misArchivos.map(function (a) { return a.ruta; }));
                }
                const { error: err } = await clienteSupabase.from('pqrs').delete().eq('id', s.id);
                if (err) { notificar('No se pudo eliminar'); return; }
                notificar('PQRS ' + s.radicado + ' eliminada');
                cargarPQRS();
            }, 'btn-mini-borrar'));

            caja.appendChild(acciones);
            contenedor.appendChild(caja);
        });
    }

    async function cargarPostulaciones() {
        const contenedor = document.getElementById('lista-admin-postulaciones');
        const contador = document.getElementById('contador-postulaciones');
        contenedor.textContent = '';

        const { data, error } = await clienteSupabase
            .from('postulaciones')
            .select('*')
            .order('creado_en', { ascending: false });

        if (error) {
            contador.textContent = 'No se pudo cargar postulaciones.';
            return;
        }
        if (!data || data.length === 0) {
            contador.textContent = 'Todavía no hay postulaciones.';
            return;
        }

        contador.textContent = data.length + ' postulación(es)';

        data.forEach(function (p) {
            const caja = filaPlegable(p.nombre + ' — ' + p.cargo, fechaBonita(p.creado_en));
            caja.appendChild(lineaDato('Correo', p.correo));
            caja.appendChild(lineaDato('Teléfono', p.telefono));

            if (p.mensaje) {
                const mensaje = document.createElement('p');
                mensaje.className = 'solicitud-mensaje';
                mensaje.textContent = p.mensaje;
                caja.appendChild(mensaje);
            }

            if (p.archivo_ruta) {
                const btn = document.createElement('button');
                btn.textContent = 'Abrir hoja de vida';
                btn.className = 'etiqueta-sitio';
                btn.style.cursor = 'pointer';
                btn.style.border = 'none';
                btn.onclick = async function () {
                    btn.disabled = true;
                    const { data: firmado, error: errFirma } = await clienteSupabase
                        .storage
                        .from('hojas-de-vida')
                        .createSignedUrl(p.archivo_ruta, 60);
                    btn.disabled = false;
                    if (errFirma || !firmado) {
                        notificar('No se pudo abrir el archivo');
                        return;
                    }
                    window.open(firmado.signedUrl, '_blank', 'noopener');
                };
                caja.appendChild(btn);

                const nombreArchivo = document.createElement('span');
                nombreArchivo.className = 'solicitud-meta';
                nombreArchivo.textContent = ' ' + (p.archivo_nombre || '');
                caja.appendChild(nombreArchivo);
            }
            contenedor.appendChild(caja);
        });
    }

    // ====================================================
    //  CARRUSEL: CONOCE EL SALÓN
    // ====================================================
    const inputCarruselArchivo = document.getElementById('carrusel-archivo');
    const inputCarruselUrl = document.getElementById('carrusel-url');
    const inputCarruselDesc = document.getElementById('carrusel-desc');
    const prevCarruselImg = document.getElementById('prev-carrusel-img');
    const prevCarruselDesc = document.getElementById('prev-carrusel-desc');

    function actualizarPreviaCarrusel() {
        if (prevCarruselDesc) {
            prevCarruselDesc.textContent = inputCarruselDesc.value.trim() ||
                'Aquí verás el encuadre de tu foto en el carrusel del salón.';
        }
        if (inputCarruselArchivo && inputCarruselArchivo.files && inputCarruselArchivo.files[0]) {
            prevCarruselImg.src = URL.createObjectURL(inputCarruselArchivo.files[0]);
            return;
        }
        if (inputCarruselUrl && inputCarruselUrl.value.trim()) {
            prevCarruselImg.src = inputCarruselUrl.value.trim();
        } else {
            prevCarruselImg.src = 'imagenes/logo.jpg';
        }
    }

    if (inputCarruselArchivo) inputCarruselArchivo.addEventListener('change', actualizarPreviaCarrusel);
    if (inputCarruselUrl) inputCarruselUrl.addEventListener('input', actualizarPreviaCarrusel);
    if (inputCarruselDesc) inputCarruselDesc.addEventListener('input', actualizarPreviaCarrusel);

    async function cargarListaCarrusel() {
        const contenedor = document.getElementById('lista-admin-carrusel');
        if (!contenedor) return;
        contenedor.textContent = '';

        const { data, error } = await clienteSupabase
            .from('carrusel_fotos')
            .select('*')
            .order('id', { ascending: true });

        if (error) {
            contenedor.textContent = 'Ejecuta el script SQL de carrusel_fotos en Supabase para activar esta sección.';
            return;
        }
        if (!data || data.length === 0) {
            const vacio = document.createElement('p');
            vacio.style.color = 'var(--texto-secundario)';
            vacio.textContent = 'Aún no has subido fotos desde el panel (se muestran las fotos por defecto).';
            contenedor.appendChild(vacio);
            return;
        }

        data.forEach(function (foto) {
            const tarjeta = document.createElement('div');
            tarjeta.className = 'tarjeta-miniatura-admin';

            const img = document.createElement('img');
            img.src = foto.imagen_url;
            img.alt = foto.descripcion || 'Foto del salón';

            const pie = document.createElement('div');
            pie.className = 'tarjeta-miniatura-pie';

            const texto = document.createElement('span');
            texto.textContent = foto.descripcion || 'Sin descripción';

            const btnDel = document.createElement('button');
            btnDel.type = 'button';
            btnDel.className = 'btn-mini btn-mini-borrar';
            btnDel.textContent = 'Eliminar foto';
            btnDel.onclick = async function () {
                if (!confirm('¿Quitar esta foto del carrusel?')) return;
                if (foto.archivo_ruta) {
                    await clienteSupabase.storage.from('galeria-salon').remove([foto.archivo_ruta]);
                }
                await clienteSupabase.from('carrusel_fotos').delete().eq('id', foto.id);
                notificar('Foto eliminada del carrusel');
                cargarListaCarrusel();
            };

            pie.appendChild(texto);
            pie.appendChild(btnDel);
            tarjeta.appendChild(img);
            tarjeta.appendChild(pie);
            contenedor.appendChild(tarjeta);
        });
    }

    const formCarrusel = document.getElementById('form-nueva-foto-carrusel');
    if (formCarrusel) {
        formCarrusel.addEventListener('submit', async function (e) {
            e.preventDefault();
            const btn = document.getElementById('btn-submit-carrusel');
            const archivo = inputCarruselArchivo.files[0];
            let imagenUrlFinal = inputCarruselUrl.value.trim();
            let archivoRuta = null;

            if (!archivo && !imagenUrlFinal) {
                notificar('Selecciona una imagen o pega una ruta/URL.');
                return;
            }

            btn.disabled = true;
            btn.textContent = 'Subiendo...';

            if (archivo) {
                const punto = archivo.name.lastIndexOf('.');
                const ext = punto > -1 ? archivo.name.slice(punto).toLowerCase() : '.jpg';
                archivoRuta = 'salon-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + ext;

                const { error: errUpload } = await clienteSupabase
                    .storage
                    .from('galeria-salon')
                    .upload(archivoRuta, archivo, { contentType: archivo.type, upsert: false });

                if (errUpload) {
                    btn.disabled = false;
                    btn.textContent = 'Agregar al Carrusel';
                    notificar('Error al subir imagen: ' + errUpload.message);
                    return;
                }

                const { data: urlPublica } = clienteSupabase
                    .storage
                    .from('galeria-salon')
                    .getPublicUrl(archivoRuta);

                imagenUrlFinal = urlPublica.publicUrl;
            }

            const { error } = await clienteSupabase.from('carrusel_fotos').insert([{
                imagen_url: imagenUrlFinal,
                descripcion: inputCarruselDesc.value.trim(),
                archivo_ruta: archivoRuta
            }]);

            btn.disabled = false;
            btn.textContent = 'Agregar al Carrusel';

            if (!error) {
                notificar('¡Foto agregada al carrusel!');
                formCarrusel.reset();
                actualizarPreviaCarrusel();
                cargarListaCarrusel();
            } else {
                notificar('Error al guardar: ' + error.message);
            }
        });
    }

    // ====================================================
    //  SESIÓN Y ARRANQUE
    // ====================================================
    // ====================================================
    //  SECCIONES (HOJAS) DEL MENÚ
    // ====================================================
    let categoriasAdmin = [];

    function decirEn(id, texto, tipo) {
        const caja = document.getElementById(id);
        if (!caja) return;
        caja.textContent = texto;
        caja.className = 'mensaje-formulario ' + (tipo || '');
    }

    async function cargarCategorias() {
        const { data, error } = await clienteSupabase
            .from('menu_categorias').select('*').order('orden', { ascending: true });
        if (error) {
            decirEn('categoria-resultado', 'No se pudieron cargar las secciones. ¿Ya corriste el script SQL nuevo?', 'error');
            return;
        }
        categoriasAdmin = data || [];
        pintarCategorias();
        llenarSelectoresCategoria();
    }

    // Los dos desplegables de la diapositiva del menú ya no traen las
    // cuatro categorías escritas a mano: se llenan desde la base, así
    // que una sección nueva aparece ahí sola.
    function llenarSelectoresCategoria() {
        const selForm = document.getElementById('menu-categoria');
        const selFiltro = document.getElementById('filtro-menu-admin');

        if (selForm) {
            const elegido = selForm.value;
            selForm.textContent = '';
            categoriasAdmin.forEach(function (c) {
                const op = document.createElement('option');
                op.value = c.nombre;
                op.textContent = c.nombre;
                selForm.appendChild(op);
            });
            if (elegido) selForm.value = elegido;
        }

        if (selFiltro) {
            const elegido = selFiltro.value || 'Todas';
            selFiltro.textContent = '';
            const todas = document.createElement('option');
            todas.value = 'Todas';
            todas.textContent = 'Ver todas las categorías';
            selFiltro.appendChild(todas);
            categoriasAdmin.forEach(function (c) {
                const op = document.createElement('option');
                op.value = c.nombre;
                op.textContent = c.nombre;
                selFiltro.appendChild(op);
            });
            selFiltro.value = elegido;
        }
    }

    function pintarCategorias() {
        const caja = document.getElementById('lista-admin-categorias');
        if (!caja) return;
        caja.textContent = '';

        if (!categoriasAdmin.length) {
            const p = document.createElement('p');
            p.className = 'nota-admin';
            p.textContent = 'Todavía no hay secciones.';
            caja.appendChild(p);
            return;
        }

        categoriasAdmin.forEach(function (c, i) {
            const fila = document.createElement('div');
            fila.className = 'admin-item-fila';

            const texto = document.createElement('span');
            texto.textContent = (c.emoji ? c.emoji + ' ' : '') + c.nombre +
                (c.subtitulo ? ' — ' + c.subtitulo : '');
            fila.appendChild(texto);

            const acciones = document.createElement('div');
            acciones.className = 'acciones-fila-admin';

            // Subir / bajar cambian el orden de las hojas del librito
            if (i > 0) acciones.appendChild(botonMini('↑', 'Subir', function () {
                intercambiarOrden(i, i - 1);
            }));
            if (i < categoriasAdmin.length - 1) acciones.appendChild(botonMini('↓', 'Bajar', function () {
                intercambiarOrden(i, i + 1);
            }));

            acciones.appendChild(botonMini('Renombrar', 'Renombrar', function () {
                renombrarCategoria(c);
            }, 'btn-mini-editar'));

            acciones.appendChild(botonMini('Eliminar', 'Eliminar', function () {
                borrarCategoria(c);
            }, 'btn-mini-borrar'));

            fila.appendChild(acciones);
            caja.appendChild(fila);
        });
    }

    function botonMini(texto, titulo, alHacerClic, clase) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = texto;
        b.title = titulo;
        b.className = clase || 'btn-mini-editar';
        b.addEventListener('click', alHacerClic);
        return b;
    }

    async function intercambiarOrden(a, b) {
        const ca = categoriasAdmin[a], cb = categoriasAdmin[b];
        await Promise.all([
            clienteSupabase.from('menu_categorias').update({ orden: cb.orden }).eq('id', ca.id),
            clienteSupabase.from('menu_categorias').update({ orden: ca.orden }).eq('id', cb.id)
        ]);
        cargarCategorias();
    }

    async function renombrarCategoria(c) {
        const nuevo = window.prompt('Nuevo nombre de la sección:', c.nombre);
        if (nuevo === null) return;
        const limpio = nuevo.trim();
        if (!limpio || limpio === c.nombre) return;

        // Los ítems del menú guardan el nombre de la categoría como
        // texto, no su id. Si se renombra la sección sin arrastrar los
        // ítems, todos quedarían apuntando a una categoría que ya no
        // existe y desaparecerían del menú. Por eso se actualizan los
        // dos, y los ítems primero.
        const { error: errItems } = await clienteSupabase
            .from('menu_items').update({ categoria: limpio }).eq('categoria', c.nombre);
        if (errItems) {
            decirEn('categoria-resultado', 'No se pudo renombrar: ' + errItems.message, 'error');
            return;
        }
        const { error } = await clienteSupabase
            .from('menu_categorias').update({ nombre: limpio }).eq('id', c.id);
        if (error) {
            // Se devuelven los ítems a su nombre viejo para no dejarlos huérfanos
            await clienteSupabase.from('menu_items').update({ categoria: c.nombre }).eq('categoria', limpio);
            decirEn('categoria-resultado', 'No se pudo renombrar la sección.', 'error');
            return;
        }
        decirEn('categoria-resultado', 'Sección renombrada. Los productos se movieron con ella.', 'exito');
        notificar('Sección renombrada');
        cargarCategorias();
        cargarListaMenu();
    }

    async function borrarCategoria(c) {
        const { count } = await clienteSupabase
            .from('menu_items').select('id', { count: 'exact', head: true }).eq('categoria', c.nombre);

        if (count && count > 0) {
            decirEn('categoria-resultado',
                'No se puede eliminar “' + c.nombre + '”: todavía tiene ' + count +
                ' producto(s). Muévelos o bórralos primero.', 'error');
            return;
        }
        if (!window.confirm('¿Eliminar la sección “' + c.nombre + '”?')) return;

        const { error } = await clienteSupabase.from('menu_categorias').delete().eq('id', c.id);
        if (error) {
            decirEn('categoria-resultado', 'No se pudo eliminar.', 'error');
            return;
        }
        decirEn('categoria-resultado', 'Sección eliminada.', 'exito');
        notificar('Sección eliminada');
        cargarCategorias();
    }

    const formCategoria = document.getElementById('form-nueva-categoria');
    if (formCategoria) {
        formCategoria.addEventListener('submit', async function (e) {
            e.preventDefault();
            const nombre = document.getElementById('cat-nombre').value.trim();
            if (!nombre) return;

            const maxOrden = categoriasAdmin.reduce(function (m, c) {
                return Math.max(m, Number(c.orden) || 0);
            }, 0);

            const { error } = await clienteSupabase.from('menu_categorias').insert([{
                nombre: nombre,
                subtitulo: document.getElementById('cat-subtitulo').value.trim() || null,
                emoji: document.getElementById('cat-emoji').value.trim() || null,
                orden: maxOrden + 1
            }]);

            if (error) {
                decirEn('categoria-resultado',
                    error.code === '23505' ? 'Ya existe una sección con ese nombre.'
                                           : 'No se pudo crear la sección.', 'error');
                return;
            }
            decirEn('categoria-resultado', 'Sección “' + nombre + '” creada.', 'exito');
            notificar('Sección agregada al menú');
            e.target.reset();
            cargarCategorias();
        });
    }

    // ====================================================
    //  FRANJAS DE HORARIO Y CUPOS
    // ====================================================
    let sesionEditando = null;

    const DIAS_ADMIN = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
    const MESES_ADMIN = ['enero','febrero','marzo','abril','mayo','junio','julio',
                         'agosto','septiembre','octubre','noviembre','diciembre'];

    // "2026-12-13" partido a mano: con new Date(texto) el navegador lo
    // lee como UTC y en Colombia muestra el día anterior.
    function fechaLargaAdmin(texto) {
        if (!texto) return '';
        const p = String(texto).split('-');
        const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
        return DIAS_ADMIN[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES_ADMIN[d.getMonth()] +
               ' de ' + d.getFullYear();
    }

    function horaBonitaAdmin(hora) {
        if (!hora) return '';
        const p = String(hora).split(':');
        let h = Number(p[0]);
        const sufijo = h >= 12 ? 'PM' : 'AM';
        h = h % 12; if (h === 0) h = 12;
        return h + ':' + (p[1] || '00') + ' ' + sufijo;
    }

    function hoyTexto() {
        const h = new Date();
        return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') +
               '-' + String(h.getDate()).padStart(2, '0');
    }

    async function llenarSelectorExperiencias() {
        const sel = document.getElementById('sesion-actividad');
        if (!sel) return;
        const { data } = await clienteSupabase.from('actividades').select('id, titulo').order('id');
        const elegido = sel.value;
        sel.textContent = '';
        (data || []).forEach(function (a) {
            const op = document.createElement('option');
            op.value = a.id;
            op.textContent = a.titulo;
            sel.appendChild(op);
        });
        if (elegido) sel.value = elegido;
        actualizarPreviaSesion();
    }

    function actualizarPreviaSesion() {
        const sel = document.getElementById('sesion-actividad');
        const fecha = document.getElementById('sesion-fecha');
        const inicio = document.getElementById('sesion-inicio');
        const fin = document.getElementById('sesion-fin');
        const cupo = document.getElementById('sesion-cupo');
        if (!sel) return;

        const prevAct = document.getElementById('prev-sesion-actividad');
        const prevCuando = document.getElementById('prev-sesion-cuando');
        const prevCupos = document.getElementById('prev-sesion-cupos');

        if (prevAct) prevAct.textContent = sel.options[sel.selectedIndex]
            ? sel.options[sel.selectedIndex].textContent : 'Experiencia';

        if (prevCuando) {
            if (fecha && fecha.value && inicio && inicio.value) {
                const rango = horaBonitaAdmin(inicio.value) +
                    (fin && fin.value ? ' a ' + horaBonitaAdmin(fin.value) : '');
                prevCuando.textContent = fechaLargaAdmin(fecha.value) + ' · ' + rango;
            } else {
                prevCuando.textContent = 'Escoge fecha y hora';
            }
        }
        if (prevCupos && cupo) {
            const n = Number(cupo.value) || 0;
            prevCupos.textContent = n === 1 ? '¡Último cupo!' : n + ' cupos';
        }
    }

    async function cargarSesionesAdmin() {
        const caja = document.getElementById('lista-admin-sesiones');
        if (!caja) return;
        caja.textContent = '';

        const filtro = document.getElementById('filtro-sesiones-admin');
        let consulta = clienteSupabase.from('cupos_experiencia').select('*');
        if (!filtro || filtro.value === 'proximas') consulta = consulta.gte('fecha', hoyTexto());

        const { data, error } = await consulta
            .order('fecha', { ascending: true }).order('hora_inicio', { ascending: true });

        if (error) {
            const p = document.createElement('p');
            p.className = 'nota-admin';
            p.textContent = 'No se pudieron cargar las fechas. ¿Ya corriste el script SQL nuevo?';
            caja.appendChild(p);
            return;
        }

        const { data: acts } = await clienteSupabase.from('actividades').select('id, titulo');
        const nombrePorId = {};
        (acts || []).forEach(function (a) { nombrePorId[a.id] = a.titulo; });

        if (!data || !data.length) {
            const p = document.createElement('p');
            p.className = 'nota-admin';
            p.textContent = 'Todavía no hay fechas publicadas.';
            caja.appendChild(p);
            return;
        }

        data.forEach(function (s) {
            const fila = document.createElement('div');
            fila.className = 'admin-item-fila';

            const texto = document.createElement('span');
            const rango = horaBonitaAdmin(s.hora_inicio) +
                (s.hora_fin ? ' a ' + horaBonitaAdmin(s.hora_fin) : '');
            texto.textContent = (nombrePorId[s.actividad_id] || 'Experiencia') + ' — ' +
                fechaLargaAdmin(s.fecha) + ' · ' + rango +
                ' · ' + s.cupos_disponibles + '/' + s.cupo_total + ' libres' +
                (s.solicitudes_pendientes ? ' · ' + s.solicitudes_pendientes + ' sin responder' : '') +
                (s.estado !== 'abierta' ? ' · ' + s.estado.toUpperCase() : '');
            fila.appendChild(texto);

            const acciones = document.createElement('div');
            acciones.className = 'acciones-fila-admin';

            acciones.appendChild(botonMini(
                s.estado === 'abierta' ? 'Cerrar' : 'Abrir',
                s.estado === 'abierta' ? 'Cerrar inscripciones' : 'Volver a abrir',
                async function () {
                    await clienteSupabase.from('sesiones_experiencia')
                        .update({ estado: s.estado === 'abierta' ? 'cerrada' : 'abierta' })
                        .eq('id', s.sesion_id);
                    notificar('Fecha actualizada');
                    cargarSesionesAdmin();
                }));

            acciones.appendChild(botonMini('Editar', 'Editar', function () {
                editarSesion(s);
            }, 'btn-mini-editar'));

            acciones.appendChild(botonMini('Eliminar', 'Eliminar', async function () {
                if (!window.confirm('¿Eliminar esta fecha? También se borran sus solicitudes de cupo.')) return;
                await clienteSupabase.from('sesiones_experiencia').delete().eq('id', s.sesion_id);
                notificar('Fecha eliminada');
                cargarSesionesAdmin();
            }, 'btn-mini-borrar'));

            fila.appendChild(acciones);
            caja.appendChild(fila);
        });
    }

    function editarSesion(s) {
        sesionEditando = s.sesion_id;
        document.getElementById('sesion-actividad').value = s.actividad_id;
        document.getElementById('sesion-fecha').value = s.fecha;
        document.getElementById('sesion-inicio').value = String(s.hora_inicio).slice(0, 5);
        document.getElementById('sesion-fin').value = s.hora_fin ? String(s.hora_fin).slice(0, 5) : '';
        document.getElementById('sesion-cupo').value = s.cupo_total;
        document.getElementById('sesion-nota').value = s.nota || '';
        document.getElementById('btn-submit-sesion').textContent = 'Guardar cambios';
        actualizarPreviaSesion();
        irADiapositiva(5);
    }

    function resetearFormSesion() {
        sesionEditando = null;
        const f = document.getElementById('form-nueva-sesion');
        if (f) f.reset();
        const cupo = document.getElementById('sesion-cupo');
        if (cupo) cupo.value = 10;
        const btn = document.getElementById('btn-submit-sesion');
        if (btn) btn.textContent = 'Publicar fecha';
        decirEn('sesion-resultado', '', '');
        actualizarPreviaSesion();
    }

    const formSesion = document.getElementById('form-nueva-sesion');
    if (formSesion) {
        ['sesion-actividad','sesion-fecha','sesion-inicio','sesion-fin','sesion-cupo'].forEach(function (id) {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', actualizarPreviaSesion);
        });

        formSesion.addEventListener('submit', async function (e) {
            e.preventDefault();
            const inicio = document.getElementById('sesion-inicio').value;
            const fin = document.getElementById('sesion-fin').value;

            if (fin && fin <= inicio) {
                decirEn('sesion-resultado', 'La hora de fin tiene que ser después de la de inicio.', 'error');
                return;
            }

            const datos = {
                actividad_id: Number(document.getElementById('sesion-actividad').value),
                fecha: document.getElementById('sesion-fecha').value,
                hora_inicio: inicio,
                hora_fin: fin || null,
                cupo_total: Number(document.getElementById('sesion-cupo').value),
                nota: document.getElementById('sesion-nota').value.trim() || null
            };

            let error;
            if (sesionEditando) {
                ({ error } = await clienteSupabase.from('sesiones_experiencia')
                    .update(datos).eq('id', sesionEditando));
            } else {
                ({ error } = await clienteSupabase.from('sesiones_experiencia').insert([datos]));
            }

            if (error) {
                decirEn('sesion-resultado',
                    error.code === '23505'
                        ? 'Ya publicaste esa experiencia ese mismo día a esa misma hora.'
                        : 'No se pudo guardar la fecha.', 'error');
                return;
            }

            decirEn('sesion-resultado', sesionEditando ? 'Fecha actualizada.' : 'Fecha publicada.', 'exito');
            notificar(sesionEditando ? 'Fecha actualizada' : '¡Fecha publicada!');
            resetearFormSesion();
            cargarSesionesAdmin();
        });

        const btnCancelarSesion = document.getElementById('btn-cancelar-sesion');
        if (btnCancelarSesion) btnCancelarSesion.addEventListener('click', resetearFormSesion);

        const filtroSesiones = document.getElementById('filtro-sesiones-admin');
        if (filtroSesiones) filtroSesiones.addEventListener('change', cargarSesionesAdmin);
    }

    // ====================================================
    //  SOLICITUDES DE CUPO
    // ====================================================
    async function cargarReservas() {
        const caja = document.getElementById('lista-admin-reservas');
        const contador = document.getElementById('contador-reservas');
        if (!caja) return;
        caja.textContent = '';

        const filtro = document.getElementById('filtro-reservas-admin');
        let consulta = clienteSupabase.from('reservas_experiencia').select('*');
        if (filtro && filtro.value !== 'todas') consulta = consulta.eq('estado', filtro.value);

        const { data, error } = await consulta.order('creado_en', { ascending: false });

        if (error) {
            if (contador) contador.textContent = 'No se pudieron cargar. ¿Ya corriste el script SQL nuevo?';
            return;
        }
        if (!data || !data.length) {
            if (contador) contador.textContent = 'No hay solicitudes en este filtro.';
            return;
        }

        // Para mostrar a qué fecha pertenece cada solicitud
        const { data: ses } = await clienteSupabase.from('cupos_experiencia').select('*');
        const porSesion = {};
        (ses || []).forEach(function (s) { porSesion[s.sesion_id] = s; });
        const { data: acts } = await clienteSupabase.from('actividades').select('id, titulo');
        const nombrePorId = {};
        (acts || []).forEach(function (a) { nombrePorId[a.id] = a.titulo; });

        const pendientes = data.filter(function (r) { return r.estado === 'pendiente'; }).length;
        if (contador) {
            contador.textContent = data.length + ' solicitud(es)' +
                (pendientes ? ' · ' + pendientes + ' sin responder' : '');
        }

        data.forEach(function (r) {
            const s = porSesion[r.sesion_id];
            const cuando = s
                ? (nombrePorId[s.actividad_id] || 'Experiencia') + ' — ' +
                  fechaLargaAdmin(s.fecha) + ' · ' + horaBonitaAdmin(s.hora_inicio)
                : 'Fecha eliminada';

            const caja2 = filaPlegable(
                r.nombre + ' · ' + r.personas + (r.personas === 1 ? ' persona' : ' personas'),
                cuando + ' · ' + r.estado.toUpperCase() + ' · ' + fechaBonita(r.creado_en)
            );

            caja2.appendChild(lineaDato('Teléfono', r.telefono));
            caja2.appendChild(lineaDato('Correo', r.correo));
            if (s) caja2.appendChild(lineaDato('Cupos libres en esa fecha', s.cupos_disponibles + ' de ' + s.cupo_total));
            if (r.notas) {
                const m = document.createElement('p');
                m.className = 'solicitud-mensaje';
                m.textContent = r.notas;
                caja2.appendChild(m);
            }

            const acciones = document.createElement('div');
            acciones.className = 'acciones-fila-admin';

            if (r.estado !== 'confirmada') {
                acciones.appendChild(botonMini('Confirmar cupo', 'Confirmar', async function () {
                    // La confirmación la hace la base de datos, que revisa
                    // el cupo y actualiza en una sola operación. Si se
                    // hiciera aquí en dos pasos, dos confirmaciones casi
                    // simultáneas podrían pasarse del cupo.
                    const { data: res, error: err } = await clienteSupabase
                        .rpc('confirmar_reserva', { p_reserva_id: r.id });
                    if (err) { notificar('No se pudo confirmar'); return; }
                    notificar(res && res.ok ? 'Cupo confirmado' : (res ? res.motivo : 'No se pudo'));
                    if (res && !res.ok) window.alert(res.motivo);
                    cargarReservas();
                    cargarSesionesAdmin();
                }, 'btn-mini-editar'));
            }

            if (r.estado !== 'cancelada') {
                acciones.appendChild(botonMini('Cancelar', 'Cancelar solicitud', async function () {
                    if (!window.confirm('¿Cancelar la solicitud de ' + r.nombre + '?')) return;
                    await clienteSupabase.from('reservas_experiencia')
                        .update({ estado: 'cancelada' }).eq('id', r.id);
                    notificar('Solicitud cancelada');
                    cargarReservas();
                    cargarSesionesAdmin();
                }, 'btn-mini-borrar'));
            }

            caja2.appendChild(acciones);
            caja.appendChild(caja2);
        });
    }

    const filtroPQRS = document.getElementById('filtro-pqrs-admin');
    if (filtroPQRS) filtroPQRS.addEventListener('change', cargarPQRS);

    const filtroReservas = document.getElementById('filtro-reservas-admin');
    if (filtroReservas) filtroReservas.addEventListener('change', cargarReservas);

    // ====================================================
    //  DATOS DE CONTACTO DEL SITIO
    // ====================================================
    async function cargarConfiguracionAdmin() {
        const caja = document.getElementById('campos-configuracion');
        if (!caja) return;
        caja.textContent = '';

        const { data, error } = await clienteSupabase
            .from('configuracion').select('*').order('orden', { ascending: true });

        if (error) {
            decirEn('config-resultado', 'No se pudo cargar. ¿Ya corriste el script SQL nuevo?', 'error');
            return;
        }

        (data || []).forEach(function (fila) {
            const etiqueta = document.createElement('label');
            etiqueta.setAttribute('for', 'config-' + fila.clave);
            etiqueta.textContent = fila.descripcion || fila.clave;
            caja.appendChild(etiqueta);

            // Los enlaces son largos: van en textarea para verlos completos
            const esLargo = fila.clave.indexOf('url') !== -1;
            const campo = document.createElement(esLargo ? 'textarea' : 'input');
            campo.id = 'config-' + fila.clave;
            campo.setAttribute('data-clave', fila.clave);
            campo.className = 'campo-config';
            campo.value = fila.valor;
            if (esLargo) campo.rows = 2; else campo.type = 'text';
            caja.appendChild(campo);
        });
    }

    const formConfig = document.getElementById('form-configuracion');
    if (formConfig) {
        formConfig.addEventListener('submit', async function (e) {
            e.preventDefault();
            const btn = document.getElementById('btn-guardar-config');
            btn.disabled = true;
            btn.textContent = 'Guardando...';

            const campos = document.querySelectorAll('.campo-config');
            const errores = [];

            for (let i = 0; i < campos.length; i++) {
                const clave = campos[i].getAttribute('data-clave');
                let valor = campos[i].value.trim();

                // El WhatsApp se guarda solo con dígitos: si queda con
                // espacios, +, o guiones, los enlaces wa.me no abren.
                if (clave === 'whatsapp') valor = valor.replace(/\D/g, '');

                const { error } = await clienteSupabase
                    .from('configuracion').update({ valor: valor }).eq('clave', clave);
                if (error) errores.push(clave);
            }

            btn.disabled = false;
            btn.textContent = 'Guardar cambios';

            if (errores.length) {
                decirEn('config-resultado', 'No se pudieron guardar: ' + errores.join(', '), 'error');
                return;
            }
            decirEn('config-resultado', 'Listo. Los cambios ya se ven en todo el sitio.', 'exito');
            notificar('Datos de contacto actualizados');
            cargarConfiguracionAdmin();
        });
    }

    function mostrarPanelAdmin() {
        seccionLogin.style.display = 'none';
        seccionPanel.style.display = 'block';
        btnCerrar.style.display = 'inline';
        cargarListasAdmin();
        cargarPQRS();
        cargarPostulaciones();
        cargarListaCarrusel();
        cargarCategorias();
        llenarSelectorExperiencias();
        cargarSesionesAdmin();
        cargarReservas();
        cargarConfiguracionAdmin();
    }

    document.getElementById('form-login-admin').addEventListener('submit', async function (e) {
        e.preventDefault();
        errorLogin.textContent = '';
        const email = document.getElementById('email-admin').value;
        const password = document.getElementById('password-admin').value;

        const { error } = await clienteSupabase.auth.signInWithPassword({ email, password });
        if (error) {
            errorLogin.textContent = 'Correo o contraseña incorrectos.';
        } else {
            mostrarPanelAdmin();
        }
    });

    btnCerrar.addEventListener('click', async function (e) {
        e.preventDefault();
        await clienteSupabase.auth.signOut();
        location.reload();
    });

    document.getElementById('boton-inicio-logo').addEventListener('click', function () {
        window.location.href = 'index.html';
    });

    document.addEventListener('DOMContentLoaded', async function () {
        const { data: { session } } = await clienteSupabase.auth.getSession();
        if (session) {
            mostrarPanelAdmin();
        }
    });
})();