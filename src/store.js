const NAME = 'tsuru-tree';
let dbp;
const open = () => (dbp ??= new Promise((ok, ng) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('images'); r.result.createObjectStore('state'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error);
}));
const run = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, ng) => {
    const tx = db.transaction(store, mode), q = fn(tx.objectStore(store));
    tx.oncomplete = () => ok(q?.result); tx.onerror = tx.onabort = () => ng(tx.error);
  });
};
export const putImage = (id, blob) => run('images', 'readwrite', (s) => s.put(blob, id));
export const getImage = (id) => run('images', 'readonly', (s) => s.get(id));
export const imageKeys = () => run('images', 'readonly', (s) => s.getAllKeys());
export const deleteImage = (id) => run('images', 'readwrite', (s) => s.delete(id));
export const saveState = (v) => run('state', 'readwrite', (s) => s.put(v, 'scene'));
export const loadState = () => run('state', 'readonly', (s) => s.get('scene'));
