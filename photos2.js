/* ============ صور الأصناف: تصوير/رفع + تصغير + تخزين في IndexedDB ============ */
const PHOTOS = {}; // id -> dataURL (نسخة في الذاكرة للعرض الفوري)

const PhotoStore = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      if (!('indexedDB' in window)) return rej(new Error('no-indexeddb'));
      const rq = indexedDB.open('khatib_photos', 1);
      rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos'); };
      rq.onsuccess = () => { this.db = rq.result; res(this.db); };
      rq.onerror = () => rej(rq.error);
    });
  },
  async all() {
    const db = await this.open();
    return new Promise((res, rej) => {
      const out = {};
      const cur = db.transaction('photos', 'readonly').objectStore('photos').openCursor();
      cur.onsuccess = () => { const c = cur.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
      cur.onerror = () => rej(cur.error);
    });
  },
  async put(id, data) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').put(data, id);
      tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error);
    });
  },
  async del(id) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').delete(id);
      tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error);
    });
  },
  async clear() {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', 'readwrite');
      tx.objectStore('photos').clear();
      tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error);
    });
  },
};

async function loadPhotos() {
  try {
    const all = await PhotoStore.all();
    Object.keys(all).forEach((k) => { PHOTOS[k] = all[k]; });
  } catch (e) { console.warn('photos unavailable:', e && e.message); }
}
const photoOf = (id) => PHOTOS[id] || (typeof PRODUCT_IMG !== 'undefined' && PRODUCT_IMG[id]) || '';
function savePhoto(id, dataURL) {
  PHOTOS[id] = dataURL;
  PhotoStore.put(id, dataURL).catch(() => toast('مش قادر أحفظ الصورة على الجهاز', 'bad'));
}
function dropPhoto(id) {
  delete PHOTOS[id];
  PhotoStore.del(id).catch(() => {});
}
/* يصغّر الصورة لـ 600px عرض كحد أقصى ويحوّلها JPEG خفيف */
function makeThumb(file, maxW, quality) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
        const sc = Math.min(1, (maxW || 600) / w0);
        const w = Math.max(1, Math.round(w0 * sc)), h = Math.max(1, Math.round(h0 * sc));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', quality || 0.82));
      } catch (e) { URL.revokeObjectURL(url); rej(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad-image')); };
    img.src = url;
  });
}
function photoUsage() {
  const ids = Object.keys(PHOTOS);
  const bytes = ids.reduce((n, k) => n + Math.round(PHOTOS[k].length * 0.75), 0);
  return { count: ids.length, kb: Math.round(bytes / 1024) };
}
