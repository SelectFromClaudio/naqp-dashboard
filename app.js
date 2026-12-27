'use strict';

const CATEGORIE = [
  ['Autoconclusiva', 'var(--rosso)'],
  ['Storia in parti', 'var(--verde)'],
  ['Special', 'var(--ocra)'],
  ['Da compilare', 'var(--grigio)'],
];
// Aree della mappa: x, y, larghezza (proiezione di Mercatore su 1000 unità)
const VISTE = {
  'Mondo': [0, 0, 1000],
  'Europa': [455, 262, 190],
  'Italia': [510, 353, 58],
  'Nord America': [140, 270, 190],
};
const PATREON = 666;
const PAGINA = 25;
const EVENTI_BREVI = 14;

const $ = id => document.getElementById(id);
const num = (n, dec = 0) =>
  n.toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const plurale = (n, uno, molti) => `${num(n)} ${n === 1 ? uno : molti}`;
const semplice = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Crea un elemento; i testi passano sempre da textContent */
function el(tag, attributi = {}, ...figli) {
  const nodo = document.createElement(tag);
  for (const [k, v] of Object.entries(attributi)) {
    if (k === 'onclick') nodo.addEventListener('click', v);
    else if (k === 'style') nodo.style.cssText = v;
    else nodo.setAttribute(k, v);
  }
  nodo.append(...figli);
  return nodo;
}

let dati;
let vista = 'Mondo';
let eventiTutti = false;
let mostrati = PAGINA;
const filtro = { q: '', eventi: [], tipo: '', stagione: '', categoria: '', luogo: '' };

const sigla = e => {
  if (e.stagione === PATREON) return `Patreon ${e.numero ?? ''}`.trim();
  if (!e.stagione) return 'Extra';
  const due = n => String(n).padStart(2, '0');
  return `S${due(e.stagione)}` + (e.numero ? ` E${due(e.numero)}` : '');
};
const categoria = e => e.categoria || 'Da compilare';

/* ---------- filtri ---------- */

function selezionati() {
  const parole = semplice(filtro.q).split(/\s+/).filter(Boolean);
  return dati.episodi.filter(e =>
    parole.every(p => e.cerca.includes(p)) &&
    filtro.eventi.every(v => e.eventi.includes(v)) &&
    (!filtro.tipo || e.tipo === filtro.tipo) &&
    (!filtro.stagione || String(e.stagione) === filtro.stagione) &&
    (!filtro.categoria || categoria(e) === filtro.categoria) &&
    (!filtro.luogo || e.luogo?.nome === filtro.luogo));
}

function leggiIndirizzo() {
  const p = new URLSearchParams(location.hash.slice(1));
  for (const k of ['q', 'tipo', 'stagione', 'categoria', 'luogo']) filtro[k] = p.get(k) || '';
  filtro.eventi = p.getAll('evento').filter(v => dati.eventi[v]);
}

function scriviIndirizzo() {
  const p = new URLSearchParams();
  for (const k of ['q', 'tipo', 'stagione', 'categoria', 'luogo']) if (filtro[k]) p.set(k, filtro[k]);
  filtro.eventi.forEach(v => p.append('evento', v));
  const hash = p.toString();
  history.replaceState(null, '', hash ? `#${hash}` : location.pathname + location.search);
}

function cambia(modifiche) {
  Object.assign(filtro, modifiche);
  mostrati = PAGINA;
  scriviIndirizzo();
  disegna();
}

const alternaEvento = v => cambia({
  eventi: filtro.eventi.includes(v) ? filtro.eventi.filter(x => x !== v) : [...filtro.eventi, v],
});
const alternaLuogo = v => cambia({ luogo: filtro.luogo === v ? '' : v });

function preparaFiltri() {
  const gruppi = {};
  for (const [nome, ev] of Object.entries(dati.eventi)) (gruppi[ev.gruppo || 'Altro'] ??= []).push(nome);
  $('f-evento').append(el('option', { value: '' }, 'Aggiungi un evento'),
    ...Object.keys(gruppi).sort().map(g =>
      el('optgroup', { label: g }, ...gruppi[g].map(n => el('option', { value: n }, n)))));

  const stagioni = [...new Set(dati.episodi.map(e => e.stagione).filter(s => s && s !== PATREON))];
  $('f-stagione').append(el('option', { value: '' }, 'Ogni stagione'),
    ...stagioni.sort((a, b) => b - a).map(s => el('option', { value: s }, `Stagione ${s}`)));

  const presenti = new Set(dati.episodi.map(categoria));
  $('f-categoria').append(el('option', { value: '' }, 'Ogni categoria'),
    ...[...presenti].sort().map(c => el('option', { value: c }, c)));

  $('filtri').addEventListener('submit', ev => ev.preventDefault());
  $('f-testo').addEventListener('input', ev => cambia({ q: ev.target.value.trim() }));
  $('f-evento').addEventListener('change', ev => {
    if (ev.target.value && !filtro.eventi.includes(ev.target.value)) alternaEvento(ev.target.value);
    ev.target.value = '';
  });
  for (const k of ['tipo', 'stagione', 'categoria'])
    $(`f-${k}`).addEventListener('change', ev => cambia({ [k]: ev.target.value }));
}

function allineaFiltri() {
  if (document.activeElement !== $('f-testo')) $('f-testo').value = filtro.q;
  for (const k of ['tipo', 'stagione', 'categoria']) $(`f-${k}`).value = filtro[k];
}

/* ---------- riepilogo ---------- */

function disegnaEsito(lista) {
  const attivi = [
    ...filtro.eventi.map(v => [v, () => alternaEvento(v)]),
    ...(filtro.luogo ? [[filtro.luogo, () => cambia({ luogo: '' })]] : []),
  ];
  const filtrato = attivi.length || filtro.q || filtro.tipo || filtro.stagione || filtro.categoria;
  $('frase').textContent = !lista.length
    ? 'Nessun episodio corrisponde ai filtri.'
    : filtrato
      ? `${plurale(lista.length, 'episodio', 'episodi')} su ${num(dati.episodi.length)} con i filtri scelti.`
      : 'Tutto l\u2019archivio, dal primo episodio a oggi.';

  $('chips').replaceChildren(
    ...attivi.map(([nome, togli]) =>
      el('button', { type: 'button', 'aria-label': `Togli il filtro ${nome}`, onclick: togli }, `${nome} \u00d7`)),
    ...(filtrato ? [el('button', {
      type: 'button', class: 'azzera',
      onclick: () => {
        $('f-testo').value = '';
        cambia({ q: '', eventi: [], tipo: '', stagione: '', categoria: '', luogo: '' });
      },
    }, 'Azzera i filtri')] : []));

  const compilati = lista.filter(e => e.categoria);
  const eventi = compilati.reduce((t, e) => t + e.eventi.length, 0);
  const stagioni = new Set(lista.map(e => e.stagione).filter(s => s && s !== PATREON)).size;
  const voci = [
    ['episodi', num(lista.length)],
    ['stagioni', num(stagioni)],
    ['ore di ascolto', num(lista.reduce((t, e) => t + e.minuti, 0) / 60)],
    ['eventi per episodio', compilati.length ? num(eventi / compilati.length, 1) : '\u2013'],
    ['ancora da compilare', num(lista.length - compilati.length)],
  ];
  $('numeri').replaceChildren(...voci.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
}

/* ---------- eventi ---------- */

function conta(lista, chiavi) {
  const c = new Map();
  for (const e of lista) for (const k of chiavi(e)) c.set(k, (c.get(k) || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'it'));
}

function disegnaEventi(lista) {
  const righe = conta(lista, e => e.eventi);
  const max = righe[0]?.[1] || 1;
  $('eventi').replaceChildren(...(eventiTutti ? righe : righe.slice(0, EVENTI_BREVI)).map(([nome, n]) => {
    const b = el('button', {
      type: 'button', 'aria-pressed': filtro.eventi.includes(nome), onclick: () => alternaEvento(nome),
    }, el('span', {}, nome), el('span', { class: 'n' }, num(n)),
    el('span', { class: 'barra', style: `width:${n / max * 100}%` }));
    suggerimento(b, dati.eventi[nome].descrizione);
    return el('li', {}, b);
  }));
  if (!righe.length) $('eventi').append(el('li', { class: 'vuoto' }, 'Nessun evento registrato per questi episodi.'));
  $('eventi-tutti').hidden = righe.length <= EVENTI_BREVI;
  $('eventi-tutti').textContent = eventiTutti ? 'Mostra solo i più frequenti' : `Mostra tutti i ${righe.length} eventi`;
}

/* ---------- mappa ---------- */

const SVG = 'http://www.w3.org/2000/svg';
const proietta = (lat, lon) => [
  (lon + 180) / 360 * 1000,
  500 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI) * 1000,
];

function preparaMappa(mondo) {
  for (const [classe, d] of [['terra', mondo.terra], ['confini', mondo.confini]]) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('class', classe);
    p.setAttribute('d', d);
    $('mappa').append(p);
  }
  const g = document.createElementNS(SVG, 'g');
  g.id = 'punti';
  $('mappa').append(g);
  $('viste').append(...Object.keys(VISTE).map(v =>
    el('button', { type: 'button', onclick: () => { vista = v; disegnaMappa(selezionati()); } }, v)));
  new ResizeObserver(() => disegnaMappa(selezionati())).observe($('mappa'));
}

function disegnaMappa(lista) {
  const [x, y, w] = VISTE[vista];
  // Il mondo in Mercatore è quadrato: si parte più in basso per saltare l'Artico
  $('mappa').setAttribute('viewBox', `${x} ${vista === 'Mondo' ? 120 : y} ${w} ${w * 2 / 3}`);
  [...$('viste').children].forEach(b => b.setAttribute('aria-pressed', b.textContent === vista));

  const punti = conta(lista.filter(e => e.luogo), e => [e.luogo.nome]);
  const pixel = w / ($('mappa').clientWidth || 600);
  $('punti').replaceChildren(...punti.filter(([nome]) => dati.luoghi.get(nome).lat != null).map(([nome, n]) => {
    const { lat, lon } = dati.luoghi.get(nome);
    const [cx, cy] = proietta(lat, lon);
    const c = document.createElementNS(SVG, 'circle');
    c.setAttribute('class', filtro.luogo === nome ? 'punto attivo' : 'punto');
    c.setAttribute('cx', cx);
    c.setAttribute('cy', cy);
    c.setAttribute('r', (4 + 2.6 * Math.sqrt(n)) * pixel);
    c.addEventListener('click', () => alternaLuogo(nome));
    suggerimento(c, `${nome}: ${plurale(n, 'episodio', 'episodi')}`);
    return c;
  }));
  const senza = lista.filter(e => e.luogo?.lat == null).length;
  $('mappa-nota').textContent = 'Più grande il cerchio, più episodi.' +
    (senza ? ` ${plurale(senza, 'episodio non ha', 'episodi non hanno')} ancora un luogo sulla mappa.` : '');
  $('luoghi').replaceChildren(...punti.map(([nome, n]) => el('li', {},
    el('button', { type: 'button', 'aria-pressed': filtro.luogo === nome, onclick: () => alternaLuogo(nome) },
      el('span', {}, nome), el('span', { class: 'n' }, num(n))))));
}

/* ---------- anni ---------- */

function disegnaAnni(lista) {
  const anni = [...new Set(dati.episodi.map(e => e.data.slice(0, 4)))].sort();
  // Categorie inattese restano visibili, in grigio
  const nomi = [...new Set([...CATEGORIE.map(c => c[0]), ...dati.episodi.map(categoria)])];
  const colore = Object.fromEntries(CATEGORIE);
  const righe = anni.map(anno => {
    const ep = lista.filter(e => e.data.startsWith(anno));
    const media = tipo => {
      const c = ep.filter(e => e.tipo === tipo && e.categoria);
      return c.length ? c.reduce((t, e) => t + e.eventi.length, 0) / c.length : null;
    };
    return {
      anno, totale: ep.length, Free: media('Free'), Exclusive: media('Exclusive'),
      parti: nomi.map(nome => [nome, ep.filter(e => categoria(e) === nome).length]),
    };
  });

  $('legenda').replaceChildren(...nomi.map(n =>
    el('span', {}, el('i', { style: `background:${colore[n] || 'var(--grigio)'}` }), n)));

  const max = Math.max(1, ...righe.map(r => r.totale));
  $('anni').replaceChildren(...righe.map(r => {
    const pila = el('div', { class: 'pila', style: `width:${r.totale / max * 100}%` },
      ...r.parti.filter(p => p[1]).map(([nome, n]) => {
        const s = el('span', { style: `flex:${n} 1 0;background:${colore[nome] || 'var(--grigio)'}` });
        suggerimento(s, `${r.anno}, ${nome}: ${plurale(n, 'episodio', 'episodi')}`);
        return s;
      }));
    return el('div', { class: 'riga' }, r.anno, pila, el('span', {}, num(r.totale)));
  }));

  const maxMedia = Math.max(1, ...righe.flatMap(r => [r.Free || 0, r.Exclusive || 0]));
  $('medie').replaceChildren(...[['Free', 'Free'], ['Exclusive', 'Patreon']].map(([tipo, nome]) =>
    el('div', {}, el('h3', {}, nome), ...righe.map(r => el('div', { class: 'riga' }, r.anno,
      el('div', {}, el('div', { class: 'barra', style: `width:${(r[tipo] || 0) / maxMedia * 100}%` })),
      el('span', {}, r[tipo] == null ? '\u2013' : num(r[tipo], 1)))))));

  const testa = ['Anno', ...nomi, 'Totale', 'Media Free', 'Media Patreon'];
  $('tabella').replaceChildren(el('table', {},
    el('thead', {}, el('tr', {}, ...testa.map(t => el('th', { scope: 'col' }, t)))),
    el('tbody', {}, ...righe.map(r => el('tr', {}, el('th', { scope: 'row' }, r.anno),
      ...r.parti.map(p => el('td', {}, num(p[1]))), el('td', {}, num(r.totale)),
      ...['Free', 'Exclusive'].map(t => el('td', {}, r[t] == null ? '\u2013' : num(r[t], 1))))))));
}

/* ---------- elenco ---------- */

function scheda(e) {
  const nodo = el('div', { class: 'scheda' });
  if (e.eventi.length) {
    nodo.append(el('ul', {}, ...e.eventi.map(v => {
      const des = dati.eventi[v].descrizione;
      return el('li', {}, el('button', { type: 'button', onclick: () => alternaEvento(v) }, v),
        ...(des ? [el('span', {}, ` ${des}`)] : []));
    })));
  } else {
    nodo.append(el('p', { class: 'vuoto' }, e.categoria
      ? 'Nessun evento registrato.' : 'Episodio ancora da compilare.'));
  }
  if (!dati.demo) nodo.append(el('a', {
    href: `https://open.spotify.com/episode/${encodeURIComponent(e.id)}`, target: '_blank', rel: 'noopener',
  }, 'Ascolta su Spotify'));
  return nodo;
}

function disegnaEpisodi(lista) {
  $('episodi').replaceChildren(...lista.slice(0, mostrati).map(e => {
    const data = new Date(`${e.data}T12:00:00`).toLocaleDateString('it-IT',
      { day: 'numeric', month: 'short', year: 'numeric' });
    const d = el('details', {}, el('summary', {},
      el('span', { class: 'sigla' }, sigla(e)),
      el('span', { class: 'titolo' }, e.titolo),
      el('span', { class: 'meta' }, `${data}, ${e.minuti} min`)));
    d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.append(scheda(e)); });
    return d;
  }));
  $('altri').hidden = lista.length <= mostrati;
  $('altri').textContent = `Mostra altri ${Math.min(PAGINA, lista.length - mostrati)}`;
}

/* ---------- suggerimenti ---------- */

function suggerimento(nodo, testo) {
  if (!testo) return;
  const mostra = (x, y) => {
    const t = $('tip');
    t.textContent = testo;
    t.hidden = false;
    t.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - t.offsetWidth - 8))}px`;
    t.style.top = `${y + 18 + t.offsetHeight > innerHeight ? y - t.offsetHeight - 10 : y + 18}px`;
  };
  const nascondi = () => { $('tip').hidden = true; };
  nodo.addEventListener('pointermove', ev => mostra(ev.clientX, ev.clientY));
  nodo.addEventListener('pointerleave', nascondi);
  nodo.addEventListener('focus', () => {
    if (!nodo.matches(':focus-visible')) return;
    const r = nodo.getBoundingClientRect();
    mostra(r.left, r.bottom - 10);
  });
  nodo.addEventListener('blur', nascondi);
}

/* ---------- avvio ---------- */

function disegna() {
  const lista = selezionati();
  $('tip').hidden = true;
  allineaFiltri();
  disegnaEsito(lista);
  disegnaEventi(lista);
  disegnaMappa(lista);
  disegnaAnni(lista);
  disegnaEpisodi(lista);
}

async function carica(file) {
  const r = await fetch(file);
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  return r.json();
}

async function avvia() {
  let mondo;
  [dati, mondo] = await Promise.all([carica('data/episodi.json'), carica('data/mondo.json')]);
  dati.luoghi = new Map();
  for (const e of dati.episodi) {
    e.cerca = semplice(`${sigla(e)} ${e.titolo} ${e.luogo?.nome || ''}`);
    if (e.luogo) dati.luoghi.set(e.luogo.nome, e.luogo);
  }
  $('demo').hidden = !dati.demo;
  $('aggiornato').textContent = new Date(`${dati.aggiornato}T12:00:00`).toLocaleDateString('it-IT',
    { day: 'numeric', month: 'long', year: 'numeric' });

  preparaFiltri();
  leggiIndirizzo();
  preparaMappa(mondo);
  $('eventi-tutti').addEventListener('click', () => { eventiTutti = !eventiTutti; disegnaEventi(selezionati()); });
  $('altri').addEventListener('click', () => { mostrati += PAGINA; disegnaEpisodi(selezionati()); });
  addEventListener('hashchange', () => { leggiIndirizzo(); disegna(); });
  disegna();
}

avvia().catch(errore => {
  console.error(errore);
  $('frase').textContent = 'Non riesco a caricare i dati. Prova a ricaricare la pagina.';
});
