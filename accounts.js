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
      '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="' + (isCust ? 'view-sale' : 'po-view') + '" data-id="' + r.id + '">' + icon('receipt') + 'عرض</button> ' +
        (balOf(r) ? '<button class="btn sm gold" data-act="pay-open" data-kind="' + kind + '" data-id="' + r.id + '">تسجيل دفعة</button>' : '<span class="stk">مسددة</span>') + '</td></tr>').join('')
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
      (isCust ? '<button class="btn gold" data-act="stmt-share" data-id="' + id + '">' + icon('download') + 'كشف PDF واتساب</button>' : '') +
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

/* ---------- سداد قسط ---------- */
function instPayForm(saleId, n) {
  const s = DB().sales.find((x) => x.id === saleId);
  if (!s || !s.inst) return;
  const it = s.inst.find((x) => Number(x.n) === Number(n));
  if (!it) return;
  const c = s.customerId ? custById(s.customerId) : null;
  const left = instLeft(it);
  openModal('<div class="modal-head"><h3>تسجيل سداد — قسط ' + it.n + ' من ' + esc(s.no) + '</h3>' +
      '<span class="chip">' + money(left) + ' ج.م</span><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="ret-head-info"><span>' + (c ? esc(c.name) : 'بدون عميل') + '</span>' +
        '<span>الاستحقاق ' + fmtDate(new Date(it.due)) + '</span><span>' + money(left) + ' متبقي من القسط</span></div>' +
      '<label class="fl">المبلغ<input class="input" id="inst-amt" data-num="1" inputmode="decimal" value="' + left + '"></label>' +
      '<label class="fl">طريقة الدفع<select class="input" id="inst-method"><option value="cash">كاش</option><option value="card">فيزا</option><option value="instapay">إنستاباي</option><option value="wallet">محفظة</option></select></label>' +
      '<div class="dim" style="font-size:11.5px">السداد بيتسجل باسم ' + esc(myName()) + ' وبيظهر في سجل النشاط وكشف حساب العميل.</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="inst-pay-do" data-id="' + saleId + '" data-n="' + it.n + '">' + icon('check') + 'تأكيد السداد</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
}
function instPayDo(saleId, n) {
  const s = DB().sales.find((x) => x.id === saleId);
  if (!s || !s.inst) return;
  const it = s.inst.find((x) => Number(x.n) === Number(n));
  if (!it) return;
  const amtEl = $('#inst-amt'), mEl = $('#inst-method');
  const amt = Number(amtEl ? amtEl.value : 0);
  const left = instLeft(it);
  if (!(amt > 0) || amt > left + 0.001) { toast('المبلغ أكبر من المتبقي في القسط (' + money(left) + ')', 'warn'); return; }
  const method = mEl ? mEl.value : 'cash';
  it.paid = instPaid(it) + amt;
  if (instLeft(it) <= 0) { it.paidAt = Date.now(); it.paidBy = myName(); }
  s.paid = paidOf(s) + amt;
  addPayment('customer', saleId, amt, method, 'قسط ' + it.n + ' — ' + s.no);
  actAdd({ kind: 'collect', title: 'سداد قسط ' + it.n + ' — ' + s.no, amount: amt, ref: saleId,
    detail: (s.customerName || (s.customerId && custById(s.customerId) ? custById(s.customerId).name : 'عميل')) +
      ' · ' + (method === 'cash' ? 'كاش' : method === 'card' ? 'فيزا' : method === 'instapay' ? 'إنستاباي' : 'محفظة') +
      ' · باقي على الفاتورة ' + money(balOf(s)) });
  Store.save(); closeModal(); render();
  toast('اتسجل سداد ' + money(amt) + ' ج.م — قسط ' + it.n);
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
  /* أقساط مستحقة أو متأخرة */
  DB().sales.filter((s) => s.inst && s.inst.length).forEach((s) => {
    const c = s.customerId ? custById(s.customerId) : null;
    s.inst.forEach((it) => {
      if (instLeft(it) <= 0) return;
      /* التنبيه بيبدأ ٣ أيام قبل الميعاد، والمتأخر بيفضل ظاهر لحد ما يتسدد */
      const soon = Number(it.due) - 3 * 86400000;
      if (Date.now() < soon) return;
      const late = Math.floor((Date.now() - Number(it.due)) / 86400000);
      const inDays = Math.ceil((Number(it.due) - Date.now()) / 86400000);
      out.push({
        kind: 'installment', icon: 'clock', tone: late > 0 ? 'bad' : 'warn',
        title: 'قسط ' + it.n + ' — ' + (c ? c.name : 'عميل') +
          (late > 0 ? ' (متأخر ' + late + ' يوم)' : (inDays > 0 ? ' (بعد ' + inDays + ' يوم)' : ' (النهاردة)')),
        sub: money(instLeft(it)) + ' ج.م · استحقاق ' + fmtDate(new Date(it.due)) + ' · ' + s.no,
        msg: 'أهلاً ' + (c ? c.name : '') + '، قسط ' + it.n + ' من فاتورة ' + s.no + ' استحق في ' + fmtDate(new Date(it.due)) + ' بمبلغ ' + money(instLeft(it)) + ' ج.م. تحب نبعتلك تفاصيل السداد؟',
        phone: c ? c.phone : '',
        act: ['inst-pay', it.n], sid: s.id, n: it.n,
      });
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
  const byKind = { installment: 'أقساط مستحقة ومتأخرة', stock: 'المخزون', supplier: 'مستحقات الموردين', customer: 'مستحقات العملاء', overdue: 'فواتير متأخرة' };
  const groups = ['installment', 'overdue', 'supplier', 'customer', 'stock'];
  return '<div class="page-head"><div><h1>التنبيهات</h1><p>كل اللي محتاج تصرف — وبزرار واتساب جاهز لكل واحد</p></div>' +
      '<button class="btn" data-act="a4" data-w="alerts">' + icon('print') + 'طباعة A4</button>' +
      '<div class="actions"><button class="btn ghost" data-act="nav" data-view="reports">' + icon('chart') + 'التقارير</button></div></div>' +
    (list.length ? groups.filter((g) => list.some((a) => a.kind === g)).map((g) =>
      '<div class="alerts-group"><h3>' + byKind[g] + ' <span class="chip">' + list.filter((a) => a.kind === g).length + '</span></h3>' +
        list.filter((a) => a.kind === g).map((a) =>
          '<div class="alert-row ' + a.tone + '"><span class="al-ico">' + icon(a.icon) + '</span>' +
            '<span class="al-txt"><b>' + esc(a.title) + '</b><small>' + esc(a.sub) + '</small></span>' +
            '<span class="al-act">' +
              '<button class="btn sm ghost" data-act="' + a.act[0] + '" data-id="' + a.act[1] + '"' + (a.sid ? ' data-sid="' + a.sid + '"' : '') + ' data-view="' + a.act[1] + '">' + (a.act[0] === 'inst-pay' ? 'تسجيل سداد' : 'فتح') + '</button>' +
              (a.phone ? '<button class="btn sm wa" data-act="wa-alert" data-msg="' + encodeURIComponent(a.msg) + '" data-phone="' + esc(a.phone) + '">' + icon('phone') + 'واتساب</button>' : '') +
            '</span></div>').join('') + '</div>').join('')
      : '<div class="card"><div class="empty">' + icon('check') + '<div>مفيش تنبيهات — كل حاجة تمام</div></div></div>');
}

/* ============ شاشة المستحقات: مين عليه باقي، إيه المستحق النهاردة، وإيه المتأخر ============ */
function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function receivablesData() {
  const todayStart = startOfDay(Date.now());
  const todayEnd = todayStart + 86400000;
  const out = [];
  (DB().customers || []).forEach((c) => {
    const sales = custSales(c.id);
    const bal = custBalance(c.id);
    const rows = [];
    sales.forEach((s) => (s.inst || []).forEach((it) => rows.push({ s: s, it: it })));
    const open = rows.filter((r) => instLeft(r.it) > 0);
    const late = open.filter((r) => Number(r.it.due) < todayStart);
    const todayDue = open.filter((r) => Number(r.it.due) >= todayStart && Number(r.it.due) < todayEnd);
    const next = open.slice().sort((a, b) => Number(a.it.due) - Number(b.it.due))[0] || null;
    const lateAmt = sum(late, (r) => instLeft(r.it));
    const todayAmt = sum(todayDue, (r) => instLeft(r.it));
    if (bal > 0 || open.length) out.push({ c: c, bal: bal, sales: sales.length, rows: rows, open: open, late: late, todayDue: todayDue, next: next, lateAmt: lateAmt, todayAmt: todayAmt });
  });
  out.sort((a, b) => (b.lateAmt - a.lateAmt) || (b.bal - a.bal));
  return out;
}
function receivablesTotals() {
  const d = receivablesData();
  return {
    customers: d.length,
    balance: sum(d, (x) => x.bal),
    lateAmt: sum(d, (x) => x.lateAmt),
    todayAmt: sum(d, (x) => x.todayAmt),
    lateN: sum(d, (x) => x.late.length),
    todayN: sum(d, (x) => x.todayDue.length),
  };
}
function instOverdueCount() {
  const todayStart = startOfDay(Date.now());
  let n = 0;
  (DB().sales || []).forEach((s) => (s.inst || []).forEach((it) => { if (instLeft(it) > 0 && Number(it.due) < todayStart) n++; }));
  return n;
}
function renderReceivables() {
  const list = receivablesData();
  const t = receivablesTotals();
  const lateRows = [];
  list.forEach((x) => x.late.forEach((r) => lateRows.push({ c: x.c, s: r.s, it: r.it })));
  lateRows.sort((a, b) => Number(a.it.due) - Number(b.it.due));
  const todayRows = [];
  list.forEach((x) => x.todayDue.forEach((r) => todayRows.push({ c: x.c, s: r.s, it: r.it })));

  return '<div class="page-head"><div><h1>المستحقات</h1><p>مين عليه باقي، القسط المستحق النهاردة، والمتأخر — وتسجيل السداد من هنا على طول</p></div>' +
      '<div class="actions"><button class="btn" data-act="a4" data-w="receivables">' + icon('print') + 'طباعة A4</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('cash') + 'إجمالي المستحق</div><div class="v" style="font-size:20px">' + money(t.balance) + '</div><div class="d">' + t.customers + ' عميل عليهم باقي</div></div>' +
      '<div class="stat"><div class="k">' + icon('clock') + 'مستحق النهاردة</div><div class="v" style="font-size:20px">' + money(t.todayAmt) + '</div><div class="d">' + t.todayN + ' قسط</div></div>' +
      '<div class="stat"><div class="k">' + icon('alert') + 'متأخر</div><div class="v" style="font-size:20px;color:' + (t.lateAmt ? 'var(--bad)' : 'var(--ok)') + '">' + money(t.lateAmt) + '</div><div class="d">' + t.lateN + ' قسط متأخر</div></div>' +
      '<div class="stat"><div class="k">' + icon('users') + 'عملاء أقساط</div><div class="v">' + sum(list, (x) => x.open.length ? 1 : 0) + '</div><div class="d">فيهم ' + list.filter((x) => x.late.length).length + ' متأخرين</div></div>' +
    '</div>' +

    (lateRows.length ? '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>' + icon('alert') + 'متأخر — محتاج تحصيل</h3><span class="chip bad">' + lateRows.length + ' قسط</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>العميل</th><th>الفاتورة</th><th>القسط</th><th>الاستحقاق</th><th class="num">المتبقي</th><th></th></tr></thead><tbody>' +
      lateRows.slice(0, 40).map((r) => {
        const late = Math.floor((startOfDay(Date.now()) - startOfDay(r.it.due)) / 86400000);
        return '<tr><td><b>' + esc(r.c.name) + '</b><div class="dim" style="font-size:11px;direction:ltr;text-align:right">' + esc(r.c.phone || '') + '</div></td>' +
          '<td class="muted" style="font-size:12px">' + esc(r.s.no) + '</td>' +
          '<td>' + r.it.n + '</td>' +
          '<td class="muted" style="font-size:12px;color:var(--bad)">' + fmtDate(new Date(r.it.due)) + ' <span class="tag bad">متأخر ' + late + ' يوم</span></td>' +
          '<td class="num"><b>' + money(instLeft(r.it)) + '</b></td>' +
          '<td style="text-align:left;white-space:nowrap">' +
            '<button class="btn sm gold" data-act="inst-pay" data-sid="' + r.s.id + '" data-id="' + r.it.n + '">تسجيل سداد</button> ' +
            '<button class="btn sm ghost" data-act="cust-open" data-id="' + r.c.id + '">العميل</button></td></tr>';
      }).join('') + '</tbody></table></div></div>' : '') +

    (todayRows.length ? '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>' + icon('clock') + 'مستحق النهاردة</h3><span class="chip gold">' + todayRows.length + ' قسط</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>العميل</th><th>الفاتورة</th><th>القسط</th><th class="num">المتبقي</th><th></th></tr></thead><tbody>' +
      todayRows.map((r) => '<tr><td><b>' + esc(r.c.name) + '</b></td><td class="muted" style="font-size:12px">' + esc(r.s.no) + '</td>' +
        '<td>' + r.it.n + '</td><td class="num"><b>' + money(instLeft(r.it)) + '</b></td>' +
        '<td style="text-align:left"><button class="btn sm gold" data-act="inst-pay" data-sid="' + r.s.id + '" data-id="' + r.it.n + '">تسجيل سداد</button></td></tr>').join('') +
      '</tbody></table></div></div>' : '') +

    '<div class="panel"><div class="panel-head"><h3>' + icon('users') + 'كل العملاء اللي عليهم باقي</h3>' +
        '<div class="more"><input class="input sm" id="recQ" placeholder="دوّر بالاسم أو التليفون" value="' + esc(UI.recQ || '') + '"></div></div>' +
      '<div class="table-wrap"><table><thead><tr><th>العميل</th><th>التليفون</th><th class="num">إجمالي عليه</th><th class="num">مدفوع</th><th>أقرب استحقاق</th><th class="num">متأخر</th><th></th></tr></thead><tbody>' +
      (function () {
        const q = String(UI.recQ || '').trim().toLowerCase();
        const rows = q ? list.filter((x) => (x.c.name + ' ' + (x.c.phone || '')).toLowerCase().includes(q)) : list;
        if (!rows.length) return '<tr><td colspan="7"><div class="empty">' + icon('check') + '<div>مفيش مستحقات — كل العملاء مسددين</div></div></td></tr>';
        return rows.map((x) => '<tr><td><b>' + esc(x.c.name) + '</b></td>' +
          '<td class="muted" style="direction:ltr;text-align:right">' + esc(x.c.phone || '—') + '</td>' +
          '<td class="num"><b>' + money(x.bal) + '</b></td>' +
          '<td class="num" style="color:var(--ok)">' + money(custPaidTotal(x.c.id)) + '</td>' +
          '<td class="muted" style="font-size:12px">' + (x.next ? fmtDate(new Date(x.next.it.due)) + (x.next.it ? ' · قسط ' + x.next.it.n : '') : '—') + '</td>' +
          '<td class="num">' + (x.lateAmt ? '<b style="color:var(--bad)">' + money(x.lateAmt) + '</b>' : '<span class="dim">—</span>') + '</td>' +
          '<td style="text-align:left;white-space:nowrap">' +
            '<button class="btn sm ghost" data-act="cust-open" data-id="' + x.c.id + '">تفاصيل</button> ' +
            '<button class="btn sm ghost" data-act="statement" data-kind="customer" data-id="' + x.c.id + '">كشف</button> ' +
            (x.c.phone ? '<button class="btn sm wa" data-act="wa-alert" data-phone="' + esc(x.c.phone) + '" data-msg="' + encodeURIComponent('أهلاً ' + x.c.name + '، فاضل ' + money(x.bal) + ' ج.م من حسابك في ' + DB().settings.shop + '. تحب نبعتلك تفاصيل الأقساط؟') + '">' + icon('phone') + '</button>' : '') +
          '</td></tr>').join('');
      })() +
      '</tbody></table></div></div>';
}

/* بحث شاشة المستحقات */
document.addEventListener('input', (e) => {
  if ((e.target && e.target.id) === 'recQ') {
    UI.recQ = e.target.value;
    render();
    const f = $('#recQ'); if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (er) {} }
  }
});
