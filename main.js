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
  ['alerts', 'التنبيهات', 'alert', 'alerts'],
  ['reports', 'التقارير', 'chart', 'reports'],
  ['staff', 'المستخدمين', 'users', 'staff'],
  ['settings', 'الإعدادات', 'gear', 'settings'],
];
const isWarehouse = () => { const b = (DB().branches || []).find((x) => x.id === UI.branch); return !!(b && b.type === 'warehouse'); };
/* سياق المخزن: تكويد وموردين وطباعة وتوزيع — سياق الفرع: بيع ومرتجعات ومخزون وخزنة */
const WH_VIEWS = ['code', 'suppliers', 'transfers', 'stock', 'reports', 'alerts', 'settings', 'staff'];
const SHOP_VIEWS = ['pos', 'sales', 'returns', 'transfers', 'stock', 'customers', 'alerts', 'reports', 'settings', 'staff'];
const ROLE_VIEWS = {
  owner: null,                                   /* المالك: كل حاجة في أي مكان */
  supervisor: ['code', 'suppliers', 'transfers', 'stock', 'reports', 'alerts'],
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
      rest.map(([v, l, ic]) => '<button class="more-item' + (UI.view === v ? ' on' : '') + '" data-act="nav" data-view="' + v + '">' +
        '<span class="mi-ico">' + icon(ic) + '</span><span>' + l + '</span></button>').join('') +
    '</div></div>', 'narrow');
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
    '<span class="chip" id="offlineChip">' + icon('wifi') + (navigator.onLine ? 'متصل' : 'أوفلاين') + '</span>' +
    '<button class="btn sm theme-btn" data-act="theme" title="تبديل الوضع الفاتح/الداكن">' +
      icon(UI.theme === 'dark' ? 'sun' : 'moon') + '<span>' + (UI.theme === 'dark' ? 'فاتح' : 'داكن') + '</span></button>' +
    '<span class="tb-clock" id="clock">' + fmtTime(new Date()) + '</span>' +
    '<button class="btn sm bell" data-act="nav" data-view="alerts" title="التنبيهات">' + icon('alert') +
      (can('alerts') && alertsCount() ? '<span class="badge">' + alertsCount() + '</span>' : '') + '</button>' +
    '<button class="btn sm" data-act="change-branch">' + icon('bag') + esc(branchName(UI.branch)) + '</button>' +
    '<button class="btn sm user-chip" data-act="logout" title="تبديل المستخدم">' +
      '<span class="u-av xs">' + esc(initial(myName())) + '</span>' + esc(myName().split(' ')[0]) +
      '<span class="role-tag">' + roleLabel(myRole()) + '</span></button>';
}

function render() {
  if (!UI.session) { renderGate(); return; }
  if (!UI.uid) { renderLogin(); return; }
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
  else if (v === 'photoin') view.innerHTML = renderPhotoIn();
  else if (v === 'alerts') view.innerHTML = renderAlerts();
  else if (v === 'receive') view.innerHTML = renderReceive();
  else if (v === 'reports') view.innerHTML = renderReports();
  else if (v === 'staff') view.innerHTML = renderStaff();
  else view.innerHTML = renderSettings();
  labelizeTables();
  if (v === 'receive') { const ps = $('#po-scan'); if (ps) ps.focus(); }
  const b = $('#barcode'); if (b) b.focus();
}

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
  if (t && t.dataset && t.dataset.lookup) { code3Refresh(); return; }
  if (t && t.dataset && t.dataset.act === 'paper-set') {
    const b = DB().branches.find((x) => x.id === t.dataset.id); if (!b) return;
    if (t.value === 'custom') { toast('اكتب العرض بالمليمتر في الخانة اللي جنبه'); return; }
    b.paper = Number(t.value); Store.save(); toast('ورق الريسيت لفرع ' + b.name + ' بقى ' + b.paper + ' مم'); return;
  }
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

/* الكاشير بيمسح كود الصنف وبعدها بيختار المقاس */
function pickSizeFor(p) {
  if (!p) return;
  if (p.sizes.length === 1) {
    if (p.sizes[0].qty <= 0) { toast(p.name + ' — المقاس ' + p.sizes[0].size + ' خلص', 'warn'); return; }
    cartAdd(p.id, p.sizes[0].size, 1); toast(p.name + ' · ' + p.sizes[0].size); return;
  }
  openModal('<div class="modal-head"><h3>' + esc(p.name) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="dim" style="font-size:12px;margin-bottom:10px;direction:ltr;text-align:right">' + esc(itemCode(p) || '') + ' — اختار المقاس</div>' +
    '<div class="size-grid">' + sortSizes(p.sizes).map((s) => '<button class="size-opt' + (s.qty ? '' : ' off') + '" data-act="pick-size" data-id="' + p.id + '" data-size="' + esc(s.size) + '">' +
      '<b>' + esc(s.size) + '</b><small>' + (s.qty === 0 ? 'خلص' : s.qty + ' متاح') + '</small></button>').join('') + '</div></div>', 'narrow');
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
  const byBranch = DB().branches.map((b) => { const s2 = all.filter((x) => x.branch === b.id); const st2 = stats(s2); return [esc(b.name), String(s2.length), money(st2.total)]; });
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
  /* كود الصنف (موديل/مورد/نوع) — مفيش مقاس فيه، فالكاشير بيختار المقاس */
  const byItem = DB().products.find((x) => itemCode(x) === code);
  if (byItem) { const b0 = $('#barcode'); if (b0) b0.value = ''; pickSizeFor(byItem); return; }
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
    case 'nav': UI.view = t.dataset.view; UI.cartOpen = false; if ($('#modalRoot').classList.contains('on')) closeModal(); render(); break;
    case 'more-sheet': moreSheet(); break;
    case 'theme': applyTheme(UI.theme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem(THEME_KEY, UI.theme); } catch (er) {}
      Store.save(); renderShell(); render(); break;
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
    case 'label25': {
      const pp = prodById(id);
      if (!pp) break;
      const items = [];
      pp.sizes.forEach((v) => { if (String(v.barcode || '').trim()) items.push({ name: pp.name, size: v.size, price: pp.price, code: v.barcode, groups: groupsText(pp, v) }); });
      openModal('<div class="modal-head"><h3>ملصق ٢٥×٥٠ — ' + esc(pp.name) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
        '<div class="modal-body"><div class="l25-wrap"><div class="l25-preview">' + label25HTML(items[0] || { name: pp.name, size: '', price: pp.price, code: '', groups: '' }) + '</div>' +
        '<div class="l25-note">' + items.length + ' مقاس جاهز للطباعة. الباركود متولّد من كود الصنف، وتحت الأرقام التلاتة، والسعر والمقاس.</div></div></div>' +
        '<div class="modal-foot"><button class="btn gold" data-act="label25-print" data-id="' + id + '">' + icon('print') + 'طباعة ' + items.length + ' ملصق</button>' +
        '<button class="btn ghost" data-act="close-modal">إغلاق</button></div>', 'narrow');
      break;
    }
    case 'label25-print': {
      const pp2 = prodById(id);
      if (!pp2) break;
      const items = [];
      pp2.sizes.forEach((v) => { if (String(v.barcode || '').trim()) items.push({ name: pp2.name, size: v.size, price: pp2.price, code: v.barcode, groups: groupsText(pp2, v) }); });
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
  applyTheme(savedTheme());
  try {
    const s = JSON.parse(sessionStorage.getItem(SKEY) || 'null');
    if (s && d.branches.some((b) => b.id === s.branch)) {
      UI.session = s; UI.branch = s.branch; applyBranchAccent(s.branch);
      const u = s.uid && (d.users || []).find((x) => x.id === s.uid && x.active !== false);
      if (u) { UI.uid = u.id; enterShell(); } else renderLogin();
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
