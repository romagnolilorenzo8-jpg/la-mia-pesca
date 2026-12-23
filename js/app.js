{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const two = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const clock = () => { const d = new Date(); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const dateIt = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, m - 1, d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : 'Senza data'; };
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
const it = n => n.toLocaleString('it-IT', { maximumFractionDigits: 3 });
const plur = (n, a, b) => `${it(n)} ${n === 1 ? a : b}`;
const uniq = a => [...new Set(a.map(x => String(x || '').trim()).filter(Boolean))];
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const embedded = window.top !== window.self;

/* ---------- Vocabolario di pesca ---------- */
const TECNICHE = ['A fondo', 'Feeder', 'Galleggiante', 'Bolognese', 'Inglese', 'Bombarda', 'Tremarella', 'Spinning', 'Carpfishing', 'Altro'];
const SPECIE = ['Trota iridea', 'Trota fario', 'Carpa', 'Storione', 'Carassio', 'Tinca', 'Pesce gatto', 'Amur', 'Luccio', 'Persico trota', 'Persico reale', 'Cavedano', 'Scardola', 'Breme', 'Siluro', 'Anguilla'];
const METEO = ['Sole', 'Nuvoloso', 'Pioggia', 'Vento', 'Nebbia', 'Neve'];
const CATS = { Ami: 'amo', Piombi: 'piombo', Galleggianti: 'galleggiante', Bombarde: 'bombarda', 'Fili e terminali': 'filo', Esche: 'esca', Artificiali: 'artificiale', Pasture: 'pastura', Minuteria: 'altro', Attrezzi: 'attrezzo', Altro: 'scatola' };
const RIG = [
  ['filo', 'Filo', 'Es. nylon 0,22', ['Fili e terminali']],
  ['galleggiante', 'Galleggiante', 'Es. 4 g scorrevole', ['Galleggianti']],
  ['piombo', 'Piombo', 'Es. 30 g scorrevole', ['Piombi', 'Bombarde']],
  ['altro', 'Minuteria', 'Es. girella n. 12, perlina', ['Minuteria']],
  ['terminale', 'Terminale', 'Es. fluorocarbon 0,18, 80 cm', ['Fili e terminali']],
  ['amo', 'Amo', 'Es. n. 8', ['Ami']],
  ['esca', 'Esca', 'Es. camole del miele', ['Esche', 'Artificiali', 'Pasture']]];
const label = (k, l, t) => k === 'piombo' && t === 'Feeder' ? 'Pasturatore' : k === 'piombo' && t === 'Bombarda' ? 'Bombarda' : k === 'esca' && t === 'Spinning' ? 'Artificiale' : l;
const icon = (k, t) => ART[k === 'piombo' && t === 'Bombarda' ? 'bombarda' : k === 'esca' && t === 'Spinning' ? 'artificiale' : k];
const rigOf = r => Object.fromEntries(RIG.map(([k]) => [k, r[k]]).filter(([, v]) => v));
const rigRows = (r, t = r.tecnica) => RIG.filter(([k]) => r[k]).map(([k, l]) => `<li>${icon(k, t)}<span>${label(k, l, t)}</span><b>${esc(r[k])}</b></li>`).join('');
const rodName = r => r.nome || r.tecnica || 'Canna';

/* ---------- Stato ---------- */
const S = { rods: [], items: [], trips: [] };
let tab = store.get('pesca.tab'); if (!['canne', 'trolley', 'uscite', 'numeri'].includes(tab)) tab = 'canne';
let q = '', cat = '', F = null, openTrip = null, downloads = null;
const byId = (s, id) => S[s].find(x => x.id === id);

async function save(s, o) {
  try { await DB.put(s, o); } catch (e) { console.error(e); toast('Non salvato: controlla lo spazio libero sul telefono'); return false; }
  const i = S[s].findIndex(x => x.id === o.id);
  i < 0 ? S[s].push(o) : S[s][i] = o;
  return true;
}
async function remove(s, id, msg) {
  const o = byId(s, id); if (!o) return;
  try { await DB.del(s, id); } catch { return toast('Non riesco a eliminare, riprova'); }
  S[s] = S[s].filter(x => x.id !== id); draw();
  toast(msg, 'Annulla', async () => { await save(s, o); draw(); });
}

/* ---------- Foto ---------- */
const urls = new Map();
async function photoUrl(id) {
  if (urls.has(id)) return urls.get(id);
  const p = await DB.get('photos', id).catch(() => null); if (!p) return '';
  const u = URL.createObjectURL(p.blob); urls.set(id, u); return u;
}
const img = (id, alt = '') => `<img data-ph="${esc(id)}" alt="${esc(alt)}">`;
const seen = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; seen.unobserve(e.target); const u = await photoUrl(e.target.dataset.ph); if (u) e.target.src = u; else e.target.alt = 'Foto non trovata'; }), { rootMargin: '400px' });
const hydrate = root => root.querySelectorAll('img[data-ph]:not([src])').forEach(i => seen.observe(i));
const strip = (ids, alt) => ids?.length ? `<div class="strip">${ids.map((p, i) => `<button data-a="view" data-ids="${esc(ids.join(' '))}" data-i="${i}" aria-label="Apri foto ${i + 1}">${img(p, alt)}</button>`).join('')}</div>` : '';
async function shrink(file) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('foto')), 'image/jpeg', .82));
  } finally { URL.revokeObjectURL(u); }
}
const usedPhotos = () => new Set([...S.rods, ...S.items, ...S.trips, ...S.trips.flatMap(t => t.catture || []), F?.d || {}].flatMap(x => x.foto || []));
async function sweep() { // toglie le foto non più collegate a niente
  const used = usedPhotos();
  for (const id of await DB.keys('photos')) if (!used.has(id)) await DB.del('photos', id);
}

/* ---------- Schermate ---------- */
const TITLES = { canne: 'Le mie canne', trolley: 'Il trolley', uscite: 'Le uscite', numeri: 'I numeri' };
const low = i => i.min != null && i.qta != null && i.qta <= i.min;
const nFish = t => (t.catture || []).reduce((n, c) => n + (c.numero || 1), 0);
const fishTxt = c => [c.peso != null && `${it(c.peso)} kg`, c.lunghezza != null && `${it(c.lunghezza)} cm`].filter(Boolean).join(', ');
const best = cs => cs.filter(c => c.peso != null).sort((a, b) => b.peso - a.peso)[0];
const empty = (h, p, a, l) => `<div class="empty"><h2>${h}</h2><p>${p}</p><button class="btn" data-a="new" data-k="${a}">${ART.piu}${l}</button>${S.rods.length + S.items.length + S.trips.length ? '' : '<button class="btn alt" data-a="demo">Prova con dati di esempio</button>'}</div>`;

const VIEWS = {
  canne() {
    const on = S.rods.filter(r => r.montata), off = S.rods.filter(r => !r.montata);
    if (!S.rods.length) return empty('Monta la prima canna', 'Scrivi come la usi, il filo, il piombo, l’amo e l’esca. Qui vedi la lenza completa a colpo d’occhio.', 'rods', 'Aggiungi canna');
    return (on.length ? `<div class="cards">${on.map(r => `<article class="card rod"><button class="hd" data-a="edit" data-k="rods" data-id="${esc(r.id)}"><h3>${esc(r.tecnica || rodName(r))}</h3><span>${esc([r.tecnica && r.nome, r.misura, r.mulinello].filter(Boolean).join(', ') || 'Tocca per completare')}</span></button>${RODSVG}${rigRows(r) ? `<ul class="rig">${rigRows(r)}</ul>` : '<p class="none">Lenza ancora da scrivere</p>'}${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}${strip(r.foto, rodName(r))}<div class="ft"><button data-a="edit" data-k="rods" data-id="${esc(r.id)}">Modifica</button><button data-a="mount" data-id="${esc(r.id)}">Smonta</button></div></article>`).join('')}</div>` : '<div class="empty"><h2>Nessuna canna montata</h2><p>Rimonta una di quelle qui sotto o aggiungine un’altra.</p></div>')
      + (off.length ? `<h2>Smontate</h2><div class="cards">${off.map(r => `<div class="card rest"><button class="g" data-a="edit" data-k="rods" data-id="${esc(r.id)}"><b>${esc(rodName(r))}</b><span class="sub">${esc([r.nome && r.tecnica, r.misura].filter(Boolean).join(', '))}</span></button><button class="btn alt" data-a="mount" data-id="${esc(r.id)}">Monta</button></div>`).join('')}</div>` : '');
  },
  trolley() {
    if (!S.items.length) return empty('Il trolley è vuoto', 'Metti dentro piombi, galleggianti, ami, forbici. Conti i pezzi e vedi cosa sta finendo.', 'items', 'Aggiungi al trolley');
    const cats = Object.keys(CATS).filter(c => S.items.some(i => i.categoria === c)), nl = S.items.filter(low).length;
    if (cat && cat !== '!' && !cats.includes(cat) || cat === '!' && !nl) cat = '';
    return `<input type="search" id="q" placeholder="Cerca nel trolley" aria-label="Cerca nel trolley" value="${esc(q)}"><div class="chips scroll">${[['', 'Tutto'], ...(nl ? [['!', `Da ricomprare (${nl})`]] : []), ...cats.map(c => [c, c])].map(([v, l]) => `<button class="chip" data-a="cat" data-v="${v}" aria-pressed="${cat === v}">${l}</button>`).join('')}</div><div id="list" class="cards"></div>`;
  },
  uscite() {
    if (!S.trips.length) return empty('Nessuna uscita ancora', 'Quando vai a pesca scrivi il lago: la data la metto io. Poi aggiungi i pesci, la canna che li ha presi e le foto.', 'trips', 'Nuova uscita');
    return `${S.trips.length > 4 ? `<input type="search" id="q" placeholder="Cerca lago o pesce" aria-label="Cerca lago o pesce" value="${esc(q)}">` : ''}<div id="list" class="cards"></div>`;
  },
  numeri() {
    const cs = S.trips.flatMap(t => (t.catture || []).map(c => ({ ...c, lago: t.lago, data: t.data }))), n = S.trips.reduce((a, t) => a + nFish(t), 0), kg = cs.reduce((a, c) => a + (c.peso || 0), 0);
    if (!S.trips.length) return empty('I numeri arrivano pescando', 'Dopo le prime uscite qui trovi l’esca che rende di più, i laghi migliori e i tuoi record.', 'trips', 'Nuova uscita');
    const bars = (h, key) => {
      const m = new Map(); cs.forEach(c => { const k = String(c[key] || '').trim(); if (!k) return; const l = k.toLowerCase(), e = m.get(l) || [k, 0]; e[1] += c.numero || 1; m.set(l, e); });
      const r = [...m.values()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      return r.length ? `<section class="card bars"><h3>${h}</h3><ul>${r.map(([k, v]) => `<li><span>${esc(k)}</span><b>${it(v)}</b><i style="width:${v / r[0][1] * 100}%"></i></li>`).join('')}</ul></section>` : '';
    };
    const rec = uniq(cs.map(c => c.specie)).map(s => best(cs.filter(c => c.specie === s))).filter(Boolean).sort((a, b) => b.peso - a.peso);
    return `<dl class="tot"><div><dt>uscite</dt><dd>${it(S.trips.length)}</dd></div><div><dt>pesci</dt><dd>${it(n)}</dd></div><div><dt>kg pesati</dt><dd>${it(Math.round(kg * 10) / 10)}</dd></div></dl>${cs.length ? `<div class="cards">${rec.length ? `<section class="card bars rec"><h3>Record per specie</h3><ul>${rec.map(c => `<li><span>${esc(c.specie)}<span class="sub">${esc(c.lago)}, ${dateIt(c.data)}</span></span><b>${it(c.peso)} kg</b></li>`).join('')}</ul></section>` : ''}${bars('Pesci per esca', 'esca')}${bars('Pesci per canna', 'canna')}${bars('Pesci per lago', 'lago')}${bars('Pesci per specie', 'specie')}</div>` : '<div class="empty"><p>Aggiungi i pesci presi alle tue uscite per vedere esche, canne e laghi che rendono di più.</p></div>'}`;
  },
};
const LISTS = {
  trolley() {
    const s = q.trim().toLowerCase(), its = S.items.filter(i => (!s || [i.nome, i.misura, i.categoria, i.note].join(' ').toLowerCase().includes(s)) && (!cat || (cat === '!' ? low(i) : i.categoria === cat)));
    return Object.keys(CATS).map(c => [c, its.filter(i => i.categoria === c).sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true }))]).filter(x => x[1].length).map(([c, l]) => `<section class="card"><div class="cat">${ART[CATS[c]]}<h3>${c}</h3><span>${plur(l.length, 'voce', 'voci')}</span></div>${l.map(i => `<div class="item"><button class="g" data-a="edit" data-k="items" data-id="${esc(i.id)}"><b>${esc(i.nome)}</b><span class="sub">${esc(i.misura)}${low(i) ? `${i.misura ? ', ' : ''}<span class="low">${i.qta === 0 ? 'finito' : 'sta finendo'}</span>` : ''}</span></button>${i.foto?.[0] ? `<button data-a="view" data-ids="${esc(i.foto.join(' '))}" data-i="0" aria-label="Foto di ${esc(i.nome)}"><img data-ph="${esc(i.foto[0])}" alt="" width="44" height="44" style="object-fit:cover;border-radius:8px;height:44px"></button>` : ''}<div class="step"><button class="ic" data-s="−" data-a="step" data-n="-1" data-id="${esc(i.id)}" aria-label="Togli uno: ${esc(i.nome)}"></button><output>${it(i.qta ?? 1)}</output><button class="ic" data-s="+" data-a="step" data-n="1" data-id="${esc(i.id)}" aria-label="Aggiungi uno: ${esc(i.nome)}"></button></div></div>`).join('')}</section>`).join('') || '<p class="empty">Niente con questo nome.</p>';
  },
  uscite() {
    const s = q.trim().toLowerCase();
    return S.trips.filter(t => !s || S.trips.length < 5 || [t.lago, t.note, ...(t.catture || []).map(c => c.specie)].join(' ').toLowerCase().includes(s)).sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.creata || 0) - (a.creata || 0)).map(t => {
      const p = [...(t.foto || []), ...(t.catture || []).flatMap(c => c.foto || [])][0], b = best(t.catture || []);
      return `<button class="card trip" data-a="trip" data-id="${esc(t.id)}">${p ? img(p, `Foto a ${t.lago}`) : ''}<span><h3>${esc(t.lago)}</h3><span class="sub">${dateIt(t.data)}</span><b>${nFish(t) ? plur(nFish(t), 'pesce', 'pesci') : 'Nessun pesce segnato'}</b>${b ? `, il più grosso ${esc(b.specie)} da ${it(b.peso)} kg` : ''}</span></button>`;
    }).join('') || '<p class="empty">Nessuna uscita trovata.</p>';
  },
};
function drawList() { const l = $('#list'); if (l) { l.innerHTML = LISTS[tab](); hydrate(l); } }
function draw() {
  const m = S.rods.filter(r => r.montata).length, sub = { canne: S.rods.length ? `${plur(m, 'montata', 'montate')} su ${S.rods.length}` : '', trolley: S.items.length ? plur(S.items.length, 'voce', 'voci') : '', uscite: S.trips.length ? plur(S.trips.length, 'giornata', 'giornate') + ' di pesca' : '', numeri: '' }[tab];
  const add = { canne: ['rods', 'Aggiungi canna'], trolley: ['items', 'Aggiungi al trolley'], uscite: ['trips', 'Nuova uscita'] }[tab];
  $('#top').innerHTML = `${scene(tab)}<div><h1>${TITLES[tab]}</h1><button class="ic" data-a="data" aria-label="Dati e backup">${ART.dati}</button>${add ? `<button class="ic" style="background:var(--btn);color:#fff" data-a="new" data-k="${add[0]}" aria-label="${add[1]}">${ART.piu}</button>` : ''}</div><p>${sub}</p>`;
  $('#main').innerHTML = (DB.persistent ? '' : '<p class="warn">Questo browser non permette di salvare: quello che scrivi si perde alla chiusura. Fuori dalla navigazione privata di solito funziona.</p>') + VIEWS[tab]();
  $('#tabs').innerHTML = [['canne', 'Canne', 'canna'], ['trolley', 'Trolley', 'scatola'], ['uscite', 'Uscite', 'pesce'], ['numeri', 'Numeri', 'numeri']].map(([t, l, i]) => `<button data-a="tab" data-t="${t}" ${t === tab ? 'aria-current="page"' : ''}>${ART[i]}${l}</button>`).join('');
  drawList(); hydrate($('#main'));
  if (openTrip) drawTrip();
}

/* ---------- Dettaglio uscita ---------- */
function drawTrip() {
  const t = byId('trips', openTrip), d = $('#detail');
  if (!t) { openTrip = null; if (d.open) d.close(); return; }
  const y = d.querySelector('.body')?.scrollTop || 0, cs = t.catture || [];
  d.innerHTML = `<div class="bar"><h2>${esc(t.lago)}</h2><button class="ic" data-a="closeTrip" aria-label="Chiudi">${ART.x}</button></div><div class="body">
<p>${dateIt(t.data)}${t.meteo ? `, ${esc(t.meteo.toLowerCase())}` : ''}${t.ora ? `, dalle ${esc(t.ora)}` : ''}</p>
<section><div class="row"><h3 style="flex:1">${nFish(t) ? plur(nFish(t), 'pesce', 'pesci') : 'Pesci'}</h3><button class="btn" data-a="fish">${ART.piu}Aggiungi pesce</button></div><div style="margin-top:12px">${cs.map(c => `<button class="fish" data-a="fish" data-id="${esc(c.id)}">${c.foto?.[0] ? img(c.foto[0], c.specie) : ART.pesce}<span class="g"><b>${c.numero > 1 ? `${it(c.numero)} × ` : ''}${esc(c.specie)}</b>${fishTxt(c) ? `, ${fishTxt(c)}` : ''}<span class="sub">${esc([c.canna, c.esca, c.ora && `ore ${c.ora}`, c.rilasciato && 'rilasciato'].filter(Boolean).join(', '))}</span></span></button>`).join('') || '<p class="sub">Ancora nessuno. Appena ne prendi uno segnalo qui.</p>'}</div></section>
<section class="f"><div class="row"><h3 style="flex:1">Foto</h3></div><div class="ph">${(t.foto || []).map((p, i) => `<button data-a="view" data-ids="${esc(t.foto.join(' '))}" data-i="${i}" class="thumb" aria-label="Apri foto ${i + 1}">${img(p, t.lago)}</button>`).join('')}<label class="add">${ART.foto}Aggiungi<input type="file" accept="image/*" multiple data-f="trip" aria-label="Aggiungi foto all’uscita"></label></div></section>
${t.note ? `<section><h3>Note</h3><p style="white-space:pre-line;overflow-wrap:anywhere">${esc(t.note)}</p></section>` : ''}
<section class="f"><h3>Attrezzatura portata</h3>${(t.canne || []).map(r => `<details><summary style="min-height:44px;padding:10px 0"><b>${esc(r.nome)}</b>${r.tecnica && r.tecnica !== r.nome ? `, ${esc(r.tecnica.toLowerCase())}` : ''}</summary><ul class="rig" style="margin:0 -16px">${rigRows(r.rig || {}, r.tecnica) || '<li><span></span><span>Lenza non scritta</span></li>'}</ul></details>`).join('')}${t.materiale?.length ? `<p class="sub">${esc(t.materiale.map(m => m.nome).join(', '))}</p>` : ''}${t.canne?.length || t.materiale?.length ? '' : '<p class="sub">Non hai segnato niente.</p>'}</section>
<div class="row"><button class="btn alt" data-a="edit" data-k="trips" data-id="${esc(t.id)}">Modifica uscita</button><button class="btn del" data-a="delTrip">Elimina</button></div></div>`;
  if (!d.open) d.showModal();
  d.querySelector('.body').scrollTop = y; hydrate(d);
}

/* ---------- Moduli ---------- */
const inp = (k, l, ph = '', x = '') => `<div class="f"><label for="f-${k}">${l}</label><input id="f-${k}" data-k="${k}" value="${esc(F.d[k])}" placeholder="${esc(ph)}" autocomplete="off" ${x}></div>`;
const NUM = 'inputmode="decimal"';
const sugg = (k, vals) => { vals = uniq(vals).slice(0, 12); return vals.length ? `<div class="chips">${vals.map(v => `<button type="button" class="chip s" data-a="fill" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>` : ''; };
const pick = (k, vals) => `<div class="chips">${vals.map(v => `<button type="button" class="chip" data-a="pick" data-k="${k}" data-v="${esc(v)}" aria-pressed="${F.d[k] === v}">${esc(v)}</button>`).join('')}</div>`;
const area = (k = 'note', l = 'Note') => `<div class="f"><label for="f-${k}">${l}</label><textarea id="f-${k}" data-k="${k}">${esc(F.d[k])}</textarea></div>`;
const sw = (k, l) => `<button type="button" class="sw" role="switch" aria-checked="${!!F.d[k]}" data-a="sw" data-k="${k}">${l}<i></i></button>`;
const phs = () => `<div class="f"><span class="l">Foto</span><div class="ph">${(F.d.foto || []).map(p => `<div class="thumb">${img(p)}<button type="button" class="rm" data-a="rmPh" data-v="${esc(p)}" aria-label="Togli foto">${ART.x}</button></div>`).join('')}<label class="add">${ART.foto}Aggiungi<input type="file" accept="image/*" multiple data-f="form" aria-label="Aggiungi foto"></label></div></div>`;
const itemTxt = i => [i.nome, i.misura].filter(Boolean).join(' ');

const FORMS = {
  rods: {
    title: n => n ? 'Nuova canna' : 'Modifica canna', blank: () => ({ montata: true, foto: [] }),
    html: () => `<div class="f"><span class="l">Come la usi</span>${pick('tecnica', TECNICHE)}</div>${inp('nome', 'Nome della canna', 'Es. Shimano Alivio')}<div class="two">${inp('misura', 'Lunghezza e azione', 'Es. 3,60 m, 40-80 g')}${inp('mulinello', 'Mulinello', 'Es. taglia 4000')}</div>${sw('montata', 'Montata e pronta')}<h3>La lenza, dal filo all’esca</h3>${RIG.map(([k, l, ph, cs]) => `<div>${inp(k, label(k, l, F.d.tecnica), ph)}<div style="margin-top:8px">${sugg(k, S.items.filter(i => cs.includes(i.categoria)).map(itemTxt))}</div></div>`).join('')}${area()}${phs()}`,
    check: d => d.nome || d.tecnica ? '' : 'Scegli come la usi o scrivi il nome della canna.', gone: 'Canna eliminata',
  },
  items: {
    title: n => n ? 'Aggiungi al trolley' : 'Modifica voce', blank: () => ({ categoria: cat in CATS ? cat : '', qta: '1', min: '', foto: [] }),
    html: () => `<div class="f"><span class="l">Categoria</span>${pick('categoria', Object.keys(CATS))}</div>${inp('nome', 'Cosa è', 'Es. piombo a pera, forbici')}${inp('misura', 'Misura', 'Es. 30 g, n. 8, 0,18')}<div class="two">${inp('qta', 'Quanti ne hai', '', NUM)}${inp('min', 'Avvisami a', 'Es. 2', NUM)}</div>${area()}${phs()}`,
    check: d => d.nome ? '' : 'Scrivi cosa è.', gone: 'Tolto dal trolley',
    pre: d => { d.categoria ||= 'Altro'; d.qta = num(d.qta) ?? 1; d.min = num(d.min); },
  },
  trips: {
    title: n => n ? 'Nuova uscita' : 'Modifica uscita',
    blank: () => ({ data: today(), ora: '', canneSel: S.rods.filter(r => r.montata).map(r => r.id), matSel: [], foto: [], catture: [] }),
    load: t => ({ ...t, canneSel: (t.canne || []).map(r => r.id), matSel: (t.materiale || []).map(m => m.id) }),
    html: () => {
      const old = F.id && byId('trips', F.id), rods = [...S.rods, ...(old?.canne || []).filter(r => !byId('rods', r.id))], its = [...S.items, ...(old?.materiale || []).filter(m => !byId('items', m.id))];
      const multi = (k, l, n) => `<div class="chips">${l.map(x => `<button type="button" class="chip" data-a="multi" data-k="${k}" data-v="${esc(x.id)}" aria-pressed="${F.d[k].includes(x.id)}">${esc(n(x))}</button>`).join('')}</div>`;
      return `<div>${inp('lago', 'Lago', 'Dove sei andato?')}<div style="margin-top:8px">${sugg('lago', [...S.trips].sort((a, b) => (b.data || '').localeCompare(a.data || '')).map(t => t.lago))}</div></div><div class="two">${inp('data', 'Data', '', 'type="date"')}${inp('ora', 'Inizio', '', 'type="time"')}</div><div class="f"><span class="l">Tempo</span>${pick('meteo', METEO)}</div><div class="f"><span class="l">Canne portate</span>${rods.length ? multi('canneSel', rods, r => r.nome && r.tecnica && r.nome !== r.tecnica ? `${r.tecnica}, ${r.nome}` : rodName(r)) : '<small>Aggiungile nella sezione Canne, poi le scegli qui.</small>'}</div><div class="f"><span class="l">Dal trolley</span>${its.length ? `<div class="row"><button type="button" class="btn alt" data-a="allMat">${F.d.matSel.length >= its.length ? 'Togli tutto' : 'Tutto il trolley'}</button></div>${multi('matSel', its, i => i.misura !== undefined ? itemTxt(i) : i.nome)}` : '<small>Il trolley è ancora vuoto.</small>'}</div>${area()}${phs()}`;
    },
    check: d => d.lago ? '' : 'Scrivi il nome del lago.', gone: 'Uscita eliminata',
    pre: (d, old) => {
      if (!d.data || !F.id && !F.touched?.data) d.data = today();
      const oc = old?.canne || [], om = old?.materiale || [];
      // la lenza si fotografa al salvataggio: se poi rimonti la canna, il diario non cambia
      d.canne = d.canneSel.map(id => oc.find(r => r.id === id) || (r => r && { id, nome: rodName(r), tecnica: r.tecnica || '', rig: rigOf(r) })(byId('rods', id))).filter(Boolean);
      d.materiale = d.matSel.map(id => om.find(m => m.id === id) || (i => i && { id, nome: itemTxt(i) })(byId('items', id))).filter(Boolean);
      d.catture = old?.catture || []; d.creata ||= Date.now(); delete d.canneSel; delete d.matSel;
    },
  },
  fish: {
    title: n => n ? 'Nuovo pesce' : 'Modifica pesce',
    blank: () => { const t = byId('trips', openTrip), d = { numero: '1', rilasciato: false, foto: [], ora: '' }; if (t?.canne?.length === 1) setRod(d, t.canne[0]); return d; },
    html: () => { const t = byId('trips', F.trip); return `<div>${inp('specie', 'Che pesce è', 'Es. trota iridea')}<div style="margin-top:8px">${sugg('specie', [...S.trips.flatMap(x => (x.catture || []).map(c => c.specie)).reverse(), ...SPECIE])}</div></div><div class="two">${inp('peso', 'Peso in kg', 'Es. 1,2', NUM)}${inp('lunghezza', 'Lunghezza in cm', 'Es. 45', NUM)}</div><div class="two">${inp('numero', 'Quanti', '', 'inputmode="numeric"')}${inp('ora', 'Ora', '', 'type="time"')}</div><div class="f"><span class="l">Preso con</span>${t?.canne?.length ? `<div class="chips">${t.canne.map(r => `<button type="button" class="chip" data-a="rodFish" data-v="${esc(r.id)}" aria-pressed="${F.d.cannaId === r.id}">${esc(r.tecnica && r.tecnica !== r.nome ? `${r.tecnica}, ${r.nome}` : r.nome)}</button>`).join('')}</div>` : '<small>Nessuna canna segnata in questa uscita: aggiungila da Modifica uscita.</small>'}</div>${inp('esca', 'Esca', 'Es. camola')}${sw('rilasciato', 'Rilasciato')}${area()}${phs()}`; },
    check: d => d.specie ? '' : 'Scrivi che pesce è.', gone: 'Pesce eliminato',
    pre: d => { d.peso = num(d.peso); d.lunghezza = num(d.lunghezza); d.numero = Math.max(1, Math.round(num(d.numero) || 1)); if (!F.id && !d.ora && !F.touched?.ora && byId('trips', F.trip)?.data === today()) d.ora = clock(); },
  },
};
/* Se l'uscita è di oggi vale la lenza montata adesso, altrimenti quella salvata nell'uscita. */
function setRod(d, r) {
  const live = byId('trips', openTrip ?? F?.trip)?.data === today() && byId('rods', r.id);
  const rig = live ? rigOf(live) : r.rig || {};
  if (!d.esca || d.escaAuto === d.esca) d.esca = rig.esca || '';
  Object.assign(d, { cannaId: r.id, canna: r.nome, tecnica: r.tecnica, rig, escaAuto: rig.esca || '' });
}
const comma = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' && k !== 'creata' ? String(v).replace('.', ',') : v]));
function openForm(kind, id) {
  const def = FORMS[kind], src = id && (kind === 'fish' ? byId('trips', openTrip)?.catture.find(c => c.id === id) : byId(kind, id));
  const d = src ? structuredClone(src) : def.blank();
  F = { kind, id: src ? id : null, trip: openTrip, touched: {}, d: src ? comma(def.load ? def.load(d) : d) : d };
  F.was = JSON.stringify(F.d); drawForm(true);
}
function drawForm(top) {
  const d = $('#form'), def = FORMS[F.kind], y = top ? 0 : d.querySelector('.body')?.scrollTop || 0;
  d.innerHTML = `<div class="bar"><h2>${def.title(!F.id)}</h2><button class="ic" data-a="closeForm" aria-label="Chiudi">${ART.x}</button></div><div class="body">${def.html()}${F.id ? '<button type="button" class="btn del" data-a="delForm">Elimina</button>' : ''}</div><div class="foot"><p class="err" id="err" role="alert"></p><button class="btn wide" data-a="saveForm">Salva</button></div>`;
  if (!d.open) { d.showModal(); d.querySelector('.bar button').blur(); }
  d.querySelector('.body').scrollTop = y; hydrate(d);
}
const draft = () => store.set('pesca.bozza', F); // se iOS chiude l'app a metà, il modulo si riapre com'era
function endForm() { F = null; store.set('pesca.bozza', null); $('#form').close(); }
async function closeForm() {
  if (JSON.stringify(F.d) !== F.was && !await ask('Hai modifiche non salvate.', 'Butta via', 'Continua a scrivere')) return;
  endForm();
}
async function saveForm(btn) {
  const def = FORMS[F.kind], d = structuredClone(F.d);
  for (const k in d) if (typeof d[k] === 'string') d[k] = d[k].trim();
  const e = def.check(d); if (e) { $('#err').textContent = e; return; }
  btn.disabled = true;
  const kind = F.kind; d.id = F.id || uid(); let ok;
  if (kind === 'fish') {
    def.pre(d); delete d.escaAuto;
    const t = structuredClone(byId('trips', F.trip)); if (!t) return endForm();
    t.catture ||= []; const i = t.catture.findIndex(c => c.id === d.id); i < 0 ? t.catture.push(d) : t.catture[i] = d;
    ok = await save('trips', t);
  } else { def.pre?.(d, F.id && byId(kind, F.id)); ok = await save(kind, d); }
  if (!ok) { btn.disabled = false; return; }
  const isNew = !F.id; endForm(); keep();
  if (kind === 'trips' && isNew) { openTrip = d.id; tab = 'uscite'; }
  draw(); toast('Salvato');
}
async function delForm() {
  const { kind, id, trip } = F, msg = FORMS[kind].gone;
  endForm();
  if (kind !== 'fish') return remove(kind, id, msg);
  const old = byId('trips', trip), t = structuredClone(old); t.catture = t.catture.filter(c => c.id !== id);
  if (await save('trips', t)) { draw(); toast(msg, 'Annulla', async () => { await save('trips', old); draw(); }); }
}

/* ---------- Avvisi ---------- */
const toastEl = $('#toast'); let tt;
function toast(msg, act, fn) {
  const t = toastEl;
  // dentro la finestra aperta più in alto, altrimenti non si può toccare
  (['#viewer', '#form', '#detail'].map($).find(d => d.open) || document.body).append(t); clearTimeout(tt); t.innerHTML = '<span></span>'; t.firstChild.textContent = msg;
  if (act) { const b = document.createElement('button'); b.textContent = act; b.onclick = () => { hide(); fn(); }; t.append(b); }
  const hide = () => { try { t.hidePopover(); } catch {} };
  hide(); try { t.showPopover(); } catch {}
  tt = setTimeout(hide, act ? 7000 : 2600);
}
const ask = (msg, yes, no) => new Promise(r => {
  const d = $('#ask'); d.innerHTML = `<h3></h3><button class="btn" value="1"></button><button class="btn alt"></button>`;
  d.children[0].textContent = msg; d.children[1].textContent = yes; d.children[2].textContent = no;
  let v = false; d.children[1].onclick = () => { v = true; d.close(); }; d.children[2].onclick = () => d.close();
  d.onclose = () => r(v); d.showModal();
});
async function view(ids, i) {
  const d = $('#viewer'), us = (await Promise.all(ids.map(photoUrl))).filter(Boolean); if (!us.length) return;
  d.innerHTML = `<div class="sl" tabindex="0">${us.map((u, n) => `<img src="${u}" alt="Foto ${n + 1} di ${us.length}">`).join('')}</div><button class="ic" data-a="closeView" aria-label="Chiudi foto">${ART.x}</button>${us.length > 1 ? '<button class="ic p b" data-a="slide" data-n="-1" aria-label="Foto precedente">‹</button><button class="ic p" data-a="slide" data-n="1" aria-label="Foto successiva">›</button>' : ''}`;
  d.showModal(); const s = d.firstChild; s.scrollLeft = i * s.clientWidth;
}
const slide = n => { const s = $('#viewer .sl'); s?.scrollBy({ left: n * s.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

/* ---------- Dati e backup ---------- */
function dataSheet() {
  const d = $('#detail'), last = store.get('pesca.backup'), demo = [...S.rods, ...S.items, ...S.trips].some(x => x.demo);
  d.innerHTML = `<div class="bar"><h2>Dati e backup</h2><button class="ic" data-a="closeTrip" aria-label="Chiudi">${ART.x}</button></div><div class="body">
<p>Canne, trolley, uscite e foto stanno solo su questo telefono. Se lo perdi o cancelli l’app, si perdono: ogni tanto salva un backup.</p>
<div class="f"><button class="btn" data-a="export">Salva un backup</button><small>${last ? `Ultimo: ${new Date(last).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}. ` : 'Non ne hai ancora fatti. '}È un file unico, foto comprese. Mettilo in File o iCloud Drive.</small></div>
<div class="f"><label class="btn alt" style="position:relative;overflow:hidden">Carica un backup<input type="file" accept=".json,application/json" data-f="import" style="position:absolute;inset:0;opacity:0;height:100%"></label><small>Aggiunge quello che manca. Le voci già presenti tornano com’erano nel backup.</small></div>
${embedded ? '<p>Stai usando la versione di prova dentro Claude. Quando installi l’app nella Home, porta qui i dati con un backup.</p>' : ''}
<div class="row">${demo ? '<button class="btn alt" data-a="undemo">Togli i dati di esempio</button>' : ''}<button class="btn del" data-a="wipe">Cancella tutto</button></div></div>`;
  if (!d.open) d.showModal();
}
const b64 = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ko; r.readAsDataURL(b); });
let ready = null;
async function exportAll(btn) {
  const name = `pesca-backup-${today()}.json`;
  if (!ready) {
    btn.disabled = true; btn.textContent = 'Preparo il file…';
    try {
      const used = usedPhotos(), parts = [`{"app":"pesca","versione":1,"data":"${new Date().toISOString()}","rods":${JSON.stringify(S.rods)},"items":${JSON.stringify(S.items)},"trips":${JSON.stringify(S.trips)},"photos":[`]; let first = true;
      for (const id of used) { const p = await DB.get('photos', id); if (!p) continue; parts.push((first ? '' : ',') + JSON.stringify({ id, type: p.blob.type, data: await b64(p.blob) })); first = false; }
      ready = new File([...parts, ']}'], name, { type: 'application/json' });
    } catch (e) { console.error(e); btn.disabled = false; btn.textContent = 'Salva un backup'; return toast('Backup non riuscito, riprova'); }
    btn.disabled = false; btn.textContent = 'Salva il file';
  }
  try {
    if (embedded) { if (!downloads) throw 0; await downloads.save({ filename: name, data: ready }); }
    else if (navigator.canShare?.({ files: [ready] })) await navigator.share({ files: [ready] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(ready); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    ready = null; store.set('pesca.backup', Date.now()); dataSheet(); toast('Backup salvato');
  } catch { toast('File pronto, non ancora salvato: tocca di nuovo'); }
}
async function importAll(file) {
  try {
    const j = JSON.parse(await file.text()), okRec = x => x && typeof x === 'object' && typeof x.id === 'string';
    if (j.app !== 'pesca' || !['rods', 'items', 'trips', 'photos'].every(s => Array.isArray(j[s]) && j[s].every(okRec))) throw new Error('formato');
    j.items.forEach(i => { i.nome = String(i.nome ?? ''); if (!(i.categoria in CATS)) i.categoria = 'Altro'; });
    const photos = j.photos.map(p => ({ id: p.id, blob: new Blob([Uint8Array.from(atob(p.data), c => c.charCodeAt(0))], { type: /^image\/(jpeg|png|webp)$/.test(p.type) ? p.type : 'image/jpeg' }) }));
    await DB.putMany({ rods: j.rods, items: j.items, trips: j.trips, photos });
    await load(); $('#detail').close(); draw(); toast(`Caricati: ${plur(j.rods.length, 'canna', 'canne')}, ${plur(j.items.length, 'voce', 'voci')}, ${plur(j.trips.length, 'uscita', 'uscite')}`);
  } catch (e) { console.error(e); toast('Questo file non è un backup valido'); }
}
async function demo() {
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const rods = [
    { nome: 'Canna da fondo 3,60', tecnica: 'A fondo', misura: '40-80 g', mulinello: 'mulinello 4000', filo: 'Nylon 0,25', piombo: 'A pera 40 g, scorrevole', altro: 'Girella n. 12 e perlina', terminale: 'Fluorocarbon 0,20, 70 cm', amo: 'N. 6', esca: 'Mais dolce', montata: true },
    { nome: 'Trota lago 3,90', tecnica: 'Bombarda', misura: '5-20 g', mulinello: 'mulinello 2500', filo: 'Nylon 0,18', piombo: '15 g affondante', altro: 'Girella tripla', terminale: 'Fluorocarbon 0,16, 150 cm', amo: 'N. 8', esca: 'Camole del miele', montata: true },
    { nome: 'Bolognese 5 m', tecnica: 'Bolognese', misura: '5-20 g', montata: false }].map((r, i) => ({ id: 'demo-r' + i, foto: [], demo: true, ...r }));
  const items = [['Piombi', 'Piombo a pera', '40 g', 6, 2], ['Piombi', 'Pallini spaccati', 'assortiti', 1, null], ['Galleggianti', 'Galleggiante a goccia', '4 g', 3, 1], ['Bombarde', 'Bombarda affondante', '15 g', 2, 2], ['Ami', 'Ami con paletta', 'n. 8', 20, 5], ['Ami', 'Ami con paletta', 'n. 6', 4, 5], ['Fili e terminali', 'Fluorocarbon', '0,20', 1, null], ['Esche', 'Camole del miele', '', 1, null], ['Minuteria', 'Girelle triple', 'n. 12', 8, 3], ['Attrezzi', 'Forbici', '', 1, null], ['Attrezzi', 'Slamatore', '', 2, null], ['Attrezzi', 'Guadino', '', 1, null]].map(([categoria, nome, misura, qta, min], i) => ({ id: 'demo-i' + i, categoria, nome, misura, qta, min, foto: [], demo: true }));
  const g = rods.slice(0, 2).map(r => ({ id: r.id, nome: r.nome, tecnica: r.tecnica, rig: rigOf(r) })), c = (id, specie, peso, i, ora, x = {}) => ({ id: 'demo-c' + id, specie, peso, lunghezza: null, numero: 1, cannaId: g[i].id, canna: g[i].nome, tecnica: g[i].tecnica, rig: g[i].rig, esca: g[i].rig.esca, ora, foto: [], ...x });
  const trips = [{ id: 'demo-t0', lago: 'Laghetto di esempio', data: day(6), ora: '07:30', meteo: 'Nuvoloso', catture: [c(1, 'Trota iridea', .6, 1, '08:10', { numero: 3 }), c(2, 'Carpa', 4.2, 0, '10:45', { lunghezza: 61, rilasciato: true })] }, { id: 'demo-t1', lago: 'Lago delle prove', data: day(20), meteo: 'Sole', catture: [c(3, 'Trota iridea', 1.1, 1, '09:20')] }].map(t => ({ canne: g, materiale: items.slice(0, 4).map(i => ({ id: i.id, nome: itemTxt(i) })), foto: [], note: '', creata: Date.now(), demo: true, ...t }));
  await DB.putMany({ rods, items, trips }); await load(); draw(); toast('Esempi caricati. Li togli da Dati e backup');
}
async function load() { for (const s of ['rods', 'items', 'trips']) S[s] = await DB.all(s); }
const keep = () => navigator.storage?.persist?.().catch(() => {});

/* ---------- Comandi ---------- */
const A = {
  tab: b => { tab = b.dataset.t; q = ''; store.set('pesca.tab', tab); draw(); scrollTo(0, 0); },
  new: b => openForm(b.dataset.k), edit: b => openForm(b.dataset.k, b.dataset.id),
  mount: async b => { const r = byId('rods', b.dataset.id), on = !r.montata; if (await save('rods', { ...r, montata: on })) { draw(); toast(on ? 'Canna montata' : 'Canna smontata', 'Annulla', async () => { await save('rods', r); draw(); }); } },
  cat: b => { cat = b.dataset.v; document.querySelectorAll('[data-a=cat]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawList(); },
  step: async b => { const i = byId('items', b.dataset.id), y = scrollY, n = b.dataset.n; if (await save('items', { ...i, qta: Math.max(0, (i.qta ?? 1) + +n) })) { draw(); scrollTo(0, y); document.querySelector(`[data-a=step][data-n="${n}"][data-id="${CSS.escape(i.id)}"]`)?.focus({ preventScroll: true }); } },
  trip: b => { openTrip = b.dataset.id; $('#detail').innerHTML = ''; drawTrip(); },
  closeTrip: () => $('#detail').close(),
  delTrip: () => { const id = openTrip; $('#detail').close(); remove('trips', id, 'Uscita eliminata'); },
  fish: b => openForm('fish', b.dataset.id),
  view: b => view(b.dataset.ids.split(' '), +b.dataset.i), closeView: () => $('#viewer').close(), slide: b => slide(+b.dataset.n),
  fill: b => { F.d[b.dataset.k] = b.dataset.v; $(`#f-${b.dataset.k}`).value = b.dataset.v; draft(); },
  pick: b => { const { k, v } = b.dataset; F.d[k] = F.d[k] === v ? '' : v; draft(); drawForm(); },
  sw: b => { const k = b.dataset.k; F.d[k] = !F.d[k]; b.setAttribute('aria-checked', F.d[k]); draft(); },
  multi: b => { const { k, v } = b.dataset, l = F.d[k]; F.d[k] = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; draft(); drawForm(); },
  allMat: () => { const all = [...document.querySelectorAll('[data-k=matSel]')].map(x => x.dataset.v); F.d.matSel = F.d.matSel.length >= all.length ? [] : all; draft(); drawForm(); },
  rodFish: b => { setRod(F.d, byId('trips', F.trip).canne.find(r => r.id === b.dataset.v)); draft(); drawForm(); },
  rmPh: b => { F.d.foto = F.d.foto.filter(p => p !== b.dataset.v); draft(); drawForm(); },
  closeForm, saveForm, delForm, data: () => { ready = null; dataSheet(); }, export: exportAll, demo,
  undemo: async () => { for (const s of ['rods', 'items', 'trips']) for (const x of S[s].filter(x => x.demo)) await DB.del(s, x.id); await load(); $('#detail').close(); draw(); toast('Esempi tolti'); },
  wipe: async () => { if (!await ask('Cancello canne, trolley, uscite e foto da questo telefono? Non si torna indietro.', 'Cancella tutto', 'Annulla')) return; await DB.clear(); urls.clear(); await load(); $('#detail').close(); draw(); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { q = t.value; return drawList(); }
  if (F && t.dataset.k) { F.d[t.dataset.k] = t.value; F.touched[t.dataset.k] = 1; $('#err').textContent = ''; draft(); }
});
document.addEventListener('change', async e => {
  const t = e.target, kind = t.dataset.f; if (!kind || !t.files.length) return;
  const files = [...t.files]; t.value = '';
  if (kind === 'import') return importAll(files[0]);
  const form = F, trip = openTrip, ids = []; let bad = 0; toast(files.length > 1 ? 'Carico le foto…' : 'Carico la foto…');
  for (const f of files) try { const id = uid(); await DB.put('photos', { id, blob: await shrink(f) }); ids.push(id); } catch (x) { console.error(x); bad++; }
  if (kind === 'form') { if (F !== form) return; F.d.foto = [...(F.d.foto || []), ...ids]; draft(); drawForm(); }
  else { const o = byId('trips', trip); if (o && ids.length && await save('trips', { ...o, foto: [...(o.foto || []), ...ids] })) draw(); }
  toast(bad ? `${plur(bad, 'foto non caricata', 'foto non caricate')}` : ids.length > 1 ? 'Foto aggiunte' : 'Foto aggiunta');
});
$('#form').addEventListener('cancel', e => { if (e.target === e.currentTarget) { e.preventDefault(); closeForm(); } });
$('#form').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
$('#detail').addEventListener('close', () => { openTrip = null; });
$('#viewer').addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); slide(e.key === 'ArrowLeft' ? -1 : 1); } });
addEventListener('claude:export', e => { if (tab === 'trolley' && $('#list')) e.detail.setRows('#list', S.items.map(i => ({ Categoria: i.categoria, Nome: i.nome, Misura: i.misura || '', Quantità: String(i.qta ?? 1), Note: i.note || '' }))); });

(async () => {
  await DB.open(); await load(); draw();
  const b = store.get('pesca.bozza');
  if (b && FORMS[b.kind] && b.d && (b.kind !== 'fish' || byId('trips', b.trip))) { if (b.trip && byId('trips', b.trip)) { openTrip = b.trip; drawTrip(); } F = b; F.touched ||= {}; drawForm(true); toast('Ho ripreso quello che stavi scrivendo'); }
  sweep().catch(console.error);
  if (embedded) downloads = await window.claude?.use?.('downloads').catch(() => null);
  else if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
})();
}
