/* ============ الخطيب POS — core: helpers, icons, store, seed ============ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const egp = (n) => money(n) + ' ج.م';
const fmtTime = (d) => pad2(d.getHours()) + ':' + pad2(d.getMinutes());
const fmtDate = (d) => pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
const fmtDT = (d) => fmtDate(d) + ' — ' + fmtTime(d);
const dayKey = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const uid = (p) => p + '_' + Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = (arr, f) => arr.reduce((s, x) => s + (f ? f(x) : x), 0);
const ago = (ts) => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return 'منذ ' + m + ' دقيقة';
  const h = Math.round(m / 60);
  if (h < 24) return 'منذ ' + h + ' ساعة';
  return 'منذ ' + Math.round(h / 24) + ' يوم';
};
const initial = (name) => (name || '؟').trim().charAt(0);

/* ---------------- icons ---------------- */
const I = {
  cart: '<path d="M3 4h2l2.4 11.2A2 2 0 0 0 9.4 17h8.2a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.5a3 3 0 0 1 0 5.8M18 20c0-2.4-.9-4.2-2.3-5.3"/>',
  finger: '<path d="M12 3a5 5 0 0 0-5 5v3.5a7 7 0 0 0 .6 2.8"/><path d="M17 11V8a5 5 0 0 0-2.5-4.3"/><path d="M9 20.5a9 9 0 0 1-1-4V8.2a4 4 0 0 1 8 0V13a9 9 0 0 0 .6 3.2"/><path d="M12.5 21a11 11 0 0 1-.5-3v-4a1.5 1.5 0 0 0-3 0v2"/>',
  chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect x="17" y="5" width="3" height="12" rx="1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5A1.5 1.5 0 0 1 18.5 20H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M7 12h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 16h10v5H7z"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
  alert: '<path d="M12 3l9.5 17H2.5z"/><path d="M12 9v5M12 17.2v.2"/>',
  bag: '<path d="M6 8h12l1 12H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-5 4 4 3-3 4 4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  exit: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8l-4 4 4 4M6 12h9"/>',
  wifi: '<path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0"/><circle cx="12" cy="19" r="1"/>',
  download: '<path d="M12 3v12M7 11l5 5 5-5M4 21h16"/>',
  arrow: '<path d="M14 6l-6 6 6 6"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.4"/><path d="M20 5v6h-6"/>',
  spark: '<path d="M12 3l2 5.5L19.5 11 14 13l-2 6-2-6L4.5 11 10 8.5z"/>',
  shift: '<path d="M12 3v9l6 3"/><circle cx="12" cy="12" r="9"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
};
const icon = (n, cls) => '<svg class="' + (cls || '') + '" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (I[n] || '') + '</svg>';

/* ---------------- garment line art ---------------- */
const GARMENT = {
  'عبايات': '<path d="M42 14 30 18 18 62 30 66 36 34 34 112 66 112 64 34 70 66 82 62 70 18 58 14c-4 6-12 6-16 0z"/><path d="M46 40v70M54 40v70"/>',
  'فساتين': '<path d="M42 14 32 20 26 44 36 47 34 60 24 112 76 112 66 60 64 47 74 44 68 20 58 14c-4 6-12 6-16 0z"/><path d="M36 47h28"/><path d="M40 70l-6 40M60 70l6 40"/>',
  'كارديجان': '<path d="M40 14 28 20 22 108 38 108 38 40 46 34 46 108 54 108 54 34 62 40 62 108 78 108 72 20 60 14 50 24z"/><path d="M46 34v74M54 34v74"/>',
  'طرح وشيل': '<path d="M30 24c10-10 30-10 40 0 6 8 4 22-4 32l-8 40c-4 8-12 8-16 0l-8-40c-8-10-10-24-4-32z"/><path d="M34 44c10 6 22 6 32 0"/><path d="M38 64c8 4 16 4 24 0"/>',
  'بلوزات': '<path d="M40 16 26 24 22 56 32 59 34 36 34 88 66 88 66 36 68 59 78 56 74 24 60 16 50 26z"/><path d="M44 18c2 4 10 4 12 0"/><path d="M50 26v62"/>',
  'أطقم': '<path d="M40 12 28 18 25 42 33 44 35 30 35 54 65 54 65 30 67 44 75 42 72 18 60 12 50 22z"/><path d="M34 60 30 110h40l-4-50z"/><path d="M50 62v46"/>',
  'إيشارب': '<path d="M28 30c10-8 34-8 44 0 6 6 4 20-4 28-10 10-26 10-36 0-8-8-10-22-4-28z"/><path d="M34 44c10 5 22 5 32 0"/><path d="M36 56c9 4 19 4 28 0"/>',
  'إكسسوار': '<rect x="10" y="48" width="80" height="24" rx="6"/><rect x="40" y="40" width="20" height="40" rx="5"/><path d="M50 48v24"/>',
};
const COLOR_HEX = { 'أسود': '#22242b', 'كحلي': '#27395f', 'بيج': '#d6c1a3', 'رمادي': '#8d939c', 'زيتي': '#5c6b3d', 'نبيتي': '#6e2130', 'أزرق': '#2f5588', 'كريمي': '#efe4cf', 'أبيض': '#f2f0ea', 'بني': '#6f4a2e', 'وردي': '#d98fa3', 'أوف وايت': '#ece5d6', 'ذهبي': '#c9a75f' };
const colorOf = (n) => COLOR_HEX[n] || '#8d939c';
const garment = (cat) => '<svg viewBox="0 0 100 120" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">' + (GARMENT[cat] || GARMENT['عبايات']) + '</svg>';

/* ---------------- Code128 barcode ---------------- */
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
function code128SVG(text, opts) {
  opts = opts || {};
  const h = opts.height || 44;
  const mw = opts.moduleWidth || 1.35;
  const vals = [104];
  for (const ch of String(text)) vals.push(ch.charCodeAt(0) - 32 < 0 ? 0 : ch.charCodeAt(0) - 32);
  let checksum = 104;
  for (let i = 1; i < vals.length; i++) checksum += vals[i] * i;
  vals.push(checksum % 103, 106);
  let x = 0, bars = '';
  for (const v of vals) {
    const pat = C128[v] || C128[0];
    for (let i = 0; i < pat.length; i++) {
      const w = +pat[i] * mw;
      if (i % 2 === 0) bars += '<rect x="' + x + '" y="0" width="' + w + '" height="' + h + '" fill="#111"/>';
      x += w;
    }
  }
  return '<svg viewBox="0 0 ' + x + ' ' + h + '" preserveAspectRatio="none" style="width:100%;height:' + h + 'px">' + bars + '</svg>';
}

/* ---------------- قفل الجلسة (زي تطبيق النجمة) ---------------- */
const LKEY = 'khatib_locked_v1';
function sessLockMark() { try { sessionStorage.setItem(LKEY, '1'); } catch (e) {} }
function sessUnlockMark() { try { sessionStorage.removeItem(LKEY); } catch (e) {} }
function sessIsLocked() { try { return sessionStorage.getItem(LKEY) === '1'; } catch (e) { return false; } }

/* ---------------- store ---------------- */
const KEY = 'khatib_pos_v1';
const API = (location.port && location.port !== '80' && location.port !== '443') ? '/api/state' : null; /* المزامنة المحلية بس (serve.py) */
const Store = {
  data: null,
  lastRaw: '',
  load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        const d = JSON.parse(raw);
        if (d && d.products && d.branches) { migrate(d); this.data = d; this.lastRaw = raw; return d; }
      } catch (e) { /* corrupt -> reseed */ }
    }
    this.data = migrate(seed());
    this.seeding = true;   /* أول تشغيل على جهاز جديد: منبعتش البذرة للسيرفر عشان ما نمسحش بيانات جهاز تاني */
    this.save();
    this.seeding = false;
    return this.data;
  },
  save() {
    this.data.v = (this.data.v || 1) + 1;
    this.data.savedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); this.lastRaw = localStorage.getItem(KEY); } catch (e) { console.warn('save failed', e); }
    this.emit();
    if (API && !this.seeding) {
      try {
        fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.data) }).catch(() => {});
      } catch (e) {}
    }
  },
  /* when the demo runs from the local server, every screen shares one store,
     so the owner screen on another device updates by itself */
  async remote() {
    if (!API) return false;
    try {
      const r = await fetch(API + '?t=' + Date.now(), { cache: 'no-store' });
      const txt = await r.text();
      if (!txt || txt === 'null') return false;
      const d = JSON.parse(txt);
      if (!d || !d.products) return false;
      if ((d.v || 0) > ((this.data && this.data.v) || 0)) {
        this.data = d;
        this.lastRaw = txt;
        try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
        return true;
      }
    } catch (e) {}
    return false;
  },
  reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    this.data = migrate(seed());
    this.save();
  },
  poll() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw || raw === this.lastRaw) return false;
    try {
      const d = JSON.parse(raw);
      if (!d || !d.products) return false;
      this.data = d; this.lastRaw = raw; return true;
    } catch (e) { return false; }
  },
  listeners: [],
  emit() { this.listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); },
  on(f) { this.listeners.push(f); },
};
const DB = () => Store.data;


/* ---------------- العملاء ---------------- */
function seedCustomers() {
  return [
    { id: 'c1', name: 'منى عبد الرحمن', phone: '0100 555 1122', notes: 'بتفضل السادة — مقاس M', since: Date.now() - 220 * 86400000 },
    { id: 'c2', name: 'هدى مصطفى', phone: '0111 444 8899', notes: 'سواريه للمناسبات', since: Date.now() - 180 * 86400000 },
    { id: 'c3', name: 'أميرة سامي', phone: '0122 333 7766', notes: '', since: Date.now() - 120 * 86400000 },
    { id: 'c4', name: 'نورهان عادل', phone: '0109 222 4455', notes: 'بتحب الطرح الحرير', since: Date.now() - 90 * 86400000 },
    { id: 'c5', name: 'ياسمين فؤاد', phone: '0128 111 3344', notes: 'مقاس L — عبايات واسعة', since: Date.now() - 60 * 86400000 },
    { id: 'c6', name: 'سلمى حسن', phone: '0106 999 2211', notes: '', since: Date.now() - 30 * 86400000 },
    { id: 'c7', name: 'دعاء إبراهيم', phone: '0114 777 6633', notes: 'بتسأل على العروض', since: Date.now() - 14 * 86400000 },
    { id: 'c8', name: 'ريم خالد', phone: '0155 888 9900', notes: 'عميلة جديدة', since: Date.now() - 5 * 86400000 },
  ];
}
function linkCustomers(d) {
  if (!Array.isArray(d.customers) || !d.customers.length) d.customers = seedCustomers();
  if (!Array.isArray(d.sales)) return d;
  d.sales.forEach((s, i) => {
    if (!s.customerId && i % 3 !== 0) s.customerId = d.customers[i % d.customers.length].id;
    if (s.paid == null) s.paid = s.total;
    if (s.customerId && i % 7 === 0) s.paid = 0;
    else if (s.customerId && i % 11 === 0) s.paid = Math.round(s.total * 0.4);
  });
  if (Array.isArray(d.purchases)) d.purchases.forEach((p, i) => { if (p.paid == null) p.paid = i === 0 ? p.total : (i === 1 ? Math.round(p.total * 0.5) : 0); });
  return d;
}

/* ---------------- سجل الحركة: تكويد وطباعة ---------------- */
function logAdd(e) {
  const d = DB();
  d.log = Array.isArray(d.log) ? d.log : [];
  d.log.push(Object.assign({ ts: Date.now(), uid: UI.uid || '', by: (typeof myName === 'function' ? myName() : '') }, e));
  if (d.log.length > 4000) d.log = d.log.slice(-4000);
  Store.save();
}
/* ---------- سجل النشاط: كل عملية ومين عملها وفي أي فرع ---------- */
const ACT_KINDS = {
  sale: { label: 'بيع', ic: 'receipt' },
  return: { label: 'مرتجع', ic: 'refresh' },
  supply: { label: 'توريد', ic: 'bag' },
  code: { label: 'تكويد', ic: 'scan' },
  transfer: { label: 'تحويل', ic: 'refresh' },
  stock: { label: 'مخزون', ic: 'box' },
  user: { label: 'مستخدم', ic: 'users' },
};
function actAdd(e) {
  const d = DB();
  d.activity = Array.isArray(d.activity) ? d.activity : [];
  d.activity.push(Object.assign({
    ts: Date.now(),
    uid: UI.uid || '',
    by: (typeof myName === 'function' ? myName() : ''),
    role: (typeof myRole === 'function' ? myRole() : ''),
    branch: UI.branch || '',
  }, e));
  if (d.activity.length > 5000) d.activity = d.activity.slice(-5000);
  Store.save();
}
function actList() { return (DB().activity || []).slice().sort((a, b) => b.ts - a.ts); }
function seedActivity(d) {
  if (Array.isArray(d.activity) && d.activity.length) return d.activity;
  const out = [];
  (d.sales || []).forEach((sl) => out.push({ ts: sl.ts, uid: '', by: sl.by || 'منى', role: 'cashier', branch: sl.branch, kind: 'sale',
    title: 'فاتورة ' + sl.no, detail: (sl.items || []).map((i) => i.name + ' ' + i.size + '×' + i.qty).join(' · '), ref: sl.id, amount: sl.total }));
  (d.purchases || []).forEach((pu) => out.push({ ts: pu.ts, uid: '', by: 'سارة', role: 'manager', branch: 'wh', kind: 'supply',
    title: 'توريد ' + (pu.no || ''), detail: (d.suppliers || []).map((x) => x.name)[0] || '', ref: pu.id, amount: pu.total }));
  (d.transfers || []).forEach((tr) => out.push({ ts: tr.ts, uid: '', by: 'سارة', role: 'manager', branch: tr.from, kind: 'transfer',
    title: 'تحويل ' + tr.no, detail: 'من ' + tr.from + ' إلى ' + tr.to, ref: tr.id }));
  out.sort((a, b) => b.ts - a.ts);
  d.activity = out.slice(0, 500);
  return d.activity;
}
function seedLog(d) {
  if (Array.isArray(d.log) && d.log.length) return d.log;
  const out = [];
  const now = Date.now();
  const prods = d.products || [];
  prods.forEach((p, i) => {
    const ts = now - (21 - (i % 21)) * 86400000 - (i % 7) * 3600000;
    out.push({ ts: ts, kind: 'code', uid: 'u4', by: 'كريم مصطفى', pid: p.id, name: p.name,
      code: (typeof itemCode === 'function' ? itemCode(p) : ''), qty: sum(p.sizes || [], (s) => sum(s.b ? Object.values(s.b) : [], (x) => x)) });
    if (i % 3 === 0) {
      out.push({ ts: ts + 7200000, kind: 'print', uid: 'u4', by: 'كريم مصطفى', pid: p.id, name: p.name,
        qty: Math.max(2, Math.min(12, (p.sizes || []).length * 2)), note: 'دفعة ملصقات ٢٥×٥٠' });
    }
  });
  d.products.slice(0, 5).forEach((p, i) => {
    out.push({ ts: now - (2 + i) * 86400000, kind: 'print', uid: 'u4', by: 'كريم مصطفى', pid: p.id, name: p.name, qty: 6, note: 'ملصق واحد لكل مقاس' });
  });
  return out.sort((a, b) => a.ts - b.ts);
}

/* ---------------- ترقية بيانات الأجهزة اللي عليها نسخة أقدم ---------------- */
/* الفروع المطلوبة — أي واحد منهم ناقص في البيانات المحفوظة بيتضاف لوحده */
const REQUIRED_BRANCHES = [
  { id: 'b1', name: 'الخطيب ستور', addr: 'جرجا — شارع فاروق', phone: '01016060970', labelHeader: 'الخطيب ستور', accent: 'gold', paper: 80 },
  { id: 'b2', name: 'ديور', addr: 'جرجا — شارع فاروق', phone: '01016060970', labelHeader: 'ديور', accent: 'red', paper: 80 },
  { id: 'b3', name: 'بيانكو', addr: 'جرجا — شارع فاروق', phone: '01016060970', labelHeader: 'بيانكو', accent: 'pink', paper: 80 },
  { id: 'b4', name: 'الخطيب كلاسيك', addr: 'جرجا — شارع فاروق', phone: '01016060970', labelHeader: 'ديور وبيانكو', accent: 'gold-light', paper: 80 },
  { id: 'wh', name: 'المخزن', addr: 'المخزن المركزي', phone: '01016060970', labelHeader: 'الخطيب ستور', accent: 'steel', paper: 80, type: 'warehouse' },
];


/* كل صنف لازم يكون له سعر قديم أعلى من الحالي — الليبل بيطبع السعرين دايمًا */
function ensureOldPrices(d) {
  if (!d || !d.products) return;
  d.products.forEach((p) => {
    if (!p) return;
    const cur = Number(p.price) || 0;
    const old = Number(p.priceOld) || 0;
    if (!(old > cur)) p.priceOld = Math.ceil((cur * 1.3) / 10) * 10;
  });
}
/* أسعار الجملة والتقسيط: بتتحضّر مرة واحدة لكل صنف مالوش سعر فيهم (جملة −20% · تقسيط +15%) */
function ensurePriceLevels(d) {
  (d.products || []).forEach((p) => {
    if (!p || !(Number(p.price) > 0)) return;
    const base = Number(p.price);
    if (!(Number(p.price2) > 0)) p.price2 = Math.max(1, Math.round(base * 0.8));
    if (!(Number(p.price3) > 0)) p.price3 = Math.max(1, Math.round(base * 1.15));
  });
}

function migrate(d) {
  if (!d) return d;
  d.seq = d.seq || {};
  if (!Array.isArray(d.users) || !d.users.length) {
    d.users = [
      { id: 'u1', name: 'سارة عبد الله', role: 'manager', pin: '1234', phone: '0100 123 4567', active: true },
      { id: 'u2', name: 'منى حسن', role: 'cashier', pin: '1111', phone: '0111 222 3344', active: true },
      { id: 'u3', name: 'أحمد سمير', role: 'cashier', pin: '2222', phone: '0122 555 6677', active: true },
      { id: 'u4', name: 'كريم مصطفى', role: 'supervisor', pin: '3333', phone: '0128 444 5566', active: true, branch: 'wh' },
    ];
  }
  if (!d.users.some((u) => u.id === 'u4')) {
    d.users.push({ id: 'u4', name: 'كريم مصطفى', role: 'supervisor', pin: '3333', phone: '0128 444 5566', active: true, branch: 'wh' });
  }
  /* المالكين: محمود الخطيب (9999) ومصطفى الخطيب (8888) — كل واحد بكل صلاحيات المالك */
  if (!d.users.some((u) => u.role === 'owner')) {
    d.users.unshift({ id: 'u0', name: 'محمود الخطيب', role: 'owner', pin: '9999', phone: '0100 111 2233', active: true });
  }
  if (!d.users.some((u) => u.id === 'u5')) {
    d.users.splice(1, 0, { id: 'u5', name: 'مصطفى الخطيب', role: 'owner', pin: '8888', phone: '0100 111 2244', active: true });
  }
  if (!Array.isArray(d.returns)) d.returns = [];
  if (!d.seq.ret) d.seq.ret = 1000 + d.returns.length;
  if (!d.seq.po) d.seq.po = 1000;
  if (!d.seq.invoice) d.seq.invoice = 1000;
  if (!Array.isArray(d.models) || !d.models.length) {
    d.models = [
      { no: '700', name: 'موديل ٧٠٠ — نقش ورد' },
      { no: '112', name: 'موديل ١١٢ — كلاسيك' },
      { no: '204', name: 'موديل ٢٠٤ — سواريه' },
      { no: '318', name: 'موديل ٣١٨ — كتان صيفي' },
    ];
  }
  if (!Array.isArray(d.types) || !d.types.length) {
    d.types = [
      { no: '1', name: 'عباية' }, { no: '2', name: 'بلوزة' }, { no: '3', name: 'فستان' },
      { no: '4', name: 'كارديجان' }, { no: '5', name: 'طرحة' }, { no: '6', name: 'إيشارب' },
    ];
  }
  if (!Array.isArray(d.transfers)) d.transfers = [];
  if (!d.seq) d.seq = {};
  if (!d.seq.trn) d.seq.trn = 1000;
  const BR = (d.branches || []).filter((b) => b.type !== 'warehouse').map((b) => b.id);
  (d.products || []).forEach((p) => p.sizes.forEach((v, i) => {
    if (v.b) return;
    const total = Number(v.qty || 0);
    if (!BR.length) return;
    /* توزيع يخلي كل مكان عنده بضاعة تتجرب: المخزن ٥٠٪ والباقي على الفروع بالتساوي */
    let left = Math.max(total, 2 + BR.length * 3);
    const b = { wh: 0 };
    BR.forEach((bid) => { b[bid] = 0; });
    b.wh = Math.max(2, Math.floor(left * 0.5));
    left -= b.wh;
    BR.forEach((bid, k) => { const n = Math.floor(left / (BR.length - k)); b[bid] = n; left -= n; });
    BR.forEach((bid) => { if ((b[bid] || 0) < 3) b[bid] = 3; });
    v.b = b; v.qty = stockTotal(v);
  }));
  (d.branches || []).forEach((b) => {
    if (!b.labelHeader) b.labelHeader = b.name;
    if (!b.paper) b.paper = 80;
    if (!b.accent) b.accent = 'gold';
  });

  /* تحويلات تجريبية — عشان شاشة التحويلات تبان فيها حركة في الديمو */
  if (!d.seedTrn) {
    d.seedTrn = 1;
    const shops = (d.branches || []).filter((b) => b.type !== 'warehouse');
    const pool = [];
    (d.products || []).forEach((p) => (p.sizes || []).forEach((v) => { if (stockOf(v, 'wh') >= 3) pool.push({ p: p, v: v }); }));
    const plan = [
      { to: shops[0], status: 'received', ago: 5, by: 'سارة عبد الله', n: 2 },
      { to: shops[1] || shops[0], status: 'transit', ago: 0.18, by: 'سارة عبد الله', n: 2 },
      { to: shops[2] || shops[0], status: 'cancelled', ago: 3, by: 'منى حسن', n: 1 },
    ];
    let k = 0;
    plan.forEach((pl, i) => {
      if (!pl.to) return;
      const lines = [];
      for (let j = 0; j < pl.n && k < pool.length; j++, k++) {
        const it = pool[k];
        if (stockOf(it.v, 'wh') < 2) continue;
        lines.push({ pid: it.p.id, name: it.p.name, size: it.v.size, qty: 2 });
        if (pl.status !== 'cancelled') addStock(it.v, 'wh', -2);
        if (pl.status === 'received') addStock(it.v, pl.to.id, 2);
      }
      if (!lines.length) return;
      d.seq.trn = (d.seq.trn || 1000) + 1;
      d.transfers.push({ id: 'trn-seed-' + i, no: 'TRN-' + d.seq.trn, ts: Date.now() - pl.ago * 86400000, from: 'wh', to: pl.to.id, status: pl.status, by: pl.by, lines: lines });
    });
  }
  /* أي فرع جديد بيتضاف للبيانات المحفوظة عند صاحبه — مش بس لو الجهاز فاضي */
  if (!Array.isArray(d.branches)) d.branches = [];
  REQUIRED_BRANCHES.forEach((rb) => {
    if (d.branches.some((b) => b.id === rb.id)) return;
    const nb = Object.assign({}, rb);
    if (rb.type === 'warehouse' && d.branches[0]) nb.labelHeader = d.branches[0].labelHeader || d.branches[0].name;
    d.branches.push(nb);
  });
  (d.suppliers || []).forEach((sp, i) => { if (!sp.no) sp.no = String(201 + i); });
  (d.products || []).forEach((p) => {
    if (typeof p.low !== 'number') p.low = 4;
    if (!p.bc) p.bc = defaultBcFor(p, d.suppliers);  /* قيم مبدئية قابلة للتعديل */
    /* الأرقام القديمة كانت كلها موديل ٧١٦ — نوزّعها مرة واحدة على الأصناف */
    else if (!d.bcDistributed && String(p.bc.g1) === '716' && String(p.bc.g2) === String(100 + (p.no || 1))) {
      p.bc = defaultBcFor(p, d.suppliers);
    }
    if (typeof p.priceOld !== 'number') p.priceOld = 0;
    if (!p.desc) p.desc = p.name || '';
    if (typeof p.grade !== 'string') p.grade = '';
  });
  /* بيانات هيدر الفاتورة: رقم المحل الحقيقي والعنوان (جرجا — شارع فاروق) */
  if (d.settings) {
    if (String(d.settings.phone || '').replace(/\s/g,'') === '01001234567' || !String(d.settings.phone||'').trim()) d.settings.phone = '01016060970';
    if (!d.settings.shop) d.settings.shop = 'محلات الخطيب';
  }
  (d.branches || []).forEach((b) => {
    if (!b) return;
    if (/^الفرع (الرئيسي|الأول|الثاني|الثالث|الرابع)$/.test(String(b.addr || '').trim())) b.addr = 'جرجا — شارع فاروق';
    if (/^0100 000 000[0-9]$/.test(String(b.phone || '').trim()) && b.type !== 'warehouse') b.phone = '01016060970';

  /* اسم المورد التجريبي القديم بيتغيّر على الأجهزة اللي عندها بيانات قديمة */
  (d.suppliers || []).forEach((sp) => {
    if (/مورد تجريبي/.test(String(sp.name || ''))) { sp.name = 'مؤسسة النور للأقمشة'; sp.phone = '0100 765 4321'; sp.notes = ''; }
  });
  });
  ensureOldPrices(d);
  d.bcDistributed = 1;
  if (!d.priceLevelsSeeded) { ensurePriceLevels(d); d.priceLevelsSeeded = 1; }
  /* مرة واحدة: كل مقاس بياخد كود صنفه (موديل/مورد/نوع) بدل الأرقام القديمة */
  if (!d.bcAsCode) { (d.products || []).forEach((p) => syncItemCodes(p)); d.bcAsCode = 1; }
  /* الديمو مافيهوش أي بيانات حقيقية: أي جهاز فيه القيم القديمة (الكود/المورد/الاسم/السعر) بيتصلّح هنا */
  if (!d.demoNeutral) {
    (d.suppliers || []).forEach((sp) => {
      if (!sp) return;
      if (String(sp.no) === '107') sp.no = '201';
      if (String(sp.no) === '107') { sp.no = '201'; sp.name = 'مؤسسة النور للأقمشة'; sp.phone = '0100 765 4321'; sp.notes = ''; }
    });
    (d.products || []).forEach((p) => {
      if (!p || !p.bc) return;
      if (String(p.bc.g1) === '716') p.bc.g1 = '700';
      if (String(p.bc.g2) === '107') p.bc.g2 = '201';
    });
    const li = (d.products || []).find((p) => p.bc && String(p.bc.g1) === '700' && String(p.bc.g3) === '3');
    if (li) {
      li.name = 'فستان كتان نقش ورد';
      li.desc = 'فستان كتان نقش ورد';
      li.price = 480; li.priceOld = 620; li.grade = '';
      li.sizes.forEach((v) => { if (v.size === 'M') v.size = '36'; });
      if (li.sizes[0]) li.sizes[0].qty = 6;
    }
    (d.products || []).forEach((p) => { if (p && p.bc && typeof syncItemCodes === 'function') syncItemCodes(p); });
    ensureOldPrices(d);
    d.demoNeutral = 1;
  }

  /* موردين وفواتير شراء: بتتحضّر مرة واحدة لو الجهاز عليه بيانات قديمة من غيرهم */
  if (!Array.isArray(d.suppliers) || !d.suppliers.length) {
    const P = d.products || [];
    const pick = (i) => (P[i] ? P[i].id : null);
    d.suppliers = [
      { id: 'sp1', name: 'مؤسسة النور للأقمشة', phone: '0100 765 4321', notes: '', items: [pick(0), pick(1), pick(3), pick(4), pick(15)].filter(Boolean) },
      { id: 'sp2', name: 'شركة الحرير للأقمشة والطرح', phone: '0111 987 6543', notes: 'طرح وشيل وإيشارب — توريد كل أسبوعين', items: [pick(10), pick(11), pick(12), pick(13), pick(14)].filter(Boolean) },
      { id: 'sp3', name: 'أتيليه ديزاين للسواريه', phone: '0122 456 7890', notes: 'فساتين سواريه وعبايات مطرزة — كميات محدودة', items: [pick(2), pick(5), pick(6)].filter(Boolean) },
      { id: 'sp4', name: 'الشرق للتريكو', phone: '0109 333 2211', notes: 'كارديجان وبلوزات — أسعار جملة من ١٢ قطعة', items: [pick(8), pick(9), pick(16), pick(17)].filter(Boolean) },
    ];
    if (!Array.isArray(d.purchases)) d.purchases = [];
  linkCustomers(d);
    if (!d.purchases.length && P.length >= 18) {
      const day = 86400000;
      let n = 1040;
      const mk = (daysAgo, supId, rows) => {
        const lines = rows.map(([pi, si, qty, cost]) => {
          const p = P[pi], v = p.sizes[Math.min(si, p.sizes.length - 1)];
          return { pid: p.id, name: p.name, size: v.size, barcode: v.barcode, qty: qty, cost: cost || p.cost };
        });
        n++;
        d.purchases.push({ id: uid('po'), no: 'PO-' + n, ts: Date.now() - daysAgo * day - 3 * 3600000, branch: 'b1', supplierId: supId, items: lines, total: sum(lines, (l) => l.cost * l.qty), photos: [], by: 'سارة عبد الله', note: '' });
      };
      mk(18, 'sp1', [[0, 0, 6, 620], [0, 1, 6, 620], [1, 1, 4, 830], [4, 2, 8, 470]]);
      mk(9, 'sp2', [[10, 0, 20, 140], [11, 0, 24, 70], [13, 0, 30, 55]]);
      mk(4, 'sp4', [[8, 1, 6, 410], [9, 1, 4, 380], [16, 0, 8, 240], [17, 0, 10, 210]]);
      mk(2, 'sp3', [[2, 0, 3, 1250], [5, 0, 2, 940]]);
      d.purchases.sort((a, b) => a.ts - b.ts);
      d.seq.po = n;
    }
  }
  if (!Array.isArray(d.purchases)) d.purchases = [];

  /* مرتجعين كعيّنة لو الجهاز عليه مبيعات قديمة */
  if (!d.returns.length && Array.isArray(d.sales) && d.sales.length > 7) {
    const mk = (saleIdx, li, qty, reason) => {
      const s = d.sales[saleIdx]; const it = s && s.items[li]; if (!it) return;
      d.returns.push({ id: uid('r'), no: 'RET-' + (1000 + d.returns.length + 1), ts: s.ts + 40 * 60000, branch: s.branch, saleId: s.id, saleNo: s.no, items: [{ pid: it.pid, name: it.name, size: it.size, barcode: it.barcode, price: it.price, qty: qty, cost: it.cost }], total: it.price * qty, reason: reason, method: 'cash', by: 'سارة عبد الله' });
    };
    mk(2, 0, 1, 'المقاس مش مناسب');
    mk(7, 0, 1, 'عيب في الخياطة');
    d.seq.ret = 1000 + d.returns.length;
  }
  /* سجل التكويد والطباعة — بيتولّد مرة واحدة ويتراكم بعده */
  d.log = seedLog(d);
  seedActivity(d);
  return d;
}


/* ---------------- seed ---------------- */
function seed() {
  let s = 20260101;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  const branches = [
    { id: 'b1', name: 'الخطيب ستور', addr: 'الفرع الرئيسي', phone: '01016060970', labelHeader: 'الخطيب ستور', accent: 'gold', paper: 80 },
    { id: 'b2', name: 'ديور', addr: 'الفرع الثاني', phone: '01016060970', labelHeader: 'ديور', accent: 'red', paper: 80 },
    { id: 'b3', name: 'بيانكو', addr: 'الفرع الثالث', phone: '01016060970', labelHeader: 'بيانكو', accent: 'pink', paper: 80 },
    /* الفرع الرابع: رأس ليبل مشترك «ديور وبيانكو» — نفس عائلة ألوان الخطيب ستور بدرجة أفتح */
    { id: 'b4', name: 'الخطيب كلاسيك', addr: 'الفرع الرابع', phone: '0100 000 0004', labelHeader: 'ديور وبيانكو', accent: 'gold-light', paper: 80 },
    /* المخزن المركزي: بيتكوّد ويطبع الليبلات ويوزّع على الفروع */
    { id: 'wh', name: 'المخزن', addr: 'المخزن المركزي', phone: '01016060970', labelHeader: 'الخطيب ستور', accent: 'steel', paper: 80, type: 'warehouse' },
  ];

  const defs = [
    ['عباية كلاسيك سادة', 'عبايات', 1290, 620, 'أسود', ['S', 'M', 'L', 'XL'], 14],
    ['عباية كريب مطرزة', 'عبايات', 1650, 830, 'كحلي', ['M', 'L', 'XL'], 9],
    ['عباية سواريه مطرزة', 'عبايات', 2450, 1230, 'أسود', ['S', 'M', 'L'], 5],
    ['عباية كم واسع', 'عبايات', 1350, 680, 'بيج', ['M', 'L', 'XL'], 11],
    ['عباية جيرسيه عملية', 'عبايات', 950, 470, 'رمادي', ['S', 'M', 'L', 'XL'], 18],
    ['عباية مطرزة كتف', 'عبايات', 1850, 940, 'زيتي', ['M', 'L'], 4],
    ['فستان سواريه', 'فساتين', 2200, 1120, 'نبيتي', ['S', 'M', 'L'], 6],
    ['فستان كاجوال', 'فساتين', 1150, 560, 'أزرق', ['S', 'M', 'L', 'XL'], 8],
    ['كارديجان تريكو طويل', 'كارديجان', 850, 410, 'كريمي', ['M', 'L', 'XL'], 12],
    ['كارديجان صوف', 'كارديجان', 780, 380, 'بيج', ['S', 'M', 'L'], 3],
    ['طرحة حرير', 'طرح وشيل', 320, 140, 'أسود', ['مقاس واحد'], 26],
    ['طرحة قطن', 'طرح وشيل', 180, 70, 'أبيض', ['مقاس واحد'], 34],
    ['شال تريكو', 'طرح وشيل', 420, 190, 'بني', ['مقاس واحد'], 0],
    ['إيشارب ساتان', 'إيشارب', 150, 55, 'وردي', ['مقاس واحد'], 41],
    ['إيشارب شيفون', 'إيشارب', 120, 45, 'أوف وايت', ['مقاس واحد'], 2],
    ['طقم عبايه وطرحة', 'أطقم', 1450, 700, 'كحلي', ['M', 'L'], 7],
    ['بلوزة ساتان', 'بلوزات', 550, 240, 'ذهبي', ['S', 'M', 'L'], 13],
    ['بلوزة كتان', 'بلوزات', 480, 210, 'أبيض', ['S', 'M', 'L', 'XL'], 10],
    ['جيبة بليسيه', 'فساتين', 650, 300, 'أسود', ['M', 'L'], 1],
    ['حزام جلد', 'إكسسوار', 220, 90, 'بني', ['مقاس واحد'], 16],
  ];
  const products = defs.map((d, i) => ({
    id: 'p' + (i + 1),
    no: i + 1,
    name: d[0], cat: d[1], price: d[2], cost: d[3], color: d[4],
    low: 4,
    sizes: d[5].map((sz, j) => ({ size: sz, barcode: eanFor(i + 1, j + 1), qty: 0 })),
  }));
  /* واقع المتجر: بعض المقاسات بأكواد قديمة من النظام القديم، وبعضها لسه من غير كود */
  products[12].sizes.forEach((v, j) => { v.barcode = '62' + String(1000 + j); });
  products[9].sizes.forEach((v, j) => { if (j > 0) v.barcode = ''; });
  products.forEach((p, i) => {
    p.sizes.forEach((v, j) => {
      const base = defs[i][6];
      v.qty = Math.max(0, Math.round(base / p.sizes.length) + (j === 0 ? 1 : 0) - (i === 12 ? 99 : 0));
    });
  });
  /* صنف العيّنة — بيانات وهمية بالكامل (كود/اسم/سعر) */
  products[18].bc = { g1: '700', g2: '201', g3: '3' };
  products[18].price = 480;
  products[18].priceOld = 620;
  products[18].name = 'فستان كتان نقش ورد';
  products[18].desc = 'فستان كتان نقش ورد';
  products[18].grade = '';
  products[18].sizes[0].size = '36';
  products[0].priceOld = 1200; products[5].priceOld = 1500; products[9].priceOld = 240; products[15].priceOld = 620;
  products[5].sizes[0].qty = 2;
  products[9].sizes[1].qty = 1;
  products[12].sizes.forEach((v) => (v.qty = 0));
  products[14].sizes[0].qty = 2;
  products[18].sizes[0].qty = 1;
  ensureOldPrices({ products });

  /* جداول صغيرة: الموديلات وأنواع الأصناف — والموردين ليهم رقم مورد */
  /* كل صنف ليه موديله — والأرقام دي هي اللي بتتكتب على الملصق وبتتقرا في الكاشير */
  const models = ITEM_MODEL_NOS.map((no, i) => ({ no, name: 'موديل ' + arNum(no) + ' — ' + MODEL_STYLE[i % MODEL_STYLE.length] }));
  models.forEach((m) => { if (m.no === '700') m.name = 'موديل ٧٠٠ — نقش ورد'; });
  const types = [
    { no: '1', name: 'عباية' },
    { no: '2', name: 'بلوزة' },
    { no: '3', name: 'فستان' },
    { no: '4', name: 'كارديجان' },
    { no: '5', name: 'طرحة' },
    { no: '6', name: 'إيشارب' },
    { no: '7', name: 'طقم' },
    { no: '9', name: 'إكسسوار' },
  ];

  const now = new Date();
  const sales = [];
  let inv = 1041;
  const mkSale = (ts, branch, items) => {
    const lines = items.map(([pi, szIdx, qty]) => {
      const p = products[pi];
      const v = p.sizes[Math.min(szIdx, p.sizes.length - 1)];
      return { pid: p.id, name: p.name, size: v.size, barcode: v.barcode, price: p.price, qty, cost: p.cost };
    });
    const sub = sum(lines, (l) => l.price * l.qty);
    const disc = rnd() < 0.18 ? Math.round(sub * 0.05 / 5) * 5 : 0;
    inv++;
    sales.push({ id: uid('s'), no: 'INV-' + inv, ts, branch, items: lines, subtotal: sub, discount: disc, total: sub - disc, pay: pick(['cash', 'cash', 'cash', 'card', 'instapay']) });
  };
  for (let i = 0; i < 13; i++) {
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 11 + Math.floor(rnd() * 9), Math.floor(rnd() * 59)).getTime();
    const b = pick(['b1', 'b1', 'b2', 'b3', 'b4']);
    const items = []; const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) items.push([Math.floor(rnd() * 20), Math.floor(rnd() * 2), 1]);
    mkSale(ts, b, items);
  }
  const hourNow = now.getHours();
  const todayCount = 27;
  for (let i = 0; i < todayCount; i++) {
    const back = Math.round(((todayCount - i) / todayCount) * 330); // up to ~5.5h back
    const ts = Date.now() - back * 60000 - Math.floor(rnd() * 8) * 60000;
    const b = pick(['b1', 'b1', 'b2', 'b3', 'b4']);
    const items = []; const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) items.push([Math.floor(rnd() * 20), Math.floor(rnd() * 2), 1]);
    mkSale(ts, b, items);
  }
  /* كل فرع يبان شغال النهاردة — أي فرع طلع صفر نزرع له ٣ فواتير */
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  ['b1', 'b2', 'b3', 'b4'].forEach((bid, bi) => {
    const cnt = sales.filter((x) => x.branch === bid && x.ts >= dayStart).length;
    for (let k = cnt; k < 4; k++) {
      const ts = Date.now() - (55 + k * 75 + bi * 11) * 60000;
      const items = [[(bi * 5 + k * 3) % 20, k % 2, 1]];
      mkSale(ts, bid, items);
    }
  });
  sales.sort((a, b) => a.ts - b.ts);


  /* ---------------- الموردين ---------------- */
  const day = 86400000;
  const suppliers = [
    { id: 'sp1', name: 'مؤسسة النور للأقمشة', phone: '0100 765 4321', notes: '', items: ['p1', 'p2', 'p4', 'p5', 'p16'] },
    { id: 'sp2', name: 'شركة الحرير للأقمشة والطرح', phone: '0111 987 6543', notes: 'طرح وشيل وإيشارب — توريد كل أسبوعين', items: ['p11', 'p12', 'p13', 'p14', 'p15'] },
    { id: 'sp3', name: 'أتيليه ديزاين للسواريه', phone: '0122 456 7890', notes: 'فساتين سواريه وعبايات مطرزة — كميات محدودة', items: ['p3', 'p6', 'p7'] },
    { id: 'sp4', name: 'الشرق للتريكو', phone: '0109 333 2211', notes: 'كارديجان وبلوزات — أسعار جملة من ١٢ قطعة', items: ['p9', 'p10', 'p17', 'p18'] },
  ];
  suppliers.forEach((sp, i) => { sp.no = String(201 + i); });
  /* كود كل صنف: الموديل / المورد / النوع */
  products.forEach((p) => { p.bc = defaultBcFor(p, suppliers); });
  products[18].bc = { g1: '700', g2: '201', g3: '3' };   /* صنف العيّنة (وهمي) */
  /* الباركود اللي بيتطبع = نفس التلات أرقام، مش رقم متسلسل */
  products.forEach(syncItemCodes);

  /* ---------------- فواتير شراء مسجلة ---------------- */
  const purchases = [];
  let poNo = 1040;
  const mkPO = (daysAgo, supId, rows, photos) => {
    const lines = rows.map(([pi, si, qty, cost]) => {
      const p = products[pi], v = p.sizes[Math.min(si, p.sizes.length - 1)];
      return { pid: p.id, name: p.name, size: v.size, barcode: v.barcode, qty, cost: cost || p.cost };
    });
    poNo++;
    purchases.push({
      id: uid('po'), no: 'PO-' + poNo, ts: Date.now() - daysAgo * day - 3 * 3600000,
      branch: 'b1', supplierId: supId, items: lines,
      total: sum(lines, (l) => l.cost * l.qty), photos: photos || [],
      by: 'سارة عبد الله', note: '',
    });
  };
  mkPO(18, 'sp1', [[0, 0, 6, 620], [0, 1, 6, 620], [1, 1, 4, 830], [4, 2, 8, 470]]);
  mkPO(9, 'sp2', [[10, 0, 20, 140], [11, 0, 24, 70], [13, 0, 30, 55]]);
  mkPO(4, 'sp4', [[8, 1, 6, 410], [9, 1, 4, 380], [16, 0, 8, 240], [17, 0, 10, 210]]);
  mkPO(2, 'sp3', [[2, 0, 3, 1250], [5, 0, 2, 940]]);
  purchases.sort((a, b) => a.ts - b.ts);

  /* ---------------- مرتجعات مسجلة ---------------- */
  const returns = [];
  const mkRet = (saleIdx, rows, reason, method) => {
    const s = sales[saleIdx]; if (!s) return;
    const lines = rows.map(([li, qty]) => {
      const it = s.items[li]; if (!it) return null;
      return { pid: it.pid, name: it.name, size: it.size, barcode: it.barcode, price: it.price, qty, cost: it.cost };
    }).filter(Boolean);
    if (!lines.length) return;
    returns.push({
      id: uid('r'), no: 'RET-' + (1000 + returns.length + 1), ts: s.ts + 40 * 60000, branch: s.branch,
      saleId: s.id, saleNo: s.no, items: lines, total: sum(lines, (l) => l.price * l.qty),
      reason: reason, method: method || 'cash', by: 'سارة عبد الله',
    });
  };
  mkRet(2, [[0, 1]], 'المقاس مش مناسب');
  mkRet(7, [[0, 1]], 'عيب في الخياطة');
  returns.sort((a, b) => a.ts - b.ts);

  /* ---------------- المستخدمين ---------------- */
  const users = [
    { id: 'u1', name: 'سارة عبد الله', role: 'manager', pin: '1234', phone: '0100 123 4567', active: true },
    { id: 'u2', name: 'منى حسن', role: 'cashier', pin: '1111', phone: '0111 222 3344', active: true },
    { id: 'u3', name: 'أحمد سمير', role: 'cashier', pin: '2222', phone: '0122 555 6677', active: true },
  ];

  const customers = seedCustomers();
  sales.forEach((sl, i) => {
    if (i % 3 !== 0) sl.customerId = customers[i % customers.length].id;
    sl.paid = sl.total;
    if (sl.customerId && i % 7 === 0) sl.paid = 0;                       /* فاتورة آجلة */
    else if (sl.customerId && i % 11 === 0) sl.paid = Math.round(sl.total * 0.4);
  });
  purchases.forEach((p, i) => { p.paid = i === 0 ? p.total : (i === 1 ? Math.round(p.total * 0.5) : 0); });

  return {
    v: 1,
    savedAt: Date.now(),
    settings: {
      shop: 'محلات الخطيب',
      tagline: 'الخطيب ستور · ديور · بيانكو',
      phone: '01016060970',
      cashier: 'سارة عبد الله',
      vat: false, vatRate: 14,
      footer: 'شكراً لزيارتكم — الاستبدال خلال ١٤ يوم بالفاتورة',
      theme: 'dark',
      logo: '',
      labelHeader: 'ديور وبيانكو',
      labelShowModelNo: true,
      autoPrint: false,
    },
    branches, products, sales, suppliers, purchases, returns, users, customers, models, types,
    seq: { invoice: inv, ret: 1000 + returns.length, po: poNo },
  };
}

function logoSlot(cls) {
  const lg = (DB().settings && DB().settings.logo) || '';
  /* مفيش لوجو؟ بنحط علامة الخطيب (خ) بدل مكان فاضي — تتغيّر من الإعدادات */
  return '<span class="logo-slot ' + (cls || '') + '">' + (lg ? '<img src="' + lg + '" alt="لوجو المحل">' : brandMark()) + '</span>';
}
/* لوجو المحل الحقيقي (الدايرة البينك) — بدل الحرف المرسوم */
function brandMark() {
  return '<img class="brand-mark" src="brand-logo.png" alt="الخطيب ستور — يعني بيانكو وديور">';
}

/* ---------------- small UI helpers ---------------- */
const TOAST_Q = [];
let TOAST_LIVE = 0;
function toast(msg, kind) {
  TOAST_Q.push({ msg: msg, kind: kind || 'ok' });
  pumpToasts();
}
function pumpToasts() {
  const root = $('#toasts');
  if (!root) return;
  while (TOAST_LIVE < 2 && TOAST_Q.length) {
    const item = TOAST_Q.shift();
    TOAST_LIVE++;
    const t = document.createElement('div');
    t.className = 'toast ' + item.kind;
    t.innerHTML = icon(item.kind === 'bad' ? 'alert' : item.kind === 'warn' ? 'alert' : 'check') + '<span>' + esc(item.msg) + '</span>';
    root.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(6px)'; t.style.transition = 'all .25s'; }, 2200);
    setTimeout(() => { t.remove(); TOAST_LIVE--; pumpToasts(); }, 2500);
  }
}
/* ترتيب المقاسات: أرقام رقميًا، والحروف S M L XL 2XL 3XL بالترتيب، وأي حاجة تانية بعدهم */
const SIZE_ORDER = ['xxs','xs','s','m','l','xl','xxl','2xl','3xl','4xl','5xl'];
function sizeRank(sz) {
  const t = String(sz == null ? '' : sz).trim().toLowerCase();
  const n = Number(t.replace(/[^0-9.]/g, ''));
  if (t && !isNaN(n) && /^[0-9.]+$/.test(t)) return { g: 0, v: n, t: t };
  const i = SIZE_ORDER.indexOf(t);
  if (i > -1) return { g: 1, v: i, t: t };
  if (/^[0-9]/.test(t) && !isNaN(n)) return { g: 0.5, v: n, t: t };
  return { g: 2, v: 0, t: t };
}
function sortSizes(arr) {
  return (arr || []).slice().sort((a, b) => {
    const x = sizeRank(a && a.size != null ? a.size : a), y = sizeRank(b && b.size != null ? b.size : b);
    if (x.g !== y.g) return x.g - y.g;
    if (x.v !== y.v) return x.v - y.v;
    return String(x.t).localeCompare(String(y.t));
  });
}

/* ---------- المخزون لكل فرع ---------- */
/* v.b = { b1: n, b2: n, wh: n } — و v.qty = الإجمالي (مجموع الفروع) عشان أي كود قديم يفضل شغال */
function stockOf(v, branchId) {
  if (!v) return 0;
  if (!v.b) return Number(v.qty || 0);
  return Number(v.b[branchId] || 0);
}
function stockTotal(v) {
  if (!v) return 0;
  if (!v.b) return Number(v.qty || 0);
  return Object.keys(v.b).reduce((a, k) => a + Number(v.b[k] || 0), 0);
}
function setStock(v, branchId, n) {
  if (!v) return;
  if (!v.b) v.b = {};
  v.b[branchId] = Math.max(0, Number(n) || 0);
  v.qty = stockTotal(v);
}
function addStock(v, branchId, delta) {
  if (!v) return;
  if (!v.b) v.b = {};
  v.b[branchId] = Math.max(0, Number(v.b[branchId] || 0) + Number(delta || 0));
  v.qty = stockTotal(v);
}
function branchStockOf(p, branchId) { return sum(p.sizes, (v) => stockOf(v, branchId)); }

/* كود الصنف هو الباركود: التلات أرقام (موديل/مورد/نوع) هي اللي بتتطبع وبتتقرا */
function syncItemCodes(p) {
  if (!p || !p.sizes) return;
  const c = itemCode(p);
  if (!c) return;
  p.sizes.forEach((v) => { v.barcode = c; });
}

/* ---------- أرقام الأصناف: موديل لكل صنف، ونوع حسب القسم، ومورد من اللي بيورّده ---------- */
const ITEM_MODEL_NOS = ['112','204','318','402','515','606','707','808','909','1015','1122','1204','1318','1402','1515','1606','1707','1808','700','1909'];
const MODEL_STYLE = ['كلاسيك','سواريه','كتان صيفي','جيرسيه','تريكو','ساتان','شيفون','بليسيه','كريب','مطرز','كم واسع','نقش ورد'];
const TYPE_BY_CAT = { 'عبايات': '1', 'بلوزات': '2', 'فساتين': '3', 'كارديجان': '4', 'طرح وشيل': '5', 'إيشارب': '6', 'أطقم': '7', 'إكسسوار': '9' };
function defaultBcFor(p, suppliers) {
  const no = Number((p && p.no) || 1);
  const model = ITEM_MODEL_NOS[(no - 1) % ITEM_MODEL_NOS.length];
  const own = (suppliers || []).find((sp) => (sp.items || []).indexOf(p.id) >= 0);
  const sup = String((own && own.no) || ((suppliers || [])[0] || {}).no || '201');
  const type = TYPE_BY_CAT[(p && p.cat) || ''] || '3';
  return { g1: model, g2: sup, g3: type };
}
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (x) => String(x == null ? '' : x).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);

/* كود الصنف = موديل/مورد/نوع — بيتكوّن من التلاتة، مفيش مقاس فيه */
function itemCode(p) {
  const g = p && p.bc ? [p.bc.g1, p.bc.g2, p.bc.g3] : null;
  if (!g) return '';
  const t = g.map((x) => String(x == null ? '' : x).trim());
  return t.every(Boolean) ? t.join('/') : '';
}
function openModal(html, cls) {
  document.body.classList.add('modal-open');
  const root = $('#modalRoot');
  root.innerHTML = '<div class="modal-bg" data-act="close-modal"></div><div class="modal ' + (cls || '') + '">' + html + '</div>';
  root.classList.add('on');
  const f = root.querySelector('[autofocus]');
  if (f) setTimeout(() => f.focus(), 60);
}
function closeModal() { const r = $('#modalRoot'); r.classList.remove('on'); r.innerHTML = ''; document.body.classList.remove('modal-open'); }
