document.head.insertAdjacentHTML('beforeend', `<style>
dialog{width:min(360px,86vw);padding:24px;color:#eef4ff;background:linear-gradient(#1b3766,#0c1a38);border:1px solid #d9a53a;border-radius:14px;box-shadow:0 0 40px #1677ff66;text-align:center}
dialog::backdrop{background:#030814cc;backdrop-filter:blur(3px)}
dialog h2{margin:0 0 12px;font:700 1.2rem Cinzel,serif;color:#f3c969}
dialog p{white-space:pre-line;max-height:40vh;overflow:auto}
dialog input{box-sizing:border-box;width:100%;margin:0 0 14px;padding:11px}
dialog button{margin:4px;padding:9px 22px}
</style>`);

// Devuelve el texto escrito (o true) al aceptar, y null al cancelar
function dialogo(mensaje, { campo = false, cancelar = false } = {}) {
  return new Promise(listo => {
    const d = document.createElement('dialog');
    d.innerHTML = '<form method="dialog"><h2>CIFUCITOS</h2><p></p>' +
      (campo ? '<input autocomplete="off" required>' : '') +
      (cancelar ? '<button value="no" formnovalidate>Cancelar</button>' : '') +
      '<button value="si" class="pri">Aceptar</button></form>';
    d.querySelector('p').textContent = mensaje;
    // Enter debe aceptar, no cancelar
    const input = d.querySelector('input');
    if (input) input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); d.querySelector('.pri').click(); } };
    d.onclose = () => { listo(d.returnValue === 'si' ? (input ? input.value.trim() : true) : null); d.remove(); };
    document.body.append(d);
    d.showModal();
  });
}
const pedir = m => dialogo(m, { campo: true, cancelar: true });
const confirmar = m => dialogo(m, { cancelar: true });
const ERRORES = { 'Invalid login credentials': 'Correo o contraseña incorrectos.', 'User already registered': 'Ese correo ya tiene un perfil. Usa Entrar.' };
window.alert = m => dialogo(ERRORES[m] || m);

$('registrar').onclick = async () => {
  const nombre = await pedir('Tu nombre en el juego');
  if (!nombre) return;
  ok(await sb.auth.signUp({ ...cred(), options: { data: { nombre } } }));
  iniciar();
};
$('nuevo').onclick = async () => {
  const nombre = await pedir('Nombre en el juego del nuevo miembro');
  if (nombre) { ok(await sb.from('miembros').insert({ nombre })); cargar(); }
};
$('tabla').onclick = async e => {
  const { of, del } = e.target.dataset;
  if (of) {
    ok(await sb.from('miembros').update({ oficial: !M.find(m => m.id == of).oficial }).eq('id', of));
    cargar();
  } else if (del && await confirmar('¿Borrar a ' + M.find(m => m.id == del).nombre + '?')) {
    ok(await sb.from('miembros').delete().eq('id', del));
    cargar();
  }
};
$('discord').onclick = async () => {
  const lista = ok(await sb.functions.invoke('discord'));
  const low = s => (s || '').toLowerCase();
  const faltan = lista.filter(d => !M.some(m => [low(d.usuario), low(d.apodo)].includes(low(m.discord))));
  if (!faltan.length) return alert('No hay nombres nuevos.');
  if (await confirmar('Agregar ' + faltan.length + ':\n' + faltan.map(d => d.apodo).join(', '))) {
    ok(await sb.from('miembros').upsert(faltan.map(d => ({ nombre: d.apodo, discord: d.usuario })), { onConflict: 'nombre', ignoreDuplicates: true }));
    cargar();
  }
};
$('cerrar').onclick = async () => {
  if (await confirmar('Lo actual pasa a “anterior” y se guarda en el historial. ¿Seguir?')) { ok(await sb.rpc('cerrar_semana')); cargar(); }
};
// Copiar la tabla de perfiles quita los avisos anteriores
$('perfiles').replaceWith($('perfiles').cloneNode(true));
$('perfiles').onclick = async e => {
  const { id, rol, reset } = e.target.dataset;
  if (reset) {
    const nueva = await pedir('Contraseña nueva (mínimo 6)');
    if (nueva) { ok(await sb.rpc('cambiar_clave', { usuario: reset, nueva })); alert('Listo, pásasela en privado.'); }
  } else if (id && await confirmar('¿Confirmas el cambio?')) {
    ok(await sb.from('perfiles').update({ rol }).eq('id', id));
    perfiles();
  }
};
