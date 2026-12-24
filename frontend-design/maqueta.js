// Maqueta navegable: pinta cada página desde catalogo.js. Los documentos son de ejemplo.
const U = window.CATALOGO;
const byName = (a, b) => a.name.localeCompare(b.name, 'es');
const order = [...new Set(U.degrees.map((d) => d.field))];
const D = [...U.degrees].sort((a, b) => order.indexOf(a.field) - order.indexOf(b.field) || byName(a, b));
const params = new URLSearchParams(location.search);
const page = document.body.dataset.page;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const short = (d) => d.name.replace(/^Grado en /, '');
const many = (n, one, more) => `${n.toLocaleString('es-ES', { useGrouping: 'always' })} ${n === 1 ? one : more}`;
const yearName = (y) => (y == null ? 'Sin curso asignado' : `${y}.º curso`);
const fields = [...new Set(D.map((d) => d.field))].map((name) => ({ name, degrees: D.filter((d) => d.field === name) }));
const icon = (p) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const I = {
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.3-4.3',
  next: 'm9 18 6-6-6-6',
  view: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  download: 'M12 4v11.5M7 10.5l5 5 5-5M4.5 19.5h15',
};

const DOCS = [
  { title: 'Árboles AVL: rotaciones simples y dobles', kind: 'Apuntes', year: '2025–26', by: 'marta_dls' },
  { title: 'Examen de enero con todos los ejercicios resueltos', kind: 'Examen resuelto', year: '2024–25', by: 'jromero' },
  { title: 'Costes de búsqueda, inserción y borrado por estructura', kind: 'Formulario', year: '2025–26', by: 'Nico V.' },
  { title: 'Relación 3: grafos, Dijkstra y Floyd', kind: 'Ejercicios', year: '2024–25', by: 'marta_dls' },
  { title: 'Tablas hash y resolución de colisiones', kind: 'Apuntes', year: '2023–24', by: null },
];
const WITH_DOCS = 'gii-estructuras-de-datos';
const findSubject = (id) => { for (const d of D) { const s = d.subjects.find((x) => x[0] === id); if (s) return { d, s }; } };

const searchBox = () => `<div class="search" role="search"><label><span class="sr">Buscar grado o asignatura</span>${icon(I.search)}<input type="search" placeholder="Grado o asignatura" autocomplete="off"></label><div class="found" hidden></div></div>`;
const trail = (...links) => `<nav class="trail" aria-label="Ruta">${links.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join('<span aria-hidden="true">›</span>')}</nav>`;
const home = ['Inicio', 'index.html'];
const uni = [U.name, 'universidad.html'];
const docCard = (doc, color, tag = 'a') => `<${tag} class="doc wire ${color}"${tag === 'a' ? ' href="documento.html"' : ''}><p class="kind num"><span data-kind>${esc(doc.kind)}</span><span data-year>${esc(doc.year)}</span></p><h3 data-title>${esc(doc.title)}</h3><p class="by">${doc.by ? esc(doc.by) : 'Quien lo compartió ya no tiene cuenta'}</p></${tag}>`;

const pages = {
  inicio() {
    const total = D.reduce((n, d) => n + d.subjects.length, 0);
    return `<div class="wrap">
      <div class="hero">
        <h1>Los apuntes de la UCO, abiertos a cualquiera</h1>
        <div><p>Apuntes y material de clase hechos por estudiantes, sin anuncios. Puedes buscarlos, verlos y descargarlos sin cuenta.</p>${searchBox()}</div>
      </div>
      <section aria-label="Universidades">
        <div class="uni"><h2>${U.name}</h2><p class="meta num">${many(D.length, 'grado', 'grados')} · ${many(total, 'asignatura', 'asignaturas')}</p><a class="go" href="universidad.html">Ver los grados ${icon(I.next)}</a></div>
        <div class="shelf-scroll"><div class="shelf">${fields.map((f) => `<section style="flex:${f.degrees.reduce((n, d) => n + 20 + d.subjects.length / 7, 0)} 1 0"><div class="spines">${f.degrees.map((d) => `<a class="spine ${d.color}" href="grado.html?g=${d.id}" style="flex-grow:${d.subjects.length};height:${Math.min(336, Math.max(184, 88 + short(d).length * 6))}px" title="${esc(short(d))}, ${many(d.subjects.length, 'asignatura', 'asignaturas')}"><span>${esc(short(d))}</span></a>`).join('')}</div><h3>${f.name}</h3></section>`).join('')}</div></div>
      </section></div>`;
  },
  universidad: () => `<div class="wrap">
      <div class="page-head"><h1 class="page-title">${U.name}</h1><label><span class="sr">Filtrar grados</span><input class="field-input" id="filter" type="search" placeholder="Filtrar grados"></label></div>
      ${fields.map((f) => `<section class="group"><h2>${f.name}<small class="num">${many(f.degrees.length, 'grado', 'grados')}</small></h2><ul class="covers">${f.degrees.map((d) => `<li><a class="cover wire ${d.color}" href="grado.html?g=${d.id}"><b>${esc(short(d))}</b><small class="num">${many(d.subjects.length, 'asignatura', 'asignaturas')}</small></a></li>`).join('')}</ul></section>`).join('')}
      <p class="group" id="none" hidden>Ningún grado coincide</p></div>`,
  grado() {
    const d = D.find((x) => x.id === params.get('g')) ?? D.find((x) => x.id === 'gii');
    const years = [...new Set(d.subjects.map((s) => s[3] ?? null))].sort((a, b) => (a ?? 99) - (b ?? 99));
    document.title = `${d.name} · wuolalt`;
    return `<div class="wrap">${trail(home, uni)}
      <header class="cover wire big ${d.color}"><div><h1>${esc(d.name)}</h1></div>
        <div><p class="num" style="margin-bottom:16px">Código ${d.code} · ${many(d.subjects.length, 'asignatura', 'asignaturas')}</p><nav class="jumps" aria-label="Cursos">${years.map((y) => `<a href="#c${y ?? 0}">${yearName(y)}</a>`).join('')}</nav></div></header>
      ${years.map((y) => { const list = d.subjects.filter((s) => (s[3] ?? null) === y); return `<section class="year ${d.color}" id="c${y ?? 0}"><h2>${yearName(y)}<small class="num">${many(list.length, 'asignatura', 'asignaturas')}</small></h2><ul class="subjects">${list.map((s) => `<li><a href="asignatura.html?s=${s[0]}">${esc(s[2])}${icon(I.next)}</a></li>`).join('')}</ul></section>`; }).join('')}</div>`;
  },
  asignatura() {
    const { d, s } = findSubject(params.get('s')) ?? findSubject(WITH_DOCS);
    document.title = `${s[2]} · wuolalt`;
    const docs = s[0] === WITH_DOCS ? DOCS : [];
    return `<div class="wrap">${trail(home, uni, [d.name, `grado.html?g=${d.id}`])}
      <header class="cover wire big low ${d.color}"><h1>${esc(s[2])}</h1><p class="num">Código ${s[1]} · ${yearName(s[3])}</p></header>
      <h2 class="docs-title">Documentos</h2>
      ${docs.length ? `<ul class="docs">${docs.map((x) => `<li style="display:grid">${docCard(x, d.color)}</li>`).join('')}</ul>`
        : `<div class="empty"><div class="doc wire ${d.color}"><h3>Todavía nadie ha compartido documentos de esta asignatura</h3><p>Si tienes apuntes, ejercicios o exámenes resueltos, puedes ser quien empiece.</p><a class="button" href="publicar.html?s=${s[0]}">Publicar un documento</a></div></div>`}</div>`;
  },
  documento() {
    const { d, s } = findSubject(WITH_DOCS); const doc = DOCS[0];
    return `<div class="wrap">${trail(home, uni, [d.name, `grado.html?g=${d.id}`], [s[2], `asignatura.html?s=${s[0]}`])}
      <div class="split"><div class="sheet wire ${d.color}">${firstPage}</div>
      <div class="info"><h1>${esc(doc.title)}</h1><p>Los cuatro casos de desequilibrio con un ejemplo de cada uno, y la implementación en C++ que vimos en prácticas.</p>
        <div class="actions"><a class="button" href="#">${icon(I.view)}Ver el PDF</a><a class="button second" href="#">${icon(I.download)}Descargar</a></div>
        <dl class="facts num"><div><dt>Asignatura</dt><dd><a href="asignatura.html?s=${s[0]}">${esc(s[2])}</a></dd></div><div><dt>Grado</dt><dd>${esc(d.name)}</dd></div><div><dt>Curso académico</dt><dd>${doc.year}</dd></div><div><dt>Tipo</dt><dd>${doc.kind}</dd></div><div><dt>Compartido por</dt><dd>${doc.by}</dd></div><div><dt>Publicado</dt><dd>14 de noviembre de 2026</dd></div></dl></div></div></div>`;
  },
  publicar() {
    const chosen = params.get('s') ?? WITH_DOCS;
    const { d } = findSubject(chosen) ?? findSubject(WITH_DOCS);
    return `<div class="wrap"><div class="page-head" style="padding-bottom:32px"><h1 class="page-title">Publicar un documento</h1></div>
      <div class="split"><form onsubmit="return false">
        <label class="f">Archivo PDF<input type="file" accept="application/pdf,.pdf"><span class="hint">Como mucho 50 MB, sin cifrar. Antes de publicarlo quitamos el autor y el creador del PDF.</span></label>
        <label class="f">Título<input class="field-input" id="title" value="Árboles AVL: rotaciones simples y dobles"></label>
        <label class="f">Descripción (opcional)<textarea class="field-input"></textarea></label>
        <label class="f">Asignatura<select class="field-input" id="subject">${D.map((x) => `<optgroup label="${esc(x.name)}">${x.subjects.map((q) => `<option value="${q[0]}"${q[0] === chosen ? ' selected' : ''}>${esc(q[2])}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <div class="pair"><label class="f">Curso académico<select class="field-input" id="year"><option>2026–27</option><option selected>2025–26</option><option>2024–25</option><option>2023–24</option></select></label>
        <label class="f">Tipo de documento<select class="field-input" id="kind"><option>Apuntes</option><option>Examen resuelto</option><option>Ejercicios</option><option>Formulario</option></select></label></div>
        <label class="check"><input type="checkbox"><span>Declaro que tengo derecho a compartir este contenido y que no incluye datos personales de otras personas.</span></label>
        <button class="button">Publicar</button></form>
      <aside class="aside"><h2>Así se verá</h2><div id="preview">${docCard({ ...DOCS[0] }, d.color, 'div')}</div>
        <h2 style="margin-top:28px">Antes de publicar</h2><ul><li>Comprueba que el PDF se lee bien y no tiene páginas cortadas.</li><li>Quita los datos personales que aparezcan en sus páginas, como tu nombre o tu DNI.</li><li>Después podrás corregir los datos, pero no cambiar el PDF.</li></ul></aside></div></div>`;
  },
  entrar() {
    const pile = [['medicina', 72], ['derecho', 80], ['historia', 76], ['veterinaria', 88], ['psicologia', 78], ['turismo', 92], ['fisica', 84], ['gii', 96]];
    return `<div class="wrap enter"><div><h1 class="page-title">Entrar</h1><p class="lead">Te enviaremos un código por correo. No hace falta contraseña: si es la primera vez, abrirás tu cuenta.</p>
      <form onsubmit="return false"><label class="f">Correo @uco.es<input class="field-input" type="email" autocomplete="email"></label><div class="turnstile">Verificación de Cloudflare</div><button class="button">Enviarme un código</button></form></div>
      <div class="pile">${pile.map(([id, w], i) => { const d = D.find((x) => x.id === id); return `<a class="${d.color}" href="grado.html?g=${id}" style="width:${w}%;height:${36 + Math.round(d.subjects.length / 10) * 4 - 16}px;translate:${[4, -8, 12, 0, -12, 8, -4, 0][i]}px 0">${esc(short(d))}</a>`; }).join('')}</div></div>`;
  },
};

// Primera página del documento de ejemplo: rotación simple a la derecha.
const node = (x, y, t, hot) => `${hot ? `<circle cx="${x}" cy="${y}" r="30" fill="#ffe88a"/>` : ''}<circle cx="${x}" cy="${y}" r="22" fill="#fff" stroke="#23479a" stroke-width="2"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-size="17" fill="#23479a">${t}</text>`;
const firstPage = `<svg viewBox="0 0 720 900" role="img" aria-label="Primera página: rotación simple a la derecha de un árbol AVL" font-family="Instrument Sans, sans-serif" fill="#171717">
  <defs><pattern id="sq" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#23479a" stroke-opacity=".11"/></pattern></defs>
  <rect width="720" height="900" fill="url(#sq)"/>
  <text x="48" y="84" font-family="Bricolage Grotesque" font-size="34" font-weight="500">Árboles AVL</text>
  <text x="48" y="120" font-size="17" fill="#525252">En cada nodo, las alturas de sus dos hijos difieren como mucho en 1</text>
  <text x="48" y="190" font-family="Bricolage Grotesque" font-size="23" font-weight="500">1. Rotación simple a la derecha</text>
  <text x="48" y="222" font-size="17">Al insertar el 10, el nodo 30 queda con un desequilibrio de 2</text>
  <g stroke="#23479a" stroke-width="2" fill="none"><path d="M248 296 176 376 104 456M544 336 472 432M544 336 616 432"/></g>
  ${node(248, 296, 30, true)}${node(176, 376, 20)}${node(104, 456, 10)}${node(544, 336, 20)}${node(472, 432, 10)}${node(616, 432, 30)}
  <text x="288" y="302" font-size="16" fill="#bd2a2e">+2</text><text x="216" y="382" font-size="16" fill="#bd2a2e">+1</text>
  <path d="M330 380h76m-12-10 12 10-12 10" fill="none" stroke="#bd2a2e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="48" y="548" font-family="Bricolage Grotesque" font-size="23" font-weight="500">En código</text>
  <g font-family="ui-monospace, monospace" font-size="16" xml:space="preserve"><text x="48" y="588">Nodo* rotarDerecha(Nodo* y) {</text><text x="72" y="616">Nodo* x = y-&gt;izq;</text><rect x="66" y="626" width="190" height="26" fill="#ffe88a"/><text x="72" y="644">y-&gt;izq = x-&gt;der;</text><text x="72" y="672">x-&gt;der = y;</text><text x="72" y="700">actualizarAltura(y);</text><text x="72" y="728">actualizarAltura(x);</text><text x="72" y="756">return x;</text><text x="48" y="784">}</text></g>
  <text x="290" y="645" font-size="16" fill="#23479a">← el hijo derecho de x pasa a ser de y</text>
  <text x="48" y="848" font-size="17">Coste: O(1), porque solo cambian tres punteros como mucho</text>
</svg>`;

const signedIn = page === 'publicar';
const here = (on) => (on ? ' aria-current="page"' : '');
document.body.insertAdjacentHTML('afterbegin', `
  <header class="top"><div class="wrap"><a class="brand" href="index.html"><img src="favicon.svg" alt="">wuolalt</a>${page === 'inicio' ? '' : searchBox()}
    <nav aria-label="Principal"><a href="universidad.html"${here(!['publicar', 'entrar'].includes(page))}>Explorar</a>${signedIn ? `<a href="publicar.html"${here(true)}>Publicar</a><a href="#">Mis documentos</a><span class="member">marta_dls</span><button type="button">Salir</button>` : `<a href="entrar.html"${here(page === 'entrar')}>Entrar</a>`}</nav></div></header>
  <main>${pages[page]()}</main>
  <footer class="foot"><div class="wrap"><a href="#">Privacidad</a></div><div class="strip" aria-hidden="true">${D.map((d) => `<i class="${d.color}" style="flex:${d.subjects.length}"></i>`).join('')}</div></footer>`);

// Buscador: grados primero, después asignaturas
for (const box of document.querySelectorAll('.search')) {
  const input = box.querySelector('input'); const found = box.querySelector('.found');
  input.oninput = () => {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    found.hidden = !words.length;
    if (!words.length) return;
    const hit = (t) => { const p = plain(t); return words.every((w) => p.includes(w)); };
    const rows = [
      ...D.filter((d) => hit(d.name)).map((d) => [d.color, `grado.html?g=${d.id}`, d.name, many(d.subjects.length, 'asignatura', 'asignaturas')]),
      ...D.flatMap((d) => d.subjects.filter((s) => hit(s[2])).map((s) => [d.color, `asignatura.html?s=${s[0]}`, s[2], d.name])),
    ].map((r) => [r, plain(r[2]) === plain(input.value.trim()) ? 0 : plain(r[2]).startsWith(words[0]) ? 1 : 2])
      .sort((a, b) => a[1] - b[1]).slice(0, 6).map(([r]) => r);
    found.innerHTML = rows.length ? rows.map(([c, h, a, b]) => `<a class="${c}" href="${h}"><i></i><b>${esc(a)}</b><small>${esc(b)}</small></a>`).join('') : '<p>Ningún grado ni asignatura coincide</p>';
  };
  input.onkeydown = (e) => { if (e.key === 'Escape') found.hidden = true; if (e.key === 'Enter') found.querySelector('a')?.click(); };
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) found.hidden = true; });
}

const filter = document.getElementById('filter');
if (filter) filter.oninput = () => {
  const q = plain(filter.value.trim()); let shown = 0;
  for (const g of document.querySelectorAll('section.group')) {
    let n = 0;
    for (const li of g.querySelectorAll('li')) { li.hidden = !plain(li.querySelector('b').textContent).includes(q); if (!li.hidden) n += 1; }
    g.hidden = !n; shown += n;
  }
  document.getElementById('none').hidden = shown > 0;
};

// Publicar: la tapa cambia con lo que se escribe, y toma el color del grado
if (page === 'publicar') {
  const card = document.querySelector('#preview .doc'); const get = (id) => document.getElementById(id);
  const draw = () => {
    card.className = `doc wire ${findSubject(get('subject').value).d.color}`;
    card.querySelector('[data-title]').textContent = get('title').value || 'Sin título';
    card.querySelector('[data-kind]').textContent = get('kind').value;
    card.querySelector('[data-year]').textContent = get('year').value;
  };
  for (const id of ['title', 'subject', 'kind', 'year']) get(id).addEventListener('input', draw);
}
