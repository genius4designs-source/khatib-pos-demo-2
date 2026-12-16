/* ============ shell: branch gate, router, events, boot ============ */
const SKEY = 'khatib_branch_v1';

/* ---------- gate: pick the branch ---------- */
function renderGate() {
  const g = $('#gate');
  g.hidden = false;
  $('#shell').hidden = true;
  g.innerHTML = '<div class="gate-brand">' +
      '<div class="logo">' + logoSlot('lg') + '<span class="logo-txt"><b>' + esc(DB().settings.shop) + '</b><span>الخطيب ستور · ديور · بيانكو</span></span></div>' +
      '<div class="gate-hero"><h1>كل بيعة متسجلة.<br>وكل فرع تحت عينك.</h1>' +
        '<p>بيع بالباركود، فاتورة تطبع على ورق ٨٠ مم في ثانية، ومخزون بيقل لوحده — بيشتغل أوفلاين ويزامن أول ما النت يرجع.</p></div>' +
      '<div class="gate-facts"><div><b>' + DB().branches.length + '</b><span>فروع</span></div><div><b>' + DB().products.length + '</b><span>صنف في الكتالوج</span></div><div><b>100%</b><span>أوفلاين</span></div></div>' +
    '</div>' +
    '<div class="gate-panel"><div class="gate-card">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:22px">' +
        '<span class="chip gold">' + icon('spark') + 'ديمو</span><span class="dim" style="font-size:12.5px">اختار الفرع عشان تبدأ</span></div>' +
      '<h2 style="font-size:20px;margin-bottom:4px">أهلاً بيك</h2><p class="muted" style="margin:0 0 4px;font-size:13px">اختار الفرع اللي هتشتغل عليه</p>' +
      '<div class="branch-list">' + DB().branches.map((b) => {
        const st = stats(salesOn(new Date(), b.id));
        return '<button class="branch-pick" data-act="pick-branch" data-id="' + b.id + '">' +
          '<span class="b-ico">' + icon('bag') + '</span><span><b>' + esc(b.name) + '</b><small>' + st.n + ' فاتورة النهاردة · ' + egp(st.total) + '</small></span>' +
          '<span class="go">' + icon('arrow') + '</span></button>';
      }).join('') + '</div>' +
      '<div class="dim" style="font-size:11.5px;text-align:center">نسخة الديمو — البيانات محفوظة على الجهاز نفسه</div>' +
    '</div></div>';
}

function pickBranch(id) {
  UI.branch = id;
  applyBranchAccent(id);
  branchTheme(id);
  UI.session = { branch: id, at: Date.now() };
  try { sessionStorage.setItem(SKEY, JSON.stringify(UI.session)); } catch (e) {}
  enterShell();
  toast('أهلاً بيك في ' + branchName(id));
}

/* ---------- shell ---------- */
const NAV = [
  ['pos', 'البيع', 'cart'],
  ['sales', 'المبيعات', 'receipt'],
  ['stock', 'المخزون', 'box'],
  ['code', 'التكويد', 'scan'],
  ['reports', 'التقارير', 'chart'],
  ['settings', 'الإعدادات', 'gear'],
];

function enterShell() {
  $('#gate').hidden = true;
  $('#shell').hidden = false;
  renderShell();
  render();
  setTimeout(() => { const b = $('#barcode'); if (b && UI.view === 'pos') b.focus(); }, 200);
}

function renderShell() {
  $('#rail').innerHTML = logoSlot('sm') +
    NAV.map(([v, l, ic]) => '<button class="rail-btn' + (UI.view === v ? ' on' : '') + '" data-act="nav" data-view="' + v + '">' + icon(ic) + '<span>' + l + '</span></button>').join('') +
    '<span class="rail-sp"></span>' +
    '<button class="rail-btn" data-act="theme">' + icon(UI.theme === 'dark' ? 'sun' : 'moon') + '<span>' + (UI.theme === 'dark' ? 'فاتح' : 'داكن') + '</span></button>';
  const today = todayStats();
  $('#topbar').innerHTML =
    '<div><div class="tb-title">' + esc(NAV.find((n) => n[0] === UI.view)[1]) + '</div>' +
      '<div class="tb-sub">' + esc(branchName(UI.branch)) + ' · النهاردة (كل الفروع) ' + today.n + ' فاتورة · ' + egp(today.total) + '</div></div>' +
    '<span class="tb-sp"></span>' +
    '<span class="chip" id="offlineChip">' + icon('wifi') + (navigator.onLine ? 'متصل' : 'أوفلاين') + '</span>' +
    '<span class="tb-clock" id="clock">' + fmtTime(new Date()) + '</span>' +
    '<button class="btn sm" data-act="change-branch">' + icon('bag') + esc(branchName(UI.branch)) + '</button>';
}

function render() {
  if (!UI.session) { renderGate(); return; }
  renderShell();
  const v = UI.view;
  const view = $('#view');
  if (v === 'pos') view.innerHTML = renderPos();
  else if (v === 'sales') view.innerHTML = renderSales();
  else if (v === 'stock') view.innerHTML = renderStock();
  else if (v === 'code') view.innerHTML = renderCode();
  else if (v === 'reports') view.innerHTML = renderReports();
  else view.innerHTML = renderSettings();
  const b = $('#barcode'); if (b) b.focus();
}

function refocus(sel) {
  const el = $(sel);
  if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
}

/* ---------- الأرقام: توحيد الأرقام العربية (٠-٩ / ۰-۹) وتحويلها لإنجليزي ---------- */
const AR_D = /[\u0660-\u0669\u06F0-\u06F9]/;
function toAsciiDigits(s) {
  return String(s)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}
function cleanNumField(t) {
  const before = t.value;
  let v = toAsciiDigits(before).replace(/[^\d.]/g, '');
  const dot = v.indexOf('.');
  if (dot > -1) v = v.slice(0, dot + 1) + v.slice(dot + 1).replace(/\./g, '');
  if (v === before) return;
  const caret = t.selectionStart;
  t.value = v;
  if (caret != null && v.length === before.length) { try { t.setSelectionRange(caret, caret); } catch (e) {} }
}

/* ---------- لون الفرع: متغير واحد --gold بيتغير مع الفرع ---------- */
const BRANCH_THEME = { b1: 'dark', b2: 'dark', b3: 'light' };
function applyBranchAccent(id) {
  const el = document.documentElement;
  if (id) el.dataset.branch = id; else delete el.dataset.branch;
}
function branchTheme(id) {
  const th = BRANCH_THEME[id];
  if (!th) return;
  UI.theme = th;
  document.documentElement.dataset.theme = th;
  const d = DB();
  if (d.settings) { d.settings.theme = th; Store.save(); }
}

/* ---------- delegated input / change ---------- */
document.addEventListener('input', (e) => {
  const t = e.target, id = t.id;
  if (t.dataset && t.dataset.num === '1') cleanNumField(t);
  if (id === 'search') {
    UI.q = t.value;
    const g = $('#products');
    if (g) { const list = filteredProducts(); g.innerHTML = list.map(productCard).join('') || '<div class="empty">مفيش نتايج</div>'; }
  } else if (id === 'cashIn') {
    UI.cash = Number(t.value || 0);
    const tt = cartTotals(); const ch = document.querySelector('.change b');
    if (ch) ch.textContent = UI.cash > tt.total ? money(UI.cash - tt.total) + ' ج.م' : '—';
  } else if (id === 'disc') {
    UI.discount = Number(t.value || 0);
    renderCart(); refocus('#disc');
  } else if (id === 'invQ') {
    UI.invFilter.q = t.value;
    $('#view').innerHTML = renderSales(); refocus('#invQ');
  } else if (id === 'stockQ') {
    UI.stockQ = t.value;
    $('#view').innerHTML = renderStock(); refocus('#stockQ');
  } else if (id === 'st-logo') {
    const f = t.files && t.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { DB().settings.logo = String(r.result); Store.save(); render(); toast('اللوجو اتحفظ'); };
    r.readAsDataURL(f);
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'restore-file') { const f = t.files && t.files[0]; if (f) askRestore(f); t.value = ''; }
  else if (t.id === 'invBranch') { UI.invFilter.branch = t.value; render(); }
  else if (t.id === 'invPay') { UI.invFilter.pay = t.value; render(); }
  else if (t.id === 'f-photo') {
    const f = t.files && t.files[0]; if (!f) return;
    makeThumb(f, 600, 0.82).then((url) => {
      UI.pendingPhoto = url;
      const prev = $('#f-photo-prev'); if (prev) prev.innerHTML = '<img src="' + url + '">';
      const note = $('#f-photo-note');
      if (note) note.textContent = 'الصورة جاهزة (' + Math.round(url.length * 0.75 / 1024) + ' كيلوبايت) — هتتحفظ مع الصنف';
      const st = $('#f-code-status');
      if (st) st.textContent = 'بقرا الباركود من الصورة...';
      readBarcodeFromImage(f).then((r) => {
        const inp = $('#f-code'), st2 = $('#f-code-status');
        if (r && r.code) {
          if (inp && !inp.value.trim()) inp.value = r.code;
          if (st2) st2.innerHTML = '<b style="color:var(--ok)">اتقرأ من الصورة: ' + esc(r.code) + '</b> · ' +
            (r.via === 'detector' ? 'BarcodeDetector' : 'قارئ مدمج') + ' — تقدر تعدّله';
          toast('الكود اتقرأ من الصورة: ' + r.code);
          const owner = (typeof codeOwner === 'function') ? codeOwner(r.code) : null;
          if (owner) toast('تحذير: الكود مستخدم في ' + owner.p.name + ' — ' + owner.v.size, 'warn');
        } else if (st2) {
          st2.textContent = ('BarcodeDetector' in window)
            ? 'مقدرتش أقرا الكود من الصورة — امسحه بالاسكانر أو اكتبه'
            : 'المتصفح ده مش بيدعم قراءة الباركود من الصورة — امسحه بالاسكانر أو اكتبه';
        }
      }).catch(() => {});
    }).catch(() => toast('الصورة مش مقروءة', 'bad'));
  }
});

/* ---------- barcode scanning ---------- */
function scanCode(code) {
  code = String(code || '').trim();
  if (!code) return;
  const p = DB().products.find((x) => x.sizes.some((s) => s.barcode === code));
  const b = $('#barcode'); if (b) b.value = '';
  if (!p) { toast('الباركود ' + code + ' مش موجود في الكتالوج', 'bad'); return; }
  const v = p.sizes.find((s) => s.barcode === code);
  if (v.qty <= 0) { toast(p.name + ' — المقاس ' + v.size + ' خلص', 'warn'); return; }
  cartAdd(p.id, v.size, 1);
  toast(p.name + ' · ' + v.size);
}

/* keyboard-wedge scanner: fast keystroke burst ending with Enter */
let sbuf = '', slast = 0, sfast = true;
document.addEventListener('keydown', (e) => {
  const now = Date.now();
  const gap = now - slast;
  if (gap > 180) { sbuf = ''; sfast = true; }
  if (gap > 55 && sbuf) sfast = false;
  slast = now;

  if (e.target && e.target.id === 'barcode' && e.key === 'Enter') {
    e.preventDefault(); scanCode(e.target.value); return;
  }
  if (e.key === 'Enter' && sbuf.length >= 5 && sfast) {
    e.preventDefault(); scanCode(sbuf); sbuf = ''; return;
  }
  if (e.key === 'Escape') { if ($('#modalRoot').classList.contains('on')) closeModal(); else { UI.cartOpen = false; const c = $('#cartPanel'); if (c) c.classList.remove('open'); } return; }
  if (e.key === 'F2') { e.preventDefault(); const b = $('#barcode'); if (b) b.focus(); return; }
  if (e.key === 'F4') { e.preventDefault(); if (UI.view === 'pos') checkout(); return; }
  if (e.key.length === 1) {
    sbuf += e.key;
    const ae = document.activeElement;
    const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA');
    if (!typing && UI.view === 'pos') { const b = $('#barcode'); if (b) b.focus(); }
  }
});

/* ---------- clicks ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act;
  const id = t.dataset.id;
  switch (a) {
    case 'pick-branch': pickBranch(id); break;
    case 'change-branch': UI.session = null; applyBranchAccent(null); try { sessionStorage.removeItem(SKEY); } catch (er) {} renderGate(); break;
    case 'nav': UI.view = t.dataset.view; UI.cartOpen = false; render(); break;
    case 'theme': UI.theme = UI.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = UI.theme; DB().settings.theme = UI.theme; Store.save(); renderShell(); break;
    case 'cat': UI.cat = t.dataset.cat; render(); break;
    case 'open-size': openSizeSheet(id); break;
    case 'add-size': cartAdd(id, t.dataset.size, 1); closeModal(); break;
    case 'qty+': cartSetQty(+t.dataset.i, CART[+t.dataset.i].qty + 1); break;
    case 'qty-': cartSetQty(+t.dataset.i, CART[+t.dataset.i].qty - 1); break;
    case 'rm': cartSetQty(+t.dataset.i, 0); break;
    case 'clear-cart': CART = []; UI.discount = 0; UI.cash = 0; renderCart(); break;
    case 'pay': UI.pay = t.dataset.pay; renderCart(); break;
    case 'checkout': checkout(); break;
    case 'close-modal': closeModal(); break;
    case 'print-sale': printSale(id); break;
    case 'view-sale': { const s = DB().sales.find((x) => x.id === id); if (s) showReceipt(s, false); break; }
    case 'labels': sheetModal(id); break;
    case 'low-only': UI.stockLow = !UI.stockLow; render(); break;
    case 'new-product': productForm(null); break;
    case 'edit-product': productForm(id); break;
    case 'save-product': saveProduct(id); break;
    case 'stock+': { const p = prodById(id); p.sizes[+t.dataset.i].qty++; Store.save(); productForm(id); break; }
    case 'stock-': { const p = prodById(id); p.sizes[+t.dataset.i].qty = Math.max(0, p.sizes[+t.dataset.i].qty - 1); Store.save(); productForm(id); break; }
    case 'phone-mode': UI.phoneMode = !UI.phoneMode; render(); break;
    case 'refresh': render(); toast('اتحدث'); break;
    case 'open-cart': UI.cartOpen = true; $('#cartPanel').classList.add('open'); break;
    case 'close-cart': UI.cartOpen = false; $('#cartPanel').classList.remove('open'); break;
    case 'save-settings': saveSettings(); break;
    case 'print-test': printTest(); break;
    case 'reset-demo': resetDemo(); break;
    case 'do-reset': Store.reset(); CART = []; closeModal(); UI.view = 'pos'; render(); toast('البيانات رجعت زي الأول'); break;
    case 'export': exportCSV(); break;
    case 'backup': backupAll(); break;
    case 'restore-pick': { const rf = $('#restore-file'); if (rf) rf.click(); break; }
    case 'do-restore': doRestore(); break;
    case 'photo-clear': {
      UI.pendingPhoto = null;
      const pidp = t.dataset.id;
      if (pidp) { dropPhoto(pidp); render(); }
      const prev = $('#f-photo-prev'); if (prev) prev.innerHTML = '<span class="ph-ph">' + icon('image') + 'مفيش صورة</span>';
      const note = $('#f-photo-note'); if (note) note.textContent = 'اتشالت — هيظهر الرسم بدالها';
      toast('الصورة اتشالت');
      break;
    }
    case 'clear-logo': DB().settings.logo = ''; Store.save(); render(); toast('اللوجو اتمسح'); break;
  }
});

function saveSettings() {
  const st = DB().settings;
  st.shop = $('#st-shop').value.trim() || st.shop;
  st.tagline = $('#st-tag').value.trim();
  st.phone = $('#st-phone').value.trim();
  st.footer = $('#st-footer').value.trim();
  st.vat = $('#st-vat').value === '1';
  st.autoPrint = $('#st-auto').value === '1';
  Store.save(); render(); toast('الإعدادات اتحفظت');
}
function printTest() {
  const fake = {
    id: 'test', no: 'INV-0000', ts: Date.now(), branch: UI.branch,
    items: [{ name: 'عباية كلاسيك سادة', size: 'M', price: 1250, qty: 1 }],
    subtotal: 1250, discount: 0, vat: 0, total: 1250, pay: 'cash', cash: 1300,
  };
  printReceiptHTML(receiptHTML(fake));
}
function resetDemo() {
  openModal('<div class="modal-head"><h3>تصفير بيانات الديمو</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><p class="muted">هيتم مسح كل المبيعات المسجلة في الديمو وترجع البيانات الأصلية. الفواتير اللي عملتها هتختفي.</p></div>' +
    '<div class="modal-foot"><button class="btn danger" data-act="do-reset">أيوه صفّر</button><button class="btn ghost" data-act="close-modal">إلغاء</button></div>', 'narrow');
}
function exportCSV() {
  const rows = [['رقم الفاتورة', 'التاريخ', 'الوقت', 'الفرع', 'القطع', 'الإجمالي', 'الدفع']];
  DB().sales.slice().sort((a, b) => a.ts - b.ts).forEach((s) => {
    const d = new Date(s.ts);
    rows.push([s.no, fmtDate(d), fmtTime(d), branchName(s.branch), sum(s.items, (i) => i.qty), s.total, s.pay]);
  });
  const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'khatib-sales-' + dayKey(new Date()) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('تم تصدير ' + (rows.length - 1) + ' فاتورة');
}

/* ---------- نسخة احتياطية كاملة (بيانات + صور) واسترجاع ---------- */
function humanSize(bytes) {
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' ميجا';
  return Math.max(1, Math.round(bytes / 1024)) + ' كيلو';
}
async function backupAll() {
  let photos = {};
  try { photos = await PhotoStore.all(); } catch (e) { photos = {}; }
  const payload = { app: 'khatib-pos', kind: 'full-backup', v: 1, exported_at: new Date().toISOString(), db: DB(), photos: photos };
  const text = JSON.stringify(payload);
  const blob = new Blob([text], { type: 'application/json' });
  const d = new Date();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'khatib-backup-' + dayKey(d) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('النسخة نزلت (' + humanSize(blob.size) + '): ' + DB().products.length + ' صنف · ' + DB().sales.length + ' فاتورة · ' + Object.keys(photos).length + ' صورة', 'ok');
}
function askRestore(file) {
  const r = new FileReader();
  r.onload = () => {
    let p = null;
    try { p = JSON.parse(String(r.result)); } catch (e) { p = null; }
    if (!p || p.app !== 'khatib-pos' || !p.db || !Array.isArray(p.db.products) || !Array.isArray(p.db.sales) || !p.db.branches) {
      toast('الملف ده مش نسخة احتياطية من النظام', 'bad'); return;
    }
    UI.pendingRestore = p;
    const nPh = Object.keys(p.photos || {}).length;
    const when = p.exported_at ? new Date(p.exported_at) : null;
    openModal('<div class="modal-head"><h3>استرجاع نسخة احتياطية</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
      '<div class="modal-body"><p>النسخة فيها <b>' + p.db.products.length + '</b> صنف و<b>' + p.db.sales.length + '</b> فاتورة و<b>' + nPh + '</b> صورة' +
      (when ? ' — اتعملت ' + fmtDT(when) : '') + '.</p>' +
      '<p class="muted" style="font-size:12.5px">الاسترجاع بيمسح اللي على الجهاز ده ويرجّع محتوى النسخة بالحرف. اعمل نسخة من الوضع الحالي الأول لو مش متأكد.</p></div>' +
      '<div class="modal-foot"><button class="btn danger" data-act="do-restore">أيوه رجّع النسخة</button><button class="btn ghost" data-act="close-modal">إلغاء</button></div>', 'narrow');
  };
  r.readAsText(file);
}
async function doRestore() {
  const p = UI.pendingRestore;
  if (!p) return;
  const photos = p.photos || {};
  Store.data = p.db;
  Store.save();
  try {
    await PhotoStore.clear();
    for (const k of Object.keys(photos)) await PhotoStore.put(k, photos[k]);
  } catch (e) {}
  Object.keys(PHOTOS).forEach((k) => { delete PHOTOS[k]; });
  Object.keys(photos).forEach((k) => { PHOTOS[k] = photos[k]; });
  UI.pendingRestore = null;
  CART = []; UI.discount = 0; UI.cash = 0;
  closeModal(); UI.view = 'pos'; render();
  toast('اترجعت النسخة: ' + p.db.products.length + ' صنف · ' + p.db.sales.length + ' فاتورة · ' + Object.keys(photos).length + ' صورة', 'ok');
}

/* ---------- boot ---------- */
function boot() {
  const d = Store.load();
  if (migrateCodes(d)) Store.save();
  UI.theme = (d.settings && d.settings.theme) || 'dark';
  document.documentElement.dataset.theme = UI.theme;
  try {
    const s = JSON.parse(sessionStorage.getItem(SKEY) || 'null');
    if (s && d.branches.some((b) => b.id === s.branch)) { UI.session = s; UI.branch = s.branch; applyBranchAccent(s.branch); enterShell(); }
    else renderGate();
  } catch (e) { renderGate(); }
  let bc = null;
  try { bc = new BroadcastChannel('khatib_pos'); bc.onmessage = () => { if (Store.poll()) render(); }; } catch (e) {}
  Store.on(() => { try { if (bc) bc.postMessage('sync'); } catch (e) {} });
  if (API) {
    const remoteLoop = async () => { if (await Store.remote()) render(); };
    remoteLoop();
    setInterval(remoteLoop, 1500);
  }
  setInterval(() => {
    if (Store.poll()) render();
    const c = $('#clock'); if (c) c.textContent = fmtTime(new Date());
  }, 1200);
  const chip = () => { const oc = $('#offlineChip'); if (oc) oc.innerHTML = icon('wifi') + (navigator.onLine ? 'متصل' : 'أوفلاين'); };
  window.addEventListener('online', chip);
  window.addEventListener('offline', chip);
  window.addEventListener('storage', () => { if (Store.poll()) render(); });
}
document.addEventListener('DOMContentLoaded', () => {
  const ready = (typeof loadPhotos === 'function') ? loadPhotos() : Promise.resolve();
  ready.then(boot, boot);
});
