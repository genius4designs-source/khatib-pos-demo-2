/* ============ المرتجعات ============ */
const RET_REASONS = ['المقاس مش مناسب', 'عيب في الخياطة', 'اللون مختلف', 'تغيير رأي', 'قطعة تالفة'];
const RET_METHODS = { cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي' };

function retByNo(no) { return (DB().returns || []).find((r) => r.no === no); }
function saleByNo(no) { return DB().sales.find((s) => String(s.no).toLowerCase() === String(no).toLowerCase().trim()); }
function returnedQty(saleId, pid, size) {
  return sum((DB().returns || []).filter((r) => r.saleId === saleId),
    (r) => sum(r.items.filter((i) => i.pid === pid && i.size === size), (i) => i.qty));
}
function retToday(branch) {
  const d = new Date(); const k = dayKey(d);
  const list = (DB().returns || []).filter((r) => dayKey(new Date(r.ts)) === k && (!branch || r.branch === branch));
  return { n: list.length, total: sum(list, (r) => r.total) };
}

function renderReturns() {
  const all = (DB().returns || []).slice().sort((a, b) => b.ts - a.ts);
  const today = retToday(null);
  const todaySales = todayStats(null);
  const retRate = todaySales.total ? Math.round((today.total / todaySales.total) * 1000) / 10 : 0;
  const q = (UI.retQ || '').trim().toLowerCase();
  const list = q ? all.filter((r) => (r.no + ' ' + r.saleNo + ' ' + r.reason + ' ' + r.by).toLowerCase().includes(q)) : all;
  return '<div class="page-head"><div><h1>المرتجعات</h1><p>مرتجع بالفاتورة — بيرجّع القطعة للمخزون تلقائيًا وبيطبع إشعار مرتجع</p></div>' +
      '<button class="btn" data-act="a4" data-w="returns">' + icon('print') + 'طباعة A4</button>' +
      '<div class="actions"><button class="btn gold" data-act="ret-new">' + icon('refresh') + 'مرتجع جديد</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('refresh') + 'مرتجعات النهاردة</div><div class="v">' + today.n + '</div><div class="d">كل الفروع</div></div>' +
      '<div class="stat"><div class="k">' + icon('cash') + 'قيمة المرتجعات</div><div class="v" style="font-size:20px">' + money(today.total) + ' <small class="dim">ج.م</small></div><div class="d">النهاردة</div></div>' +
      '<div class="stat"><div class="k">' + icon('chart') + 'نسبة من المبيعات</div><div class="v">' + retRate + '%</div><div class="d">النهاردة</div></div>' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'إجمالي المرتجعات</div><div class="v">' + all.length + '</div><div class="d">' + money(sum(all, (r) => r.total)) + ' ج.م</div></div>' +
    '</div>' +
    '<div class="toolbar"><input class="input" id="retQ" placeholder="ابحث برقم المرتجع أو الفاتورة أو السبب..." value="' + esc(UI.retQ || '') + '"></div>' +
    '<div class="table-wrap"><table><thead><tr><th>المرتجع</th><th>الفاتورة الأصلية</th><th>التاريخ</th><th>الفرع</th><th>السبب</th><th>الرد</th><th class="num">القيمة</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map((r) =>
        '<tr><td><b>' + esc(r.no) + '</b><div class="dim" style="font-size:11px">' + r.items.length + ' صنف · ' + sum(r.items, (i) => i.qty) + ' قطعة</div></td>' +
        '<td class="muted">' + esc(r.saleNo || '—') + '</td>' +
        '<td class="muted" style="font-size:12px">' + fmtDT(new Date(r.ts)) + '</td>' +
        '<td>' + esc(branchName(r.branch)) + '</td>' +
        '<td class="muted">' + esc(r.reason || '—') + '</td>' +
        '<td>' + esc(RET_METHODS[r.method] || 'كاش') + '</td>' +
        '<td class="num">' + money(r.total) + '</td>' +
        '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="view-ret" data-id="' + r.id + '">عرض</button></td></tr>').join('')
        : '<tr><td colspan="8"><div class="empty">' + icon('refresh') + '<div>مفيش مرتجعات' + (q ? ' مطابقة للبحث' : '') + '<br><small class="dim">ابدأ بـ «مرتجع جديد» واختار الفاتورة</small></div></div></td></tr>') +
    '</tbody></table></div>';
}

/* ---------- خطوة ١: اختار الفاتورة ---------- */
function returnStart() {
  UI.ret = { saleId: null, rows: {}, reason: RET_REASONS[0], method: 'cash', q: '' };
  openModal(retPickHTML(), 'wide');
  setTimeout(() => { const el = $('#ret-inv'); if (el) el.focus(); }, 80);
}
function retPickHTML() {
  const q = (UI.ret.q || '').trim().toLowerCase();
  const sales = DB().sales.slice().sort((a, b) => b.ts - a.ts);
  const list = (q ? sales.filter((s) => String(s.no).toLowerCase().includes(q) || s.items.some((i) => String(i.barcode).includes(q))) : sales).slice(0, 40);
  return '<div class="modal-head"><h3>مرتجع جديد — اختار الفاتورة</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="scan-box"><span class="sb-ico">' + icon('receipt') + '</span>' +
        '<input class="input" id="ret-inv" placeholder="اكتب رقم الفاتورة (INV-1042) أو امسح باركود القطعة...">' +
        '<span class="dim" style="font-size:12px">أو اختار من آخر الفواتير تحت</span></div>' +
      '<div class="ret-list" id="ret-list">' + retSalesListHTML(list) + '</div>' +
    '</div>' +
    '<div class="modal-foot"><span class="dim" style="font-size:12px;align-self:center">المرتجع بيرجّع القطعة للمخزون تلقائيًا</span><span class="sp"></span><button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>';
}
function retSalesListHTML(list) {
  if (!list.length) return '<div class="empty">' + icon('search') + '<div>مفيش فواتير مطابقة</div></div>';
  return list.map((s) =>
    '<button class="ret-sale" data-act="ret-pick" data-id="' + s.id + '">' +
      '<span class="rs-no">' + esc(s.no) + '</span>' +
      '<span class="rs-meta">' + fmtDT(new Date(s.ts)) + ' · ' + esc(branchName(s.branch)) + '</span>' +
      '<span class="rs-items">' + sum(s.items, (i) => i.qty) + ' قطعة</span>' +
      '<span class="rs-tot">' + money(s.total) + ' ج.م</span>' +
      '<span class="go">' + icon('arrow') + '</span></button>').join('');
}
function retFilter(v) {
  UI.ret.q = v;
  const box = $('#ret-list');
  if (!box) return;
  const q = v.trim().toLowerCase();
  const sales = DB().sales.slice().sort((a, b) => b.ts - a.ts);
  const list = (q ? sales.filter((s) => String(s.no).toLowerCase().includes(q) || s.items.some((i) => String(i.barcode).includes(q))) : sales).slice(0, 40);
  box.innerHTML = retSalesListHTML(list);
}

/* ---------- خطوة ٢: اختار القطع ---------- */
function retPick(saleId) {
  const s = DB().sales.find((x) => x.id === saleId);
  if (!s) return;
  UI.ret.saleId = saleId;
  UI.ret.rows = {};
  openModal(retSheetHTML(), 'wide');
}
function retSheetHTML() {
  const s = DB().sales.find((x) => x.id === UI.ret.saleId);
  if (!s) return '<div class="modal-body"><div class="empty">الفاتورة مش موجودة</div></div>';
  const rows = s.items.map((it, i) => {
    const already = returnedQty(s.id, it.pid, it.size);
    const left = Math.max(0, it.qty - already);
    const picked = UI.ret.rows[i] || 0;
    return '<tr class="' + (left === 0 ? 'dim-row' : '') + '"><td><b>' + esc(it.name) + '</b><div class="dim" style="font-size:11px">' + esc(it.size) + ' · ' + esc(it.barcode) + '</div></td>' +
      '<td class="num">' + it.qty + '</td>' +
      '<td class="num">' + (already ? '<span class="stk low">' + already + '</span>' : '—') + '</td>' +
      '<td class="num">' + money(it.price) + '</td>' +
      '<td><div class="qty-stepper">' +
        '<button class="qs-btn" data-act="ret-qty" data-i="' + i + '" data-d="-1"' + (picked ? '' : ' disabled') + '>' + icon('minus') + '</button>' +
        '<b>' + picked + '</b>' +
        '<button class="qs-btn" data-act="ret-qty" data-i="' + i + '" data-d="1"' + (picked >= left ? ' disabled' : '') + '>' + icon('plus') + '</button>' +
      '</div></td>' +
      '<td class="num"><b>' + money(it.price * picked) + '</b></td></tr>';
  }).join('');
  let total = 0, qty = 0;
  s.items.forEach((it, i) => { const q = UI.ret.rows[i] || 0; total += it.price * q; qty += q; });
  return '<div class="modal-head"><h3>مرتجع من ' + esc(s.no) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="ret-head-info"><span>' + icon('receipt') + esc(s.no) + '</span><span>' + fmtDT(new Date(s.ts)) + '</span><span>' + esc(branchName(s.branch)) + '</span><span>' + money(s.total) + ' ج.م</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th class="num">اتباع</th><th class="num">رجع قبل كده</th><th class="num">السعر</th><th>هيرجع</th><th class="num">القيمة</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="ret-opts">' +
        '<label class="fl">سبب المرتجع<select class="input" id="ret-reason">' +
          RET_REASONS.map((r) => '<option' + (UI.ret.reason === r ? ' selected' : '') + '>' + r + '</option>').join('') +
          '</select></label>' +
        '<label class="fl">طريقة رد المبلغ<select class="input" id="ret-method">' +
          Object.keys(RET_METHODS).map((k) => '<option value="' + k + '"' + (UI.ret.method === k ? ' selected' : '') + '>' + RET_METHODS[k] + '</option>').join('') +
          '</select></label>' +
      '</div>' +
      '<div class="ret-sum"><span>' + qty + ' قطعة هترجع للمخزون</span><span class="big">' + money(total) + ' ج.م</span></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="ret-do"' + (qty ? '' : ' disabled') + '>' + icon('check') + 'تأكيد المرتجع وطبع الإشعار</button>' +
      '<button class="btn ghost" data-act="ret-new">' + icon('plus') + 'رجوع للفواتير</button></div>';
}
function retQty(i, d) {
  const s = DB().sales.find((x) => x.id === UI.ret.saleId);
  if (!s) return;
  const it = s.items[+i];
  const already = returnedQty(s.id, it.pid, it.size);
  const left = Math.max(0, it.qty - already);
  const cur = UI.ret.rows[+i] || 0;
  UI.ret.rows[+i] = clamp(cur + d, 0, left);
  const r = $('#ret-reason'); if (r) UI.ret.reason = r.value;
  const m = $('#ret-method'); if (m) UI.ret.method = m.value;
  openModal(retSheetHTML(), 'wide');
}

function retDo() {
  const s = DB().sales.find((x) => x.id === UI.ret.saleId);
  if (!s) return;
  const reasonEl = $('#ret-reason'); const reason = reasonEl ? reasonEl.value : UI.ret.reason;
  const methodEl = $('#ret-method'); const method = methodEl ? methodEl.value : UI.ret.method;
  const lines = [];
  s.items.forEach((it, i) => {
    const q = UI.ret.rows[i] || 0;
    if (!q) return;
    const already = returnedQty(s.id, it.pid, it.size);
    if (q > it.qty - already) { toast('كمية أكبر من المتاح للمرتجع في ' + it.name, 'bad'); return; }
    lines.push({ pid: it.pid, name: it.name, size: it.size, barcode: it.barcode, price: it.price, qty: q, cost: it.cost });
  });
  if (!lines.length) { toast('اختار قطعة واحدة على الأقل', 'warn'); return; }
  const seq = (DB().seq.ret || 1000) + 1;
  DB().seq.ret = seq;
  const ret = {
    id: uid('r'), no: 'RET-' + seq, ts: Date.now(), branch: s.branch, saleId: s.id, saleNo: s.no,
    items: lines, total: sum(lines, (l) => l.price * l.qty), reason: reason, method: method, by: myName(),
  };
  /* القطعة بترجع للمخزون */
  lines.forEach((l) => {
    const p = prodById(l.pid); const v = p ? (p.sizes.find((x) => x.size === l.size) || variantOf(p, l.barcode)) : null;
    if (v) addStock(v, s.branch, l.qty);
  });
  DB().returns.push(ret);
  actAdd({ kind: 'return', title: 'مرتجع ' + ret.no, ref: ret.id, amount: ret.total,
    detail: 'مرتجع على ' + (s.no || 'فاتورة') + ' — ' + (ret.lines || []).map((l) => l.name + ' ' + l.size + '×' + l.qty).join(' · ') });
  Store.save();
  closeModal();
  render();
  showReturn(ret, true);
  toast('المرتجع اتسجل — ' + ret.no);
}

/* ---------- إشعار المرتجع ٨٠ مم ---------- */
function returnReceiptHTML(r) {
  const st = DB().settings;
  const rows = r.items.map((l) =>
    '<tr><td style="text-align:right">' + esc(l.name) + '<br><small style="color:#666">' + esc(l.size) + '</small></td>' +
    '<td style="text-align:center">' + l.qty + '</td><td style="text-align:left">' + money(l.price * l.qty) + '</td></tr>').join('');
  return '<div class="receipt">' +
    '<div class="rc-head">' + (st.logo ? '<img src="' + st.logo + '" style="height:44px;margin:0 auto 6px;display:block" alt="">' : '') +
      '<div class="rc-brand">' + esc(st.shop) + '</div>' +
      '<div class="rc-sub">' + esc(st.tagline) + '</div>' +
      '<div class="rc-sub">' + esc(branchName(r.branch)) + ' — ' + esc(st.phone) + '</div></div>' +
    '<div class="rc-flag">إشعار مرتجع</div>' +
    '<div class="rc-meta"><span>' + fmtDT(new Date(r.ts)) + '</span><span>' + esc(r.no) + '</span></div>' +
    '<div class="rc-meta"><span>الفاتورة الأصلية: ' + esc(r.saleNo || '—') + '</span><span>الموظف: ' + esc(r.by || '—') + '</span></div>' +
    '<table class="rc-items"><thead><tr><th style="text-align:right">الصنف</th><th style="text-align:center">كمية</th><th style="text-align:left">إجمالي</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="rc-tot"><span>عدد القطع</span><span>' + sum(r.items, (i) => i.qty) + '</span></div>' +
    '<div class="rc-tot big"><span>المبلغ المرتجع</span><span>' + money(r.total) + ' ج.م</span></div>' +
    '<div class="rc-tot"><span>طريقة الرد</span><span>' + esc(RET_METHODS[r.method] || 'كاش') + '</span></div>' +
    '<div class="rc-tot"><span>السبب</span><span>' + esc(r.reason || '—') + '</span></div>' +
    '<div class="rc-barcode">' + code128SVG(String(r.no).replace('RET-', 'R'), { height: 34 }) + '</div>' +
    '<div class="rc-foot">المرتجع بيتم خلال ١٤ يوم بالفاتورة — ' + esc(st.shop) + '</div>' +
    '</div>';
}
function showReturn(r, fresh) {
  openModal(
    '<div class="modal-head"><h3>' + (fresh ? 'تم المرتجع — ' : 'مرتجع ') + esc(r.no) + '</h3>' +
      '<span class="chip ok">' + icon('check') + money(r.total) + ' ج.م</span>' +
      '<button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body" style="background:var(--panel-2)">' + returnReceiptHTML(r) + '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="print-ret" data-id="' + r.id + '">' + icon('print') + 'طباعة الإشعار</button>' +
      '<button class="btn" data-act="ret-pdf" data-id="' + r.id + '">' + icon('download') + 'PDF واتساب</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + '' + (fresh ? 'تم' : 'إغلاق') + '</button>' +
      '<span class="sp"></span><span class="dim" style="font-size:12px;align-self:center">ورق 80mm</span></div>');
}
function printReturn(id) {
  const r = (DB().returns || []).find((x) => x.id === id);
  if (!r) return;
  printReceiptHTML(returnReceiptHTML(r));
}
