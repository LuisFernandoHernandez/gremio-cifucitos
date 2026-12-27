(() => {
  document.head.insertAdjacentHTML('beforeend', `<style>
body{max-width:1320px}
#tabla td input{width:100px}#tabla td input.n{width:56px}
#tabla button{padding:6px 8px}
.rango{display:inline-block;min-width:118px;font-weight:700}
.maestro{color:#ff9d9d}.segundo{color:#f3c969}.miembro{color:#9fc4ff}
.prueba{background:#7a4a0a;color:#ffe2a8;border-radius:6px;padding:3px 8px;margin-right:4px}
tr.nuevo td{background:#f3c96922}
</style>`);
  // El reset del juego es miércoles 6 p. m. de El Salvador = jueves 00:00 UTC
  function finPrueba(ingreso) {
    const f = new Date(ingreso);
    const dias = (4 - f.getUTCDay() + 7) % 7 || 7;
    return new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate() + dias));
  }
  function pintar() {
    const filas = $('tabla').rows;
    if (!filas.length) return;
    filas[0].lastElementChild.textContent = 'Rol';
    // Cerrar semana queda bajo la tabla para maestro y segundos
    const bajoTabla = $('tabla').closest('section');
    if ($('cerrar').parentNode !== bajoTabla) bajoTabla.append($('cerrar'));
    M.forEach((m, i) => {
      const fila = filas[i + 1];
      if (!fila) return;
      const [clase, texto] = m.maestro ? ['maestro', 'Maestro'] : m.oficial ? ['segundo', 'Segundo Maestro'] : ['miembro', 'Miembro'];
      const fin = m.ingreso && finPrueba(m.ingreso), nuevo = fin > Date.now();
      fila.classList.toggle('nuevo', !!nuevo);
      // Solo es texto de guía: no se guarda ni afecta los números
      fila.querySelectorAll('input[data-c]').forEach(c => {
        if (c.dataset.c === 'iras' || c.dataset.c === 'puntos') {
          c.disabled = !!nuevo;
          c.style.cursor = nuevo ? 'default' : '';
          c.style.opacity = nuevo ? '.55' : '';
        }
        if (c.dataset.c.endsWith('_ant')) c.placeholder = '-';
        else if (c.dataset.c === 'iras' || c.dataset.c === 'puntos') c.placeholder = nuevo ? 'En prueba' : '';
      });
      let h = `<span class="rango ${clase}">${texto}</span>`;
      if (nuevo) h += `<span class="prueba" title="Puede participar desde ${fin.toLocaleString('es-SV')}">En prueba hasta ${fin.toLocaleDateString('es-SV', { weekday: 'short', day: 'numeric', month: 'short' })}</span>`;
      if (!m.maestro) {
        if (rol === 'maestro') h += `<button data-of="${m.id}">${m.oficial ? 'Quitar Segundo' : 'Hacer Segundo'}</button>`;
        if (!m.oficial) h += `<button data-prueba="${m.id}">${nuevo ? 'Quitar prueba' : 'Es nuevo'}</button>`;
        if (rol === 'maestro' || !m.oficial) h += `<button data-del="${m.id}">Borrar</button>`;
      }
      fila.lastElementChild.innerHTML = h;
    });
  }
  new MutationObserver(pintar).observe($('tabla'), { childList: true });
  pintar();
  // Revisa cada minuto para desbloquear sin recargar (si nadie está escribiendo)
  setInterval(() => { if (!$('tabla').contains(document.activeElement)) pintar(); }, 60000);

  $('tabla').addEventListener('click', async e => {
    const id = e.target.dataset.prueba;
    if (!id) return;
    const ingreso = e.target.textContent === 'Es nuevo' ? new Date().toISOString() : null;
    ok(await sb.from('miembros').update({ ingreso }).eq('id', id));
    cargar();
  });

  $('discord').onclick = async () => {
    const lista = ok(await sb.functions.invoke('discord'));
    const nombres = d => [d.usuario, d.apodo].map(norm).filter(Boolean);
    const coincide = (d, m) => nombres(d).some(n => n === norm(m.discord || '') || n === norm(m.nombre));
    const faltan = lista.filter(d => !M.some(m => coincide(d, m)));
    const sinRol = M.filter(m => !lista.some(d => coincide(d, m))).map(m => m.nombre);
    const aviso = sinRol.length ? '\n\nEn la tabla, pero no encontrados con el rol:\n' + sinRol.join(', ') : '';
    if (!faltan.length) return alert('No hay nombres nuevos.' + aviso);
    if (await confirmar('Agregar ' + faltan.length + ':\n' + faltan.map(d => d.apodo).join(', ') + aviso)) {
      ok(await sb.from('miembros').upsert(faltan.map(d => ({ nombre: d.apodo, discord: d.usuario })), { onConflict: 'nombre', ignoreDuplicates: true }));
      cargar();
    }
  };
})();

// Capturas: elegir, arrastrar o pegar
(() => {
  const leer = $('files').onchange, seccion = $('files').closest('section');
  $('estado').insertAdjacentHTML('beforebegin', '<div id="zona" style="border:2px dashed #b98a32;border-radius:10px;padding:18px;margin:8px 0;text-align:center">Arrastra tus capturas aquí o pégalas con Ctrl+V<br><button id="pegar">Pegar captura</button></div>');
  $('guardar').insertAdjacentHTML('afterend', '<button id="descartar">Descartar</button>');
  $('descartar').onclick = () => { leidos = []; $('revision').hidden = true; $('estado').textContent = ''; };
  let ocupado = false;

  function revisar(tipo) {
    $('revision').hidden = false;
    $('estado').textContent = leidos.length + ' filas leídas. Revisa antes de guardar.';
    $('rev').innerHTML = '<tr><th>Leído<th>Miembro<th>' + tipo + '</tr>' + leidos.map((r, i) => `<tr><td>${esc(r.texto)}<td><select id="s${i}"><option value="">— omitir —</option>${M.map(m => `<option value="${m.id}" ${m.id == r.id ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select><td><input class="n" id="v${i}" value="${esc(r.v)}"></tr>`).join('');
  }

  // Lo nuevo se suma a lo que aún no has guardado (del mismo tipo)
  async function procesar(archivos) {
    archivos = archivos.filter(f => f.type.startsWith('image/'));
    if (!archivos.length) return;
    if (ocupado) return alert('Espera a que termine de leer la anterior.');
    ocupado = true;
    const tipo = $('tipo').value;
    const antes = $('revision').hidden ? [] : leidos.map((r, i) => ({ ...r, id: $('s' + i).value, v: $('v' + i).value })).filter(r => r.tipo === tipo);
    $('revision').hidden = true;
    try {
      await leer({ target: { files: archivos, value: '' } });
      const nuevas = leidos.filter(r => !r.id || !antes.some(a => a.id == r.id));
      leidos = [...antes, ...nuevas];
      if (leidos.length) revisar(tipo);
    } finally { ocupado = false; }
  }

  $('files').onchange = e => { const f = [...e.target.files]; e.target.value = ''; procesar(f); };
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('drop', e => e.preventDefault());
  seccion.addEventListener('drop', e => procesar([...e.dataTransfer.files]));
  const puede = () => !$('app').hidden && rol !== 'pendiente';
  addEventListener('paste', e => {
    if (puede()) procesar([...e.clipboardData.files]);
  });
  $('pegar').onclick = async () => {
    try {
      const archivos = [];
      for (const item of await navigator.clipboard.read()) {
        const tipo = item.types.find(t => t.startsWith('image/'));
        if (tipo) archivos.push(new File([await item.getType(tipo)], 'captura.png', { type: tipo }));
      }
      if (!archivos.length) return alert('No hay ninguna imagen en el portapapeles.');
      procesar(archivos);
    } catch {
      alert('El navegador no permitió leer el portapapeles. Usa Ctrl+V.');
    }
  };
})();
