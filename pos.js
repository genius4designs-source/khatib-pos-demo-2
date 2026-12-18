/* ============ POS: catalog, cart, checkout, receipt ============ */
let CART = [];
const UI = {
  view: 'pos', branch: 'b1', q: '', cat: 'all', cartOpen: false,
  theme: 'dark', session: null, phoneMode: false,
  invFilter: { q: '', branch: 'all', pay: 'all' },
  stockQ: '', stockLow: false, repRange: 'today',
  priceLevel: 'retail',
};

/* ---------- الأقساط ---------- */
function addMonths(ts, n) {
  const d = new Date(ts); const day = d.getDate();
  d.setMonth(d.getMonth() + n);
  if (d.getDate() < day) d.setDate(0);
  return d.getTime();
}
function instPaid(i) { return Number(i && i.paid || 0); }
function instLeft(i) { return Math.max(0, Number(i && i.amount || 0) - instPaid(i)); }
function instState(i) {
  if (instLeft(i) <= 0) return { key: 'paid', label: 'اتسدد', tone: 'ok' };
  if (Number(i.due) < Date.now()) return { key: 'late', label: 'متأخر', tone: 'bad' };
  return { key: 'due', label: 'مستحق', tone: 'warn' };
}
function saleInstLeft(s) { return sum((s && s.inst) || [], instLeft); }
function buildInstalments(total, down, months, from) {
  const rest = Math.max(0, Number(total || 0) - Number(down || 0));
  const n = Math.max(1, Math.min(60, Number(months || 1)));
  const monthly = Math.round(rest / n);
  const out = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const amt = i === n - 1 ? rest - acc : monthly;
    acc += amt;
    out.push({ n: i + 1, due: addMonths(from || Date.now(), i + 1), amount: amt, paid: 0, paidAt: null, paidBy: null });
  }
  return out;
}

/* ---------- نوع السعر: قطاعي / جملة / تقسيط ---------- */
const PRICE_LEVELS = [
  { key: 'retail', label: 'قطاعي', field: 'price' },
  { key: 'wholesale', label: 'جملة', field: 'price2' },
  { key: 'installment', label: 'تقسيط', field: 'price3' },
];
function priceLevelKey() { return UI.priceLevel || 'retail'; }
function priceLevelInfo() { return PRICE_LEVELS.find((x) => x.key === priceLevelKey()) || PRICE_LEVELS[0]; }
function priceLevelLabel(k) { const f = PRICE_LEVELS.find((x) => x.key === (k || priceLevelKey())); return f ? f.label : 'قطاعي'; }
/* لو الصنف مالوش سعر في المستوى ده بنبيع بسعره القطاعي — والفاتورة بتقول كده */
function priceFor(p) {
  const base = Number((p && p.price) || 0);
  const lv = priceLevelInfo();
  if (lv.key === 'retail') return { price: base, fell: false, level: lv.key };
  const v = Number((p && p[lv.field]) || 0);
  return v > 0 ? { price: v, fell: false, level: lv.key } : { price: base, fell: true, level: lv.key };
}

const branchName = (id) => (DB().branches.find((b) => b.id === id) || {}).name || '—';
const prodById = (id) => DB().products.find((p) => p.id === id);
const variantOf = (p, barcode) => (p ? p.sizes.find((s) => s.barcode === String(barcode)) : null);
const prodQty = (p) => sum(p.sizes, (s) => s.qty);

/* ---------- cart ---------- */
function cartAdd(pid, size, qty) {
  const p = prodById(pid);
  if (!p) return;
  const v = p.sizes.find((s) => s.size === size) || p.sizes[0];
  if (!v) return;
  const sameLine = (l) => l.pid === p.id && l.size === v.size;
  const inCart = sum(CART.filter(sameLine), (l) => l.qty);
  const avail = stockOf(v, UI.branch);
  if (inCart + (qty || 1) > avail) { toast('المخزون في ' + branchName(UI.branch) + ' لا يكفي — المتاح ' + avail + ' قطعة', 'warn'); return; }
  const line = CART.find(sameLine);
  if (line) line.qty += qty || 1;
  else { const pr = priceFor(p); CART.push({ pid: p.id, name: p.name, cat: p.cat, size: v.size, barcode: v.barcode, price: pr.price, qty: qty || 1, cost: p.cost, priceLevel: pr.level, priceFell: pr.fell }); }
  renderCart();
  if (typeof clearScan === 'function') clearScan();
}
function cartSetQty(i, q) {
  const l = CART[i]; if (!l) return;
  const p = prodById(l.pid); const v = p ? (p.sizes.find((s) => s.size === l.size) || variantOf(p, l.barcode)) : null;
  const max = v ? stockOf(v, UI.branch) : 0;
  if (q <= 0) { CART.splice(i, 1); }
  else if (q > max) { toast('المتاح في المخزون ' + max + ' فقط', 'warn'); l.qty = max; }
  else l.qty = q;
  renderCart();
}
function cartTotals() {
  const sub = sum(CART, (l) => l.price * l.qty);
  const discOk = (typeof can !== 'function') || can('discount') || UI.discOk;
  const disc = discOk ? Math.min(sub, Math.max(0, Number(UI.discount || 0))) : 0;
  const taxable = sub - disc;
  const vat = DB().settings.vat ? taxable * (DB().settings.vatRate / 100) : 0;
  return { sub, disc, vat, total: taxable + vat, qty: sum(CART, (l) => l.qty) };
}

/* ---------- product card ---------- */
function productCard(p) {
  const q = prodQty(p);
  const stkCls = q === 0 ? 'out' : q <= p.low ? 'low' : '';
  return '<button class="pcard' + (q === 0 ? ' out' : '') + '" data-act="open-size" data-id="' + p.id + '"' + (q === 0 ? ' disabled' : '') + '>' +
    '<span class="add-hint">' + icon('plus') + '</span>' +
    (photoOf(p.id)
      ? '<div class="pcard-media has-img"><img src="' + photoOf(p.id) + '" alt="' + esc(p.name) + '" loading="lazy"><span class="sw-dot" style="background:' + colorOf(p.color) + '"></span></div>'
      : '<div class="pcard-media" style="--sw:' + colorOf(p.color) + '">' + garment(p.cat) + '<span class="sw-dot" style="background:' + colorOf(p.color) + '"></span></div>') +
    '<div class="pcard-name">' + esc(p.name) + '</div>' +
    '<div class="pcard-meta">' + esc(p.color) + ' · ' + p.sizes.length + ' مقاس</div>' +
    '<div class="pcard-foot"><span class="price">' + money(priceFor(p).price) + ' <i>ج.م</i></span>' +
    '<span class="stk ' + stkCls + '">' + (q === 0 ? 'خلص' : q + ' قطعة') + '</span></div>' +
    '</button>';
}

/* الأصناف اللي أرقام الخانات (نوع/مورد/موديل) بتدل عليها — مطابقة جزئية وهم بيكتبوا */
function p3MatchedProducts() {
  if (typeof p3Read !== 'function') return [];
  const v = p3Read();
  const t = String(v.type || '').trim(), sp = String(v.sup || '').trim(), m = String(v.model || '').trim();
  if (!t && !sp && !m) return [];
  const ok = (val, typed) => !typed || String(val == null ? '' : val).startsWith(typed);
  const hits = DB().products.filter((p) => p.bc && ok(p.bc.g3, t) && ok(p.bc.g2, sp) && ok(p.bc.g1, m));
  /* اللي اتربطوا من شاشة الربط (أرقام مش في الكتالوج) */
  (DB().codeLinks || []).forEach((l) => {
    if (ok(l.t, t) && ok(l.sup, sp) && ok(l.m, m)) {
      const p = DB().products.find((x) => x.id === l.pid);
      if (p && !hits.some((h) => h.id === p.id)) hits.push(p);
    }
  });
  return hits;
}

function filteredProducts() {
  const q = UI.q.trim().toLowerCase();
  let list = DB().products.filter((p) => {
    if (UI.cat !== 'all' && p.cat !== UI.cat) return false;
    if (!q) return true;
    if (p.name.toLowerCase().includes(q) || p.color.toLowerCase().includes(q)) return true;
    if ((itemCode(p) || '').toLowerCase().includes(q)) return true;
    return p.sizes.some((s) => s.barcode.includes(q));
  });
  const byCode = p3MatchedProducts();
  if (byCode.length) {
    const ids = byCode.map((p) => p.id);
    list = list.filter((p) => ids.indexOf(p.id) >= 0);
  }
  return list;
}

/* كارت الصنف اللي الأرقام بتدل عليه — بنفس كارت الكتالوج وبصورته */
function p3MatchCardHTML(p, partial) {
  if (!p) return '';
  const sizes = sortSizes(p.sizes).map((s) => s.size).join(' · ');
  const enterLine = partial
    ? 'كمّل التلات أرقام (نوع · مورد · موديل) و Enter يحطها في الفاتورة'
    : 'Enter يحطها في الفاتورة وبعدها اختار المقاس';
  return '<div class="match">' +
      '<div class="match-card">' + productCard(p) + '</div>' +
      '<div class="match-info">' +
        '<div class="mk">الأرقام دي بتدل على الصنف ده</div>' +
        '<div class="mc">' + esc(itemCode(p) || '') + ' · ' + esc(p.color) + '</div>' +
        '<div class="ms">المقاسات: <b>' + esc(sizes || '—') + '</b></div>' +
        '<div class="me">' + icon('check') + ' ' + enterLine + '</div>' +
      '</div></div>';
}

/* شبكة الكتالوج + عدّاد النتايج — بيتحدّثوا وهم بيكتبوا من غير ما الشاشة تتريلود */
function posGridHTML() {
  const prods = filteredProducts();
  if (prods.length) return '<div class="grid" id="products">' + prods.map(productCard).join('') + '</div>';
  return '<div class="fallback-note">' + icon('search') + ' مفيش نتيجة لـ«' + esc(UI.q.trim()) + '» — دي كل الأصناف' +
    ' <button class="btn sm ghost" data-act="pos-clear-q">امسح البحث</button></div>' +
    '<div class="grid" id="products">' + DB().products.map(productCard).join('') + '</div>';
}
function posCountHTML() {
  const n = filteredProducts().length;
  const all = DB().products.length;
  if (n === all || n === 0) return '';
  return '<div class="grid-count" id="gridCount">' + icon('search') + ' <b>' + n + '</b> من ' + all + ' صنف' +
    ' <button class="btn sm ghost" data-act="pos-clear-q">امسح البحث</button></div>';
}
function posRefreshCatalog() {
  const g = $('#products'); if (!g) return;
  const wrap = g.parentNode;
  if (wrap && wrap.id === 'gridWrap') {
    wrap.innerHTML = posCountHTML() + posGridHTML();
  } else {
    g.outerHTML = '<div id="gridWrap">' + posCountHTML() + posGridHTML() + '</div>';
  }
}

function renderPos() {
  const cats = ['all'].concat(Array.from(new Set(DB().products.map((p) => p.cat))));
  const prods = filteredProducts();
  const lowCount = DB().products.filter((p) => prodQty(p) <= p.low).length;
  return '<div class="page-head">' +
      '<div><h1>نقطة البيع</h1><p>امسح الباركود أو اختار الصنف — ' + DB().products.length + ' صنف في الكتالوج</p></div>' +
      '<div class="actions">' +
        (typeof instOverdueCount === 'function' && instOverdueCount() ? '<button class="chip bad" data-act="nav" data-view="receivables" style="cursor:pointer;border:0">' + icon('clock') + instOverdueCount() + ' قسط متأخر</button>' : '') +
        (lowCount ? '<span class="chip warn">' + icon('alert') + lowCount + ' أصناف تحت حد الطلب</span>' : '') +
      '</div></div>' +
    '<div class="pos">' +
      '<section class="catalog">' +
        '<div class="cat-top pos-top">' +
          '<div class="search">' + icon('search') + '<input class="input" id="search" placeholder="ابحث بالاسم أو الكود أو المقاس..." value="' + esc(UI.q) + '" autocomplete="off"></div>' +
          '<div class="scan pos-scan">' + icon('scan') +
            '<div class="code3 pos-code3">' +
              p3Field('type', 'النوع', '3') + p3Field('sup', 'المورد', '201') + p3Field('model', 'الموديل', '700') +
            '</div>' +
            '<span class="live"><i class="dot pulse"></i> جاهز</span></div>' +
          '<div class="scan-hint" id="scanHint"></div>' +
        '</div>' +
        '<div class="cats">' + cats.map((c) => '<button class="cat' + (UI.cat === c ? ' on' : '') + '" data-act="cat" data-cat="' + esc(c) + '">' + (c === 'all' ? 'كل الأصناف' : esc(c)) + '</button>').join('') + '</div>' +
        '<div id="gridWrap">' + posCountHTML() + posGridHTML() + '</div>' +
      '</section>' +
      '<aside class="cart' + (UI.cartOpen ? ' open' : '') + '" id="cartPanel">' +
        '<span class="cart-handle" data-act="close-cart"></span>' +
        '<div class="cart-head"><h3>الفاتورة الحالية</h3><span class="count" id="cartCount">' + cartTotals().qty + ' قطعة</span>' +
          '<button class="clr" data-act="clear-cart">تفريغ</button></div>' +
        '<div class="cart-lines" id="cartLines">' + cartLinesHTML() + '</div>' +
        '<div class="cart-foot" id="cartFoot">' + cartFootHTML() + '</div>' +
      '</aside>' +
      '<button class="cart-mini" id="cartMini" data-act="open-cart"><span class="n" id="miniCount">' + cartTotals().qty + '</span><span>الفاتورة</span><span class="go" id="miniTotal">' + egp(cartTotals().total) + '</span></button>' +
    '</div>';
}

function cartLinesHTML() {
  if (!CART.length) return '<div class="empty">' + icon('bag') + '<div>الفاتورة فاضية<br><small class="dim">امسح باركود أو دوس على صنف</small></div></div>';
  return CART.map((l, i) =>
    '<div class="cline' + (photoOf(l.pid) ? ' has-th' : '') + '">' +
    (photoOf(l.pid) ? '<span class="cl-thumb"><img src="' + photoOf(l.pid) + '" alt=""></span>' : '') +
    '<div><div class="nm">' + esc(l.name) + '</div><div class="sub">' + esc(l.size) + ' · ' + money(l.price) + ' ج.م</div>' +
    '<div class="sub bc">' + esc((function(){ const pp = prodById(l.pid); return (pp && itemCode(pp)) || l.barcode; })()) + '</div></div>' +
    '<div class="rt"><div class="qty"><button data-act="qty-" data-i="' + i + '">' + icon('minus') + '</button><span>' + l.qty + '</span>' +
    '<button data-act="qty+" data-i="' + i + '">' + icon('plus') + '</button></div>' +
    '<div class="line-total">' + money(l.price * l.qty) + '</div>' +
    '<button data-act="rm" data-i="' + i + '" style="color:var(--tx-3)">' + icon('trash') + '</button></div></div>'
  ).join('');
}
function cartFootHTML() {
  const t = cartTotals();
  const pay = UI.pay || 'cash';
  const cash = Number(UI.cash || 0);
  const discLocked = (typeof can === 'function') && !can('discount') && !UI.discOk;
  const fell = CART.filter((l) => l.priceFell).length;
  return '<div class="plvl-row"><span class="muted" style="font-size:12.5px">نوع السعر</span>' +
      '<div class="plvl">' + PRICE_LEVELS.map((x) => '<button class="plvl-btn' + (x.key === priceLevelKey() ? ' on' : '') +
        '" data-act="price-level" data-level="' + x.key + '">' + x.label + '</button>').join('') + '</div></div>' +
    (priceLevelKey() !== 'retail' && fell ? '<div class="dim" style="font-size:11px;margin:-2px 0 8px">' + fell + ' صنف في الفاتورة مالوش سعر ' + priceLevelLabel() + ' — بيتحسب بالقطاعي</div>' : '') +
    '<div class="disc-row"><span class="muted" style="font-size:12.5px">خصم</span>' +
      (discLocked
        ? '<input class="input locked" id="disc" value="—" readonly title="الخصم للمدير فقط"><span class="dim" style="font-size:12px">' +
            '<button class="btn sm ghost" data-act="ask-discount" title="موافقة مدير للخصم">' + icon('finger') + 'مدير</button></span>'
        : '<input class="input" id="disc" type="text" inputmode="decimal" data-num="1" placeholder="0" value="' + (UI.discount || '') + '">' +
          '<span class="dim" style="font-size:12px">ج.م</span>') + '</div>' +
    '<div class="trow"><span>الإجمالي</span><b>' + money(t.sub) + '</b></div>' +
    (t.disc ? '<div class="trow"><span>الخصم</span><b style="color:var(--bad)">- ' + money(t.disc) + '</b></div>' : '') +
    (t.vat ? '<div class="trow"><span>ضريبة ' + DB().settings.vatRate + '%</span><b>' + money(t.vat) + '</b></div>' : '') +
    '<div class="cust-row">' + icon('users') +
      (UI.custId && typeof custById === 'function' && custById(UI.custId)
        ? '<b>' + esc(custById(UI.custId).name) + '</b><button class="btn sm ghost" data-act="cart-clear-cust">تغيير</button>'
        : '<button class="btn sm ghost" data-act="cart-pick-cust">ربط عميل بالفاتورة</button>') + '</div>' +
    '<div class="trow total"><span>المطلوب</span><b>' + money(t.total) + ' <small style="font-size:12px;color:var(--tx-3)">ج.م</small></b></div>' +
    '<div class="pays">' +
      ['cash|كاش', 'card|فيزا', 'instapay|إنستاباي'].concat((typeof can === 'function' && can('discount')) ? ['credit|آجل'] : []).map((x) => { const k = x.split('|')[0], l = x.split('|')[1];
        return '<button class="pay' + (pay === k ? ' on' : '') + '" data-act="pay" data-pay="' + k + '">' + l + '</button>'; }).join('') +
    '</div>' +
    (pay === 'credit' ? (function () {
      const down = Math.max(0, Math.min(t.total, Number(UI.instDown || 0)));
      const months = Math.max(1, Math.min(60, Number(UI.instMonths || 1)));
      const rest = Math.max(0, t.total - down);
      const monthly = (UI.instMonthly !== '' && UI.instMonthly != null) ? Number(UI.instMonthly) : Math.round(rest / months);
      return '<div class="inst-box">' +
        '<div class="inst-h">' + icon('cash') + 'تقسيط — الباقي على العميل</div>' +
        '<div class="inst-grid">' +
          '<label class="inst-f">مقدم مدفوع<input class="input" id="instDown" type="text" inputmode="decimal" data-num="1" placeholder="0" value="' + (UI.instDown || '') + '"></label>' +
          '<label class="inst-f">عدد الشهور<input class="input" id="instMonths" type="text" inputmode="numeric" data-num="1" value="' + months + '"></label>' +
          '<label class="inst-f">القسط الشهري<input class="input" id="instMonthly" type="text" inputmode="decimal" data-num="1" value="' + monthly + '"></label>' +
        '</div>' +
        '<div class="inst-sum" id="instSum">الباقي <b>' + money(rest) + '</b> ج.م على <b>' + months + '</b> قسط × <b>' + money(monthly) + '</b> ج.م</div>' +
        (UI.custId ? '' : '<div class="inst-warn">' + icon('alert') + 'الفاتورة الآجلة لازم تتربط بعميل — اضغط «ربط عميل بالفاتورة»</div>') +
        '</div>';
    })() : '') +
    (pay === 'cash' ? '<div class="cash-in"><span class="dim" style="font-size:12px">المستلم</span>' +
      '<input class="input" id="cashIn" type="text" inputmode="decimal" data-num="1" placeholder="' + Math.round(t.total) + '" value="' + (UI.cash || '') + '">' +
      '<span class="dim" style="font-size:12px">ج.م</span></div>' +
      '<div class="change"><span>الباقي</span><b>' + (cash > t.total ? money(cash - t.total) + ' ج.م' : '—') + '</b></div>' : '') +
    '<button class="pay-btn" data-act="checkout"' + (CART.length ? '' : ' disabled') + '>' + icon('check') + 'إتمام البيع <kbd>F4</kbd></button>';
}

function renderCart() {
  const lines = $('#cartLines'), foot = $('#cartFoot');
  if (!lines) return;
  const t = cartTotals();
  lines.innerHTML = cartLinesHTML();
  foot.innerHTML = cartFootHTML();
  const c = $('#cartCount'); if (c) c.textContent = t.qty + ' قطعة';
  const mc = $('#miniCount'); if (mc) mc.textContent = t.qty;
  const mt = $('#miniTotal'); if (mt) mt.textContent = egp(t.total);
}

/* ---------- size picker ---------- */
function openSizeSheet(pid) {
  const p = prodById(pid); if (!p) return;
  openModal(
    '<div class="modal-head"><h3>' + esc(p.name) + '</h3><span class="chip">' + money(priceFor(p).price) + ' ج.م' + (priceLevelKey() !== 'retail' ? ' · ' + priceLevelLabel() : '') + '</span>' +
      '<button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      (photoOf(p.id) ? '<div class="ss-media"><img src="' + photoOf(p.id) + '" alt=""></div>' : '') +
      '<div class="muted" style="font-size:13px;margin-bottom:12px">اختار المقاس</div>' +
      '<div class="size-grid">' + p.sizes.map((s) =>
        '<button class="size-opt" data-act="add-size" data-id="' + p.id + '" data-size="' + esc(s.size) + '"' + (s.qty === 0 ? ' disabled' : '') + '>' +
        '<b>' + esc(s.size) + '</b><small>' + (s.qty === 0 ? 'خلص' : s.qty + ' متاح') + '</small><span class="code">' + esc(s.barcode) + '</span></button>').join('') +
      '</div>' +
      '<div class="sep"></div>' +
      '<div class="muted" style="font-size:12px">الباركود: ' + [...new Set(p.sizes.map((s) => s.barcode).filter(Boolean))].join(' · ') + '</div>' +
    '</div>', 'narrow');
}

/* ---------- checkout ---------- */
function checkout() {
  if (!CART.length) return;
  const t = cartTotals();
  const pay = UI.pay || 'cash';
  const cash = Number(UI.cash || 0);
  if (pay === 'cash' && cash > 0 && cash < t.total) { toast('المبلغ المستلم أقل من المطلوب', 'warn'); return; }
  for (const l of CART) {
    const p = prodById(l.pid), v = variantOf(p, l.barcode);
    if (!v || v.qty < l.qty) { toast('المخزون اتغير — راجع ' + l.name, 'bad'); return; }
  }
  if (pay === 'credit' && !UI.custId) { toast('الفاتورة الآجلة لازم تتربط بعميل الأول', 'warn'); return; }
  const down = pay === 'credit' ? Math.max(0, Math.min(t.total, Number(UI.instDown || 0))) : 0;
  const months = pay === 'credit' ? Math.max(1, Math.min(60, Number(UI.instMonths || 1))) : 0;
  if (pay === 'credit' && down > t.total) { toast('المقدم أكبر من الإجمالي', 'warn'); return; }
  const seq = DB().seq.invoice + 1;
  DB().seq.invoice = seq;
  const sale = {
    id: uid('s'), no: 'INV-' + seq, ts: Date.now(), branch: UI.branch,
    items: CART.map((l) => ({ pid: l.pid, name: l.name, size: l.size, barcode: l.barcode, price: l.price, qty: l.qty, cost: l.cost })),
    subtotal: t.sub, discount: t.disc, vat: t.vat, total: t.total, pay, cash: pay === 'cash' ? cash : t.total,
    paid: pay === 'credit' ? 0 : t.total, credit: pay === 'credit' ? true : false,
    by: (typeof myName === 'function' ? myName() : ''), discOk: UI.discOk ? true : false, customerId: UI.custId || null,
    priceLevel: priceLevelKey(), priceLevelLabel: priceLevelLabel(),
  };
  if (pay === 'credit') {
    sale.paid = down; sale.down = down; sale.months = months;
    sale.inst = buildInstalments(t.total, down, months, Date.now());
    sale.monthly = sale.inst.length ? sale.inst[0].amount : 0;
    const c = custById(UI.custId);
    sale.customerName = c ? c.name : '';
  }
  CART.forEach((l) => { const p = prodById(l.pid), v = variantOf(p, l.barcode); if (v) addStock(v, UI.branch, -l.qty); });
  DB().sales.push(sale);
  actAdd({ kind: 'sale', title: 'فاتورة ' + sale.no, ref: sale.id, amount: sale.total,
    detail: sale.items.map((i) => i.name + ' ' + i.size + '×' + i.qty).join(' · ') + ' — ' + (pay === 'cash' ? 'كاش' : pay === 'credit' ? 'آجل' : 'فيزا') +
      (sale.priceLevel !== 'retail' ? ' · سعر ' + sale.priceLevelLabel : '') +
      (pay === 'credit' ? ' · آجل لـ ' + (sale.customerName || 'عميل') + ' — مقدم ' + money(down) + ' و ' + months + ' قسط × ' + money(sale.monthly) : '') });
  Store.save();
  CART = []; UI.discount = 0; UI.cash = 0; UI.cartOpen = false; UI.discOk = false; UI.custId = null;
  UI.instDown = 0; UI.instMonths = 0; UI.instMonthly = '';
  renderCart();
  render();
  showReceipt(sale, true);
  /* تنبيه المخزون ظاهر كشيب ثابت في رأس الشاشة — مفيش داعي لتوست مكرر */
  if (DB().settings.autoPrint) printSale(sale.id);
}

/* ---------- receipt ---------- */
/* عرض ورق الريسيت لكل فرع (مم) — 58 أو 80 أو أي مقاس مخصص */
function branchPaper(id) {
  const b = (DB().branches || []).find((x) => x.id === (id || UI.branch)) || {};
  const p = Number(b.paper || 80);
  return (p >= 40 && p <= 120) ? p : 80;
}
function receiptHTML(sale) {
  const st = DB().settings;
  const PAPER = branchPaper(sale.branch);
  const RCW = Math.max(34, PAPER - 6);
  const rows = sale.items.map((l) =>
    '<tr><td style="text-align:right">' + esc(l.name) + '<br><small style="color:#666">' + esc(l.size) + '</small></td>' +
    '<td style="text-align:center">' + l.qty + '</td><td style="text-align:left">' + money(l.price * l.qty) + '</td></tr>').join('');
  const payLbl = { cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي' }[sale.pay] || 'كاش';
  return '<div class="receipt' + (PAPER <= 60 ? ' w58' : '') + '" style="width:' + RCW + 'mm;max-width:' + RCW + 'mm">' +
    '<div class="rc-head">' + (st.logo ? '<img src="' + st.logo + '" style="height:44px;margin:0 auto 6px;display:block" alt="">' : '') +
      '<div class="rc-brand">' + esc(st.shop) + '</div>' +
      '<div class="rc-sub">' + esc(st.tagline) + '</div>' +
      '<div class="rc-sub">' + esc(branchName(sale.branch)) + ((DB().branches.find((x) => x.id === sale.branch) || {}).addr ? ' · ' + esc((DB().branches.find((x) => x.id === sale.branch) || {}).addr) : '') + '</div>' +
      '<div class="rc-sub">ت: ' + esc(st.phone) + '</div></div>' +
    '<div class="rc-meta"><span>' + fmtDT(new Date(sale.ts)) + '</span><span>' + esc(sale.no) + '</span></div>' +
    '<div class="rc-meta"><span>البائع: ' + esc((typeof sale.by !== 'undefined' && sale.by) || (typeof myName === 'function' ? myName() : st.cashier) || '—') + '</span><span>الفرع: ' + esc(branchName(sale.branch)) + '</span></div>' +
    '<table class="rc-items"><thead><tr><th style="text-align:right">الصنف</th><th style="text-align:center">كمية</th><th style="text-align:left">إجمالي</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="rc-tot"><span>عدد القطع</span><span>' + sum(sale.items, (i) => i.qty) + '</span></div>' +
    '<div class="rc-tot"><span>الإجمالي</span><span>' + money(sale.subtotal) + '</span></div>' +
    (sale.discount ? '<div class="rc-tot"><span>خصم</span><span>- ' + money(sale.discount) + '</span></div>' : '') +
    (sale.vat ? '<div class="rc-tot"><span>ضريبة</span><span>' + money(sale.vat) + '</span></div>' : '') +
    '<div class="rc-tot big"><span>المطلوب</span><span>' + money(sale.total) + ' ج.م</span></div>' +
    '<div class="rc-tot"><span>طريقة الدفع</span><span>' + payLbl + '</span></div>' +
    (sale.priceLevel && sale.priceLevel !== 'retail' ? '<div class="rc-tot"><span>نوع السعر</span><span>' + esc(sale.priceLevelLabel || priceLevelLabel(sale.priceLevel)) + '</span></div>' : '') +
    (sale.pay === 'credit' ? '<div class="rc-tot"><span>مقدم مدفوع</span><span>' + money(sale.down || 0) + '</span></div>' +
      '<div class="rc-tot"><span>الباقي</span><span>' + money(Math.max(0, sale.total - (sale.down || 0))) + '</span></div>' +
      '<div class="rc-tot"><span>الأقساط</span><span>' + (sale.months || 0) + ' × ' + money(sale.monthly || 0) + '</span></div>' : '') +
    (sale.pay === 'cash' && sale.cash ? '<div class="rc-tot"><span>المستلم / الباقي</span><span>' + money(sale.cash) + ' / ' + money(sale.cash - sale.total) + '</span></div>' : '') +
    '<div class="rc-barcode">' + code128SVG(sale.no.replace('INV-', ''), { height: 34 }) + '</div>' +
    '<div class="rc-foot">' + esc(st.footer) + '</div>' +
    '</div>';
}

function showReceipt(sale, fresh) {
  openModal(
    '<div class="modal-head"><h3>' + (fresh ? 'تم البيع — ' : 'فاتورة ') + esc(sale.no) + '</h3>' +
      '<span class="chip ok">' + icon('check') + money(sale.total) + ' ج.م</span>' +
      '<button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body" style="background:var(--panel-2)">' + receiptHTML(sale) + '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="print-sale" data-id="' + sale.id + '">' + icon('print') + 'طباعة الفاتورة</button>' +
      '<button class="btn" data-act="tax-print" data-id="' + sale.id + '">' + icon('receipt') + 'ضريبية ٨٠مم</button>' +
      '<button class="btn" data-act="tax-a4" data-id="' + sale.id + '">' + icon('print') + 'ضريبية A4</button>' +
      '<button class="btn wa" data-act="tax-share" data-id="' + sale.id + '">' + icon('phone') + 'PDF واتساب</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + '' + (fresh ? 'بيع جديد' : 'إغلاق') + '</button>' +
      '<span class="sp"></span><span class="dim" style="font-size:12px;align-self:center">ورق ' + branchPaper(sale.branch) + 'mm</span></div>');
}

function measureHTML(html, widthPx) {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:absolute;left:-99999px;top:0;width:' + widthPx + 'px;background:#fff';
  holder.innerHTML = html;
  const rc = holder.querySelector('.receipt');
  if (rc) { rc.style.padding = '0'; rc.style.width = '72mm'; rc.style.margin = '0'; }
  document.body.appendChild(holder);
  const h = holder.getBoundingClientRect().height;
  holder.remove();
  return h;
}

/* prints on an 80mm roll: the page height is measured so the paper matches the receipt */
function printReceiptHTML(html, branchId) {
  const PAPER = branchPaper(branchId || UI.branch);
  const RCW = Math.max(34, PAPER - 6);
  const px = Math.round((RCW * 96) / 25.4);
  const mm = Math.max(40, Math.ceil((measureHTML(html, px) * 25.4) / 96) + 4);
  let st = document.getElementById('pageSize');
  if (!st) { st = document.createElement('style'); st.id = 'pageSize'; document.head.appendChild(st); }
  st.textContent = '@page{size:' + PAPER + 'mm ' + mm + 'mm;margin:0}';
  const pa = $('#printArea');
  pa.className = 'print-area';
  pa.innerHTML = html;
  setTimeout(() => window.print(), 140);
}

function printSale(id) {
  const sale = DB().sales.find((s) => s.id === id);
  if (!sale) return;
  printReceiptHTML(receiptHTML(sale), sale.branch);
}

function printLabels(pid) {
  const p = prodById(pid); if (!p) return;
  const pa = $('#printArea');
  pa.className = 'print-area';
  let cells = '';
  p.sizes.forEach((s) => {
    const n = Math.max(1, Math.min(6, Math.ceil(s.qty / 2)));
    for (let i = 0; i < n; i++) {
      cells += '<div class="label"><b>' + esc(p.name) + '</b><span>' + esc(p.color) + ' · ' + esc(s.size) + ' · ' + money(p.price) + ' ج.م</span>' + code128SVG(s.barcode, { height: 30 }) + '<span>' + s.barcode + '</span></div>';
    }
  });
  pa.innerHTML = '<div class="labels">' + cells + '</div>';
  let st = document.getElementById('pageSize');
  if (!st) { st = document.createElement('style'); st.id = 'pageSize'; document.head.appendChild(st); }
  st.textContent = '@page{size:A4;margin:6mm}';
  logAdd({ kind: 'print', pid: p.id, name: p.name, qty: cells.split('class="label"').length - 1, note: 'ورقة A4 — ملصقات المقاسات' });
  setTimeout(() => window.print(), 150);
}

/* ================= ربط باركود قديم بصنف =================
   لما السكنر يقرا كود مش موجود، بنفتح الشاشة دي: تختار الصنف (بالاسم أو بالتلات أرقام)
   وتختار المقاس، والكود يتسجل على المقاس ده — وبعدها نفس الباركود يبيع عادي. */
function linkBarcodeModal(code, groups) {
  const g = groups || {};
  UI.link = { code: String(code || ''), q: '', pid: '', size: '', t: String(g.t || ''), sup: String(g.sup || ''), model: String(g.m || ''), err: '' };
  openModal(linkBarcodeHTML(), 'wide');
  /* المسار الأساسي: قائمة الأصناف قدامه على طول */
  setTimeout(() => {
    const el = $('#link-q');
    if (el) { el.focus(); }
    const list = document.querySelector('.link-list');
    if (list && el) { try { el.scrollIntoView({ block: 'center' }); } catch (e) {} }
  }, 140);
}
function linkBarcodeHTML() {
  const L = UI.link || { code: '', q: '', pid: '', size: '', t: '', sup: '', model: '' };
  const q = (L.q || '').trim().toLowerCase();
  const list = DB().products.filter((p) => !q || p.name.toLowerCase().includes(q) || (itemCode(p) || '').includes(q) || (p.color || '').toLowerCase().includes(q)).slice(0, 8);
  const p = L.pid ? prodById(L.pid) : null;
  const nm = (kind, no) => (typeof lookupNameNo === 'function' ? lookupNameNo(kind, no) : '');
  const trip = (L.t && L.sup && L.model) ? (DB().products.find((x) => x.bc && String(x.bc.g1) === String(L.model) && String(x.bc.g2) === String(L.sup) && String(x.bc.g3) === String(L.t)) || null) : null;
  const unknownTrip = (L.t && L.sup && L.model && !trip);
  const head = L.code ? ('الباركود ' + esc(L.code) + ' مش مربوط بصنف') : ('الأرقام ' + esc((L.t || '?') + '/' + (L.sup || '?') + '/' + (L.model || '?')) + ' مش مربوطة بصنف');
  return '<div class="modal-head"><h3>' + icon('scan') + head + '</h3>' +
      '<button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="link-note' + (unknownTrip ? ' warn' : '') + '">' + icon(unknownTrip ? 'alert' : 'scan') +
        (unknownTrip
          ? 'الأرقام دي مش في الكتالوج — <b>اختار الصنف من القائمة تحت</b> وهيتربط بالأرقام دي في خطوة واحدة.'
          : 'اربطه بصنف موجود دلوقتي، وبعد كده نفس الباركود يشتغل في البيع عادي.') + '</div>' +
      '<div class="link-grid">' +
        '<div>' +
          '<div class="link-lb">١ · دوّر على الصنف بالاسم أو الكود</div>' +
          '<input class="input" id="link-q" data-act="link-q" placeholder="اسم الصنف أو 700/201/3" value="' + esc(L.q || '') + '" autocomplete="off">' +
          '<div class="link-list">' + (list.length ? list.map((x) => '<button class="link-row' + (L.pid === x.id ? ' on' : '') + '" data-act="link-pick" data-id="' + x.id + '">' +
            '<span class="lr-nm">' + esc(x.name) + '</span><span class="lr-code">' + esc(itemCode(x) || '—') + '</span></button>').join('') : '<div class="dim" style="font-size:12px;padding:8px 2px">مفيش صنف بالاسم ده</div>') + '</div>' +
        '</div>' +
        '<div>' +
          '<div class="link-lb">أو اكتب التلات أرقام مرة واحدة</div>' +
          '<div class="link-3">' +
            '<input class="input" id="link-t" data-act="link-t" inputmode="numeric" placeholder="النوع 3" value="' + esc(L.t || '') + '">' +
            '<input class="input" id="link-sup" data-act="link-sup" inputmode="numeric" placeholder="المورد 107" value="' + esc(L.sup || '') + '">' +
            '<input class="input" id="link-model" data-act="link-model" inputmode="numeric" placeholder="الموديل 716" value="' + esc(L.model || '') + '">' +
          '</div>' +
          '<div class="link-hint">' + (L.t && L.sup && L.model
            ? (trip ? '<span class="ok">' + esc(trip.name) + ' — ' + esc(itemCode(trip)) + '</span>' : '<span class="bad">مش في الكتالوج — اختار الصنف من القائمة فوق</span>')
            : '<span class="dim">النوع: ' + esc(nm('types', L.t) || '؟') + ' · المورد: ' + esc(nm('suppliers', L.sup) || '؟') + ' · الموديل: ' + esc(nm('models', L.model) || '؟') + '</span>') + '</div>' +
          (trip && !L.pid ? '<button class="btn sm gold" data-act="link-use-trip" data-id="' + trip.id + '">' + icon('check') + 'استخدم ' + esc(trip.name) + '</button>' : '') +
        '</div>' +
      '</div>' +
      (p ? '<div class="sep"></div><div class="link-picked"><div><b>' + esc(p.name) + '</b><span class="dim"> — ' + esc(itemCode(p) || '') + ' · ' + money(p.price) + ' ج.م</span></div>' +
        '<div class="link-lb">٢ · اختار المقاس اللي الباركود عليه</div>' +
        '<div class="size-grid">' + sortSizes(p.sizes).map((s) => '<button class="size-opt' + (L.size === s.size ? ' on' : '') + '" data-act="link-size" data-size="' + esc(s.size) + '">' +
          '<b>' + esc(s.size) + '</b><small>' + esc(s.barcode) + '</small></button>').join('') + '</div></div>' : '') +
      (L.err ? '<div class="link-err">' + esc(L.err) + '</div>' : '') +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="link-save"' + (p && (L.size || (L.t && L.sup && L.model)) ? '' : ' disabled') + '>' + icon('check') +
      ((L.t && L.sup && L.model && !String(L.code || '').trim()) ? 'اربط الأرقام بالصنف' : 'اربط الباركود بالصنف') + '</button>' +
      '<button class="btn ghost" data-act="close-modal">إلغاء</button></div>';
}
function linkPick(id) { UI.link.pid = id; UI.link.size = ''; openModal(linkBarcodeHTML(), 'wide'); }
function linkSave() {
  const L = UI.link || {};
  const p = L.pid ? prodById(L.pid) : null;
  const trip = (L.t && L.sup && L.model);
  if (!p) { toast('اختار الصنف من القائمة الأول', 'warn'); return; }
  if (!L.size && !trip) { toast('اختار المقاس الأول', 'warn'); return; }
  /* أرقام (نوع/مورد/موديل) → تتسجل كربط أرقام بالصنف، وتشتغل على طول في البيع */
  if (trip && !String(L.code || '').trim()) {
    DB().codeLinks = Array.isArray(DB().codeLinks) ? DB().codeLinks : [];
    const ex = DB().codeLinks.find((x) => String(x.t) === String(L.t) && String(x.sup) === String(L.sup) && String(x.m) === String(L.model));
    if (ex) ex.pid = p.id; else DB().codeLinks.push({ t: L.t, sup: L.sup, m: L.model, pid: p.id });
    if (L.size) { const v0 = p.sizes.find((z) => z.size === L.size); if (v0) p.sizes = p.sizes; }
    logAdd({ kind: 'link', pid: p.id, name: p.name, code: L.t + '/' + L.sup + '/' + L.model, note: 'ربط أرقام قديمة' });
    Store.save(); closeModal(); render();
    toast('اتربطت: ' + L.t + '/' + L.sup + '/' + L.model + ' → ' + p.name);
    return;
  }
  const v = p.sizes.find((s) => s.size === L.size);
  if (!v) { toast('المقاس مش موجود', 'bad'); return; }
  const code = String(L.code || '').trim();
  if (!code) { toast('مفيش باركود', 'bad'); return; }
  const owner = DB().products.find((x) => x.sizes.some((s) => String(s.barcode) === code && s !== v));
  if (owner) { UI.link.err = 'الباركود ده متسجل بالفعل على ' + owner.name; openModal(linkBarcodeHTML(), 'wide'); return; }
  p.alts = Array.isArray(p.alts) ? p.alts : [];
  if (v.barcode && v.barcode !== code) p.alts.push({ size: v.size, barcode: v.barcode });
  v.barcode = code;
  logAdd({ kind: 'link', pid: p.id, name: p.name, code: code, note: 'ربط باركود قديم' });
  Store.save(); closeModal(); render();
  toast('اتربط: ' + code + ' → ' + p.name + ' · ' + v.size);
}

/* ---------- حقول التقسيط في الفاتورة ---------- */
document.addEventListener('change', (e) => {
  const id = (e.target && e.target.id) || '';
  if (id === 'instDown' || id === 'instMonths') {
    if (id === 'instDown') UI.instDown = Math.max(0, Number(String(e.target.value).replace(/[^0-9.]/g, '')) || 0);
    else UI.instMonths = Math.max(1, Math.min(60, Number(String(e.target.value).replace(/[^0-9]/g, '')) || 1));
    UI.instMonthly = '';
    renderCart();
  } else if (id === 'instMonthly') {
    UI.instMonthly = String(e.target.value).replace(/[^0-9.]/g, '');
    const t = cartTotals();
    const down = Math.max(0, Math.min(t.total, Number(UI.instDown || 0)));
    const months = Math.max(1, Math.min(60, Number(UI.instMonths || 1)));
    const sum2 = document.getElementById('instSum');
    if (sum2) sum2.innerHTML = 'الباقي <b>' + money(Math.max(0, t.total - down)) + '</b> ج.م على <b>' + months + '</b> قسط × <b>' + money(Number(UI.instMonthly || 0)) + '</b> ج.م';
  }
});
