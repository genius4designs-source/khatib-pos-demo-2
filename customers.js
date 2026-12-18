/* ============ العملاء + واتساب (click-to-chat) ============ */
const custById = (id) => (DB().customers || []).find((c) => c.id === id);
function custSales(id) { return DB().sales.filter((s) => s.customerId === id).sort((a, b) => b.ts - a.ts); }
function custTotal(id) { return sum(custSales(id), (s) => s.total); }
function custLast(id) { const l = custSales(id); return l.length ? l[0].ts : 0; }

/* ---------- أرقام واتساب ---------- */
function waNum(phone) {
  let d = String(phone || '').replace(/[^\d]/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20')) return d;
  if (d.startsWith('0')) return '20' + d.slice(1);
  if (d.length === 10 && d.startsWith('1')) return '20' + d;
  return d;
}
function waLink(phone, text) {
  const n = waNum(phone);
  if (!n) return '';
  return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text || '');
}
function waOpen(phone, text) {
  const l = waLink(phone, text);
  if (!l) { toast('مفيش رقم صحيح للعميل', 'warn'); return false; }
  window.open(l, '_blank', 'noopener');
  return true;
}
function waMsgInvoice(c, s) {
  const st = DB().settings;
  return 'أهلاً ' + (c ? c.name : '') + ' 👋\n' +
    'فاتورتك من ' + st.shop + ' — ' + branchName(s.branch) + '\n' +
    'رقم الفاتورة: ' + s.no + '\n' +
    'التاريخ: ' + fmtDate(new Date(s.ts)) + '\n' +
    'الإجمالي: ' + money(s.total) + ' ج.م\n' +
    'القطع: ' + s.items.map((i) => i.name + ' (' + i.size + ')').join('، ') + '\n\n' +
    'شكراً لزيارتك 🌿';
}
function waMsgOffer(c, pct, days) {
  const st = DB().settings;
  const p = pct || 10, d = days || 3;
  return 'أهلاً ' + (c ? c.name : '') + ' 🌿\n' +
    'عندنا عرض خاص ليك في ' + st.shop + ' — خصم ' + p + '% على المجموعة الجديدة.\n' +
    'العرض ساري ' + d + ' أيام بس.\n' +
    'تحب نحجزلك مقاسك؟';
}
function waMsgGreet(c) {
  const st = DB().settings;
  return 'أهلاً ' + (c ? c.name : '') + ' 🌿\n' + 'وحشتينا في ' + st.shop + ' — في وصول جديد نزل النهاردة، تحبي نبعتلك الصور؟';
}

/* ---------- شاشة العملاء ---------- */
function renderCustomers() {
  const all = (DB().customers || []).slice();
  const q = (UI.custQ || '').trim().toLowerCase();
  const list = q ? all.filter((c) => (c.name + ' ' + (c.phone || '')).toLowerCase().includes(q)) : all;
  const withSales = all.map((c) => ({ c, n: custSales(c.id).length, t: custTotal(c.id), last: custLast(c.id) }));
  const activeMonth = withSales.filter((x) => x.last && x.last > Date.now() - 30 * 86400000).length;
  const best = withSales.slice().sort((a, b) => b.t - a.t)[0];
  const avgTicket = withSales.length ? Math.round(sum(withSales, (x) => x.t) / Math.max(1, sum(withSales, (x) => x.n))) : 0;
  const sel = UI.custSel || new Set();
  return '<div class="page-head"><div><h1>العملاء</h1><p>كل عميل بتاريخه وفواتيره — وواتساب على طول من غير أي اشتراك</p></div>' +
      '<button class="btn" data-act="a4" data-w="customers">' + icon('print') + 'طباعة A4</button>' +
      '<div class="actions"><button class="btn" data-act="cust-new">' + icon('plus') + 'عميل جديد</button>' +
      '<button class="btn gold" data-act="cust-offer"' + (sel.size ? '' : ' disabled') + '>' + icon('phone') + 'إرسال عرض (' + sel.size + ')</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('users') + 'العملاء</div><div class="v">' + all.length + '</div><div class="d">' + activeMonth + ' اشتروا آخر ٣٠ يوم</div></div>' +
      '<div class="stat"><div class="k">' + icon('cash') + 'متوسط الفاتورة</div><div class="v" style="font-size:20px">' + money(avgTicket) + ' <small class="dim">ج.م</small></div><div class="d">لكل عميل</div></div>' +
      '<div class="stat"><div class="k">' + icon('spark') + 'أفضل عميل</div><div class="v" style="font-size:17px">' + esc(best ? best.c.name : '—') + '</div><div class="d">' + (best ? money(best.t) + ' ج.م' : '') + '</div></div>' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'فواتير مربوطة بعملاء</div><div class="v">' + DB().sales.filter((s) => s.customerId).length + '</div><div class="d">من ' + DB().sales.length + ' فاتورة</div></div>' +
    '</div>' +
    '<div class="toolbar"><input class="input" id="custQ" placeholder="ابحث بالاسم أو التليفون..." value="' + esc(UI.custQ || '') + '">' +
      '<button class="btn sm ghost" data-act="cust-select-all">' + icon('check') + '' + (sel.size === list.length && list.length ? 'إلغاء التحديد' : 'تحديد الكل') + '</button></div>' +
    '<div class="table-wrap"><table><thead><tr><th style="width:34px"></th><th>العميل</th><th>التليفون</th><th class="num">فواتير</th><th>آخر زيارة</th><th class="num">إجمالي اشترى</th><th>واتساب</th><th>إجراءات</th></tr></thead><tbody>' +
      (list.length ? list.map((c) => {
        const n = custSales(c.id).length, t = custTotal(c.id), last = custLast(c.id);
        const on = sel.has(c.id);
        return '<tr><td><input type="checkbox" class="cb" data-act="cust-sel" data-id="' + c.id + '"' + (on ? ' checked' : '') + '></td>' +
          '<td><div class="cell-user"><span class="u-av sm">' + esc(initial(c.name)) + '</span><span><b>' + esc(c.name) + '</b>' + (c.notes ? '<div class="dim" style="font-size:11px">' + esc(c.notes) + '</div>' : '') + '</span></div></td>' +
          '<td class="muted" style="direction:ltr;text-align:right">' + esc(c.phone || '—') + '</td>' +
          '<td class="num">' + n + '</td>' +
          '<td class="muted" style="font-size:12px">' + (last ? fmtDate(new Date(last)) : 'لسه مشتراش') + '</td>' +
          '<td class="num"><b>' + money(t) + '</b></td>' +
          '<td><button class="btn sm wa" data-act="cust-wa" data-id="' + c.id + '">' + icon('phone') + 'واتساب</button></td>' +
          '<td><button class="btn sm ghost" data-act="cust-open" data-id="' + c.id + '">تفاصيل</button></td></tr>';
      }).join('') : '<tr><td colspan="8"><div class="empty">' + icon('users') + '<div>مفيش عملاء' + (q ? ' مطابقين للبحث' : '') + '<br><small class="dim">ابدأ بـ «عميل جديد» أو اربط عميل من شاشة البيع</small></div></div></td></tr>') +
    '</tbody></table></div>';
}

function customerForm(id) {
  const c = id ? custById(id) : null;
  openModal('<div class="modal-head"><h3>' + (c ? 'تعديل عميل' : 'عميل جديد') + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<label class="fl">الاسم<input class="input" id="c-name" value="' + esc(c ? c.name : '') + '" placeholder="اسم العميل"></label>' +
      '<label class="fl">التليفون (واتساب)<input class="input" id="c-phone" data-num="1" inputmode="numeric" value="' + esc(c ? (c.phone || '') : '') + '" placeholder="01xxxxxxxxx"></label>' +
      '<label class="fl">ملاحظات<input class="input" id="c-notes" value="' + esc(c ? (c.notes || '') : '') + '" placeholder="مقاسها، ألوان بتفضلها، مناسبة قريبة..."></label>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="save-cust" data-id="' + (c ? c.id : '') + '">' + icon('check') + 'حفظ</button>' +
      (c ? '<button class="btn danger ghost" data-act="del-cust" data-id="' + c.id + '">حذف</button>' : '') +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
}
function saveCustomer(id) {
  const name = ($('#c-name').value || '').trim();
  const phone = ($('#c-phone').value || '').trim();
  const notes = ($('#c-notes').value || '').trim();
  if (!name) { toast('اكتب اسم العميل', 'warn'); return; }
  if (id) Object.assign(custById(id), { name, phone, notes });
  else DB().customers.push({ id: uid('c'), name, phone, notes, since: Date.now() });
  Store.save(); closeModal(); render(); toast('اتحفظ');
  const pick = UI.pickCustFor;
  if (pick) { UI.pickCustFor = null; }
}
function delCustomer(id) {
  DB().customers = DB().customers.filter((c) => c.id !== id);
  DB().sales.forEach((s) => { if (s.customerId === id) delete s.customerId; });
  Store.save(); closeModal(); render(); toast('اتحذف');
}
function toggleCustSel(id) {
  UI.custSel = UI.custSel || new Set();
  if (UI.custSel.has(id)) UI.custSel.delete(id); else UI.custSel.add(id);
  render();
}
function custSelectAll() {
  const all = DB().customers || [];
  UI.custSel = (UI.custSel && UI.custSel.size === all.length) ? new Set() : new Set(all.map((c) => c.id));
  render();
}

/* ---------- تفاصيل عميل ---------- */
function customerDetail(id) {
  const c = custById(id); if (!c) return;
  const sales = custSales(id);
  const last = sales[0];
  openModal('<div class="modal-head"><h3>' + esc(c.name) + '</h3><span class="chip">' + sales.length + ' فاتورة</span><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="sup-detail-top"><div><span class="dim">التليفون</span><b style="direction:ltr;text-align:right">' + esc(c.phone || '—') + '</b></div>' +
        '<div><span class="dim">إجمالي اشترى</span><b>' + money(custTotal(id)) + ' ج.م</b></div>' +
        '<div><span class="dim">عدد الفواتير</span><b>' + sales.length + '</b></div>' +
        '<div><span class="dim">مدفوع</span><b style="color:var(--ok)">' + money(custPaidTotal(id)) + ' ج.م</b></div>' +
        '<div><span class="dim">متبقي عليه</span><b style="color:var(--bad)">' + money(typeof custBalance === 'function' ? custBalance(id) : 0) + '</b></div></div>' +
      custInstHTML(id) +
      (c.notes ? '<div class="sup-note" style="margin-bottom:12px">' + esc(c.notes) + '</div>' : '') +
      '<div class="wa-row">' +
        '<button class="btn" data-act="statement" data-kind="customer" data-id="' + id + '">' + icon('receipt') + 'كشف حساب</button>' +
        '<button class="btn wa" data-act="wa-offer-one" data-id="' + c.id + '">' + icon('phone') + 'عرض خصم</button>' +
        '<button class="btn wa" data-act="wa-greet-one" data-id="' + c.id + '">' + icon('phone') + 'رسالة تهنئة / جديد</button>' +
        (last ? '<button class="btn wa" data-act="wa-invoice" data-id="' + last.id + '">' + icon('receipt') + 'إرسال آخر فاتورة</button>' : '') +
      '</div>' +
      '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>الفاتورة</th><th>التاريخ</th><th class="num">قطع</th><th class="num">الإجمالي</th><th></th></tr></thead><tbody>' +
        (sales.length ? sales.map((s) => '<tr><td><b>' + esc(s.no) + '</b></td><td class="muted" style="font-size:12px">' + fmtDT(new Date(s.ts)) + '</td>' +
          '<td class="num">' + sum(s.items, (i) => i.qty) + '</td><td class="num">' + money(s.total) + '</td>' +
          '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="view-sale" data-id="' + s.id + '">' + icon('receipt') + 'عرض</button> ' +
          '<button class="btn sm wa" data-act="wa-invoice" data-id="' + s.id + '">' + icon('phone') + '</button></td></tr>').join('')
          : '<tr><td colspan="5"><div class="empty">مفيش فواتير للعميل ده</div></td></tr>') +
      '</tbody></table></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="edit-cust" data-id="' + id + '">تعديل بيانات العميل</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>', 'wide');
}

/* أقساط العميل: كل قسط بتاريخه وحالته وزرار سداد */
function custInstHTML(id) {
  const rows = [];
  custSales(id).forEach((s) => {
    (s.inst || []).forEach((it) => rows.push({ s: s, it: it }));
  });
  if (!rows.length) return '';
  rows.sort((a, b) => Number(a.it.due) - Number(b.it.due));
  const left = sum(rows, (r) => instLeft(r.it));
  return '<div class="inst-sec"><div class="inst-sec-h">' + icon('cash') + 'الأقساط <span class="chip">' + rows.length + ' قسط · باقي ' + money(left) + ' ج.م</span></div>' +
    '<div class="table-wrap"><table><thead><tr><th>القسط</th><th>الفاتورة</th><th>الاستحقاق</th><th class="num">المبلغ</th><th class="num">المسدد</th><th>الحالة</th><th></th></tr></thead><tbody>' +
    rows.map((r) => {
      const st = instState(r.it);
      return '<tr><td><b>' + r.it.n + '</b></td><td class="muted" style="font-size:12px">' + esc(r.s.no) + '</td>' +
        '<td class="muted" style="font-size:12px">' + fmtDate(new Date(r.it.due)) + '</td>' +
        '<td class="num">' + money(r.it.amount) + '</td><td class="num">' + money(instPaid(r.it)) + '</td>' +
        '<td><span class="tag ' + (st.tone === 'ok' ? 'ok' : st.tone === 'bad' ? 'bad' : '') + '">' + st.label + '</span></td>' +
        '<td style="text-align:left">' + (instLeft(r.it) > 0
          ? '<button class="btn sm gold" data-act="inst-pay" data-sid="' + r.s.id + '" data-id="' + r.it.n + '">تسجيل سداد</button>'
          : '<span class="dim" style="font-size:11px">' + (r.it.paidAt ? fmtDate(new Date(r.it.paidAt)) : '') + '</span>') + '</td></tr>';
    }).join('') +
    '</tbody></table></div></div>';
}

/* ---------- ربط العميل بالفاتورة ---------- */
function pickCustomer() {
  const all = DB().customers || [];
  openModal('<div class="modal-head"><h3>اختار العميل</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="scan-box"><span class="sb-ico">' + icon('users') + '</span>' +
        '<input class="input" id="pc-q" placeholder="ابحث بالاسم أو التليفون..." autofocus></div>' +
      '<div class="ret-list" id="pc-list" style="margin-top:10px">' + pcListHTML(all) + '</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn" data-act="cust-new">' + icon('plus') + 'عميل جديد</button>' +
      '<span class="sp"></span><button class="btn ghost" data-act="cart-clear-cust">من غير عميل</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
}
function pcListHTML(list) {
  if (!list.length) return '<div class="empty">' + icon('users') + '<div>مفيش عملاء</div></div>';
  return list.slice(0, 30).map((c) => {
    const n = custSales(c.id).length;
    return '<button class="ret-sale" data-act="cust-pick" data-id="' + c.id + '">' +
      '<span class="rs-no">' + esc(c.name) + '</span>' +
      '<span class="rs-meta" style="direction:ltr">' + esc(c.phone || '—') + '</span>' +
      '<span class="rs-items">' + n + ' فاتورة</span>' +
      '<span class="rs-tot">' + money(custTotal(c.id)) + ' ج.م</span>' +
      '<span class="go">' + icon('arrow') + '</span></button>';
  }).join('');
}
function pcFilter(v) {
  const q = String(v || '').trim().toLowerCase();
  const all = (DB().customers || []).filter((c) => (c.name + ' ' + (c.phone || '')).toLowerCase().includes(q));
  const box = $('#pc-list'); if (box) box.innerHTML = pcListHTML(all);
}
function cartPickCustomer(id) {
  const c = custById(id); if (!c) return;
  UI.custId = id;
  closeModal();
  renderCart();
  toast('الفاتورة على ' + c.name);
}

/* ---------- عرض لمجموعة عملاء ---------- */
function bulkOffer() {
  const sel = Array.from(UI.custSel || []);
  const list = sel.map(custById).filter(Boolean);
  if (!list.length) { toast('اختار عميل واحد على الأقل', 'warn'); return; }
  UI.offer = { i: 0, ids: sel, pct: 10, days: 3 };
  openModal(offerHTML(list), 'narrow');
}
function offerHTML(list) {
  const i = UI.offer.i;
  const c = list[i];
  const total = list.length;
  return '<div class="modal-head"><h3>إرسال عرض — ' + (i + 1) + ' من ' + total + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="ret-opts" style="margin-top:0"><label class="fl">نسبة الخصم %<input class="input" id="of-pct" data-num="1" inputmode="numeric" value="' + UI.offer.pct + '"></label>' +
        '<label class="fl">مدة العرض (أيام)<input class="input" id="of-days" data-num="1" inputmode="numeric" value="' + UI.offer.days + '"></label></div>' +
      '<div class="wa-preview"><b>' + esc(c ? c.name : '') + '</b><span class="dim" style="direction:ltr;font-size:11.5px">' + esc(c ? (c.phone || 'بدون رقم') : '') + '</span>' +
        '<pre>' + esc(waMsgOffer(c, UI.offer.pct, UI.offer.days)) + '</pre></div>' +
      '<div class="offer-bar"><span>' + list.slice(0, i).map((x) => '<span class="dot done"></span>').join('') +
        list.slice(i).map(() => '<span class="dot"></span>').join('') + '</span>' +
        '<span class="dim" style="font-size:12px">كل ضغطة بتفتح واتساب لعميل واحد — إنت اللي بتدوس إرسال</span></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn wa" data-act="offer-next">' + icon('phone') + (i + 1 < total ? 'افتح واتساب وكمّل' : 'افتح واتساب وآخر واحد') + '</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>';
}
function offerNext() {
  const ids = UI.offer.ids;
  const list = ids.map(custById).filter(Boolean);
  const c = list[UI.offer.i];
  const pct = Number(($('#of-pct') || {}).value || UI.offer.pct);
  const days = Number(($('#of-days') || {}).value || UI.offer.days);
  UI.offer.pct = pct; UI.offer.days = days;
  if (c) waOpen(c.phone, waMsgOffer(c, pct, days));
  if (UI.offer.i + 1 < list.length) {
    UI.offer.i++;
    openModal(offerHTML(list), 'narrow');
  } else {
    closeModal();
    UI.custSel = new Set();
    render();
    toast('خلصت المجموعة — ' + list.length + ' عميل');
  }
}

/* ---------- شير التقرير كصورة ---------- */
function shareReport() {
  const st = DB().settings;
  const t = todayStats(null);
  const y = stats(salesOn(new Date(Date.now() - 86400000), null));
  const best = DB().products.slice().sort((a, b) => b.price - a.price)[0];
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const grad = x.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0E0F12'); grad.addColorStop(1, '#171410');
  x.fillStyle = grad; x.fillRect(0, 0, W, H);
  x.fillStyle = '#C9A75F'; x.fillRect(0, 0, W, 10);
  x.direction = 'rtl'; x.textAlign = 'right';
  x.fillStyle = '#F0E3C6'; x.font = '700 54px "Cairo", system-ui, sans-serif';
  x.fillText(st.shop, W - 70, 130);
  x.fillStyle = 'rgba(240,227,198,.62)'; x.font = '400 30px "Cairo", system-ui, sans-serif';
  x.fillText('الخطيب ستور · ديور · بيانكو', W - 70, 180);
  x.fillStyle = '#C9A75F'; x.font = '700 30px "Cairo", system-ui, sans-serif';
  x.fillText('تقرير ' + fmtDate(new Date()), W - 70, 240);
  x.fillStyle = 'rgba(240,227,198,.5)'; x.font = '400 26px "Cairo", system-ui, sans-serif';
  x.fillText('مبيعات النهاردة — كل الفروع', W - 70, 330);
  x.fillStyle = '#FFFFFF'; x.font = '800 120px "Cairo", system-ui, sans-serif';
  x.fillText(money(t.total), W - 70, 460);
  x.fillStyle = '#C9A75F'; x.font = '700 44px "Cairo", system-ui, sans-serif';
  x.fillText('ج.م', W - 90 - x.measureText(money(t.total)).width * 0, 460);
  const rows = [['عدد الفواتير', money(t.n)], ['متوسط الفاتورة', money(t.avg || (t.n ? Math.round(t.total / t.n) : 0))], ['مقارنة بأمس', (pctDelta(t.total, y.total) >= 0 ? '+' : '') + pctDelta(t.total, y.total) + '%'], ['أعلى صنف', best ? best.name : '—']];
  rows.forEach((r, i) => {
    const yy = 570 + i * 120;
    x.fillStyle = 'rgba(255,255,255,.045)'; x.fillRect(W - 990, yy - 46, 920, 96);
    x.fillStyle = 'rgba(240,227,198,.6)'; x.font = '400 28px "Cairo", system-ui, sans-serif';
    x.fillText(r[0], W - 70, yy);
    x.fillStyle = '#FFFFFF'; x.font = '700 40px "Cairo", system-ui, sans-serif';
    x.textAlign = 'left';
    x.fillText(String(r[1]), 90, yy);
    x.textAlign = 'right';
  });
  x.fillStyle = 'rgba(201,167,95,.16)'; x.fillRect(W - 990, 1090, 920, 2);
  x.fillStyle = 'rgba(240,227,198,.45)'; x.font = '400 24px "Cairo", system-ui, sans-serif';
  x.fillText('محلات الخطيب — ' + (st.phone || ''), W - 70, 1160);
  x.fillStyle = 'rgba(240,227,198,.3)'; x.font = '400 22px "Cairo", system-ui, sans-serif';
  x.fillText('تقرير آلي من نظام نقاط البيع', W - 70, 1210);
  const url = cv.toDataURL('image/png');
  openModal('<div class="modal-head"><h3>شير تقرير النهاردة</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><img src="' + url + '" style="width:100%;border-radius:14px;border:1px solid var(--line)" alt="تقرير">' +
      '<div class="dim" style="font-size:12px;margin-top:8px">الصورة جاهزة ١٠٨٠×١٣٥٠ — نزّلها وابعتها على واتساب، أو ابعت الأرقام كنص.</div></div>' +
    '<div class="modal-foot"><a class="btn gold" download="khatib-report-' + dayKey(new Date()) + '.png" href="' + url + '">' + icon('download') + 'تحميل الصورة</a>' +
      '<button class="btn wa" data-act="wa-report-text">' + icon('phone') + 'إرسال الأرقام واتساب</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>', 'wide');
}
function waReportText() {
  const t = todayStats(null);
  const msg = 'تقرير ' + DB().settings.shop + ' — ' + fmtDate(new Date()) + '\n' +
    'مبيعات النهاردة: ' + money(t.total) + ' ج.م\n' +
    'عدد الفواتير: ' + t.n + '\n' +
    'متوسط الفاتورة: ' + money(t.n ? Math.round(t.total / t.n) : 0) + ' ج.م';
  navigator.clipboard && navigator.clipboard.writeText(msg).catch(() => {});
  window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
}
