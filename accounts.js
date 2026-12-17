/* ============ الحسابات (موردين/عملاء) والتنبيهات ============ */
const paidOf = (x) => Number(x && x.paid != null ? x.paid : (x && x.total) || 0);
const balOf = (x) => Math.max(0, Number(x.total || 0) - paidOf(x));

function custBalance(id) { return sum(custSales(id), (s) => balOf(s)); }
function supBalance(id) { return sum(supPurchases(id), (p) => balOf(p)); }
function custPaidTotal(id) { return sum(custSales(id), (s) => paidOf(s)); }
function supPaidTotal(id) { return sum(supPurchases(id), (p) => paidOf(p)); }

function addPayment(kind, refId, amount, method, note) {
  const amt = Number(amount) || 0;
  if (amt <= 0) { toast('اكتب مبلغ صحيح', 'warn'); return false; }
  DB().payments = DB().payments || [];
  DB().payments.push({ id: uid('pay'), kind: kind, refId: refId, amount: amt, ts: Date.now(), by: myName(), method: method || 'cash', note: note || '' });
  Store.save();
  return true;
}

/* ---------- كشف حساب ---------- */
function statementHTML(kind, id) {
  const isCust = kind === 'customer';
  const rows = isCust ? custSales(id).slice().reverse() : supPurchases(id).slice().reverse();
  const total = sum(rows, (r) => r.total);
  const paid = sum(rows, (r) => paidOf(r));
  const bal = Math.max(0, total - paid);
  return '<div class="sup-detail-top"><div><span class="dim">إجمالي ' + (isCust ? 'المشتريات' : 'التوريد') + '</span><b>' + money(total) + '</b></div>' +
    '<div><span class="dim">المدفوع</span><b style="color:var(--ok)">' + money(paid) + '</b></div>' +
    '<div><span class="dim">' + (isCust ? 'عليه' : 'ليه') + '</span><b style="color:' + (bal ? 'var(--bad)' : 'var(--ok)') + '">' + money(bal) + '</b></div>' +
    '<div><span class="dim">عدد الفواتير</span><b>' + rows.length + '</b></div></div>' +
    '<div class="table-wrap"><table><thead><tr><th>المستند</th><th>التاريخ</th><th class="num">الإجمالي</th><th class="num">المدفوع</th><th class="num">المتبقي</th><th></th></tr></thead><tbody>' +
    (rows.length ? rows.map((r) => '<tr><td><b>' + esc(r.no) + '</b></td><td class="muted" style="font-size:12px">' + fmtDate(new Date(r.ts)) + '</td>' +
      '<td class="num">' + money(r.total) + '</td><td class="num">' + money(paidOf(r)) + '</td>' +
      '<td class="num">' + (balOf(r) ? '<b style="color:var(--bad)">' + money(balOf(r)) + '</b>' : '—') + '</td>' +
      '<td style="text-align:left">' + (balOf(r) ? '<button class="btn sm gold" data-act="pay-open" data-kind="' + kind + '" data-id="' + r.id + '">تسجيل دفعة</button>' : '<span class="stk">مسددة</span>') + '</td></tr>').join('')
      : '<tr><td colspan="6"><div class="empty">مفيش حركات</div></td></tr>') +
    '</tbody></table></div>';
}
function openStatement(kind, id) {
  const isCust = kind === 'customer';
  const o = isCust ? custById(id) : supById(id);
  if (!o) return;
  openModal('<div class="modal-head"><h3>كشف حساب — ' + esc(o.name) + '</h3><span class="chip">' + (isCust ? 'عميل' : 'مورد') + '</span><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' + statementHTML(kind, id) + '</div>' +
    '<div class="modal-foot">' +
      '<button class="btn wa" data-act="wa-statement" data-kind="' + kind + '" data-id="' + id + '">' + icon('phone') + 'إرسال الكشف واتساب</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>', 'wide');
}
function payForm(kind, refId) {
  const isCust = kind === 'customer';
  const rec = isCust ? DB().sales.find((s) => s.id === refId) : (DB().purchases || []).find((p) => p.id === refId);
  if (!rec) return;
  const left = balOf(rec);
  openModal('<div class="modal-head"><h3>تسجيل دفعة — ' + esc(rec.no) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="ret-head-info"><span>' + money(rec.total) + ' ج.م الإجمالي</span><span>' + money(paidOf(rec)) + ' مدفوع</span><span>' + money(left) + ' متبقي</span></div>' +
      '<label class="fl">المبلغ<input class="input" id="pay-amt" data-num="1" inputmode="decimal" value="' + left + '"></label>' +
      '<label class="fl">طريقة الدفع<select class="input" id="pay-method"><option value="cash">كاش</option><option value="card">فيزا</option><option value="instapay">إنستاباي</option><option value="wallet">محفظة</option></select></label>' +
      '<div class="dim" style="font-size:11.5px">الدفعة بتتسجل باسم ' + esc(myName()) + ' وبتظهر في كشف الحساب.</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="pay-do" data-kind="' + kind + '" data-id="' + refId + '">تأكيد الدفعة</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
}
function payDo(kind, refId) {
  const amtEl = $('#pay-amt'), mEl = $('#pay-method');
  const amt = Number(amtEl ? amtEl.value : 0);
  const isCust = kind === 'customer';
  const rec = isCust ? DB().sales.find((s) => s.id === refId) : (DB().purchases || []).find((p) => p.id === refId);
  if (!rec) return;
  const left = balOf(rec);
  if (amt <= 0 || amt > left + 0.001) { toast('المبلغ أكبر من المتبقي (' + money(left) + ')', 'warn'); return; }
  rec.paid = paidOf(rec) + amt;
  addPayment(kind, refId, amt, mEl ? mEl.value : 'cash');
  Store.save();
  closeModal(); render();
  toast('الدفعة اتسجلت — ' + money(amt) + ' ج.م');
}

/* ---------- التنبيهات ---------- */
function alertsList() {
  const out = [];
  const low = DB().products.filter((p) => prodQty(p) <= p.low);
  low.slice(0, 6).forEach((p) => out.push({
    kind: 'stock', icon: 'alert', tone: 'warn',
    title: p.name + ' — باقي ' + prodQty(p) + ' قطعة',
    sub: 'تحت حد الطلب (' + p.low + ')',
    msg: 'تنبيه مخزون: ' + p.name + ' باقي ' + prodQty(p) + ' قطعة بس في ' + DB().settings.shop + '. محتاج طلب من المورد.',
    act: ['nav', 'stock'],
  }));
  (DB().suppliers || []).forEach((s) => {
    const b = supBalance(s.id);
    if (b > 0) out.push({
      kind: 'supplier', icon: 'cash', tone: 'bad',
      title: 'مستحق للمورد ' + s.name,
      sub: money(b) + ' ج.م متبقي من ' + supPurchases(s.id).length + ' فاتورة',
      msg: 'أهلاً ' + s.name + '، عندنا مستحق ' + money(b) + ' ج.م في ' + DB().settings.shop + '. هنرتب الدفعة قريب.',
      phone: s.phone, act: ['sup-open', s.id], extra: ['statement', 'supplier', s.id],
    });
  });
  (DB().customers || []).forEach((c) => {
    const b = custBalance(c.id);
    if (b > 0) out.push({
      kind: 'customer', icon: 'users', tone: 'warn',
      title: 'عليه متبقي: ' + c.name,
      sub: money(b) + ' ج.م من ' + custSales(c.id).filter((s) => balOf(s) > 0).length + ' فاتورة',
      msg: 'أهلاً ' + c.name + '، فاضل ' + money(b) + ' ج.م من فاتورتك في ' + DB().settings.shop + '. شكراً ليك 🌿',
      phone: c.phone, act: ['cust-open', c.id], extra: ['statement', 'customer', c.id],
    });
  });
  DB().sales.filter((s) => balOf(s) > 0 && (Date.now() - s.ts) > 30 * 86400000).forEach((s) => {
    const c = s.customerId ? custById(s.customerId) : null;
    out.push({
      kind: 'overdue', icon: 'clock', tone: 'bad',
      title: 'فاتورة آجلة عدّت ٣٠ يوم — ' + s.no,
      sub: (c ? c.name + ' · ' : '') + money(balOf(s)) + ' ج.م · ' + fmtDate(new Date(s.ts)),
      msg: 'أهلاً ' + (c ? c.name : '') + '، فاتورة ' + s.no + ' من ' + fmtDate(new Date(s.ts)) + ' فاضل فيها ' + money(balOf(s)) + ' ج.م. تحب نبعتلك التفاصيل؟',
      phone: c ? c.phone : '', act: ['view-sale', s.id],
    });
  });
  return out;
}
function alertsCount() { return alertsList().length; }

function renderAlerts() {
  const list = alertsList();
  const byKind = { stock: 'المخزون', supplier: 'مستحقات الموردين', customer: 'مستحقات العملاء', overdue: 'فواتير متأخرة' };
  const groups = ['overdue', 'supplier', 'customer', 'stock'];
  return '<div class="page-head"><div><h1>التنبيهات</h1><p>كل اللي محتاج تصرف — وبزرار واتساب جاهز لكل واحد</p></div>' +
      '<button class="btn" data-act="a4" data-w="alerts">' + icon('print') + 'طباعة A4</button>' +
      '<div class="actions"><button class="btn ghost" data-act="nav" data-view="reports">' + icon('chart') + 'التقارير</button></div></div>' +
    (list.length ? groups.filter((g) => list.some((a) => a.kind === g)).map((g) =>
      '<div class="alerts-group"><h3>' + byKind[g] + ' <span class="chip">' + list.filter((a) => a.kind === g).length + '</span></h3>' +
        list.filter((a) => a.kind === g).map((a) =>
          '<div class="alert-row ' + a.tone + '"><span class="al-ico">' + icon(a.icon) + '</span>' +
            '<span class="al-txt"><b>' + esc(a.title) + '</b><small>' + esc(a.sub) + '</small></span>' +
            '<span class="al-act">' +
              '<button class="btn sm ghost" data-act="' + a.act[0] + '" data-id="' + a.act[1] + '" data-view="' + a.act[1] + '">فتح</button>' +
              (a.phone ? '<button class="btn sm wa" data-act="wa-alert" data-msg="' + encodeURIComponent(a.msg) + '" data-phone="' + esc(a.phone) + '">' + icon('phone') + 'واتساب</button>' : '') +
            '</span></div>').join('') + '</div>').join('')
      : '<div class="card"><div class="empty">' + icon('check') + '<div>مفيش تنبيهات — كل حاجة تمام</div></div></div>');
}
