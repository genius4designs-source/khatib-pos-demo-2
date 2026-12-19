/* ============ shell: branch gate, router, events, boot ============ */
const SKEY = 'khatib_branch_v1';

/* ---------- قفل تلقائي لما التطبيق يخرج من المقدمة ---------- */
let lockPin = '';
let lockErr = '';
let pickerOpen = false;
let sessCreatedHere = false;   /* الجلسة اتفتحت في نفس الصفحة دي؟ لو لأ (إعادة تحميل) → PIN */
(function watchPickers() {
  const orig = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this && this.type === 'file') { pickerOpen = true; setTimeout(() => { pickerOpen = false; }, 1500); }
    return orig.apply(this, arguments);
  };
  window.addEventListener('focus', () => { setTimeout(() => { pickerOpen = false; }, 500); });
})();

function lockUser() { return (DB().users || []).find((x) => x.id === UI.uid) || null; }
function lockHTML() {
  const u = lockUser();
  if (!u) return '';
  return '<div class="lockcard">' +
      '<img class="locklogo" src="brand-logo.png" alt="">' +
      '<div class="lockav">' + esc(initial(u.name)) + '</div>' +
      '<div class="locknm">' + esc(u.name) + '</div>' +
      '<div class="locksub">' + esc(roleLabel(u.role)) + ' — اكتب الـ PIN عشان تكمّل</div>' +
      '<div class="pin-dots">' + [0, 1, 2, 3].map((i) => '<span class="' + (lockPin.length > i ? 'on' : '') + '"></span>').join('') + '</div>' +
      '<div class="pin-pad">' +
        ['1','2','3','4','5','6','7','8','9'].map((n) => '<button class="pin-key" data-lk="' + n + '">' + n + '</button>').join('') +
        '<button class="pin-key ghost" data-lk="back">' + icon('arrow') + '</button>' +
        '<button class="pin-key" data-lk="0">0</button>' +
        '<button class="pin-key ok" data-lk="ok">' + icon('check') + '</button>' +
      '</div>' +
      '<div class="lockerr">' + esc(lockErr) + '</div>' +
    '</div>';
}
function lockShow() {
  if (!UI.session || !UI.uid) return;
  lockPin = ''; lockErr = '';
  let el = document.getElementById('lockScreen');
  if (!el) {
    el = document.createElement('div');
    el.id = 'lockScreen'; el.className = 'lockscr';
    document.body.appendChild(el);
  }
  el.innerHTML = lockHTML();
  el.classList.add('on');
}
function lockPaint() {
  const el = document.getElementById('lockScreen');
  if (!el) return;
  el.querySelectorAll('.pin-dots span').forEach((d, i) => d.classList.toggle('on', lockPin.length > i));
  const er = el.querySelector('.lockerr'); if (er) er.textContent = lockErr;
}
function lockHide() {
  const el = document.getElementById('lockScreen');
  if (el) { el.classList.remove('on'); el.innerHTML = ''; }
}
function lockKey(k) {
  if (k === 'back') { lockPin = lockPin.slice(0, -1); lockErr = ''; lockPaint(); return; }
  if (k === 'ok') { lockOk(); return; }
  if (lockPin.length >= 4) return;
  lockPin += k; lockErr = ''; lockPaint();
  if (lockPin.length === 4) setTimeout(lockOk, 110);
}
function lockOk() {
  const u = lockUser();
  if (!u) { lockHide(); return; }
  if (String(u.pin) !== lockPin) {
    lockPin = ''; lockErr = 'الـ PIN غلط — جرّب تاني'; lockPaint();
    const el = document.getElementById('lockScreen');
    if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    return;
  }
  sessUnlockMark();
  lockHide();
  toast('أهلاً ' + u.name.split(' ')[0]);
}
/* أي سطر في أي جدول بيتداس عليه → يفتح تفاصيل العملية (نفس زرار «عرض») */
document.addEventListener('click', (e) => {
  if (!e.target.closest) return;
  if (e.target.closest('button,a,input,select,label,textarea,[data-act="lock"]')) return;
  const tr = e.target.closest('table tbody tr');
  if (!tr) return;
  const btn = tr.querySelector('[data-act]');
  if (!btn) return;
  e.preventDefault();
  btn.click();
});

document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('#lockScreen [data-lk]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  lockKey(b.getAttribute('data-lk'));
}, true);
document.addEventListener('keydown', (e) => {
  const el = document.getElementById('lockScreen');
  if (!el || !el.classList.contains('on')) return;
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); lockKey(e.key); }
  else if (e.key === 'Backspace') { e.preventDefault(); lockKey('back'); }
  else if (e.key === 'Enter') { e.preventDefault(); lockKey('ok'); }
}, true);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (UI.session && UI.uid && !pickerOpen) sessLockMark();
  } else if (UI.session && UI.uid && sessIsLocked()) {
    lockShow();
  }
});
window.addEventListener('pagehide', () => { if (UI.session && UI.uid && !pickerOpen) sessLockMark(); });

/* ---------- gate: pick the branch ---------- */
function renderGate() {
  const g = $('#gate');
  document.body.classList.add('gate-open');
  g.hidden = false;
  $('#shell').hidden = true;
  g.innerHTML = '<div class="gate-brand">' +
      '<div class="logo">' + logoSlot('lg') + '<span class="logo-txt"><b>' + esc(DB().settings.shop) + '</b><span>الخطيب ستور · ديور · بيانكو</span></span></div>' +
      '<div class="gate-hero"><h1>كل بيعة متسجلة.<br>وكل فرع تحت عينك.</h1>' +
        '<p>بيع بالباركود، فاتورة تطبع على ورق ٨٠ مم في ثانية، ومخزون بيقل لوحده — بيشتغل أوفلاين ويزامن أول ما النت يرجع.</p></div>' +
      '<div class="gate-facts"><div><b>' + DB().branches.filter((b) => b.type !== 'warehouse').length + '</b><span>فروع</span></div><div><b>' + DB().products.length + '</b><span>صنف في الكتالوج</span></div><div><b>100%</b><span>أوفلاين</span></div></div>' +
    '</div>' +
    '<div class="gate-panel"><div class="gate-card">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:22px">' +
        '<span class="chip gold">' + icon('spark') + 'ديمو</span><span class="dim" style="font-size:12.5px">اختار الفرع عشان تبدأ</span></div>' +
      '<h2 style="font-size:20px;margin-bottom:4px">أهلاً بيك</h2><p class="muted" style="margin:0 0 4px;font-size:13px">اختار الفرع اللي هتشتغل عليه</p>' +
      '<div class="branch-list">' + DB().branches.map((b) => {
        const isWh = b.type === 'warehouse';
        const st = isWh ? null : stats(salesOn(new Date(), b.id));
        return '<button class="branch-pick" data-act="pick-branch" data-id="' + b.id + '">' +
          '<span class="b-ico">' + icon(isWh ? 'box' : 'bag') + '</span><span><b>' + esc(b.name) + '</b><small>' + (isWh ? 'المخزن المركزي — تكويد وتوزيع وطباعة' : st.n + ' فاتورة النهاردة · ' + egp(st.total)) + '</small></span>' +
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
  UI.uid = null; UI.loginUid = null; UI.pin = '';
  try { sessionStorage.setItem(SKEY, JSON.stringify(UI.session)); } catch (e) {}
  renderLogin();
}

/* ---------- shell ---------- */
const NAV = [
  ['pos', 'البيع', 'cart', 'pos'],
  ['sales', 'المبيعات', 'receipt', 'sales'],
  ['returns', 'المرتجعات', 'refresh', 'returns'],
  ['transfers', 'التحويلات', 'refresh', 'transfers'],
  ['stock', 'المخزون', 'box', 'stock'],
  ['code', 'التكويد', 'scan', 'code'],
  ['suppliers', 'الموردين', 'bag', 'suppliers'],
  ['customers', 'العملاء', 'users', 'customers'],
  ['receivables', 'المستحقات', 'cash', 'customers'],
  ['alerts', 'التنبيهات', 'alert', 'alerts'],
  ['reports', 'التقارير', 'chart', 'reports'],
  ['whrep', 'تقارير المخزن', 'box', 'reports'],
  ['staff', 'المستخدمين', 'users', 'staff'],
  ['activity', 'سجل النشاط', 'clock', 'activity'],
  ['settings', 'الإعدادات', 'gear', 'settings'],
];
const isWarehouse = () => { const b = (DB().branches || []).find((x) => x.id === UI.branch); return !!(b && b.type === 'warehouse'); };
/* سياق المخزن: تكويد وموردين وطباعة وتوزيع — سياق الفرع: بيع ومرتجعات ومخزون وخزنة */
const WH_VIEWS = ['code', 'suppliers', 'transfers', 'stock', 'reports', 'whrep', 'alerts', 'receivables', 'settings', 'staff', 'activity'];
const SHOP_VIEWS = ['pos', 'sales', 'returns', 'transfers', 'stock', 'customers', 'receivables', 'alerts', 'reports', 'settings', 'staff', 'activity'];
const BUILD = '17';
const ROLE_VIEWS = {
  owner: null,                                   /* المالك: كل حاجة في أي مكان */
  supervisor: ['code', 'suppliers', 'transfers', 'stock', 'reports', 'whrep', 'alerts'],
  manager: SHOP_VIEWS,
  cashier: ['pos', 'sales', 'stock', 'customers'],
};
function navItems() {
  const roleAllow = ROLE_VIEWS[myRole()];
  const locAllow = isWarehouse() ? WH_VIEWS : SHOP_VIEWS;
  return NAV.filter((n) => (!roleAllow || roleAllow.indexOf(n[0]) > -1) && locAllow.indexOf(n[0]) > -1 && (!n[3] || can(n[3])));
}
const MOBILE_NAV = ['pos', 'stock', 'customers', 'reports'];
function moreSheet() {
  const rest = navItems().filter((n) => MOBILE_NAV.indexOf(n[0]) === -1);
  openModal('<div class="modal-head"><h3>المزيد</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="more-grid">' +
      rest.map(([v, l, ic]) => '<button type="button" class="more-item' + (UI.view === v ? ' on' : '') + '" onclick="goView(\'' + v + '\')">' +
        '<span class="mi-ico">' + icon(ic) + '</span><span>' + l + '</span></button>').join('') +
    '</div><div class="dim" style="font-size:11px;margin-top:10px;text-align:center">نسخة ' + BUILD + '</div></div>', 'narrow');
}
function viewTitle() {
  const n = NAV.find((x) => x[0] === UI.view);
  if (n) return n[1];
  if (UI.view === 'receive') return (UI.po && UI.po.mode === 'quick') ? 'استلام سريع' : 'فاتورة شراء';
  if (UI.view === 'photoin') return 'استلام بالصور';
  return 'الخطيب';
}

function enterShell() {
  $('#gate').hidden = true;
  $('#shell').hidden = false;
  renderShell();
  render();
  setTimeout(() => { const b = $('#barcode'); if (b && UI.view === 'pos') b.focus(); }, 200);
}

function renderShell() {
  document.body.classList.remove('gate-open');
  $('#rail').innerHTML = logoSlot('sm') +
    navItems().map(([v, l, ic]) => '<button class="rail-btn' + (UI.view === v ? ' on' : '') + '"' + (MOBILE_NAV.indexOf(v) > -1 ? ' data-m="1"' : '') + ' data-act="nav" data-view="' + v + '">' + icon(ic) + '<span>' + l + '</span></button>').join('') +
    '<button class="rail-btn more-btn" data-act="more-sheet">' + icon('gear') + '<span>المزيد</span></button>' +
    '<span class="rail-sp"></span>' +
    '<button class="rail-btn" data-act="theme">' + icon(UI.theme === 'dark' ? 'sun' : 'moon') + '<span>' + (UI.theme === 'dark' ? 'فاتح' : 'داكن') + '</span></button>';
  const today = todayStats();
  $('#topbar').innerHTML =
    '<div><div class="tb-title">' + esc(viewTitle()) + '</div>' +
      '<div class="tb-sub"><span class="ctx-chip">' + (isWarehouse() ? 'سياق المخزن — تكويد وموردين وطباعة' : 'سياق فرع — بيع ومخزون') + '</span> ' + esc(branchName(UI.branch)) + ' · النهاردة (كل الفروع) ' + today.n + ' فاتورة · ' + egp(today.total) + '</div></div>' +
    '<span class="tb-sp"></span>' +
    '<span class="tb-clock" id="clock"><b id="clockT2"></b><span id="clockD2"></span></span>' +
    '<span class="chip" id="offlineChip">' + icon('wifi') + (navigator.onLine ? 'متصل' : 'أوفلاين') + '</span>' +
    '<button class="btn sm theme-btn" data-act="theme" title="تبديل الوضع الفاتح/الداكن">' +
      icon(UI.theme === 'dark' ? 'sun' : 'moon') + '<span>' + (UI.theme === 'dark' ? 'فاتح' : 'داكن') + '</span></button>' +

    '<button class="btn sm bell" data-act="nav" data-view="alerts" title="التنبيهات">' + icon('alert') +
      (can('alerts') && alertsCount() ? '<span class="badge">' + alertsCount() + '</span>' : '') + '</button>' +
    '<button class="btn sm" data-act="change-branch">' + icon('bag') + esc(branchName(UI.branch)) + '</button>' +
    '<button class="btn sm user-chip" data-act="logout" title="تبديل المستخدم">' +
      '<span class="u-av xs">' + esc(initial(myName())) + '</span>' + esc(myName().split(' ')[0]) +
      '<span class="role-tag">' + roleLabel(myRole()) + '</span></button>';
}

function renderView() {
  if (!UI.session) { renderGate(); return; }
  if (!UI.uid) { renderLogin(); return; }
  if (!window.__hashDone) { window.__hashDone = true; applyHashView(); }
  const allowed = navItems().map((n) => n[0]).concat(['receive', 'photoin']);
  if (allowed.indexOf(UI.view) === -1 || (UI.view !== 'receive' && UI.view !== 'photoin' && !can(UI.view))) UI.view = isWarehouse() ? 'code' : 'pos';
  renderShell();
  const v = UI.view;
  const view = $('#view');
  if (v === 'pos') view.innerHTML = renderPos();
  else if (v === 'sales') view.innerHTML = renderSales();
  else if (v === 'returns') view.innerHTML = renderReturns();
  else if (v === 'transfers') view.innerHTML = renderTransfers();
  else if (v === 'stock') view.innerHTML = renderStock();
  else if (v === 'code') view.innerHTML = renderCode();
  else if (v === 'suppliers') view.innerHTML = renderSuppliers();
  else if (v === 'customers') view.innerHTML = renderCustomers();
  else if (v === 'receivables') view.innerHTML = renderReceivables();
  else if (v === 'photoin') view.innerHTML = renderPhotoIn();
  else if (v === 'alerts') view.innerHTML = renderAlerts();
  else if (v === 'activity') view.innerHTML = renderActivity();
  else if (v === 'receive') view.innerHTML = renderReceive();
  else if (v === 'reports') view.innerHTML = renderReports();
  else if (v === 'whrep') view.innerHTML = renderWhReports();
  else if (v === 'staff') view.innerHTML = renderStaff();
  else view.innerHTML = renderSettings();
  labelizeTables();
  if (v === 'receive') { const ps = $('#po-scan'); if (ps) ps.focus(); }
  const b = $('#barcode'); if (b) b.focus();

  if (typeof sizeChipSync === 'function' && $('#f-size-chips')) sizeChipSync();
  /* كل قسم بيفتح من أول الصفحة — والرجوع لشاشة بيرجّع لأولها */
  if (window.__lastView !== v) {
    window.__lastView = v;
    try { window.scrollTo(0, 0); } catch (er) {}
    const sc = document.scrollingElement || document.documentElement;
    if (sc) sc.scrollTop = 0;
    ['#view', '.main', '#app', '.shell'].forEach((sel) => { const el = document.querySelector(sel); if (el) el.scrollTop = 0; });
    setTimeout(() => { try { window.scrollTo(0, 0); } catch (er) {} }, 0);
  }}

/* ---------- التنقّل: مسار واحد لكل الشاشات، ومش بيسيب الشاشة فاضية لو حصل خطأ ---------- */
function goView(v) {
  if (!v) return;
  UI.view = v;
  UI.cartOpen = false;
  const mr = $('#modalRoot');
  if (mr && mr.classList.contains('on')) closeModal();
  try { history.replaceState(null, '', '#' + v); } catch (er) {}
  render();
}
function applyHashView() {
  const h = String(location.hash || '').replace(/^#\/?/, '').trim();
  if (!h) return false;
  const ok = navItems().some((n) => n[0] === h);
  if (!ok) return false;
  UI.view = h;
  return true;
}
function render() {
  try { renderView(); }
  catch (er) {
    const msg = String((er && er.message) || er);
    try { renderShell(); } catch (e2) {}
    const view = $('#view');
    if (view) {
      view.innerHTML = '<div class="page-head"><div><h1>الشاشة مش راضية تفتح</h1>' +
        '<p>حصل خطأ في «' + esc(viewTitle()) + '» — الرسالة تحت، ابعتها لي وأنا بظبطها</p></div></div>' +
        '<div class="panel"><div class="panel-body"><div style="font-size:13px;line-height:1.9">' +
        '<b>الشاشة:</b> ' + esc(viewTitle()) + ' · <b>نسخة:</b> ' + BUILD + '<br><b>الخطأ:</b> <span style="direction:ltr;display:inline-block">' + esc(msg) + '</span></div>' +
        '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">' +
        '<button class="btn gold" onclick="location.reload()">تحديث التطبيق</button>' +
        '<button class="btn" onclick="goView(\'' + (isWarehouse() ? 'stock' : 'pos') + '\')">رجوع</button></div></div></div>';
    }
    try { toast('خطأ في «' + viewTitle() + '»: ' + msg, 'warn'); } catch (e3) {}
    if (window.console && console.error) console.error('render error', er);
  }
}
window.addEventListener('hashchange', () => {
  if (applyHashView()) { if ($('#modalRoot').classList.contains('on')) closeModal(); render(); }
});


/* موبايل: كل جدول يتحوّل كروت والعناوين تتنقل جوه الكارت */
function labelizeTables() {
  if (!window.matchMedia('(max-width:900px)').matches) return;
  document.querySelectorAll('.table-wrap table').forEach((tbl) => {
    const heads = Array.from(tbl.querySelectorAll('thead th')).map((th) => th.textContent.trim());
    if (!heads.length) return;
    tbl.querySelectorAll('tbody tr').forEach((tr) => {
      Array.from(tr.children).forEach((td, i) => {
        if (td.tagName !== 'TD') return;
        if (td.hasAttribute('colspan')) return;
        const lbl = heads[i] || '';
        if (lbl && !td.getAttribute('data-label')) td.setAttribute('data-label', lbl);
      });
    });
  });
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
const BRANCH_THEME = { b1: 'dark', b2: 'dark', b3: 'dark' };
const THEME_KEY = 'khatib_theme_v1';
function savedTheme() {
  try { const t = localStorage.getItem(THEME_KEY); if (t === 'light' || t === 'dark') return t; } catch (e) {}
  return 'dark';
}
function applyTheme(t) {
  UI.theme = (t === 'light') ? 'light' : 'dark';
  document.documentElement.dataset.theme = UI.theme;
  try { localStorage.setItem(THEME_KEY, UI.theme); } catch (e) {}
  const d = DB(); if (d && d.settings) d.settings.theme = UI.theme;
  if (typeof Store !== 'undefined' && Store.save) { try { Store.save(); } catch (e) {} }
  if (typeof renderShell === 'function' && UI.uid) { try { renderShell(); } catch (e) {} }
}
function applyBranchAccent(id) {
  const el = document.documentElement;
  if (id) el.dataset.branch = id; else delete el.dataset.branch;
}
/* كل الفروع بتفتح دارك — واللايت اختيار المستخدم وبيتفضل محفوظ */
function branchTheme(id) {
  applyTheme(savedTheme());
}

/* ---------- delegated input / change ---------- */
document.addEventListener('input', (e) => {
  const t = e.target, id = t.id;
  if (id === 'act-q') { UI.actQ = t.value; clearTimeout(window.__actT); window.__actT = setTimeout(() => render(), 320); return; }
  if (t.dataset && t.dataset.num === '1') cleanNumField(t);
  if (t.dataset && t.dataset.lookup) { code3Refresh(); }
  if (t.dataset && t.dataset.act === 'lh-set') {
    const b = DB().branches.find((x) => x.id === t.dataset.id); if (!b) return;
    b.labelHeader = String(t.value || '').trim() || b.name;
    Store.save(); toast('رأس الملصق لفرع ' + b.name + ': ' + b.labelHeader);
    return;
  }
  if (t.dataset && t.dataset.act === 'paper-custom') {
    const b = DB().branches.find((x) => x.id === t.dataset.id); if (!b) return;
    const v = Number(String(t.value).replace(/[^0-9.]/g, ''));
    if (v >= 40 && v <= 120) { b.paper = v; Store.save(); toast('عرض الورق ' + v + ' مم'); }
    return;
  }
  if (id === 'ret-inv') { retFilter(t.value); return; }
  if (id === 'retQ') { UI.retQ = t.value; render(); refocus('#retQ'); return; }
  if (id === 'supQ') { UI.supQ = t.value; render(); refocus('#supQ'); return; }
  if (id === 'po-scan') { poLiveSearch(t.value); return; }
  if (id === 'pc-q') { pcFilter(t.value); return; }
  if (id === 'custQ') { UI.custQ = t.value; render(); refocus('#custQ'); return; }
  if (id && id.indexOf('pin-') === 0 && /-(n|s|q|c|p)-\d+$/.test(id)) { pinSync(id.split('-')[2]); return; }
  if (id && id.indexOf('po-q-') === 0) { poSetQty(id.slice(5), t.value); refocus('#' + id); return; }
  if (id && id.indexOf('po-c-') === 0) { poSetCost(id.slice(5), t.value); refocus('#' + id); return; }
  if (t.dataset && t.dataset.p3) {
    const k = t.dataset.p3;
    const now = Date.now();
    const dt = now - (window.__p3last || 0);
    window.__p3last = now;
    const burst = dt < 45;                       /* السكنر بيكتب بسرعة جدًا */
    let v = String(t.value || '');
    if (/[^0-9]/.test(v) || (k === 'type' && /^[0-9]{5,}$/.test(v))) { if (p3Distribute(v)) return; }
    p3Names(); p3Hint();
    if (v.trim()) p3AutoAdvance(k, v.trim());   /* المؤقت بيتأكد إن القيمة ما اتغيّرتش، فنبضة السكنر مش بتقدّم الخانة */
    return;
  }
  if (id === 'barcode') { const h = $('#scanHint'); if (h) h.innerHTML = scanHintHTML(t.value); }
  if (id === 'search') {
    UI.q = t.value;
    if (typeof posRefreshCatalog === 'function') posRefreshCatalog();
    else { const g = $('#products'); if (g) { const list = filteredProducts(); g.innerHTML = list.map(productCard).join(''); } }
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
  if (t && t.dataset && t.dataset.lookup) { code3Refresh(); return; }
  if (t && t.dataset && t.dataset.act === 'paper-set') {
    const b = DB().branches.find((x) => x.id === t.dataset.id); if (!b) return;
    if (t.value === 'custom') { toast('اكتب العرض بالمليمتر في الخانة اللي جنبه'); return; }
    b.paper = Number(t.value); Store.save(); toast('ورق الريسيت لفرع ' + b.name + ' بقى ' + b.paper + ' مم'); return;
  }
  if (t.id === 'act-branch') { UI.actBranch = t.value; render(); return; }
  if (t.id === 'act-kind') { UI.actKind = t.value; render(); return; }
  if (t.id === 'old-label-file') { handleOldLabel(t.files); t.value = ''; return; }
  if (t.id === 'pin-files') { const fs = t.files; t.value = ''; if (fs && fs.length && UI.photoIn) pinAddFiles(fs); return; }
  if (t.id === 'pin-sup') { if (UI.photoIn) UI.photoIn.supplierId = t.value; return; }
  if (t.id === 'po-sup') { if (UI.po) UI.po.supplierId = t.value; return; }
  if (t.id === 'po-photo-input') {
    const f = t.files && t.files[0]; t.value = '';
    if (!f || !UI.po) return;
    makeThumb(f, 1100, 0.72).then((url) => {
      UI.po.photos.push(url);
      render();
      toast('الصورة اترفقت بالفاتورة (' + Math.round(url.length * 0.75 / 1024) + ' كيلوبايت)');
    }).catch(() => toast('الصورة مش مقروءة', 'bad'));
    return;
  }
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

/* ---------- إدخال الكود بالكيبورد لو السكانر وقع: نوع · مورد · موديل ---------- */
function lookupNameNo(kind, no) {
  const rows = kind === 'types' ? (DB().types || []) : (kind === 'suppliers' ? (DB().suppliers || []) : (DB().models || []));
  const hit = rows.find((r) => String(r.no) === String(no));
  return hit ? hit.name : '';
}
function matchCodeGroups(g) {
  const [a, b, c] = g;
  const find = (m, s2, t) => DB().products.find((p) => p.bc && String(p.bc.g1) === String(m) && String(p.bc.g2) === String(s2) && String(p.bc.g3) === String(t));
  const firstIsType = (DB().types || []).some((t) => String(t.no) === String(a));
  const typeFirst = () => find(c, b, a);      /* a=نوع · b=مورد · c=موديل */
  const modelFirst = () => find(a, b, c);     /* a=موديل · b=مورد · c=نوع */
  const hit = firstIsType ? (typeFirst() || modelFirst()) : (modelFirst() || typeFirst());
  if (hit) return hit;
  /* أرقام اتربطت بصنف من شاشة الربط (كود قديم مش موجود في الكتالوج) */
  const link = (DB().codeLinks || []).find((l) => String(l.t) === String(firstIsType ? a : c) && String(l.sup) === String(b) && String(l.m) === String(firstIsType ? c : a));
  if (link) { const p = DB().products.find((x) => x.id === link.pid); if (p) return p; }
  return null;
}
function resolveTypedCode(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const parts = s.split(/[^0-9]+/).filter(Boolean);
  if (parts.length === 3) return matchCodeGroups(parts);
  if (!/^[0-9]+$/.test(s)) return null;
  for (let i = 1; i < s.length - 1; i++) {
    for (let j = i + 1; j < s.length; j++) {
      const p = matchCodeGroups([s.slice(0, i), s.slice(i, j), s.slice(j)]);
      if (p) return p;
    }
  }
  return null;
}
function scanHintHTML(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const p = resolveTypedCode(s);
  if (!p) {
    const parts = s.split(/[^0-9]+/).filter(Boolean);
    if (!parts.length) return '';
    const names = parts.map((n, i) => {
      const kinds = i === 0 ? ['types', 'models'] : (i === 1 ? ['suppliers'] : ['models', 'types']);
      const nm = kinds.map((k) => lookupNameNo(k, n)).filter(Boolean)[0];
      return n + (nm ? ' · ' + nm : ' · مش معروف');
    });
    return '<span class="bad">' + esc(names.join('  ←  ')) + '</span>';
  }
  const nm = (k, no) => lookupNameNo(k, no) || no;
  return '<span class="ok">' + esc(nm('types', p.bc.g3) + ' · ' + nm('suppliers', p.bc.g2) + ' · ' + nm('models', p.bc.g1)) + '</span>' +
    '<span class="dim"> — ' + esc(p.name) + ' (' + esc(itemCode(p)) + ')</span>';
}

/* ---------- إدخال الكود بالكيبورد على شاشة البيع: النوع ← المورد ← الموديل ---------- */
function p3Field(k, label, ph) {
  return '<div class="code3-f"><span class="code3-lb">' + label + '</span>' +
    '<input class="code3-in" ' + (k === 'type' ? 'id="barcode" ' : 'id="f-p-' + k + '" ') +
    'data-p3="' + k + '" inputmode="numeric" autocomplete="off" placeholder="' + (ph || '') + '">' +
    '<span class="code3-nm" id="nm-p-' + k + '">—</span></div>';
}
function p3Els() { return { type: $('#barcode'), sup: $('#f-p-sup'), model: $('#f-p-model') }; }
function p3Read() { const f = p3Els(); return { type: (f.type || {}).value || '', sup: (f.sup || {}).value || '', model: (f.model || {}).value || '' }; }
function p3Set(k, v) { const f = p3Els(); if (f[k]) f[k].value = v; }
function p3Focus(k) { const f = p3Els(); const el = f[k]; if (el) { el.focus(); if (el.select) el.select(); } }
function p3Product() {
  const v = p3Read();
  if (!(v.type && v.sup && v.model)) return null;
  const direct = DB().products.find((p) => p.bc && String(p.bc.g1) === String(v.model) && String(p.bc.g2) === String(v.sup) && String(p.bc.g3) === String(v.type));
  if (direct) return direct;
  /* أرقام اتربطت بصنف من شاشة الربط */
  const link = (DB().codeLinks || []).find((l) => String(l.t) === String(v.type) && String(l.sup) === String(v.sup) && String(l.m) === String(v.model));
  return link ? (DB().products.find((x) => x.id === link.pid) || null) : null;
}
/* اسم كل رقم جنبه، وبيتحدّث مع كل خانة */
function p3Names() {
  const v = p3Read();
  [['type', 'types'], ['sup', 'suppliers'], ['model', 'models']].forEach(([k, kind]) => {
    const el = $('#nm-p-' + k); if (!el) return;
    const val = String(v[k] || '').trim();
    const nm = val ? lookupNameNo(kind, val) : '';
    el.textContent = !val ? '—' : (nm || 'رقم مش موجود في الجدول');
    el.classList.toggle('on', !!nm);
    el.classList.toggle('bad', !!val && !nm);
  });
}
function p3Hint() {
  const h = $('#scanHint'); if (!h) return;
  const v = p3Read();
  if (!v.type && !v.sup && !v.model) { h.innerHTML = ''; if (typeof posRefreshCatalog === 'function') posRefreshCatalog(); return; }
  const p = p3Product();
  if (p) {
    /* كارت الصنف بصورته + الكتالوج تحت بيتضيّق على المطابق */
    h.innerHTML = (typeof p3MatchCardHTML === 'function') ? p3MatchCardHTML(p)
      : ('<span class="ok">' + esc(p.name) + '</span><span class="dim"> — ' + esc(itemCode(p)) + ' · ' + money(p.price) + ' ج.م</span>');
    if (typeof posRefreshCatalog === 'function') posRefreshCatalog();
    return;
  }
  /* لسه مكمّلش التلات أرقام بس فيه صنف واحد مطابق → نعرضه بكارت وصورته برضه */
  const cand = (typeof p3MatchedProducts === 'function') ? p3MatchedProducts() : [];
  if (cand.length === 1 && typeof p3MatchCardHTML === 'function') {
    h.innerHTML = p3MatchCardHTML(cand[0], true);
    if (typeof posRefreshCatalog === 'function') posRefreshCatalog();
    return;
  }
  if (v.type && v.sup && v.model) {
    h.innerHTML = '<span class="bad">الأرقام ' + esc(v.type + '/' + v.sup + '/' + v.model) + ' مش مربوطة بصنف</span>' +
      '<button class="btn sm gold" style="margin-inline-start:10px" data-act="p3-link">' + icon('scan') + 'اختار الصنف واربطه</button>' +
      '<span class="dim"> — أو صحّح الرقم الغلط والأرقام باقية زي ما هي</span>';
  } else { h.innerHTML = ''; }
  if (typeof posRefreshCatalog === 'function') posRefreshCatalog();
}
function clearScan() {
  ['type', 'sup', 'model'].forEach((k) => p3Set(k, ''));
  const h = $('#scanHint'); if (h) h.innerHTML = '';
  p3Names();
  if (typeof posRefreshCatalog === 'function') posRefreshCatalog();
  p3Focus('type');
}
/* كود كامل بالسلاش أو بمسافات (700/201/3) أو رقم طويل من غير فواصل → يتوزّع على التلات خانات */
function p3Distribute(raw) {
  const s2 = String(raw || '').trim();
  const parts = s2.split(/[^0-9]+/).filter(Boolean);
  let g = null;
  if (parts.length === 3) g = parts;
  else if (/^[0-9]{5,}$/.test(s2)) {
    for (let i = 1; i < s2.length - 1 && !g; i++) {
      for (let j = i + 1; j < s2.length; j++) {
        const cand = [s2.slice(0, i), s2.slice(i, j), s2.slice(j)];
        if (matchCodeGroups(cand)) { g = cand; break; }
      }
    }
  }
  if (!g) return false;
  const firstIsType = (DB().types || []).some((t) => String(t.no) === String(g[0]));
  p3Set('type', firstIsType ? g[0] : g[2]);
  p3Set('sup', g[1]);
  p3Set('model', firstIsType ? g[2] : g[0]);
  p3Names(); p3Hint();
  return true;
}
/* Enter على الموديل: يحط الصنف في الفاتورة ويسأل على المقاس */
function p3Commit() {
  const v = p3Read();
  if (!v.type || !v.sup || !v.model) {
    toast('كمّل التلات أرقام: النوع ثم المورد ثم الموديل', 'warn');
    p3Focus(!v.type ? 'type' : (!v.sup ? 'sup' : 'model'));
    return;
  }
  const p = p3Product();
  if (!p) {
    p3Hint();
    toast('الأرقام ' + v.type + '/' + v.sup + '/' + v.model + ' مش مربوطة — اختار الصنف', 'warn');
    if (typeof linkBarcodeModal === 'function') linkBarcodeModal('', { t: v.type, sup: v.sup, m: v.model });
    return;
  }
  clearScan();
  pickSizeFor(p);
}
/* التقدّم التلقائي: بس لما الرقم يبقى مطابق بالظبط لحاجة موجودة، ومش وسط نبضة سكنر */
function p3AutoAdvance(k, val) {
  clearTimeout(window.__p3t);
  window.__p3t = setTimeout(() => {
    const f = p3Els();
    if (!f[k] || f[k].value.trim() !== val) return;
    if (k === 'type' && (DB().types || []).some((t) => String(t.no) === val)) p3Focus('sup');
    else if (k === 'sup' && (DB().suppliers || []).some((x) => String(x.no) === val)) p3Focus('model');
  }, 140);
}

/* الكاشير بيمسح كود الصنف وبعدها بيختار المقاس */
function pickSizeFor(p) {
  if (!p) return;
  const availOf = (s) => stockOf(s, UI.branch);
  if (p.sizes.length === 1) {
    if (availOf(p.sizes[0]) <= 0) { toast(p.name + ' — المقاس ' + p.sizes[0].size + ' خلص في ' + branchName(UI.branch), 'warn'); return; }
    cartAdd(p.id, p.sizes[0].size, 1); toast(p.name + ' · ' + p.sizes[0].size); return;
  }
  openModal('<div class="modal-head"><h3>' + esc(p.name) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="dim" style="font-size:12px;margin-bottom:10px;direction:ltr;text-align:right">' + esc(itemCode(p) || '') + ' — اختار المقاس</div>' +
    '<div class="size-grid">' + sortSizes(p.sizes).map((s) => { const av = availOf(s); return '<button class="size-opt' + (av ? '' : ' off') + '" data-act="pick-size" data-id="' + p.id + '" data-size="' + esc(s.size) + '">' +
      '<b>' + esc(s.size) + '</b><small>' + (av === 0 ? 'خلص' : av + ' متاح') + '</small></button>'; }).join('') + '</div></div>', 'narrow');
}

/* ---------- طباعة التقارير على A4 ---------- */
function a4Doc(title, meta, body) {
  let st = document.getElementById('pageSize');
  if (!st) { st = document.createElement('style'); st.id = 'pageSize'; document.head.appendChild(st); }
  st.textContent = '@page{size:A4;margin:12mm 10mm}';
  const pa = $('#printArea');
  pa.className = 'print-area a4';
  pa.innerHTML = '<div class="a4-doc">' +
    '<div class="a4-head"><div class="a4-h1">' + esc(DB().settings.shop) + '</div>' +
      '<div class="a4-h2">' + esc(title) + '</div>' +
      '<div class="a4-meta">' + meta.map((m) => '<span>' + esc(m) + '</span>').join('') + '</div></div>' +
    body +
    '<div class="a4-foot">' + esc(DB().settings.shop) + ' · ' + esc(DB().settings.phone || '') + ' — طُبع من نظام محلات الخطيب</div>' +
    '</div>';
  setTimeout(() => window.print(), 170);
}
function a4Table(cols, rows, totals) {
  return '<table class="a4-tbl"><thead><tr>' + cols.map((c) => '<th class="' + (c.num ? 'num' : '') + '">' + esc(c.h) + '</th>').join('') + '</tr></thead><tbody>' +
    (rows.length ? rows.map((r) => '<tr>' + r.map((v, i) => '<td class="' + (cols[i] && cols[i].num ? 'num' : '') + '">' + v + '</td>').join('') + '</tr>').join('')
      : '<tr><td colspan="' + cols.length + '">مفيش بيانات</td></tr>') +
    '</tbody>' + (totals ? '<tfoot><tr>' + totals.map((v, i) => '<td class="' + (cols[i] && cols[i].num ? 'num' : '') + '">' + v + '</td>').join('') + '</tr></tfoot>' : '') + '</table>';
}
function a4Print(which) {
  const now = new Date();
  const stamp = 'وقت الطباعة: ' + fmtDT(now);
  if (which === 'sales') {
    const f = UI.invFilter;
    let list = DB().sales.slice().sort((a, b) => b.ts - a.ts);
    if (f.branch !== 'all') list = list.filter((x) => x.branch === f.branch);
    if (f.pay !== 'all') list = list.filter((x) => x.pay === f.pay);
    const t = stats(list);
    a4Doc('تقرير المبيعات', ['الفرع: ' + (f.branch === 'all' ? 'كل الفروع' : branchName(f.branch)), 'الفواتير: ' + list.length, 'الإجمالي: ' + money(t.total) + ' ج.م', stamp],
      a4Table([{ h: 'رقم الفاتورة' }, { h: 'التاريخ والوقت' }, { h: 'الفرع' }, { h: 'الأصناف' }, { h: 'القطع', num: 1 }, { h: 'طريقة الدفع' }, { h: 'المبلغ', num: 1 }],
        list.map((x) => [esc(x.no), fmtDT(new Date(x.ts)), esc(branchName(x.branch)),
          esc(x.items.map((i) => i.name + ' (' + i.size + ')').join(' · ')), String(sum(x.items, (i) => i.qty)),
          ({ cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي' }[x.pay] || '—'), money(x.total)]),
        ['الإجمالي', '', '', '', String(t.qty), '', money(t.total)]));
    return;
  }
  if (which === 'stock') {
    const ps = DB().products;
    const rows = ps.map((p) => [esc(p.name), esc(p.cat), esc(p.color || ''), String(sum(p.sizes, (s) => s.qty)), money(p.price), money(p.price * sum(p.sizes, (s) => s.qty))]);
    a4Doc('تقرير المخزون', ['الفرع: ' + branchName(UI.branch), 'الأصناف: ' + ps.length, stamp],
      a4Table([{ h: 'الصنف' }, { h: 'الفئة' }, { h: 'اللون' }, { h: 'القطع', num: 1 }, { h: 'السعر', num: 1 }, { h: 'قيمة المخزون', num: 1 }], rows,
        ['الإجمالي', '', '', String(sum(ps, (p) => sum(p.sizes, (s) => s.qty))), '', money(sum(ps, (p) => p.price * sum(p.sizes, (s) => s.qty)))]));
    return;
  }
  if (which === 'transfers') {
    const list = transfersList();
    a4Doc('تقرير التحويلات', ['عدد التحويلات: ' + list.length, 'القطع: ' + money(sum(list.filter((x) => x.status !== 'cancelled'), transferPieces)), stamp],
      a4Table([{ h: 'التحويل' }, { h: 'التاريخ' }, { h: 'من' }, { h: 'إلى' }, { h: 'القطع', num: 1 }, { h: 'الحالة' }],
        list.map((x) => [esc(x.no), fmtDT(new Date(x.ts)), esc(locName(x.from)), esc(locName(x.to)), String(transferPieces(x)), x.status === 'cancelled' ? 'ملغي' : (x.status === 'received' ? 'اتسلم' : 'في الطريق')])));
    return;
  }
  if (which === 'returns') {
    const rs = DB().returns.slice().sort((a, b) => b.ts - a.ts);
    a4Doc('تقرير المرتجعات', ['عدد المرتجعات: ' + rs.length, 'الإجمالي: ' + money(sum(rs, (r) => r.total)) + ' ج.م', stamp],
      a4Table([{ h: 'المرتجع' }, { h: 'الفاتورة' }, { h: 'التاريخ' }, { h: 'السبب' }, { h: 'الإجمالي', num: 1 }],
        rs.map((r) => [esc(r.no), esc(r.invNo || ''), fmtDT(new Date(r.ts)), esc(r.reason || ''), money(r.total)])));
    return;
  }
  if (which === 'customers') {
    const cs = DB().customers || [];
    a4Doc('تقرير العملاء', ['عدد العملاء: ' + cs.length, stamp],
      a4Table([{ h: 'العميل' }, { h: 'التليفون' }, { h: 'الفواتير', num: 1 }, { h: 'إجمالي الشراء', num: 1 }],
        cs.map((c) => [esc(c.name), esc(c.phone || ''), String((c.invoices || []).length), money(c.total || 0)])));
    return;
  }
  if (which === 'suppliers') {
    const ss = DB().suppliers || [];
    const pos = DB().purchases || [];
    a4Doc('تقرير الموردين', ['الموردين: ' + ss.length, 'فواتير الشراء: ' + pos.length, stamp],
      a4Table([{ h: 'رقم المورد', num: 1 }, { h: 'المورد' }, { h: 'التليفون' }, { h: 'فواتير', num: 1 }, { h: 'إجمالي المشتريات', num: 1 }],
        ss.map((sp) => { const mine = pos.filter((x) => x.supplierId === sp.id); return [esc(sp.no || ''), esc(sp.name), esc(sp.phone || ''), String(mine.length), money(sum(mine, (x) => x.total))]; })));
    return;
  }
  if (which === 'drawer') {
    const from = repStart();
    const rows = DB().branches.filter((b) => b.type !== 'warehouse').map((b) => { const d = drawerData(from, b.id); return [esc(b.name), String(d.n), money(d.cash), money(d.card), money(d.insta), (d.cashRet ? '-' + money(d.cashRet) : '0'), money(d.drawer)]; });
    const a = drawerData(from, 'all');
    a4Doc('درج النقدية — كل فرع لوحده', ['الفترة: ' + ((UI.repRange || 'today') === 'all' ? 'كل الفترات' : fmtDate(new Date(from)) + ' → النهاردة'), stamp],
      a4Table([{ h: 'الفرع' }, { h: 'فواتير', num: 1 }, { h: 'كاش', num: 1 }, { h: 'فيزا', num: 1 }, { h: 'إنستاباي', num: 1 }, { h: 'مرتجع كاش', num: 1 }, { h: 'المتوقع في الدرج', num: 1 }], rows,
        ['كل الفروع', String(a.n), money(a.cash), money(a.card), money(a.insta), (a.cashRet ? '-' + money(a.cashRet) : '0'), money(a.drawer)]) +
      '<div class="a4-sub">حركة النقدية</div>' +
      a4Table([{ h: 'البند' }, { h: 'القيمة', num: 1 }], [
        ['كاش المبيعات', money(a.cash)], ['مرتجع كاش', (a.cashRet ? '-' + money(a.cashRet) : '0')],
        ['المتوقع في الدرج', money(a.drawer)], ['فيزا', money(a.card)], ['إنستاباي', money(a.insta)], ['آجل', money(a.credit)],
        ['إجمالي المبيعات', money(a.total)], ['عدد المرتجعات', String(a.retN)], ['قيمة المرتجعات', money(a.retTotal)]]));
    return;
  }
  if (which === 'wh') {
    const from = repStart();
    const logs = (DB().log || []).filter((x) => x.ts >= from);
    const coded = logs.filter((x) => x.kind === 'code').sort((a, b) => b.ts - a.ts);
    const printed = logs.filter((x) => x.kind === 'print').sort((a, b) => b.ts - a.ts);
    const trns = (DB().transfers || []).filter((t) => t.from === 'wh' && t.ts >= from).sort((a, b) => b.ts - a.ts);
    const stockRows = DB().products.map((p) => ({ p: p, qty: sum(p.sizes, (s) => stockOf(s, 'wh')) })).filter((x) => x.qty > 0).sort((a, b) => b.qty - a.qty);
    const whQty = sum(stockRows, (x) => x.qty), whVal = sum(stockRows, (x) => x.qty * x.p.price);
    a4Doc('تقارير المخزن', ['الفترة: ' + ((UI.repRange || 'today') === 'all' ? 'كل الفترات' : fmtDate(new Date(from)) + ' → النهاردة'), stamp],
      '<div class="a4-sub">١ · اللي اتكوّد (' + coded.length + ' صنف)</div>' +
      a4Table([{ h: 'التاريخ' }, { h: 'الصنف' }, { h: 'الكود' }, { h: 'القطع', num: 1 }, { h: 'الموظف' }],
        coded.map((x) => [fmtDT(new Date(x.ts)), esc(x.name), esc(x.code || '—'), String(x.qty || 0), esc(x.by || '—')])) +
      '<div class="a4-sub">٢ · اللي اتطبع (' + sum(printed, (x) => x.qty || 0) + ' ملصق)</div>' +
      a4Table([{ h: 'التاريخ' }, { h: 'الصنف' }, { h: 'ملصقات', num: 1 }, { h: 'الموظف' }],
        printed.map((x) => [fmtDT(new Date(x.ts)), esc(x.name), String(x.qty || 0), esc(x.by || '—')])) +
      '<div class="a4-sub">٣ · اللي اتحوّل ومنه لفين</div>' +
      a4Table([{ h: 'التحويل' }, { h: 'التاريخ' }, { h: 'إلى' }, { h: 'القطع', num: 1 }, { h: 'الحالة' }],
        trns.map((t) => [esc(t.no), fmtDT(new Date(t.ts)), esc(locName(t.to)), String(transferPieces(t)), t.status === 'received' ? 'اتسلم' : (t.status === 'cancelled' ? 'ملغي' : 'في الطريق')])) +
      '<div class="a4-sub">٤ · الفاضل في المخزن</div>' +
      a4Table([{ h: 'الصنف' }, { h: 'الفئة' }, { h: 'قطعة', num: 1 }, { h: 'قيمة بيع', num: 1 }],
        stockRows.map((x) => [esc(x.p.name), esc(x.p.cat), String(x.qty), money(x.qty * x.p.price)]),
        ['الإجمالي', '', String(whQty), money(whVal)]));
    return;
  }
  if (which === 'alerts') {
    const low = DB().products.filter((p) => sum(p.sizes, (s) => s.qty) <= (p.low || 0));
    a4Doc('تقرير التنبيهات — نواقص المخزون', ['الفرع: ' + branchName(UI.branch), 'أصناف تحت الحد: ' + low.length, stamp],
      a4Table([{ h: 'الصنف' }, { h: 'الفئة' }, { h: 'المتاح', num: 1 }, { h: 'حد التنبيه', num: 1 }],
        low.map((p) => [esc(p.name), esc(p.cat), String(sum(p.sizes, (s) => s.qty)), String(p.low || 0)])));
    return;
  }
  /* التقرير العام (شاشة التقارير) */
  const all = DB().sales;
  const t = stats(all);
  const t2 = stats(salesOn(new Date(), null));
  const byBranch = DB().branches.filter((b) => b.type !== 'warehouse').map((b) => { const s2 = all.filter((x) => x.branch === b.id); const st2 = stats(s2); return [esc(b.name), String(s2.length), money(st2.total)]; });
  const top = (() => {
    const m = {};
    all.forEach((x) => x.items.forEach((i) => { m[i.name] = m[i.name] || { q: 0, v: 0 }; m[i.name].q += i.qty; m[i.name].v += i.qty * i.price; }));
    return Object.keys(m).map((k) => [k, m[k]]).sort((a, b) => b[1].v - a[1].v).slice(0, 12).map(([k, v]) => [esc(k), String(v.q), money(v.v)]);
  })();
  a4Doc('التقرير العام', ['كل الفروع', 'النهاردة: ' + t2.n + ' فاتورة · ' + money(t2.total) + ' ج.م', 'الإجمالي: ' + money(t.total) + ' ج.م', stamp],
    '<div class="a4-sub">المبيعات حسب الفرع</div>' + a4Table([{ h: 'الفرع' }, { h: 'عدد الفواتير', num: 1 }, { h: 'إجمالي المبيعات', num: 1 }], byBranch, ['الإجمالي', String(t.n), money(t.total)]) +
    '<div class="a4-sub">أكتر الأصناف مبيعاً</div>' + a4Table([{ h: 'الصنف' }, { h: 'القطع المباعة', num: 1 }, { h: 'قيمة المبيعات', num: 1 }], top));
}

/* الكود: تحديث اسم كل رقم + الكود النهائي وانت بتكتب */
function code3Refresh() {
  ['g3', 'g2', 'g1'].forEach((k) => {
    const f = $('#f-' + k); if (!f) return;
    const nm = $('#nm-' + k); if (!nm) return;
    const name = lookupName(f.dataset.kind, f.value);
    nm.textContent = f.value.trim() ? (name || 'رقم مش موجود في الجدول') : 'لسه مش معروف';
    nm.classList.toggle('on', !!name);
    nm.classList.toggle('bad', !!f.value.trim() && !name);
  });
  const g = ['g1', 'g2', 'g3'].map((k) => (($('#f-' + k) || {}).value || '').trim());
  const pv = $('#f-code-preview');
  if (pv) pv.textContent = g.every(Boolean) ? 'الكود: ' + g.join('/') : 'الكود: ' + g.map((x) => x || '؟').join('/');
}

/* ---------- barcode scanning ---------- */
function scanCode(code) {
  code = String(code || '').trim();
  if (!code) return;
  if (UI.view === 'receive' && UI.po) { poScanAdd(code); return; }
  /* ١) كود الصنف (موديل/مورد/نوع) — مفيش مقاس فيه، فالكاشير بيختار المقاس */
  const byItem = DB().products.find((x) => itemCode(x) === code);
  if (byItem) { clearScan(); pickSizeFor(byItem); return; }
  /* ٢) باركود المقاس نفسه — ده أولى من أي تقسيم تقريبي للأرقام */
  const pv = DB().products.find((x) => x.sizes.some((s) => s.barcode === code));
  if (pv) {
    const v = pv.sizes.find((s) => s.barcode === code);
    if (stockOf(v, UI.branch) <= 0) { toast(pv.name + ' — المقاس ' + v.size + ' خلص في ' + branchName(UI.branch), 'warn'); clearScan(); return; }
    cartAdd(pv.id, v.size, 1);
    toast(pv.name + ' · ' + v.size);
    return;
  }
  /* ٣) باركود قديم متربوط قبل كده بصنف */
  const alt = DB().products.find((x) => (x.alts || []).some((a) => String(a.barcode) === code));
  if (alt) {
    const a = (alt.alts || []).find((z) => String(z.barcode) === code);
    const v = alt.sizes.find((z) => z.size === (a && a.size));
    if (v) {
      if (stockOf(v, UI.branch) <= 0) { toast(alt.name + ' — المقاس ' + v.size + ' خلص في ' + branchName(UI.branch), 'warn'); clearScan(); return; }
      cartAdd(alt.id, v.size, 1); toast(alt.name + ' · ' + v.size); return;
    }
  }
  /* ٤) أرقام ملزوقة (3107716 أو 700/201/3) */
  const typed = resolveTypedCode(code);
  if (typed) { clearScan(); pickSizeFor(typed); return; }
  /* ٥) مش موجود؟ ما نقفلش الباب: نربطه بصنف دلوقتي */
  clearScan();
  if (typeof linkBarcodeModal === 'function') linkBarcodeModal(code);
  else toast('الكود ' + code + ' مش موجود', 'bad');
}

/* keyboard-wedge scanner: fast keystroke burst ending with Enter */
let sbuf = '', slast = 0, sfast = true;
document.addEventListener('keydown', (e) => {
  const now = Date.now();
  const gap = now - slast;
  if (gap > 180) { sbuf = ''; sfast = true; }
  if (gap > 55 && sbuf) sfast = false;
  slast = now;

  const p3 = e.target && e.target.dataset ? e.target.dataset.p3 : null;
  if (p3 && e.key === 'Enter') {
    e.preventDefault();
    const val = String(e.target.value || '').trim();
    if (p3 === 'type' && val.length >= 5) { scanCode(val); clearScan(); return; }  /* السكنر بيكتب الكود كله في أول خانة */
    const all = p3Read();
    if (all.type && all.sup && all.model) { p3Commit(); return; }
    if (p3 === 'model') { p3Commit(); return; }
    if (!val) return;
    p3Focus(p3 === 'type' ? 'sup' : 'model'); return;
  }
  if (p3 && e.key === 'Backspace' && !e.target.value && p3 !== 'type') {
    e.preventDefault(); p3Focus(p3 === 'sup' ? 'type' : 'sup'); return;
  }
  if (e.target && e.target.id === 'barcode' && e.key === 'Enter') {
    e.preventDefault(); scanCode(e.target.value); return;
  }
  if (e.target && e.target.id === 'mgr-pin' && e.key === 'Enter') { e.preventDefault(); mgrOk(); return; }
  if (e.target && e.target.id === 'po-scan' && e.key === 'Enter') {
    e.preventDefault();
    const v = e.target.value; e.target.value = '';
    if (v.trim()) poScanAdd(v);
    return;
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
    /* المستخدمين */
    case 'login-pick': loginPick(id); break;
    case 'pin': pinKey(t.dataset.k); break;
    case 'pin-back': pinBack(); break;
    case 'pin-ok': pinOk(); break;
    case 'login-back': UI.loginUid = null; UI.pin = ''; renderLogin(); break;
    case 'logout': logout(); break;
    case 'mgr-ok': mgrOk(); break;
    case 'ask-discount': askManager('الخصم محتاج موافقة مدير', () => { UI.discOk = true; renderCart(); toast('الخصم اتفعّل للفاتورة دي'); }); break;
    case 'new-user': userForm(null); break;
    case 'edit-user': userForm(id); break;
    case 'save-user': saveUser(id || null); break;
    case 'del-user': delUser(id); break;
    case 'toggle-user': toggleUser(id); break;
    /* المرتجعات */
    case 'ret-new': returnStart(); break;
    case 'ret-pick': retPick(id); break;
    case 'ret-qty': retQty(t.dataset.i, +t.dataset.d); break;
    case 'ret-do': retDo(); break;
    case 'view-ret': { const r = (DB().returns || []).find((x) => x.id === id); if (r) showReturn(r, false); break; }
    case 'print-ret': printReturn(id); break;
    /* الموردين */
    case 'new-supplier': supplierForm(null); break;
    case 'edit-supplier': supplierForm(id); break;
    case 'save-supplier': saveSupplier(id || null); break;
    case 'del-supplier': delSupplier(id); break;
    case 'sup-open': supplierDetail(id); break;
    case 'po-new': poStart(id, 'full'); break;
    case 'po-quick': poStart(null, 'quick'); break;
    case 'po-full': poStart(null, 'full'); break;
    case 'po-view': showPurchase(id); break;
    case 'ret-pdf': shareReturnPDF(id); break;
    case 'po-pdf': sharePurchasePDF(id); break;
    case 'trn-pdf': shareTransferPDF(id); break;
    case 'po-add': poAdd(id, +t.dataset.i); break;
    case 'po-rm': poRemove(t.dataset.i); break;
    case 'po-save': poSave(); break;
    /* استلام بالصور */
    case 'pin-photo': { const pf = $('#pin-files'); if (pf) pf.click(); break; }
    case 'pin-apply': pinApplyAll(); break;
    case 'pin-save': pinSave(); break;
    case 'pin-cancel': UI.photoIn = null; UI.view = 'suppliers'; render(); break;
    case 'pin-clear': UI.photoIn.rows = []; render(); break;
    case 'pin-rm': UI.photoIn.rows.splice(+t.dataset.i, 1); render(); break;
    case 'pin-open': photoInStart(); break;
    /* العملاء */
    case 'cust-new': UI.pickCustFor = true; customerForm(null); break;
    case 'edit-cust': customerForm(id); break;
    case 'save-cust': saveCustomer(id || null); break;
    case 'del-cust': delCustomer(id); break;
    case 'cust-sel': toggleCustSel(id); break;
    case 'cust-select-all': custSelectAll(); break;
    case 'cust-open': customerDetail(id); break;
    case 'cust-wa': { const c = custById(id); if (c) waOpen(c.phone, waMsgGreet(c)); break; }
    case 'cust-offer': bulkOffer(); break;
    case 'offer-next': offerNext(); break;
    case 'wa-offer-one': { const c = custById(id); if (c) waOpen(c.phone, waMsgOffer(c, 10, 3)); break; }
    case 'wa-greet-one': { const c = custById(id); if (c) waOpen(c.phone, waMsgGreet(c)); break; }
    case 'wa-invoice': {
      const s2 = DB().sales.find((x) => x.id === id);
      if (s2) { const c = s2.customerId ? custById(s2.customerId) : null; waOpen(c ? c.phone : '', waMsgInvoice(c, s2)); }
      break;
    }
    case 'wa-report-text': waReportText(); break;
    /* الحسابات والتنبيهات */
    case 'pay-open': payForm(t.dataset.kind, id); break;
    case 'pay-do': payDo(t.dataset.kind, id); break;
    case 'inst-pay': instPayForm(t.dataset.sid || id, Number(id)); break;
    case 'inst-pay-do': instPayDo(id, Number(t.dataset.n)); break;
    case 'statement': openStatement(t.dataset.kind, id); break;
    case 'wa-alert': waOpen(t.dataset.phone, decodeURIComponent(t.dataset.msg || '')); break;
    case 'wa-statement': {
      const kind = t.dataset.kind, sid = t.dataset.id;
      const o = kind === 'customer' ? custById(sid) : supById(sid);
      if (!o) break;
      const bal = kind === 'customer' ? custBalance(sid) : supBalance(sid);
      const tot = kind === 'customer' ? custTotal(sid) : supTotal(sid);
      const paidT = kind === 'customer' ? custPaidTotal(sid) : supPaidTotal(sid);
      const msg = 'كشف حساب — ' + o.name + '\n' + DB().settings.shop + '\n' +
        'إجمالي: ' + money(tot) + ' ج.م\nالمدفوع: ' + money(paidT) + ' ج.م\nالمتبقي: ' + money(bal) + ' ج.م';
      waOpen(o.phone, msg);
      break;
    }
    case 'share-report': shareReport(); break;
    case 'cart-pick-cust': pickCustomer(); break;
    case 'cust-pick': cartPickCustomer(id); break;
    case 'cart-clear-cust': UI.custId = null; closeModal(); renderCart(); break;
    case 'po-cancel': UI.po = null; UI.view = 'suppliers'; render(); break;
    case 'po-photo': { const pf = $('#po-photo-input'); if (pf) pf.click(); break; }
    case 'po-photo-rm': if (UI.po) { UI.po.photos.splice(+t.dataset.i, 1); render(); } break;
    case 'change-branch': UI.session = null; applyBranchAccent(null); try { sessionStorage.removeItem(SKEY); } catch (er) {} renderGate(); break;
    case 'nav': goView(t.dataset.view); break;
    case 'qe-save': e.preventDefault(); qeSave(); break;
    case 'size-toggle': e.preventDefault(); sizeToggle(t.dataset.size); break;
    case 'size-fix': e.preventDefault(); sizeFix(); break;
    case 'more-sheet': moreSheet(); break;
    case 'theme': applyTheme(UI.theme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(THEME_KEY, UI.theme); } catch (er) {}
      Store.save(); renderShell(); render(); break;
    case 'cat': UI.cat = t.dataset.cat; render(); break;
    case 'pos-clear-q': {
      UI.q = '';
      const si = $('#search'); if (si) { si.value = ''; si.focus(); }
      if (typeof posRefreshCatalog === 'function') posRefreshCatalog();
      break;
    }
    case 'open-size': openSizeSheet(id); break;
    case 'add-size': cartAdd(id, t.dataset.size, 1); closeModal(); break;
    case 'qty+': cartSetQty(+t.dataset.i, CART[+t.dataset.i].qty + 1); break;
    case 'qty-': cartSetQty(+t.dataset.i, CART[+t.dataset.i].qty - 1); break;
    case 'rm': cartSetQty(+t.dataset.i, 0); break;
    case 'clear-cart': CART = []; UI.discount = 0; UI.cash = 0; renderCart(); break;
    case 'pay': UI.pay = t.dataset.pay; renderCart(); break;
    case 'price-level': {
      const lv = t.dataset.level || 'retail';
      if (UI.priceLevel === lv) break;
      UI.priceLevel = lv;
      /* بنعيد تسعير اللي في الفاتورة على المستوى الجديد */
      CART.forEach((l) => { const pr = priceFor(prodById(l.pid)); l.price = pr.price; l.priceLevel = pr.level; l.priceFell = pr.fell; });
      render();
      toast('نوع السعر: ' + priceLevelLabel());
      break;
    }
    case 'checkout': checkout(); break;
    case 'close-modal': closeModal(); break;
    case 'print-sale': printSale(id); break;
    case 'view-sale': { const s = DB().sales.find((x) => x.id === id); if (s) showReceipt(s, false); break; }
    case 'labels': sheetModal(id); break;
    case 'label25': {
      const pp = prodById(id);
      if (!pp) break;
      const items = [];
      pp.sizes.forEach((v) => { if (String(v.barcode || '').trim()) items.push({ name: pp.name, size: v.size, price: pp.price, priceOld: pp.priceOld || 0, desc: pp.desc || pp.name, grade: pp.grade || '', modelNo: pp.bc ? (pp.bc.g1 || '') : '', showNo: (DB().settings || {}).labelShowModelNo !== false, head: labelHead(), code: itemCode(pp) || v.barcode, groups: groupsText(pp, v) }); });
      openModal('<div class="modal-head"><h3>ملصق ٢٥×٥٠ — ' + esc(pp.name) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
        '<div class="modal-body"><div class="l25-wrap"><div class="l25-preview">' + label25HTML(items[0] || { name: pp.name, size: '', price: pp.price, code: '', groups: '' }) + '</div>' +
        '<div class="l25-note">' + items.length + ' مقاس جاهز للطباعة. الباركود متولّد من كود الصنف، وتحت الأرقام التلاتة، والسعر والمقاس.</div></div></div>' +
        '<div class="modal-foot"><button class="btn gold" data-act="label25-print" data-id="' + id + '">' + icon('print') + 'طباعة ' + items.length + ' ملصق</button>' +
        '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>', 'narrow');
      break;
    }
    case 'label25-print': {
      const pp2 = prodById(id);
      if (!pp2) break;
      const items = [];
      pp2.sizes.forEach((v) => { if (String(v.barcode || '').trim()) items.push({ name: pp2.name, size: v.size, price: pp2.price, priceOld: pp2.priceOld || 0, desc: pp2.desc || pp2.name, grade: pp2.grade || '', modelNo: pp2.bc ? (pp2.bc.g1 || '') : '', showNo: (DB().settings || {}).labelShowModelNo !== false, head: labelHead(), code: itemCode(pp2) || v.barcode, groups: groupsText(pp2, v) }); });
      closeModal(); printLabel25(items);
      break;
    }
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
    case 'a4': { e.preventDefault(); a4Print(t.dataset.w); break; }
    case 'rep-range': { UI.repRange = t.dataset.r; render(); break; }
    case 'fullscreen': { e.preventDefault(); toggleFullscreen(); break; }
    case 'link-pick': { linkPick(id); break; }
    case 'link-use-trip': { UI.link.pid = id; UI.link.size = ''; openModal(linkBarcodeHTML(), 'wide'); break; }
    case 'link-size': { UI.link.size = t.dataset.size; openModal(linkBarcodeHTML(), 'wide'); break; }
    case 'link-save': { linkSave(); break; }
    case 'link-manual': { linkBarcodeModal(t.dataset.code || ''); break; }
    case 'p3-link': { e.preventDefault(); const v = p3Read(); linkBarcodeModal('', { t: v.type, sup: v.sup, m: v.model }); break; }
    case 'old-label-photo': { const el = $('#old-label-file'); if (el) el.click(); break; }
    case 'pick-size': { e.preventDefault(); cartAdd(t.dataset.id, t.dataset.size, 1); closeModal(); toast(prodById(t.dataset.id).name + ' · ' + t.dataset.size); break; }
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
    case 'clear-gate': { delete DB().settings.gateImage; Store.save(); applyGatePhoto(); render(); toast('رجعت الخلفية المصممة'); break; }
    case 'clear-logo': DB().settings.logo = ''; Store.save(); render(); toast('اللوجو اتمسح'); break;
  }
});

function saveSettings() {
  const st = DB().settings;
  st.shop = $('#st-shop').value.trim() || st.shop;
  st.tagline = $('#st-tag').value.trim();
  st.phone = $('#st-phone').value.trim();
  st.taxNo = (($('#st-taxno') || {}).value || '').trim();
  const vr = Number((($('#st-vatrate') || {}).value || '').replace(/[^0-9.]/g, ''));
  if (vr >= 0 && vr <= 100) st.vatRate = vr;
  st.footer = $('#st-footer').value.trim();
  st.vat = $('#st-vat').value === '1';
  st.autoPrint = $('#st-auto').value === '1';
  st.labelShowModelNo = (($('#st-l25no') || {}).value || '0') === '1';
  st.labelHeader = ($('#st-l25head') || {}).value !== undefined ? $('#st-l25head').value.trim() : (st.labelHeader || '');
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
    '<div class="modal-foot"><button class="btn danger" data-act="do-reset">أيوه صفّر</button><button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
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
      '<div class="modal-foot"><button class="btn danger" data-act="do-restore">أيوه رجّع النسخة</button><button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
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

function handleOldLabel(files) {
  const f = files && files[0]; if (!f) return;
  const img = new Image();
  img.onload = () => {
    let res = { ok: false, reason: 'no-decoder' };
    try {
      if (typeof decodeLabelPhoto2 === 'function') res = decodeLabelPhoto2(img);
      else if (typeof decodeCode128 === 'function') res = decodeCode128(img);
    } catch (er) { res = { ok: false, reason: 'error' }; }
    URL.revokeObjectURL(img.src);
    if (res && res.ok && res.text) applyScannedCode(res.text);
    else {
      UI.oldLabel = { msg: 'مش قادر أقرا الباركود من الصورة (' + oldLabelReason(res && res.reason) + ') — قرّب الكاميرا للملصق لحد ما يملأ الكادر، أو اكتب الأرقام بـ «اربط باركود»' };
      render();
      if (typeof linkBarcodeModal === 'function') linkBarcodeModal('');
    }
  };
  img.src = URL.createObjectURL(f);
}

/* نتيجة قراءة الصورة: بنوضّح كل رقم إيه بالظبط، وبنملا التلات خانات لو إحنا في شاشة البيع */
function applyScannedCode(text) {
  const g = (typeof code128Groups === 'function') ? code128Groups(text) : null;
  if (!g) {
    toast('الكود اللي في الصورة مش تلات أرقام (' + text + ') — اربطه بنفسك', 'warn');
    if (typeof linkBarcodeModal === 'function') linkBarcodeModal(String(text || ''));
    return;
  }
  const firstIsType = (DB().types || []).some((t) => String(t.no) === String(g[0]));
  const t = firstIsType ? g[0] : g[2], sup = g[1], m = firstIsType ? g[2] : g[0];
  const nm = (k, no) => (typeof lookupNameNo === 'function' ? lookupNameNo(k, no) : '') || '—';
  const p = (DB().products || []).find((x) => x.bc && String(x.bc.g1) === String(m) && String(x.bc.g2) === String(sup) && String(x.bc.g3) === String(t)) || null;
  const line = 'النوع: ' + nm('types', t) + ' · المورد: ' + nm('suppliers', sup) + ' · الموديل: ' + nm('models', m);
  UI.oldLabel = { msg: 'اتقرا من الصورة: ' + m + '/' + sup + '/' + t + ' — ' + line + (p ? ' → ' + p.name + ' · ' + money(p.price) + ' ج.م' : ' (الأرقام دي مش مربوطة بصنف — اربطها تحت)') };
  const posReady = !!document.getElementById('barcode');
  if (posReady) {
    p3Set('type', t); p3Set('sup', sup); p3Set('model', m);
    p3Names(); p3Hint();
  } else {
    render();
  }
  if (p) toast('اتقرا: ' + itemCode(p) + ' — ' + p.name);
  else { toast('اتقرا ' + m + '/' + sup + '/' + t + ' — اربطه بصنف', 'warn'); if (typeof linkBarcodeModal === 'function') linkBarcodeModal(m + '/' + sup + '/' + t); }
}

function oldLabelReason(r) {
  return ({ 'not-found': 'مفيش باركود واضح في الصورة', 'no-table': 'الجدول مش محمّل', 'no-decoder': 'قارئ الصور لسه مش متحمّل', 'error': 'حصل خطأ في القراءة' })[r] || 'الصورة مش واضحة كفاية';
}

/* ساعة وتاريخ على كل شاشة — من شاشة الفرع للدخول للبيع */
function ensureClock() {
  let el = document.getElementById('appClock');
  if (!el) {
    el = document.createElement('div');
    el.id = 'appClock';
    el.className = 'app-clock';
    el.innerHTML = '<b id="clockT">--:--</b><span id="clockD"></span>' +
      '<button class="app-fs" data-act="fullscreen" title="ملء الشاشة" aria-label="ملء الشاشة">' + icon('box') + '</button>';
    document.body.appendChild(el);
  }
  const now = new Date();
  [['clockT', fmtTime(now)], ['clockD', fmtDate(now)], ['clockT2', fmtTime(now)], ['clockD2', fmtDate(now)]].forEach(([id, v]) => {
    const el = document.getElementById(id); if (el) el.textContent = v;
  });
}
function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      const el = document.documentElement;
      (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).then(() => toast('ملء الشاشة — خروج بـ Esc')).catch(() => toast('المتصفح رفض ملء الشاشة', 'warn'));
    } else document.exitFullscreen();
  } catch (e) { toast('ملء الشاشة مش متاح هنا', 'warn'); }
}

/* صورة شاشة البداية: بتتحفظ زي اللوجو وتُستخدم في كل مرة تفتح فيها الشاشة */
function applyGatePhoto() {
  const st = DB().settings || {};
  const root = document.documentElement;
  if (st.gateImage) root.style.setProperty('--gate-photo', 'url("' + st.gateImage + '")');
  else root.style.removeProperty('--gate-photo');
}

/* ---------- boot ---------- */
function boot() {
  const d = Store.load();
  if (migrateCodes(d)) Store.save();
  applyTheme(savedTheme());
  applyGatePhoto();
  ensureClock();
  setInterval(ensureClock, 1000);
  try {
    const s = JSON.parse(sessionStorage.getItem(SKEY) || 'null');
    if (s && d.branches.some((b) => b.id === s.branch)) {
      UI.session = s; UI.branch = s.branch; applyBranchAccent(s.branch);
      const u = s.uid && (d.users || []).find((x) => x.id === s.uid && x.active !== false);
      if (u) { UI.uid = u.id; enterShell(); if (sessIsLocked() || !sessCreatedHere) lockShow(); } else renderLogin();
    }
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
    ensureClock();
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
