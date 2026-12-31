(() => {
  document.head.insertAdjacentHTML('beforeend', `<style>
#pestanas{display:flex;gap:4px;overflow-x:auto;margin-top:12px}
#pestanas button,#pestanas select{flex:none}
#pestanas select.activa,#pestanas .activa{background:#f3c969;color:#1a1204;font-weight:700}
#semana{padding:14px;margin:8px 0 12px;background:#10224aee;border:1px solid #b98a32;border-radius:12px}
</style>`);
  const actual = $('tabla').closest('section');
  actual.insertAdjacentHTML('beforebegin', '<nav id="pestanas"></nav><div id="semana" hidden><div class="t"><table></table></div></div>');
  const nav = $('pestanas'), caja = $('semana');
  let elegida = '';

  async function pestanas() {
    const semanas = ok(await sb.from('historial').select('id,fecha').order('fecha'));
    const fecha = s => new Date(s.fecha).toLocaleDateString('es-SV', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const viejas = semanas.slice(0, -6).reverse();
    nav.innerHTML = (viejas.length ? '<select><option value="">Semanas anteriores</option>' + viejas.map(s => `<option value="${s.id}">${fecha(s)}</option>`).join('') + '</select>' : '') +
      semanas.slice(-6).map(s => `<button data-s="${s.id}">${fecha(s)}</button>`).join('') + '<button data-s="">Semana actual</button>';
    marcar();
  }
  function marcar() {
    nav.querySelectorAll('button').forEach(b => b.classList.toggle('activa', b.dataset.s === elegida));
    const lista = nav.querySelector('select');
    if (lista) {
      lista.value = [...lista.options].some(o => o.value === elegida) ? elegida : '';
      lista.classList.toggle('activa', !!lista.value);
    }
  }
  nav.onclick = e => { if (e.target.dataset.s !== undefined) mostrar(e.target.dataset.s); };
  nav.onchange = e => { if (e.target.value) mostrar(e.target.value); };
  async function mostrar(id) {
    elegida = id;
    marcar();
    actual.hidden = !!id;
    caja.hidden = !id;
    if (!id) return;
    const { datos, fecha } = ok(await sb.from('historial').select('datos,fecha').eq('id', id).single());
    if (elegida !== id) return;
    caja.querySelector('table').innerHTML = '<tr><th>#<th>Juego<th>Discord<th>ID de Discord<th>Iras ant.<th>Iras<th>Puntos ant.<th>Puntos</tr>' +
      (datos || []).map((m, i) => `<tr><td>${i + 1}` + ['nombre', 'discord', 'discord_id', 'iras_ant', 'iras', 'puntos_ant', 'puntos'].map(c => `<td>${esc(m[c] ?? (((c === 'iras' || c === 'puntos') && llegada(m, fecha)) || '-'))}`).join('') + '</tr>').join('');
  }
  // Cada vez que se recarga la tabla (al entrar o al cerrar semana) se actualizan las pestañas
  new MutationObserver(pestanas).observe($('tabla'), { childList: true });
  if ($('tabla').rows.length) pestanas();
})();
