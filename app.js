/* ENSAYOS Gestión · app del equipo editorial de la Revista ENSAYOS de Psicodrama */
(function () {
  'use strict';
  var API = self.ENS_API, $ = function (i) { return document.getElementById(i); };
  var T = '', D = null, SEC = 'inicio', DET = {}, HIS = {}, CAT = null, FIL = '', SOLO = 0;
  var VIS = false; // vista como otra persona, solo en esta pestaña
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} return ''; }
  function ss(v) { try { if (v === undefined) return sessionStorage.getItem('ens_v') || ''; v ? sessionStorage.setItem('ens_v', v) : sessionStorage.removeItem('ens_v'); } catch (e) {} return ''; }
  T = ss(); if (T) VIS = true; else T = ls('ens_t');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Aro de colores y cursor de espera
  var nEsp = 0, tEsp;
  function espera(si) {
    var el = $('espera'); nEsp = Math.max(0, nEsp + (si ? 1 : -1));
    document.documentElement.classList.toggle('esp', nEsp > 0); clearTimeout(tEsp);
    if (nEsp) tEsp = setTimeout(function () { el.classList.add('on'); try { el.showPopover(); } catch (e) {} }, 120);
    else { try { el.hidePopover(); } catch (e) {} el.classList.remove('on'); }
  }
  function api(b) {
    b.t = T; if (VIS) b.v = 1; espera(true);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json(); }, function () { throw new Error('No hay conexión con el servidor. Revisa Internet e intenta de nuevo.'); })
      .then(function (d) { espera(false); if (!d.ok) { if (d.salir) { if (VIS) { finVista(); toast(d.error); } else { guardar(''); ingreso(); } } throw new Error(d.error || 'No se pudo completar.'); } return d; }, function (e) { espera(false); throw e; });
  }
  function guardar(t) { T = t; ls('ens_t', t); if (!t) ls('ens_c', ''); }
  function finVista() { VIS = false; ss(''); T = ls('ens_t'); DET = {}; HIS = {}; CAT = null; SEC = 'inicio'; barra(); if (T) cargar(); else ingreso(); }
  function barra() {
    var x = $('vis'); if (!x) { x = document.createElement('div'); x.id = 'vis'; x.style.cssText = 'background:#ffbf5e;color:#3a2500;padding:10px 16px;font-size:14px'; $('vista').parentNode.insertBefore(x, $('cab')); }
    x.className = VIS && D ? '' : 'oculto'; if (VIS && D) x.innerHTML = '<b>Ves la app como ' + esc(D.yo.nombre) + '.</b> No se guardan cambios. <button class="btn2" style="margin:4px 6px 0" data-vista="fin">Volver a mi acceso</button><button class="link" style="color:#3a2500" data-vista="usar">Usar este acceso en este dispositivo</button>';
  }
  // Enlace personal (#k=…): si en este dispositivo ya entró otra persona, se abre como vista y no reemplaza su acceso
  function porEnlace() {
    var m = /[#&]k=(k_[\w-]{60,})/.exec(location.hash); if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    var k = m[1], mia = ls('ens_t'), cod = ls('ens_c');
    VIS = false; ss(''); DET = {}; HIS = {}; CAT = null; SEC = 'inicio'; T = mia;
    (mia && mia !== k && !cod ? api({ a: 'estado' }).then(function (d) { cod = d.yo.cod; }, function (e) { if (T) throw e; mia = ''; }) : Promise.resolve()).then(function () {
      T = k; if (!mia || mia === k) { guardar(k); return cargar(); }
      VIS = true; ss(k);
      return cargar().then(function () { if (VIS && D && D.yo.cod === cod) { VIS = false; ss(''); guardar(k); barra(); pintar(); } });
    }).catch(err);
    return true;
  }
  var tT; function toast(m) { var t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(tT); tT = setTimeout(function () { t.style.display = 'none'; }, 6000); }
  function dialogo(html, alAceptar, textoOk, soloCerrar) {
    var d = $('dlg');
    d.innerHTML = '<form method="dialog">' + html + '<div class="aviso bad oculto" id="derr"></div><div class="fila">' + (soloCerrar ? '' : '<button type="button" class="btn2" id="dno">Cancelar</button>') + '<button class="btn" id="dsi">' + esc(textoOk || 'Aceptar') + '</button></div></form>';
    if (!d.open) d.showModal();
    if ($('dno')) $('dno').onclick = function () { d.close(); };
    d.querySelector('form').onsubmit = function (e) {
      e.preventDefault(); if (soloCerrar) return d.close();
      var p; try { p = alAceptar(d); } catch (x) { p = Promise.reject(x); }
      Promise.resolve(p).then(function (r) { if (r !== false) d.close(); }, function (x) { var q = $('derr'); q.textContent = x.message; q.classList.remove('oculto'); });
    };
  }
  function informar(t, m) { dialogo('<h2>' + esc(t) + '</h2><div class="cuerpo">' + esc(m) + '</div>', null, 'Cerrar', true); }

  // Envía una acción; si el servidor pide confirmar o preguntar, muestra su texto
  function accion(b) {
    return api(b).then(function (r) {
      if (r.pregunta) { setTimeout(function () { dialogo('<h2>' + esc(r.pregunta.titulo) + '</h2><div class="cuerpo">' + esc(r.pregunta.msg) + '</div><label for="resp">Respuesta</label><input id="resp">', function () { b.respuestas = (b.respuestas || []).concat($('resp').value); return accion(b); }, 'Continuar'); }, 0); return r; }
      if (r.confirmar) { setTimeout(function () { dialogo('<h2>' + esc(r.confirmar.titulo) + '</h2><div class="cuerpo">' + esc(r.confirmar.msg) + '</div>', function () { b.confirma = r.confirmar.msg; return accion(b); }, 'Confirmar'); }, 0); return r; }
      DET = {};
      return cargar(true).then(function () {
        var m = (r.msg || 'Listo.') + (r.notas && r.notas.length ? '\n\n' + r.notas.join('\n') : '');
        if (r.texto) setTimeout(function () { dialogo('<h2>Consigna para Claude</h2><p>Copia el texto y pégalo en el Proyecto de la Revista.</p><textarea id="cons" style="min-height:260px" readonly>' + esc(r.texto) + '</textarea>', function () { return navigator.clipboard.writeText($('cons').value).then(function () { toast('Consigna copiada.'); }); }, 'Copiar'); }, 0);
        else if (m.length > 110 || (r.notas && r.notas.length)) setTimeout(function () { informar('Resultado', m); }, 0); else toast(m);
        return r;
      });
    });
  }
  function err(e) { informar('No se pudo completar', e.message); }

  // Fechas
  function f2(i) { if (!i) return ''; var p = i.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function dias(i) { return Math.round((new Date(i + 'T12:00') - new Date(D.hoy + 'T12:00')) / 864e5); }
  function larga(i) { return new Date(i + 'T12:00').toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function resta(n) { return n > 1 ? 'quedan ' + n + ' días' : n === 1 ? 'queda 1 día' : n === 0 ? 'vence hoy' : 'venció hace ' + (-n) + (n === -1 ? ' día' : ' días'); }
  function chip(f) {
    if (f.recibido) return '<span class="est ok">Recibido ' + f2(f.recibido) + '</span>';
    if (f.estado === 'NoConsta') return '<span class="est">No consta en la carpeta</span>';
    if (f.estado === 'Cerrado') return '<span class="est ok">Cerrado</span>';
    if (!f.vence) return '<span class="est">Sin asignar</span>';
    var n = dias(f.vence); return '<span class="est s-' + f.sem + '">' + (f.sem === 'rojo' ? 'A tu cargo · ' : 'En espera · ') + (f.estado === 'Devuelto' ? 'devuelto, ' : '') + resta(n) + '</span>';
  }
  function etiqueta(f) { return f.form + (f.puesto ? ' · ' + f.puesto : '') + (f.form === 'F-04' && f.ronda > 1 ? ' · ronda ' + f.ronda : ''); }
  function art(c) { return D.articulos.filter(function (a) { return a.codigo === c; })[0]; }
  function per(c) { return D.equipo.filter(function (p) { return p.cod === c; })[0] || { nombre: c, cargo: '' }; }
  function corto(c) { return c.replace(/^ENS-/, ''); }
  function nomNum(n) { return 'Vol. ' + n.vol + ', Nro. ' + n.nro; }

  // Ingreso
  function ingreso() {
    D = null; barra(); $('cab').classList.add('oculto'); $('tabs').classList.add('oculto');
    $('vista').innerHTML = '<div class="card" style="max-width:440px;margin:24px auto"><div class="perfil" style="padding:6px 0 0"><img src="logo-ensayos.jpg" alt="Revista ENSAYOS"></div><h2>ENSAYOS Gestión</h2><p class="muted">Ingresa con el correo que tienes registrado en la Revista. Te enviaremos un código.</p>' +
      '<form id="fi"><label for="mail">Correo</label><input id="mail" type="email" autocomplete="email" required><div id="pc" class="oculto"><label for="cod">Código de 6 dígitos</label><input id="cod" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></div><div class="aviso bad oculto" id="ei" style="margin-top:12px"></div><div class="fila" style="margin-top:16px"><button class="btn" id="bi">Enviar código</button><button type="button" class="link oculto" id="otro">Pedir otro código</button></div></form></div>';
    var paso = 1, er = function (m) { $('ei').textContent = m || ''; $('ei').classList.toggle('oculto', !m); };
    var pedir = function () { er(); return api({ a: 'codigo', correo: $('mail').value }).then(function () { paso = 2; $('pc').classList.remove('oculto'); $('otro').classList.remove('oculto'); $('bi').textContent = 'Ingresar'; $('cod').focus(); toast('Código enviado. Revisa también el correo no deseado.'); }).catch(function (e) { er(e.message); }); };
    $('otro').onclick = pedir;
    $('fi').onsubmit = function (e) { e.preventDefault(); if (paso === 1) return pedir(); er(); api({ a: 'entrar', correo: $('mail').value, codigo: $('cod').value }).then(function (r) { $('toast').style.display = 'none'; guardar(r.t); SEC = 'inicio'; return cargar(); }).catch(function (x) { er(x.message); }); };
  }
  function cargar(tras) {
    return api({ a: 'estado' }).then(function (d) { D = d; if (!VIS) ls('ens_c', d.yo.cod); barra(); if (!tras) mirarNotif().then(function () { if (D && SEC === 'inicio' && NOT && !$('dlg').open) pintar(); }); $('cab').classList.remove('oculto'); $('tabs').classList.remove('oculto'); $('yo').textContent = d.yo.nombre + ' · ' + d.yo.cargo; pintar(); })
      .catch(function (e) { if (tras) throw e; if (T) { $('vista').innerHTML = '<div class="aviso bad">' + esc(e.message) + '</div><button class="btn" id="re">Reintentar</button>'; $('re').onclick = function () { cargar(); }; } });
  }

  // Pestañas
  function pintar() {
    var enProc = D.articulos.filter(function (a) { return !a.listo && !a.fuera; }), nuevos = D.mensajes.filter(function (m) { return m.nuevo; }).length;
    var t = [['inicio', 'Inicio'], ['eventos', 'EVENTOS']];
    if (D.yo.total) t.push(['control', 'Control']);
    enProc.forEach(function (a) { var p = a.forms.filter(function (f) { return f.puedeRecibir && f.mio; }).length; t.push(['a:' + a.codigo, a.codigo, p]); });
    t.push(['mensajes', 'Mensajes', nuevos]);
    D.numeros.forEach(function (n) { t.push(['n:' + n.vol + '.' + n.nro, nomNum(n)]); });
    if (SEC !== 'catalogo' && SEC.indexOf('h:') && !t.some(function (x) { return x[0] === SEC; })) { if (!(SEC.indexOf('a:') === 0 && art(SEC.slice(2)))) SEC = 'inicio'; else t.splice(2, 0, [SEC, SEC.slice(2)]); }
    $('tabs').innerHTML = t.map(function (x) { return '<button data-ir="' + esc(x[0]) + '"' + (SEC === x[0] || (x[0] === 'control' && !SEC.indexOf('h:')) || (x[0] === 'inicio' && SEC === 'catalogo') ? ' class="on" aria-current="page"' : '') + '>' + esc(x[1]) + (x[2] ? '<span class="n">' + x[2] + '</span>' : '') + '</button>'; }).join('');
    var on = document.querySelector('nav .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    var v = $('vista'), k = SEC.split(':');
    if (k[0] === 'a') return pintarArt(k[1]); if (k[0] === 'h') return pintarHist(k[1]); if (SEC === 'catalogo') return abrirCatalogo();
    v.innerHTML = k[0] === 'n' ? vNumero(k[1]) : { inicio: vInicio, eventos: vEventos, control: vControl, mensajes: vMensajes }[SEC]();
    if (SEC === 'mensajes') { var ids = D.mensajes.filter(function (m) { return m.nuevo; }).map(function (m) { return m.id; }); if (ids.length) marcar(ids); }
  }
  function marcar(ids) { if (VIS) return; fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'leido', t: T, ids: ids }) }).then(function () { D.mensajes.forEach(function (m) { if (ids.indexOf(m.id) >= 0) m.nuevo = false; }); var b = document.querySelector('[data-ir=mensajes] .n'); if (b) b.remove(); }).catch(function () {}); }

  // Notificaciones de este dispositivo
  var NOT = '';
  function regSW() { return navigator.serviceWorker.ready; }
  function mirarNotif() {
    if (VIS || !D || !D.push) { NOT = ''; return Promise.resolve(); }
    if (!('serviceWorker' in navigator) || !('PushManager' in self) || !('Notification' in self)) { NOT = /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : 'no'; return Promise.resolve(); }
    if (Notification.permission === 'denied') { NOT = 'bloq'; return Promise.resolve(); }
    return regSW().then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) {
      if (!s || Notification.permission !== 'granted') { NOT = 'off'; return; }
      NOT = 'on'; var m = D.yo.cod + '|' + s.endpoint; if (ls('ens_p') !== m) return api({ a: 'push', e: s.endpoint }).then(function () { ls('ens_p', m); }); // el dispositivo pasó a otra persona o se renovó
    }).catch(function () { if (!NOT) NOT = 'off'; });
  }
  function vNotif() {
    if (!NOT) return ''; var t = { on: 'Activadas. Te avisaremos cuando se te asigne un formulario, te escriban o se acerque un vencimiento.', off: 'Actívalas para enterarte de asignaciones, mensajes y vencimientos aunque la app esté cerrada.', bloq: 'Están bloqueadas para esta página. Permítelas en los ajustes del navegador y vuelve a abrir la app.',
      ios: 'En iPhone o iPad, abre esta página en Safari, pulsa Compartir y «Agregar a inicio». Luego entra desde ese ícono y actívalas ahí.', no: 'Este navegador no las permite. Prueba con Chrome, Edge o Firefox.' }[NOT];
    return '<div class="card" id="notif"><h3>Notificaciones en este dispositivo</h3><p class="small muted" style="margin:0 0 10px">' + t + '</p>' + (NOT === 'off' ? '<button class="btn" data-notif="si">Activar notificaciones</button>' : NOT === 'on' ? '<button class="btn2" data-notif="probar">Enviar una de prueba</button> <button class="link" data-notif="no">Desactivar</button>' : '') + '</div>';
  }
  function clavePush() { var b = atob(D.push.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function quitarNotif() { // al salir o desactivar
    ls('ens_p', ''); if (!('serviceWorker' in navigator) || !('PushManager' in self)) return Promise.resolve();
    return navigator.serviceWorker.getRegistration().then(function (r) { return r && r.pushManager.getSubscription(); }).then(function (s) { return s && api({ a: 'push', no: 1, e: s.endpoint }).catch(function () {}).then(function () { return s.unsubscribe(); }); }).catch(function () {});
  }
  function notif(que) {
    if (que === 'probar') return api({ a: 'probarPush' }).then(function (r) { toast(r.msg); });
    if (que === 'no') return quitarNotif().then(function () { NOT = 'off'; pintar(); toast('Notificaciones desactivadas en este dispositivo.'); });
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { NOT = p === 'denied' ? 'bloq' : 'off'; pintar(); return; }
      espera(true); return regSW().then(function (r) { return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clavePush() }); }); }).then(function (s) { espera(false); return s; }, function (e) { espera(false); throw new Error('El navegador no pudo activar las notificaciones. ' + e.message); })
        .then(function (s) { return api({ a: 'push', e: s.endpoint }).then(function (r) { ls('ens_p', D.yo.cod + '|' + s.endpoint); NOT = 'on'; pintar(); toast(r.msg); }); });
    });
  }
  // Destino de una notificación: #ir=a:ENS-2027-012
  function porAviso() { var m = /[#&]ir=(a:[\w-]+)/.exec(location.hash); if (!m) return false; history.replaceState(null, '', location.pathname); SEC = m[1]; return true; }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.ir && D && !VIS) { SEC = e.data.ir; DET = {}; cargar(true).catch(err); } else if (e.data && e.data.nuevo && D && !VIS) toast(e.data.nuevo + ' Pulsa «Actualizar» para verlo.'); });

  // Catálogo de números publicados, con enlaces a la web
  function enl(x, t) { return x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;text-decoration-color:#e9686f;text-underline-offset:3px">' + esc(t) + '</a>' : esc(t); }
  function vCatalogo() {
    var ed = function (x, n) { return CAT.edita ? ' <button class="link small" data-cat="' + esc(x.codigo) + '">' + (x.web || (n && x.url) ? 'Editar' : 'Agregar enlace web') + '</button>' : ''; };
    return '<button class="link" data-ir="inicio">‹ Volver al inicio</button><div class="sec">Catálogo de la revista</div><p class="small muted">El título de cada número abre el ejemplar completo en la web, y el de cada artículo, su página.</p>' + (CAT.numeros.length ? CAT.numeros.map(function (n) {
      return '<div class="card"><div class="cod">' + esc(n.codigo) + ' · Vol. ' + esc(n.vol) + ', Nro. ' + esc(n.nro) + (n.fecha ? ' · ' + esc(n.fecha) : '') + '</div><h2 style="margin:6px 0 2px">' + enl(n, n.titulo || 'Revista ENSAYOS, Vol. ' + n.vol + ', Nro. ' + n.nro) + '</h2>' + (n.url ? '<div class="small muted">Editorial, artículos y Espacio para compartir</div><a class="btn2" style="display:inline-block;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:10px;margin:10px 6px 4px 0" href="' + esc(n.url) + '" target="_blank" rel="noopener">Ver ejemplar completo</a>' : '') + ed(n, true) +
        n.articulos.map(function (a) { return '<div style="border-top:1px solid #e4e1d4;padding:12px 0 4px;margin-top:10px"><span class="cod">' + esc(a.codigo) + '</span><h3 style="margin:4px 0">' + enl(a, a.titulo) + '</h3><div class="small muted">' + esc(a.autores.join(', ')) + (a.url && !a.web ? ' · abre en Zenodo (DOI)' : '') + '</div>' + ed(a) + '</div>'; }).join('') + '</div>';
    }).join('') : '<div class="card muted">Todavía no hay números completados.</div>');
  }
  function abrirCatalogo() {
    var v = $('vista'); if (CAT) { v.innerHTML = vCatalogo(); return; }
    v.innerHTML = '<div class="card muted">Cargando el catálogo…</div>';
    api({ a: 'catalogo' }).then(function (d) { CAT = d; if (SEC === 'catalogo') v.innerHTML = vCatalogo(); }).catch(function (e) { if (T) { SEC = 'inicio'; pintar(); err(e); } });
  }
  function editarCat(k) {
    var x, num = false; CAT.numeros.forEach(function (n) { if (n.codigo === k) { x = n; num = true; } n.articulos.forEach(function (a) { if (a.codigo === k) x = a; }); }); if (!x) return;
    dialogo('<h2>Editar en el catálogo</h2><div class="cod">' + esc(k) + '</div>' + '<label for="ct">' + (num ? 'Título del número, como figura en el editorial' : 'Título (vacío usa el de la planilla)') + '</label><input id="ct" maxlength="250"' + (num ? '' : ' placeholder="' + esc(x.titulo) + '"') + '><label for="cu">' + (num ? 'Página del editorial (ejemplar completo)' : 'Página del artículo') + '</label><input id="cu" type="url" placeholder="https://www.sociopsicodrama.com/…">', function () {
      return api({ a: 'enlaceWeb', k: k, titulo: $('ct').value, url: $('cu').value }).then(function (r) { CAT = null; abrirCatalogo(); toast(r.msg); });
    }, 'Guardar');
    $('ct').value = num ? x.titulo : x.propio; $('cu').value = num || x.web ? x.url : '';
  }

  function vInicio() {
    var h = '<div class="card perfil"><img src="logo-ensayos.jpg" alt="Revista ENSAYOS"><h2 style="margin-top:14px">' + esc(D.yo.nombre) + '</h2><div class="cargo">' + esc(D.yo.cargo) + '</div><div class="codigo">' + esc(D.yo.cod) + '</div><div><button class="btn" style="margin-top:16px" data-ir="catalogo">Catálogo de la revista</button></div><div><a href="https://ensayos.sociopsicodrama.com" target="_blank" rel="noopener" class="btn2" style="display:inline-block;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:10px;margin-top:10px">Ir a la Revista ENSAYOS</a><div class="small muted" style="margin-top:6px">ensayos.sociopsicodrama.com</div></div></div>';
    if (D.prueba && D.yo.total) h += '<div class="aviso"><b>Modo de prueba.</b> Los avisos por correo llegan solo al Editor en Jefe.' + (D.yo.rol === 'JEFE' ? ' <button class="link" data-modo="0">Activar los avisos para todo el equipo</button>' : '') + '</div>';
    if (D.cartero) h += '<div class="aviso">' + (D.cartero === 'falta' ? '<b>Falta conectar la cuenta de la Revista.</b> Por ahora los correos salen desde la cuenta que ejecuta la app.' : '<b>El último correo no pudo salir desde la cuenta de la Revista</b> y se envió desde la cuenta que ejecuta la app. Detalle: ' + esc(D.cartero)) + '</div>';
    h += vNotif();
    var p = []; D.articulos.forEach(function (a) { a.forms.forEach(function (f) { if (f.mio && f.puedeRecibir) p.push([a, f]); }); });
    p.sort(function (x, y) { return x[1].vence < y[1].vence ? -1 : 1; });
    h += '<div class="sec">Lo que tienes pendiente</div>';
    h += p.length ? p.map(function (x) { return '<div class="card"><div class="fila"><span class="cod">' + esc(x[0].codigo) + '</span>' + chip(x[1]) + '</div><h3 style="margin-top:6px">' + esc(x[0].titulo) + '</h3><div class="small muted">' + esc(etiqueta(x[1]) + ' · ' + x[1].nombre) + '. Vence el ' + f2(x[1].vence) + '.</div><button class="btn" style="margin-top:10px" data-ir="a:' + esc(x[0].codigo) + '">Ver artículo</button></div>'; }).join('') : '<div class="card muted">No tienes formularios pendientes.</div>';
    if (D.yo.rol === 'JEFE' && !D.prueba) h += '<button class="link" data-modo="1">Volver al modo de prueba</button>';
    return h + '<div><button class="link" data-salir="1">Salir de la app</button></div>';
  }
  function vEventos() {
    var p = D.proximo, h = '';
    if (p) h += '<div class="card coral"><div class="small"><b>Próxima publicación · ' + esc(nomNum(p)) + '</b></div><div class="grande">' + (p.fecha ? larga(p.fecha) : esc(p.mes || 'Fecha por definir')) + '</div><div class="small">' + (p.fecha ? (dias(p.fecha) >= 0 ? resta(dias(p.fecha)).replace('vence hoy', 'es hoy') : 'fecha cumplida') : 'Falta definir el día.') + '</div></div>';
    h += '<div class="sec">Próximas reuniones</div>'; if (D.avisoCal) h += '<div class="aviso">' + esc(D.avisoCal) + '</div>';
    if (!D.reuniones.length) h += '<div class="card muted">No estás en la lista de invitados de ninguna reunión próxima.</div>';
    D.reuniones.forEach(function (r) {
      var d = new Date(r.ini.length > 10 ? r.ini : r.ini + 'T12:00'), hr = r.ini.length > 10 ? d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) + ' (tu hora local)' : 'Todo el día';
      h += '<div class="card reu"><div class="dia"><b>' + d.getDate() + '</b>' + d.toLocaleDateString('es', { month: 'short' }) + '</div><div style="flex:1;min-width:190px"><h3>' + esc(r.titulo) + '</h3><div class="small">' + d.toLocaleDateString('es', { weekday: 'long' }) + ', ' + hr + '</div><div class="small muted">' + (r.resp ? 'Estás en la lista de invitados' + ({ accepted: ' y confirmaste.', declined: ' e indicaste que no asistes.', tentative: ' y respondiste «quizás».' }[r.resp] || '. Falta tu respuesta.') : r.invitados + ' invitados.') + '</div></div><div class="fila">' +
        (/^https:\/\//.test(r.meet) ? '<a class="btn" style="padding:10px 14px;border-radius:10px;text-decoration:none;font-weight:600" target="_blank" rel="noopener" href="' + esc(r.meet) + '">Entrar a Meet</a>' : '') + (/^https:\/\//.test(r.url) ? '<a target="_blank" rel="noopener" href="' + esc(r.url) + '" class="small">Abrir en Calendar (con el enlace de Meet)</a>' : '') + '</div></div>';
    });
    return h;
  }
  function vControl() {
    var ks = ['F-01A||1', 'F-01B||1', 'F-02||1', 'F-03|EV-A|1', 'F-03|EV-B|1', 'F-04||1', 'F-00||1'];
    var h = '<h2>Todos los artículos</h2><div class="card tabla"><table><thead><tr><th>Artículo</th><th>Etapa</th>' + ks.map(function (k) { var p = k.split('|'); return '<th>' + p[0] + (p[1] ? '<br>' + p[1] : '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    D.articulos.forEach(function (a) {
      h += '<tr><td style="min-width:190px"><button class="link" style="padding-left:0" data-ir="a:' + esc(a.codigo) + '">' + esc(a.codigo) + '</button><br>' + esc(a.titulo) + '<div class="small muted">Editor/a: ' + esc(a.editorNombre || 'sin asignar') + '</div></td><td>' + esc(a.etapa) + '</td>' +
        ks.map(function (k) { var f = a.forms.filter(function (x) { return x.k === k; })[0]; return '<td>' + (f ? chip(f) + (f.respNombre ? '<div class="small muted">' + esc(f.resp === 'AUTORES' ? 'Autores' : f.resp) + '</div>' : '') : '') + '</td>'; }).join('') + '</tr>';
    });
    h += '</tbody></table></div><div class="sec">Propuestos de la ESA.VP</div>';
    h += D.propuestos.length ? D.propuestos.map(function (p, i) { return '<div class="card fila"><div style="flex:1;min-width:200px"><b>' + esc(p.titulo) + '</b><div class="small muted">' + esc(p.autores.join(' · ') || 'Sin autor/a cargado') + '</div></div><button class="btn2" data-pasar="' + i + '"' + (p.autores.length ? '' : ' disabled') + '>Pasar a «Articulos»</button></div>'; }).join('') : '<div class="card muted">No hay propuestos.</div>';
    var gr = {}; D.historial.forEach(function (x) { (gr[x.vol + '.' + x.nro] = gr[x.vol + '.' + x.nro] || []).push(x); });
    h += '<div class="sec">Historial de la Revista</div><div class="card"><label for="his" style="margin-top:0">Ver todo el proceso de un artículo publicado</label><div class="fila"><select id="his" style="flex:1;min-width:220px"><option value="">Elige el artículo</option>' + Object.keys(gr).sort().reverse().map(function (g) { var p = g.split('.'); return '<optgroup label="' + esc(nomNum({ vol: p[0], nro: p[1] })) + '">' + gr[g].map(function (x) { return '<option value="' + esc(x.codigo) + '">' + esc((x.codArt || x.codigo) + ' · ' + x.titulo) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select><button class="btn" data-his="1">Ver proceso</button></div></div>';
    return h;
  }

  // Artículo
  function pintarArt(c) {
    var a = art(c), v = $('vista'); if (!a) return;
    v.innerHTML = vArt(a, DET[c]);
    if (!DET[c]) api({ a: 'articulo', c: c }).then(function (d) { DET[c] = d; if (SEC === 'a:' + c) v.innerHTML = vArt(a, d); }).catch(function (e) { if (T) err(e); });
  }
  function vArt(a, d, hist) {
    var h = (hist ? '<button class="link" data-ir="control" style="margin-bottom:8px">Volver a Control</button>' : '') + '<div class="card"><div class="fila"><span class="cod">' + esc(a.codigo) + (a.listo ? ' · Artículo ' + esc(a.codArt) : '') + '</span><span class="est cur">' + esc(a.etapa) + '</span></div><h2 style="margin-top:8px">' + esc(a.titulo) + '</h2><div class="small muted">' +
      (a.vol ? 'Vol. ' + esc(a.vol) + ', Nro. ' + esc(a.nro) + '. ' : '') + 'Editor/a responsable: ' + esc(a.editorNombre || 'sin asignar') + '.' + (a.autores.length ? ' Autores: ' + esc(a.autores.join('; ')) + '.' : '') + '</div>' + (a.rec ? '<div class="small" style="margin-top:6px">Recibido el <b>' + f2(a.rec) + '</b>' + (a.tope && !a.listo && !a.fuera ? ' · La evaluación debe estar completada, a más tardar, el <b>' + f2(a.tope) + '</b> (' + a.diasTope + ' días corridos, sin prórrogas)' : '') + '</div>' : '') +
      '<div class="fila" style="margin-top:12px">' + (a.gestiona ? '<button class="btn" data-carpeta="' + esc(a.codigo) + '"' + (d && d.carpeta ? '' : ' disabled') + '>Abrir carpeta en Drive</button>' : '') + (hist ? (d.pdf ? '<button class="btn2" data-pdf="' + esc(a.codigo) + '">Abrir documento final</button>' : '') + (/^https:\/\//.test(a.doi) ? '<a class="small" target="_blank" rel="noopener" href="' + esc(a.doi) + '">Ver DOI</a>' : '') : '<button class="btn2" data-escribir="' + esc(a.codigo) + '">Escribir mensaje</button>') + '</div>' + (d && a.gestiona && !d.carpeta ? '<div class="small muted" style="margin-top:8px">Todavía no se creó el expediente en Drive.</div>' : '') + '</div>';
    if (hist) h += vRecorrido(a);
    if (a.autor) h += '<div class="aviso">Eres autor/a de este artículo. Puedes seguir los plazos, pero los F-03 y los dictámenes quedan reservados.</div>';
    if (d && d.avisos.length) h += '<div class="aviso">' + d.avisos.map(esc).join('<br>') + '</div>';
    if (d && a.gestiona && (d.originalidad || d.dictA || d.dictB || d.dictamen)) h += '<div class="card small">' + [['Originalidad', d.originalidad], ['Dictamen A', d.dictA], ['Dictamen B', d.dictB], ['Dictamen final', d.dictamen]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ': <b>' + esc(x[1]) + '</b>'; }).join(' · ') + '</div>';
    h += '<div class="sec">Formularios</div>' + (d ? d.forms : a.forms).map(function (f) { return vForm(a, f, d); }).join('');
    var f04 = a.forms.filter(function (f) { return f.form === 'F-04'; });
    if (a.gestiona && !a.listo && f04.length === 1 && f04[0].recibido) h += '<button class="btn2" style="margin-top:10px" data-ronda2="' + esc(a.codigo) + '">Abrir segunda ronda de correcciones</button>';
    if (d && a.gestiona && !a.listo) h += '<div style="margin-top:10px"><button class="link" data-asignar="F-03|EV-C|1" data-c="' + esc(a.codigo) + '">Convocar a un tercer evaluador</button></div>';
    if (d && d.docs.length) h += '<div class="sec">Documentos</div><div class="card">' + d.docs.map(function (x) { return '<div><button class="link" style="text-align:left;word-break:break-word" data-doc="' + esc(x.id) + '" data-c="' + esc(a.codigo) + '">' + esc(x.nombre) + '</button></div>'; }).join('') + '</div>';
    if (d && d.opciones.length && !a.listo) h += '<div class="sec">Acciones</div><div class="card"><p class="small muted" style="margin-top:0">Son las mismas del menú ENSAYOS. Antes de hacer algo te muestran qué harán. Los correos a los autores quedan como borradores en Gmail.</p><div class="fila">' +
      [['expediente', 'Crear o completar expediente'], ['anonimizar', 'Crear versión anonimizada'], ['m01', 'Bienvenida a autores (M-01)'], ['compartir', 'Compartir expediente con el editor/a'], ['m02', 'Invitar evaluadores (M-02)'], ['ronda', 'Ronda de correcciones (M-03)'], ['galera', 'Consigna de galera'], ['m04', 'Aprobación de galera (M-04)'], ['pdf', 'Crear PDF a publicar'], ['f00', 'Generar F-00'], ['exportar', 'Exportar F-00 y cerrar']].map(function (o) { return '<button class="btn2" data-op="' + o[0] + '" data-c="' + esc(a.codigo) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    var ms = D.mensajes.filter(function (m) { return m.codigo === a.codigo; }).reverse();
    return h + '<div class="sec">Hilo del artículo</div>' + (ms.length ? ms.map(vMsj).join('') : '<div class="card muted">No hay movimientos registrados en la app.</div>');
  }
  // Historial: las fechas que constan en la planilla, de la recepción a la publicación
  function vRecorrido(a) {
    var p = [['Recibido', a.rec], ['Aceptado', a.acep], ['Publicado', a.public]], n = a.rec && a.acep ? Math.round((new Date(a.acep + 'T12:00') - new Date(a.rec + 'T12:00')) / 864e5) : null;
    return '<div class="sec">Recorrido</div><div class="card"><div class="celdas" style="margin-top:0">' + p.map(function (x) { return '<div class="celda"><div class="t">' + x[0] + '</div>' + (x[1] ? '<b>' + larga(x[1]) + '</b>' : '<span class="muted">Sin fecha en la planilla</span>') + '</div>'; }).join('') + '</div><div class="small muted" style="margin-top:10px">' + (n !== null ? 'De la recepción a la aceptación pasaron ' + n + ' días. ' : '') + (a.rondas ? 'Rondas de corrección: ' + esc(a.rondas) + '.' : '') + '</div></div>';
  }
  function pintarHist(c) {
    var v = $('vista'); if (HIS[c]) { v.innerHTML = vArt(HIS[c].art, HIS[c], true); return; }
    v.innerHTML = '<div class="card muted">Buscando el expediente…</div>';
    api({ a: 'articulo', c: c }).then(function (d) { HIS[c] = d; if (SEC === 'h:' + c) v.innerHTML = vArt(d.art, d, true); }).catch(function (e) { if (T) { SEC = 'control'; pintar(); err(e); } });
  }
  function vForm(a, f, d) {
    if (a.listo && f.falta) f = Object.assign({}, f, { sem: '', estado: 'NoConsta' });
    var at = ' data-k="' + esc(f.k) + '" data-c="' + esc(a.codigo) + '"', x = '<div class="form ' + (f.sem ? 'f-' + f.sem : '') + '"><div class="fila"><b>' + esc(etiqueta(f)) + '</b><span>' + esc(f.nombre) + '</span>' + chip(f) + '</div><div class="celdas">';
    x += '<div class="celda"><div class="t">Formulario</div>' + (f.reservado ? 'Reservado: eres autor/a.' : !d ? 'Buscando…' : f.doc ? '<button class="btn" data-doc="' + esc(f.doc.id) + '" data-c="' + esc(a.codigo) + '">Abrir</button>' : f.falta && a.gestiona ? (a.listo ? 'No hay un archivo con ese nombre.' : 'Aún no está en la carpeta.') : 'Se habilita al asignarlo.') + '</div>';
    x += '<div class="celda quien"><div class="t">Asignado a</div><div>' + (f.respNombre ? esc(f.respNombre) : a.listo ? 'Sin dato registrado' : 'Sin responsable') + '</div>' + (f.asignado ? '<div class="small">Asignado el ' + f2(f.asignado) + '<br>Plazo de ' + esc(f.dias) + ' días' + (f.prorroga ? ' + ' + f.prorroga + ' de prórroga' : '') + '<br><b>Vence el ' + f2(f.vence) + '</b></div>' : '') +
      (f.puedeAsignar ? '<button class="' + (f.asignado ? 'link' : 'btn2') + '" style="margin-top:6px" data-asignar="' + esc(f.k) + '" data-c="' + esc(a.codigo) + '">' + (f.asignado ? 'Cambiar' : 'Asignar') + '</button>' : '') + (f.puedeAvisar && (f.asignado || f.form !== 'F-03') ? '<button class="btn2" style="margin:6px 0 0 6px" data-avisar' + at + '>Avisar</button>' : f.resp === 'AUTORES' && f.puedeAsignar && d && d.opciones.length ? '<button class="btn2" style="margin:6px 0 0 6px" data-op="' + (f.form === 'F-01A' ? 'm01' : 'ronda') + '" data-c="' + esc(a.codigo) + '">Preparar borrador</button>' : '') + (f.puedeProrrogar ? ' <button class="link" data-prorroga' + at + '>Dar prórroga de 7 días</button>' : '') + '</div>';
    x += '<div class="celda"><div class="t">Recibido</div>' + (f.tope ? '<div class="small"><b>Fecha tope: ' + f2(f.tope) + '</b></div>' : '') + (f.recibido ? 'Completado el ' + f2(f.recibido) : a.listo ? 'Expediente cerrado' : f.puedeRecibir ? '<button class="btn2" data-recibido' + at + '>' + (f.form === 'F-01A' ? 'Marcar recibido' : 'Marcar completado') + '</button>' + (f.form === 'F-01A' ? '<div class="small" style="color:#b3261e;margin-top:4px"><b>Solo después de crear el expediente</b></div>' : '') : 'Pendiente') + (f.puedeDevolver ? '<br><button class="link" data-devolver' + at + '>Devolver</button>' : '') + '</div>';
    return x + '</div></div>';
  }

  // Mensajes
  function vMsj(m) {
    return '<div class="card msj' + (m.nuevo ? ' nuevo' : '') + '"><div class="fila small"><b>' + esc(m.asunto) + '</b><span class="est">' + esc(m.tipo) + '</span></div><div class="small muted">' + esc(m.deN) + ' a ' + esc(m.para === 'AUTORES' ? 'autores' : m.paraN) + ' · ' + (m.fecha ? new Date(m.fecha).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' }) : '') + '</div><p>' + esc(m.texto) + '</p>' +
      m.enlaces.map(function (e) { return '<button class="btn2" style="margin:0 6px 6px 0;word-break:break-word" data-doc="' + esc(e.id) + '" data-c="' + esc(m.codigo) + '">' + esc(e.n) + '</button>'; }).join('') + (m.para === D.yo.cod && m.de !== m.para && art(m.codigo) ? '<div><button class="link" data-escribir="' + esc(m.codigo) + '" data-para="' + esc(m.de) + '" data-asunto="' + esc(m.asunto.replace(/^\[[^\]]+\]\s*/, '').replace(/^(Re: )*/, 'Re: ')) + '">Responder</button></div>' : '') + '</div>';
  }
  function vMensajes() {
    var cs = {}; D.mensajes.forEach(function (m) { cs[m.codigo] = 1; });
    var l = D.mensajes.filter(function (m) { return !FIL || m.codigo === FIL; }).reverse();
    return '<div class="fila" style="margin-bottom:12px"><button class="btn" data-escribir="">Escribir mensaje</button><div style="flex:1;min-width:180px"><select id="fil" aria-label="Filtrar por artículo"><option value="">Todos los artículos</option>' + Object.keys(cs).sort().map(function (c) { return '<option' + (c === FIL ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div></div>' + (l.length ? l.map(vMsj).join('') : '<div class="card muted">No hay mensajes.</div>');
  }
  function escribir(c, para, asunto) {
    var as = D.articulos;
    if (!as.length) return informar('Mensajes', 'Todavía no participas en ningún artículo en curso.');
    dialogo('<h2>Mensaje</h2><label for="mc">Código del artículo (obligatorio)</label><select id="mc" required><option value="">Elige el artículo</option>' + as.map(function (a) { return '<option value="' + esc(a.codigo) + '"' + (a.codigo === c ? ' selected' : '') + '>' + esc(a.codigo + ' · ' + a.titulo.slice(0, 60)) + '</option>'; }).join('') + '</select><label for="mp">Para</label><select id="mp" required></select><label for="ma">Asunto</label><input id="ma" maxlength="140" value="' + esc(asunto || '') + '"><label for="mt">Mensaje</label><textarea id="mt" required maxlength="5000"></textarea><div id="md"></div><p class="small muted">El Editor en Jefe y el Asociado pueden ver el hilo del artículo.</p>',
      function () { return accion({ a: 'mensaje', c: $('mc').value, para: $('mp').value, asunto: $('ma').value, texto: $('mt').value, docs: [].map.call(document.querySelectorAll('#md input:checked'), function (i) { return i.value; }) }).then(function () { return true; }); }, 'Enviar');
    var ll = function () {
      var a = art($('mc').value); $('mp').innerHTML = a ? a.para.map(function (p) { var x = per(p); return '<option value="' + p + '"' + (p === para ? ' selected' : '') + '>' + esc(x.nombre + ' · ' + x.cargo) + '</option>'; }).join('') : '';
      $('md').innerHTML = ''; if (!a) return;
      var ver = function (d) { DET[a.codigo] = d; if ($('md') && d.docs.length) $('md').innerHTML = '<label>Documentos de Drive para enviar</label>' + d.docs.map(function (x) { return '<label class="chk"><input type="checkbox" value="' + esc(x.id) + '"> ' + esc(x.nombre) + '</label>'; }).join(''); };
      if (DET[a.codigo]) ver(DET[a.codigo]); else api({ a: 'articulo', c: a.codigo }).then(ver).catch(function () {});
    };
    $('mc').onchange = ll; ll();
  }

  // Número
  function vNumero(k) {
    var n = D.numeros.filter(function (x) { return x.vol + '.' + x.nro === k; })[0], h = '<h2>' + nomNum(n) + '</h2><p class="muted" style="margin-top:0">' + (n.fecha ? 'Fecha de publicación: ' + larga(n.fecha) + '.' : (n.mes ? 'Previsto para ' + esc(n.mes) + '. ' : '') + 'Falta la fecha exacta.') + (D.yo.total ? ' <button class="link" data-fecha="' + esc(k) + '">' + (n.fecha ? 'Cambiar fecha' : 'Cargar fecha') + '</button>' : '') + '</p>';
    n.articulos.forEach(function (a) {
      h += '<div class="card' + (a.listo ? '' : ' proceso') + '"><div class="fila"><span class="cod">' + esc(a.listo ? 'Artículo ' + a.codArt : a.codigo) + '</span><span class="est ' + (a.listo ? 'ok' : '') + '">' + esc(a.etapa) + '</span></div><h3 style="margin-top:6px">' + esc(a.titulo) + '</h3><div class="small">Editor/a responsable: ' + esc(a.editor) + '</div><div class="fila" style="margin-top:8px">' + (a.pdf ? '<button class="btn" data-pdf="' + esc(a.codigo) + '">Abrir documento final</button>' : '') + (/^https:\/\//.test(a.doi) ? '<a class="small" target="_blank" rel="noopener" href="' + esc(a.doi) + '">Ver DOI</a>' : '') + (a.ve ? '<button class="link" data-ir="a:' + esc(a.codigo) + '">Ver proceso</button>' : '') + '</div></div>';
    });
    if (!n.articulos.length) h += '<div class="card muted">Todavía no hay artículos en este número.</div>';
    if (D.yo.rol === 'JEFE') h += '<div class="card" style="margin-top:22px"><h3>Cierre del número</h3><p class="small muted">Al completarlo, deja de mostrarse en la app para todo el equipo.</p><button class="btn" data-cerrar="' + esc(k) + '">Número completado</button></div>';
    return h;
  }

  // Abre un enlace de Drive: la ventana se abre con el clic y el servidor da el acceso
  function abrir(b) {
    var w = window.open('about:blank', '_blank'); b.a = 'abrir'; if (w) w.document.write('<p style="font-family:Arial;padding:24px">Abriendo el documento…</p>');
    api(b).then(function (r) { if (!/^https:\/\//.test(r.url)) throw new Error('Enlace no válido.'); if (w) { w.opener = null; w.location.href = r.url; } else dialogo('<h2>Documento listo</h2><p><a target="_blank" rel="noopener" href="' + esc(r.url) + '">Abrir en Drive</a></p>', null, 'Cerrar', true); if (r.aviso) informar('Acceso', r.aviso); }).catch(function (e) { if (w) w.close(); err(e); });
  }
  var PLAZO = { 'F-01A': 8, 'F-01B': 8, 'F-02': 10, 'F-03': 20, 'F-04': 15, 'F-00': 27 };
  var RES = { 'F-01B': ['Resultado de originalidad', ['Apto', 'Apto con ajustes', 'No apto']], 'F-03': ['Tu recomendación', ['Aceptar', 'Revisión menor', 'Revisión mayor', 'Rechazar']], 'F-00': ['Veredicto', ['Publicar', 'Corregir', 'Rechazar', 'Retirado']] };
  function ops(l) { return '<option value="">Elige</option>' + l.map(function (x) { return '<option>' + x + '</option>'; }).join(''); }

  // Recibir el F-01A: confirma el equipo y los datos del M-02, y el servidor asigna todo a la vez
  function recibirA(a, s) {
    var fo = function (k) { return a.forms.filter(function (x) { return x.k === k; })[0] || {}; }, A1 = fo('F-03|EV-A|1'), B1 = fo('F-03|EV-B|1'), E2 = fo('F-02||1'), inv = !A1.asignado || !B1.asignado;
    var sel = function (id, t, f, eds) { return '<label for="' + id + '">' + t + '</label><select id="' + id + '" required' + (f.asignado ? ' disabled' : '') + '><option value="">Elige a la persona</option>' + D.equipo.filter(function (p) { return !eds || p.rol !== 'EVALUADOR'; }).map(function (p) { return '<option value="' + p.cod + '"' + (p.cod === f.resp ? ' selected' : '') + '>' + esc(p.nombre + ' · ' + p.cargo) + '</option>'; }).join('') + '</select>' + (f.asignado ? '<div class="small muted">Ya está asignado. Para cambiarlo, usa «Cambiar» en ese formulario.</div>' : ''); };
    var tema = function (id, f) { return f.asignado ? '' : '<label for="' + id + '">Tema o ámbito de su trayectoria (M-02)</label><input id="' + id + '" maxlength="160" required>'; }, v = function (i) { return $(i) ? $(i).value : ''; };
    dialogo('<h2>Recibir el F-01A</h2><div class="cod">' + esc(a.codigo) + '</div><p>Al confirmar se asignan a la vez el F-01B, el F-02 y los dos F-03, y salen sus correos.</p>' + sel('ae', 'Editor/a responsable (F-02)', E2, true) + sel('a1', 'Evaluador/a 1 (F-03)', A1) + tema('t1', A1) + sel('a2', 'Evaluador/a 2 (F-03)', B1) + tema('t2', B1) +
      (inv ? '<div class="sec" style="font-size:16px;margin:18px 0 0">Datos del manuscrito para la invitación (M-02)</div><label for="mti">Tipo de trabajo</label><input id="mti" maxlength="120" placeholder="Por ejemplo, investigación o sistematización de experiencia" required><label for="mse">Sección</label><select id="mse" required><option value="">Elige</option><option>2 Científica</option><option>3 Aplicación práctica</option></select><label for="mre">Resumen del manuscrito</label><textarea id="mre" maxlength="3000" required></textarea>' : '') + '<label for="rn">Nota (opcional)</label><input id="rn" maxlength="500">',
      function () { return accion({ a: 'recibido', c: s.c, k: s.k, nota: v('rn'), eq: { editor: v('ae'), ev1: v('a1'), ev2: v('a2') }, m02: { tipo: v('mti'), seccion: v('mse'), resumen: v('mre'), tema1: v('t1'), tema2: v('t2') } }); }, 'Revisar y confirmar');
    if (inv) api({ a: 'datosM02', c: s.c }).then(function (r) { [['mti', 'tipo'], ['mse', 'seccion'], ['mre', 'resumen']].forEach(function (x) { if ($(x[0]) && !$(x[0]).value) $(x[0]).value = r.m[x[1]] || ''; }); }).catch(function () {});
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.closest('dialog')) return; var s = b.dataset, a = s.c && D && art(s.c), f = a && s.k && a.forms.filter(function (x) { return x.k === s.k; })[0];
    if (b.id === 'act') { DET = {}; HIS = {}; CAT = null; cargar(true).catch(err); }
    else if (s.vista === 'usar') { VIS = false; ss(''); guardar(T); ls('ens_c', D.yo.cod); barra(); pintar(); toast('Este dispositivo queda con el acceso de ' + D.yo.nombre + '.'); }
    else if (s.vista || (VIS && (b.id === 'salir' || s.salir))) finVista();
    else if (s.cat) editarCat(s.cat);
    else if (s.notif) notif(s.notif).catch(err);
    else if (b.id === 'salir' || s.salir) { quitarNotif().then(function () { return api({ a: 'salir' }); }).catch(function () {}).then(function () { guardar(''); ingreso(); }); }
    else if (s.ir) { SEC = s.ir; pintar(); scrollTo(0, 0); }
    else if (s.his) { if ($('his').value) { SEC = 'h:' + $('his').value; pintar(); scrollTo(0, 0); } else toast('Elige un artículo de la lista.'); }
    else if (s.modo) accion({ a: 'modo', prueba: s.modo === '1' }).catch(err);
    else if (s.escribir !== undefined) escribir(s.escribir, s.para, s.asunto);
    else if (s.carpeta) abrir({ c: s.carpeta, carpeta: 1 });
    else if (s.pdf) abrir({ c: s.pdf, pdf: 1 });
    else if (s.doc) abrir({ c: s.c, id: s.doc });
    else if (s.op) accion({ a: 'opcion', c: s.c, op: s.op }).catch(err);
    else if (s.asignar) {
      var k = s.asignar.split('|'), act = a.forms.filter(function (x) { return x.k === s.asignar; })[0] || {}, au = k[0] === 'F-01A' || k[0] === 'F-04' || k[0] === 'F-00';
      var gente = D.equipo.filter(function (p) { return k[0] === 'F-02' ? p.rol !== 'EVALUADOR' : k[0] === 'F-01B' ? p.rol === 'JEFE' || p.rol === 'ASOCIADO' : true; });
      dialogo('<h2>Asignar ' + esc(k[0] + (k[1] ? ' · ' + k[1] : '')) + '</h2><div class="cod">' + esc(s.c) + '</div>' + (au ? '<p>Responsable: <b>' + esc(act.respNombre || 'Autores') + '</b></p>' : '<label for="ar">Responsable</label><select id="ar" required><option value="">Elige a la persona</option>' + gente.map(function (p) { return '<option value="' + p.cod + '"' + (p.cod === act.resp ? ' selected' : '') + '>' + esc(p.nombre + ' · ' + p.cargo) + '</option>'; }).join('') + '</select>') +
        '<label for="ad">Plazo en días corridos</label><input id="ad" type="number" min="1" max="120" value="' + PLAZO[k[0]] + '">' + (k[0] === 'F-03' ? '<div class="small muted">5 días para aceptar y 15 para el informe.</div>' : k[0] === 'F-04' ? '<div class="small muted">15 días si la revisión es menor, 30 si es mayor.</div>' : '') + (k[0] === 'F-03' ? '<div class="sec" style="font-size:16px;margin:18px 0 0">Datos para la invitación (M-02)</div><label for="mti">Tipo de trabajo</label><input id="mti" maxlength="120" placeholder="Por ejemplo, investigación o sistematización de experiencia" required><label for="mse">Sección</label><select id="mse" required><option value="">Elige</option><option>2 Científica</option><option>3 Aplicación práctica</option></select><label for="mte">Tema o ámbito de su trayectoria</label><input id="mte" maxlength="160" required><label for="mre">Resumen del manuscrito</label><textarea id="mre" maxlength="3000" required></textarea>' : '') + '<label for="an">Nota (opcional)</label><input id="an" maxlength="500">',
        function () { return accion({ a: 'asignar', c: s.c, k: s.asignar, resp: $('ar') ? $('ar').value : '', dias: $('ad').value, nota: $('an').value, m02: k[0] === 'F-03' ? { tipo: $('mti').value, seccion: $('mse').value, tema: $('mte').value, resumen: $('mre').value } : null }); }, k[0] === 'F-03' ? 'Asignar y enviar M-02' : 'Asignar');
      if (k[0] === 'F-03') api({ a: 'datosM02', c: s.c }).then(function (r) { [['mti', 'tipo'], ['mse', 'seccion'], ['mte', 'tema'], ['mre', 'resumen']].forEach(function (x) { if ($(x[0]) && !$(x[0]).value) $(x[0]).value = r.m[x[1]] || ''; }); }).catch(function () {});
    }
    else if (s.recibido !== undefined && f.form === 'F-01A') recibirA(a, s);
    else if (s.recibido !== undefined) { var r = RES[f.form]; dialogo('<h2>' + esc(etiqueta(f)) + ' completado</h2><p>Antes de marcarlo, verifica que el formulario esté completo y firmado en Drive.</p>' + (r ? '<label for="rv">' + r[0] + '</label><select id="rv" required>' + ops(r[1]) + '</select>' : '') + '<label for="rn">Nota (opcional)</label><input id="rn" maxlength="500">', function () { return accion({ a: 'recibido', c: s.c, k: s.k, valor: r ? $('rv').value : '', nota: $('rn').value }); }, 'Marcar completado'); }
    else if (s.avisar !== undefined) dialogo('<h2>Avisar a ' + esc(f.respNombre) + '</h2><p>' + (f.asignado ? 'Recibirá un mensaje en la app con el enlace al ' + esc(f.form) + ' y su fecha tope, ' + f2(f.vence) + '.' : 'Todavía no está asignado. Al enviar, se le asigna el ' + esc(f.form) + ' con un plazo de ' + PLAZO[f.form] + ' días corridos.') + '</p><label for="av">Mensaje</label><textarea id="av" maxlength="2000">Tienes a tu cargo el ' + esc(etiqueta(f)) + ' del artículo ' + esc(s.c) + '.</textarea>', function () { return accion({ a: 'avisar', c: s.c, k: s.k, texto: $('av').value }); }, 'Enviar aviso');
    else if (s.devolver !== undefined) dialogo('<h2>Devolver ' + esc(etiqueta(f)) + '</h2><label for="dn">Qué falta o hay que corregir</label><textarea id="dn" required></textarea><label for="dd">Nuevo plazo en días corridos</label><input id="dd" type="number" min="1" max="60" value="7">', function () { return accion({ a: 'devolver', c: s.c, k: s.k, nota: $('dn').value, dias: $('dd').value }); }, 'Devolver');
    else if (s.prorroga !== undefined) dialogo('<h2>Prórroga</h2><p>Es única y suma 7 días corridos.</p>', function () { return accion({ a: 'prorroga', c: s.c, k: s.k }); }, 'Dar prórroga');
    else if (s.ronda2) dialogo('<h2>Segunda ronda</h2><p>Se crea el F-04 de la ronda 2. Es la última ronda posible.</p><label for="r2">Plazo en días corridos</label><input id="r2" type="number" value="15" min="1" max="60">', function () { return accion({ a: 'ronda2', c: s.ronda2, dias: $('r2').value }); }, 'Abrir ronda');
    else if (s.fecha) { var q = s.fecha.split('.'); dialogo('<h2>Fecha de publicación</h2><label for="fp">' + nomNum({ vol: q[0], nro: q[1] }) + '</label><input id="fp" type="date" required>', function () { return accion({ a: 'fechaNumero', vol: q[0], nro: q[1], fecha: $('fp').value }); }, 'Guardar'); }
    else if (s.cerrar) { var z = s.cerrar.split('.'); accion({ a: 'cerrarNumero', vol: z[0], nro: z[1] }).catch(err); }
    else if (s.pasar) { var p = D.propuestos[+s.pasar], u = D.numeros[D.numeros.length - 1] || { vol: '', nro: '' }; dialogo('<h2>Pasar a «Articulos»</h2><p>' + esc(p.titulo) + '</p><label for="pv">Volumen</label><input id="pv" type="number" min="2" value="' + esc(u.vol) + '" required><label for="pn">Número</label><select id="pn">' + [1, 2, 3].map(function (i) { return '<option' + (String(i) === u.nro ? ' selected' : '') + '>' + i + '</option>'; }).join('') + '</select>', function () { return accion({ a: 'pasar', fila: p.fila, titulo: p.titulo, vol: $('pv').value, nro: $('pn').value }); }, 'Continuar'); }
  });
  document.addEventListener('change', function (e) { if (e.target.id === 'fil') { FIL = e.target.value; pintar(); } });
  addEventListener('hashchange', function () { if (!porEnlace() && porAviso() && D) { DET = {}; cargar(true).catch(err); } });
  if (!porEnlace() && (porAviso(), true)) { if (T) cargar(); else ingreso(); }
})();
