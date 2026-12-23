/* Archivio dell'app. Tutto quello che legge o scrive dati passa da qui:
   per passare a un server basta riscrivere queste funzioni con delle fetch(). */
const DB = (() => {
  const STORES = ['rods', 'items', 'trips', 'photos'];
  let db = null;
  const mem = Object.fromEntries(STORES.map(s => [s, new Map()])); // riserva se IndexedDB manca
  const api = { STORES, persistent: false };

  api.open = () => new Promise(done => {
    let settled = false;
    const end = ok => { if (!settled) { settled = true; api.persistent = ok; done(ok); } };
    setTimeout(() => end(false), 5000);
    try {
      const r = indexedDB.open('pesca', 1);
      r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
      r.onsuccess = () => { if (settled) return r.result.close(); db = r.result; end(true); };
      r.onerror = () => end(false);
    } catch { end(false); }
  });

  const run = (stores, mode, fn) => new Promise((ok, ko) => {
    const tx = db.transaction(stores, mode);
    const req = fn(tx);
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = tx.onabort = () => ko(tx.error || new Error('Scrittura non riuscita'));
  });

  api.all = s => db ? run([s], 'readonly', t => t.objectStore(s).getAll()) : Promise.resolve([...mem[s].values()]);
  api.keys = s => db ? run([s], 'readonly', t => t.objectStore(s).getAllKeys()) : Promise.resolve([...mem[s].keys()]);
  api.get = (s, id) => db ? run([s], 'readonly', t => t.objectStore(s).get(id)) : Promise.resolve(mem[s].get(id));
  api.put = (s, o) => db ? run([s], 'readwrite', t => { t.objectStore(s).put(o); }) : Promise.resolve(void mem[s].set(o.id, o));
  api.del = (s, id) => db ? run([s], 'readwrite', t => { t.objectStore(s).delete(id); }) : Promise.resolve(void mem[s].delete(id));
  /* Scrive più archivi in una volta sola: o entra tutto o niente. */
  api.putMany = data => db
    ? run(STORES, 'readwrite', t => { for (const s of STORES) for (const o of data[s] || []) t.objectStore(s).put(o); })
    : Promise.resolve(STORES.forEach(s => (data[s] || []).forEach(o => mem[s].set(o.id, o))));
  api.clear = () => db
    ? run(STORES, 'readwrite', t => { STORES.forEach(s => t.objectStore(s).clear()); })
    : Promise.resolve(STORES.forEach(s => mem[s].clear()));
  return api;
})();
