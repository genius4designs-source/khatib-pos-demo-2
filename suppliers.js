/* ============ الموردين وفواتير الشراء والاستلام ============ */
const supById = (id) => (DB().suppliers || []).find((s) => s.id === id);
const supPurchases = (id) => (DB().purchases || []).filter((p) => p.supplierId === id).sort((a, b) => b.ts - a.ts);
const supTotal = (id) => sum(supPurchases(id), (p) => p.total);
const supLast = (id) => { const l = supPurchases(id); return l.length ? l[0].ts : 0; };
function supItemCount(id) {
  const set = new Set();
  supPurchases(id).forEach((p) => p.items.forEach((i) => set.add(i.pid)));
  return set.size;
}
function supUnits(id) { return sum(supPurchases(id), (p) => sum(p.items, (i) => i.qty)); }

function renderSuppliers() {
  const list = (DB().suppliers || []).slice();
  const q = (UI.supQ || '').trim().toLowerCase();
  const shown = q ? list.filter((s) => (s.name + ' ' + (s.phone || '') + ' ' + (s.notes || '')).toLowerCase().includes(q)) : list;
  const totalPO = (DB().purchases || []).length;
  const totalSpend = sum(DB().purchases || [], (p) => p.total);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const monthSpend = sum((DB().purchases || []).filter((p) => p.ts >= monthStart.getTime()), (p) => p.total);
  return '<div class="page-head"><div><h1>الموردين</h1><p>كل مورد بفواتير شرائه — والاستلام بيرفع المخزون ويحدّث سعر التكلفة</p></div>' +
      '<button class="btn" data-act="a4" data-w="suppliers">' + icon('print') + 'طباعة A4</button>' +
      '<div class="actions"><button class="btn" data-act="new-supplier">' + icon('plus') + 'مورد جديد</button>' +
      '<button class="btn" data-act="pin-open">' + icon('image') + 'استلام بالصور</button>' +
      '<button class="btn gold" data-act="po-quick">' + icon('scan') + 'استلام سريع</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('bag') + 'الموردين</div><div class="v">' + list.length + '</div><div class="d">' + totalPO + ' فاتورة شراء</div></div>' +
      '<div class="stat"><div class="k">' + icon('cash') + 'مشتريات الشهر</div><div class="v" style="font-size:20px">' + money(monthSpend) + ' <small class="dim">ج.م</small></div><div class="d">من أول الشهر</div></div>' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'إجمالي المشتريات</div><div class="v" style="font-size:20px">' + money(totalSpend) + ' <small class="dim">ج.م</small></div><div class="d">كل الفترات</div></div>' +
      '<div class="stat"><div class="k">' + icon('box') + 'قطع اتاستلمت</div><div class="v">' + money(sum(DB().purchases || [], (p) => sum(p.items, (i) => i.qty))) + '</div><div class="d">دخلت المخزون</div></div>' +
    '</div>' +
    '<div class="toolbar"><input class="input" id="supQ" placeholder="ابحث باسم المورد أو التليفون..." value="' + esc(UI.supQ || '') + '">' +
      '<button class="btn" data-act="po-full">' + icon('receipt') + 'فاتورة شراء كاملة</button></div>' +
    (shown.length ? '<div class="sup-grid">' + shown.map((s) => {
      const last = supLast(s.id);
      return '<div class="sup-card">' +
        '<div class="sup-top"><span class="u-av">' + esc(initial(s.name)) + '</span>' +
          '<div><b>' + esc(s.name) + '</b><div class="dim" style="font-size:11.5px;direction:ltr;text-align:right">' + esc(s.phone || '—') + '</div></div></div>' +
        '<div class="sup-note">' + esc(s.notes || 'مفيش ملاحظات') + '</div>' +
        '<div class="sup-stats"><span><b>' + supItemCount(s.id) + '</b>صنف</span><span><b>' + supPurchases(s.id).length + '</b>فاتورة</span><span><b>' + money(supTotal(s.id)) + '</b>ج.م</span></div>' +
        '<div class="sup-foot"><span class="dim" style="font-size:11.5px">آخر توريد: ' + (last ? fmtDate(new Date(last)) : '—') + '</span>' +
          '<span class="sp"></span>' +
          '<button class="btn sm ghost" data-act="sup-open" data-id="' + s.id + '">' + icon('receipt') + 'الفواتير</button>' +
          '<button class="btn sm gold" data-act="po-new" data-id="' + s.id + '">' + icon('bag') + 'توريد</button></div>' +
      '</div>';
    }).join('') + '</div>'
      : '<div class="card"><div class="empty">' + icon('bag') + '<div>مفيش موردين' + (q ? ' مطابقين للبحث' : '') + '<br><small class="dim">ابدأ بـ «مورد جديد» أو «استلام سريع»</small></div></div></div>');
}

/* ---------- مورد: إضافة/تعديل ---------- */
function supplierForm(id) {
  const s = id ? supById(id) : null;
  openModal('<div class="modal-head"><h3>' + (s ? 'تعديل مورد' : 'مورد جديد') + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<label class="fl">اسم المورد<input class="input" id="s-name" value="' + esc(s ? s.name : '') + '" placeholder="مثال: مورد تجريبي للأقمشة"></label>' +
      '<label class="fl">التليفون<input class="input" id="s-phone" data-num="1" inputmode="numeric" value="' + esc(s ? (s.phone || '') : '') + '" placeholder="01xxxxxxxxx"></label>' +
      '<label class="fl">ملاحظات<input class="input" id="s-notes" value="' + esc(s ? (s.notes || '') : '') + '" placeholder="شروط الدفع، مواعيد التوريد..."></label>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="save-supplier" data-id="' + (s ? s.id : '') + '">' + icon('check') + 'حفظ</button>' +
      (s ? '<button class="btn danger ghost" data-act="del-supplier" data-id="' + s.id + '">' + icon('trash') + 'حذف</button>' : '') +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
}
function saveSupplier(id) {
  const name = ($('#s-name').value || '').trim();
  const phone = ($('#s-phone').value || '').trim();
  const notes = ($('#s-notes').value || '').trim();
  if (!name) { toast('اكتب اسم المورد', 'warn'); return; }
  if (id) { Object.assign(supById(id), { name, phone, notes }); }
  else DB().suppliers.push({ id: uid('sp'), name, phone, notes, items: [] });
  Store.save(); closeModal(); render(); toast('اتحفظ');
}
function delSupplier(id) {
  if (supPurchases(id).length) { toast('مينفعش تحذف مورد عليه فواتير', 'warn'); return; }
  DB().suppliers = DB().suppliers.filter((s) => s.id !== id);
  Store.save(); closeModal(); render(); toast('اتحذف');
}

/* ---------- مورد: فواتيره ---------- */
function supplierDetail(id) {
  const s = supById(id); if (!s) return;
  const pos = supPurchases(id);
  openModal('<div class="modal-head"><h3>' + esc(s.name) + '</h3><span class="chip">' + pos.length + ' فاتورة</span><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="sup-detail-top"><div><span class="dim">تليفون</span><b style="direction:ltr;display:block;text-align:right">' + esc(s.phone || '—') + '</b></div>' +
        '<div><span class="dim">إجمالي المشتريات</span><b>' + money(supTotal(id)) + ' ج.م</b></div>' +
        '<div><span class="dim">مدفوع</span><b style="color:var(--ok)">' + money(typeof supPaidTotal === 'function' ? supPaidTotal(id) : 0) + '</b></div>' +
        '<div><span class="dim">متبقي للمورد</span><b style="color:var(--bad)">' + money(typeof supBalance === 'function' ? supBalance(id) : 0) + '</b></div></div>' +
      '<div class="wa-row" style="margin-bottom:12px">' +
        '<button class="btn" data-act="statement" data-kind="supplier" data-id="' + id + '">' + icon('receipt') + 'كشف حساب</button>' +
        '<button class="btn wa" data-act="wa-statement" data-kind="supplier" data-id="' + id + '">' + icon('phone') + 'إرسال الكشف واتساب</button>' +
      '</div>' +
      (s.notes ? '<div class="sup-note" style="margin-bottom:12px">' + esc(s.notes) + '</div>' : '') +
      '<div class="table-wrap"><table><thead><tr><th>الفاتورة</th><th>التاريخ</th><th class="num">أصناف</th><th class="num">قطع</th><th class="num">الإجمالي</th><th></th></tr></thead><tbody>' +
        (pos.length ? pos.map((p) =>
          '<tr><td><b>' + esc(p.no) + '</b>' + (p.photos && p.photos.length ? ' <span class="stk">' + p.photos.length + ' صورة</span>' : '') + '</td>' +
          '<td class="muted" style="font-size:12px">' + fmtDT(new Date(p.ts)) + '</td>' +
          '<td class="num">' + p.items.length + '</td><td class="num">' + sum(p.items, (i) => i.qty) + '</td>' +
          '<td class="num">' + money(p.total) + '</td>' +
          '<td style="text-align:left"><button class="btn sm ghost" data-act="po-view" data-id="' + p.id + '">' + icon('receipt') + 'عرض</button></td></tr>').join('')
          : '<tr><td colspan="6"><div class="empty">مفيش فواتير للمورد ده لسه</div></td></tr>') +
      '</tbody></table></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="po-new" data-id="' + id + '">' + icon('plus') + 'فاتورة شراء جديدة</button>' +
      '<button class="btn ghost" data-act="edit-supplier" data-id="' + id + '">' + icon('gear') + 'تعديل بيانات المورد</button></div>', 'wide');
}

function showPurchase(id) {
  const p = (DB().purchases || []).find((x) => x.id === id); if (!p) return;
  const s = supById(p.supplierId);
  openModal('<div class="modal-head"><h3>فاتورة شراء ' + esc(p.no) + '</h3><span class="chip">' + money(p.total) + ' ج.م</span><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="ret-head-info"><span>' + icon('bag') + esc(s ? s.name : '—') + '</span><span>' + fmtDT(new Date(p.ts)) + '</span><span>' + esc(branchName(p.branch)) + '</span><span>' + esc(p.by || '—') + '</span></div>' +
      '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>المقاس</th><th>الباركود</th><th class="num">كمية</th><th class="num">سعر الشراء</th><th class="num">الإجمالي</th></tr></thead><tbody>' +
        p.items.map((i) => '<tr><td>' + esc(i.name) + '</td><td>' + esc(i.size) + '</td><td class="muted" style="direction:ltr;text-align:right">' + esc(i.barcode || '—') + '</td>' +
          '<td class="num">' + i.qty + '</td><td class="num">' + money(i.cost) + '</td><td class="num">' + money(i.cost * i.qty) + '</td></tr>').join('') +
      '</tbody></table></div>' +
      (p.photos && p.photos.length ? '<div class="po-photos">' + p.photos.map((src) => '<img src="' + src + '" alt="صورة الفاتورة">').join('') + '</div>' : '') +
      '<div class="ret-sum"><span>' + sum(p.items, (i) => i.qty) + ' قطعة دخلت المخزون</span><span class="big">' + money(p.total) + ' ج.م</span></div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="po-pdf" data-id="' + p.id + '">' + icon('download') + 'PDF واتساب</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>', 'wide');
}

/* ---------- شاشة الاستلام / فاتورة الشراء ---------- */
function poStart(supplierId, mode) {
  UI.po = { supplierId: supplierId || (DB().suppliers[0] || {}).id || '', mode: mode || 'quick', lines: [], photos: [], note: '', q: '' };
  UI.view = 'receive';
  render();
  setTimeout(() => { const el = $('#po-scan'); if (el) el.focus(); }, 150);
}
function poTotals() {
  const l = UI.po.lines;
  return { qty: sum(l, (x) => x.qty), total: sum(l, (x) => x.qty * x.cost) };
}
function poScanAdd(code) {
  code = String(code || '').trim();
  if (!code) return;
  const p = DB().products.find((x) => x.sizes.some((s) => s.barcode === code));
  if (!p) { toast('الباركود ' + code + ' مش في الكتالوج — أضفه من التكويد الأول', 'bad'); return; }
  const v = p.sizes.find((s) => s.barcode === code) || p.sizes[0];
  const line = UI.po.lines.find((l) => l.pid === p.id && l.size === v.size);
  if (line) line.qty++;
  else UI.po.lines.push({ pid: p.id, name: p.name, size: v.size, barcode: code, qty: 1, cost: p.cost });
  render();
  toast(p.name + ' · ' + v.size + ' (+1)');
  setTimeout(() => { const el = $('#po-scan'); if (el) { el.value = ''; el.focus(); } }, 40);
}
function poAdd(pid, sizeIdx) {
  const p = prodById(pid); if (!p) return;
  const v = p.sizes[sizeIdx]; if (!v) return;
  const line = UI.po.lines.find((l) => l.pid === p.id && l.size === v.size);
  if (line) line.qty++;
  else UI.po.lines.push({ pid: p.id, name: p.name, size: v.size, barcode: v.barcode || '', qty: 1, cost: p.cost });
  render();
  setTimeout(() => { const el = $('#po-scan'); if (el) el.focus(); }, 40);
}
function poSetQty(i, v) { const l = UI.po.lines[+i]; if (!l) return; l.qty = Math.max(1, Math.round(Number(v) || 1)); render(); }
function poSetCost(i, v) { const l = UI.po.lines[+i]; if (!l) return; l.cost = Math.max(0, Number(v) || 0); render(); }
function poRemove(i) { UI.po.lines.splice(+i, 1); render(); }

function renderReceive() {
  const po = UI.po;
  const t = poTotals();
  const sups = DB().suppliers || [];
  const sup = supById(po.supplierId);
  const q = (po.q || '').trim().toLowerCase();
  const matches = q ? DB().products.filter((p) => p.name.toLowerCase().includes(q) || p.sizes.some((s) => String(s.barcode).includes(q))).slice(0, 6) : [];
  return '<div class="page-head"><div><h1>' + (po.mode === 'quick' ? 'استلام سريع' : 'فاتورة شراء') + '</h1>' +
      '<p>' + (po.mode === 'quick' ? 'امسح باركود القطعة — كل مسحة بتزوّد الكمية، وبعد آخر قطعة احفظ' : 'اختار المورد وأضف الأصناف بالسكانر أو بالبحث — والحفظ بيرفع المخزون ويحدّث التكلفة') + '</p></div>' +
      '<div class="actions"><button class="btn ghost" data-act="po-cancel">' + icon('x') + 'إلغاء</button>' +
      '<button class="btn gold" data-act="po-save"' + (po.lines.length ? '' : ' disabled') + '>' + icon('check') + 'حفظ واستلام</button></div></div>' +
    '<div class="po-top">' +
      '<label class="fl">المورد<select class="input" id="po-sup">' +
        sups.map((s) => '<option value="' + s.id + '"' + (s.id === po.supplierId ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') +
        '</select></label>' +
      '<div class="po-scanbox"><span class="sb-ico">' + icon('scan') + '</span>' +
        '<input class="input" id="po-scan" placeholder="امسح باركود القطعة هنا... (أو اكتب اسم الصنف)" autocomplete="off">' +
        '<button class="btn" data-act="po-photo">' + icon('image') + 'صورة الفاتورة</button>' +
        '<input type="file" id="po-photo-input" accept="image/*" capture="environment" hidden>' +
      '</div>' +
    '</div>' +
    '<div id="po-matches-box">' + (matches.length ? '<div class="po-matches">' + matches.map((p) =>
      '<div class="po-match"><b>' + esc(p.name) + '</b><span class="dim" style="font-size:11px">' + esc(p.color) + ' · تكلفة ' + money(p.cost) + '</span>' +
        '<span class="po-sizes">' + p.sizes.map((s, i) => '<button class="stk click" data-act="po-add" data-id="' + p.id + '" data-i="' + i + '">' + icon('plus') + '' + esc(s.size) + '</button>').join('') + '</span></div>').join('') + '</div>' : '') + '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>المقاس</th><th>الباركود</th><th class="num" style="width:110px">كمية</th><th class="num" style="width:130px">سعر الشراء</th><th class="num">الإجمالي</th><th></th></tr></thead><tbody>' +
      (po.lines.length ? po.lines.map((l, i) =>
        '<tr><td><b>' + esc(l.name) + '</b></td><td>' + esc(l.size) + '</td>' +
        '<td class="muted" style="direction:ltr;text-align:right;font-size:12px">' + esc(l.barcode || '—') + '</td>' +
        '<td class="num"><input class="input mini" id="po-q-' + i + '" data-num="1" inputmode="numeric" value="' + l.qty + '"></td>' +
        '<td class="num"><input class="input mini" id="po-c-' + i + '" data-num="1" inputmode="decimal" value="' + l.cost + '"></td>' +
        '<td class="num"><b>' + money(l.cost * l.qty) + '</b></td>' +
        '<td style="text-align:left"><button class="btn sm ghost danger" data-act="po-rm" data-i="' + i + '">' + icon('trash') + '</button></td></tr>').join('')
        : '<tr><td colspan="7"><div class="empty">' + icon('scan') + '<div>امسح أول قطعة<br><small class="dim">كل مسحة بتضيف سطر — أو دوّر على الصنف بالاسم فوق</small></div></div></td></tr>') +
    '</tbody></table></div>' +
    '<div class="po-bottom">' +
      '<div class="po-photos-box">' +
        (po.photos.length ? po.photos.map((src, i) => '<span class="po-thumb"><img src="' + src + '" alt=""><button data-act="po-photo-rm" data-i="' + i + '">' + icon('x') + '</button></span>').join('') : '<span class="dim" style="font-size:12px">مفيش صورة مرفقة — «صورة الفاتورة» بتاخد صورة من الكاميرا أو من الجهاز</span>') +
      '</div>' +
      '<div class="po-total"><span>' + t.qty + ' قطعة · ' + po.lines.length + ' صنف</span><b>' + money(t.total) + ' ج.م</b></div>' +
    '</div>';
}

function poSave() {
  const po = UI.po;
  if (!po.lines.length) { toast('مفيش أصناف', 'warn'); return; }
  const sup = supById(po.supplierId);
  if (!sup) { toast('اختار المورد الأول', 'warn'); return; }
  const seq = (DB().seq.po || 1000) + 1;
  DB().seq.po = seq;
  const lines = po.lines.map((l) => ({ pid: l.pid, name: l.name, size: l.size, barcode: l.barcode, qty: l.qty, cost: l.cost }));
  /* المخزون والتكلفة */
  lines.forEach((l) => {
    const p = prodById(l.pid); if (!p) return;
    let v = l.barcode ? variantOf(p, l.barcode) : p.sizes.find((s) => s.size === l.size);
    if (!v) v = p.sizes.find((s) => s.size === l.size);
    const oldUnits = prodQty(p);
    if (v) v.qty += l.qty;
    const newUnits = oldUnits + l.qty;
    p.cost = newUnits > 0 ? Math.round(((p.cost * oldUnits) + (l.cost * l.qty)) / newUnits) : l.cost;
  });
  const rec = { id: uid('po'), no: 'PO-' + seq, ts: Date.now(), branch: UI.branch, supplierId: sup.id, items: lines, total: sum(lines, (l) => l.cost * l.qty), photos: po.photos.slice(), by: myName(), note: po.note || '' };
  DB().purchases.push(rec);
  actAdd({ kind: 'supply', title: 'توريد ' + rec.no, ref: rec.id, amount: rec.total,
    detail: 'من ' + (sup.name || '') + ' — ' + lines.map((l) => l.name + '×' + l.qty).join(' · ') });
  Store.save();
  UI.po = null;
  UI.view = 'suppliers';
  render();
  toast('اتسجلت ' + rec.no + ' — ' + lines.length + ' صنف دخلوا المخزون');
  showPurchase(rec.id);
}

/* بحث حي في شاشة الاستلام من غير ما نعيد رسم الخانة نفسها */
function poLiveSearch(v) {
  UI.po.q = v;
  const box = $('#po-matches-box');
  if (!box) return;
  const q = String(v || '').trim().toLowerCase();
  const matches = q ? DB().products.filter((p) => p.name.toLowerCase().includes(q) || p.sizes.some((s) => String(s.barcode).includes(q))).slice(0, 6) : [];
  box.innerHTML = matches.length ? '<div class="po-matches">' + matches.map((p) =>
    '<div class="po-match"><b>' + esc(p.name) + '</b><span class="dim" style="font-size:11px">' + esc(p.color) + ' · تكلفة ' + money(p.cost) + '</span>' +
      '<span class="po-sizes">' + p.sizes.map((s, i) => '<button class="stk click" data-act="po-add" data-id="' + p.id + '" data-i="' + i + '">' + icon('plus') + '' + esc(s.size) + '</button>').join('') + '</span></div>').join('') + '</div>' : '';
}

/* ============ استلام بالصور: صور الموديلات → أصناف وكروت باركود ============ */
function photoInStart() {
  UI.pin = UI.pin || '';
  UI.photoIn = {
    supplierId: (DB().suppliers[0] || {}).id || '',
    cat: 'عبايات',
    prefix: '9',
    size: 'M',
    qty: 3,
    cost: 0,
    price: 0,
    rows: [],
  };
  UI.view = 'photoin';
  render();
}
function renderPhotoIn() {
  const f = UI.photoIn;
  const sups = DB().suppliers || [];
  const cats = Array.from(new Set(DB().products.map((p) => p.cat)));
  const ready = f.rows.filter((r) => r.name.trim());
  return '<div class="page-head"><div><h1>استلام بالصور</h1><p>صوّر موديلات المورد — النظام يكوّدها ويطلّع باركود لكل واحدة ويسجّلها في المخزون مرة واحدة</p></div>' +
      '<div class="actions"><button class="btn ghost" data-act="pin-cancel">' + icon('x') + 'إلغاء</button>' +
      '<button class="btn gold" data-act="pin-save"' + (ready.length ? '' : ' disabled') + '>' + icon('check') + 'تأكيد واستلام (' + ready.length + ')</button></div></div>' +
    '<div class="note-box">' + icon('alert') +
      '<div><b>اللي النظام بيعمله واللي إنت بتعمله:</b> الباركود هنا <b>بيتولّد جديد</b> لكل صنف (مش بيتقرأ من الصورة). ' +
      'السعر والمقاس والكمية <b>مش بيتعرفوا من الصورة</b> — إنت اللي بتحددهم هنا أو بتاخدهم من فاتورة المورد.</div></div>' +
    '<div class="po-top">' +
      '<label class="fl">المورد<select class="input" id="pin-sup">' +
        sups.map((s) => '<option value="' + s.id + '"' + (s.id === f.supplierId ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></label>' +
      '<div class="pin-add"><button class="btn gold" data-act="pin-photo">' + icon('image') + 'صوّر أو اختار صور</button>' +
        '<input type="file" id="pin-files" accept="image/*" capture="environment" multiple hidden>' +
        '<span class="dim" style="font-size:12px">تقدر تختار كام صورة مرة واحدة — كل صورة تبقى صنف</span></div>' +
    '</div>' +
    '<div class="po-top" style="grid-template-columns:repeat(4,1fr)">' +
      '<label class="fl">الفئة<input class="input" id="pin-cat" list="pincats" value="' + esc(f.cat) + '"><datalist id="pincats">' + cats.map((c) => '<option value="' + esc(c) + '">').join('') + '</datalist></label>' +
      '<label class="fl">بادئة الكود (المورد)<input class="input" id="pin-prefix" data-num="1" inputmode="numeric" maxlength="3" value="' + esc(f.prefix) + '"></label>' +
      '<label class="fl">المقاس الافتراضي<input class="input" id="pin-size" value="' + esc(f.size) + '"></label>' +
      '<label class="fl">الكمية لكل صنف<input class="input" id="pin-qty" data-num="1" inputmode="numeric" value="' + f.qty + '"></label>' +
    '</div>' +
    '<div class="po-top" style="grid-template-columns:repeat(2,1fr);margin-top:0">' +
      '<label class="fl">سعر الشراء الافتراضي<input class="input" id="pin-cost" data-num="1" inputmode="decimal" value="' + (f.cost || '') + '" placeholder="0"></label>' +
      '<label class="fl">سعر البيع الافتراضي<input class="input" id="pin-price" data-num="1" inputmode="decimal" value="' + (f.price || '') + '" placeholder="0"></label>' +
    '</div>' +
    '<div class="apply-bar">' +
      '<span>' + icon('refresh') + 'القيم اللي فوق (الفئة · البادئة · المقاس · الكمية · الشراء · البيع) تتطبق على كل الصور</span>' +
      '<button class="btn gold sm" data-act="pin-apply">' + icon('check') + 'طبّق على كل الأصناف</button>' +
      '<button class="btn ghost sm" data-act="pin-clear">' + icon('trash') + 'مسح الصور</button>' +
    '</div>' +
    (f.rows.length ? '<div class="pin-grid">' + f.rows.map((r, i) =>
      '<div class="pin-card"><div class="pin-thumb">' + (r.photo ? '<img src="' + r.photo + '" alt="">' : '<span class="ph-ph">' + icon('image') + '</span>') + '</div>' +
        '<div class="pin-body">' +
          '<label class="fl">اسم الصنف<input class="input" id="pin-n-' + i + '" value="' + esc(r.name) + '"></label>' +
          '<div class="pin-codes"><span class="chip">' + esc(r.code) + '</span><span class="chip gold">' + esc(r.barcode) + '</span></div>' +
          '<div class="pin-3">' +
            '<label class="fl">مقاس<input class="input" id="pin-s-' + i + '" value="' + esc(r.size) + '"></label>' +
            '<label class="fl">كمية<input class="input" id="pin-q-' + i + '" data-num="1" inputmode="numeric" value="' + r.qty + '"></label>' +
            '<label class="fl">شراء<input class="input" id="pin-c-' + i + '" data-num="1" inputmode="decimal" value="' + r.cost + '"></label>' +
            '<label class="fl">بيع<input class="input" id="pin-p-' + i + '" data-num="1" inputmode="decimal" value="' + r.price + '"></label>' +
          '</div>' +
          '<button class="btn sm ghost danger" data-act="pin-rm" data-i="' + i + '">' + icon('trash') + 'شيل</button>' +
        '</div></div>').join('') + '</div>'
      : '<div class="card"><div class="empty">' + icon('image') + '<div>مفيش صور لسه<br><small class="dim">اضغط «صوّر أو اختار صور» — كل صورة هتتحول لصنف بكود وباركود</small></div></div></div>') +
    (f.rows.length ? '<div class="po-bottom"><div class="po-total"><span>' + f.rows.length + ' صنف · ' + sum(f.rows, (r) => Number(r.qty) || 0) + ' قطعة</span>' +
      '<b>' + money(sum(f.rows, (r) => (Number(r.cost) || 0) * (Number(r.qty) || 0))) + ' ج.م</b></div></div>' : '');
}

function pinNextCode() {
  const f = UI.photoIn;
  const prefix = String(f.prefix || '9').replace(/[^\d]/g, '') || '9';
  const used = new Set();
  DB().products.forEach((p) => p.sizes.forEach((s) => used.add(String(s.barcode || ''))));
  f.rows.forEach((r) => used.add(String(r.barcode)));
  let n = DB().products.length + 1;
  let code, bc;
  do {
    code = prefix + String(n).padStart(4, '0');
    bc = ean13FromCode(code);
    n++;
  } while (used.has(bc) || DB().products.some((p) => p.sizes.some((s) => s.barcode === bc)));
  return { code: code, barcode: bc };
}
/* EAN-13 داخلي من كود حر: 12 رقم + خانة تحقق */
function ean13FromCode(code) {
  let d = String(code).replace(/[^\d]/g, '');
  d = ('20000000000' + d).slice(-12);
  return d + ean13Check(d);
}
function pinAddFiles(files) {
  const f = UI.photoIn;
  const arr = Array.from(files || []);
  if (!arr.length) return;
  let done = 0;
  arr.forEach((file) => {
    makeThumb(file, 700, 0.78).then((url) => {
      const c = pinNextCode();
      f.rows.push({ photo: url, name: 'موديل جديد ' + (f.rows.length + 1), code: c.code, barcode: c.barcode, size: f.size, qty: f.qty, cost: f.cost || 0, price: f.price || 0 });
      done++;
      if (done === arr.length) { render(); toast('اتضاف ' + arr.length + ' صنف بكود وباركود'); }
    }).catch(() => { toast('صورة مش مقروءة', 'bad'); });
  });
}
function pinApplyAll() {
  const f = UI.photoIn;
  f.cat = ($('#pin-cat') || {}).value || f.cat;
  f.prefix = ($('#pin-prefix') || {}).value || f.prefix;
  f.size = ($('#pin-size') || {}).value || f.size;
  f.qty = Number(($('#pin-qty') || {}).value || 1);
  f.cost = Number(($('#pin-cost') || {}).value || 0);
  f.price = Number(($('#pin-price') || {}).value || 0);
  f.rows.forEach((r) => { r.size = f.size; r.qty = f.qty; if (f.cost) r.cost = f.cost; if (f.price) r.price = f.price; });
  render();
  toast('اتطبق على كل الأصناف');
}
function pinSync(i) {
  const r = UI.photoIn.rows[+i]; if (!r) return;
  const g = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
  const n = g('pin-n-' + i), s = g('pin-s-' + i), q = g('pin-q-' + i), c = g('pin-c-' + i), p = g('pin-p-' + i);
  if (n != null) r.name = n;
  if (s != null) r.size = s;
  if (q != null) r.qty = Math.max(1, Number(q) || 1);
  if (c != null) r.cost = Number(c) || 0;
  if (p != null) r.price = Number(p) || 0;
}
function pinSave() {
  const f = UI.photoIn;
  f.rows.forEach((r, i) => pinSync(i));
  const ready = f.rows.filter((r) => String(r.name || '').trim());
  if (!ready.length) { toast('مفيش أصناف جاهزة', 'warn'); return; }
  const sup = supById(f.supplierId);
  const seq = (DB().seq.po || 1000) + 1;
  DB().seq.po = seq;
  const lines = [];
  ready.forEach((r) => {
    const p = {
      id: uid('p'), no: DB().products.length + 1, name: r.name.trim(), cat: f.cat || 'عبايات',
      price: Number(r.price) || 0, cost: Number(r.cost) || 0, color: '', low: 4,
      sizes: [{ size: r.size || 'M', barcode: r.barcode, qty: Number(r.qty) || 1 }],
      supplierId: f.supplierId,
    };
    DB().products.push(p);
    if (r.photo && typeof savePhoto === 'function') { try { savePhoto(p.id, r.photo); } catch (e) {} }
    lines.push({ pid: p.id, name: p.name, size: p.sizes[0].size, barcode: p.sizes[0].barcode, qty: p.sizes[0].qty, cost: p.cost });
  });
  const rec = {
    id: uid('po'), no: 'PO-' + seq, ts: Date.now(), branch: UI.branch, supplierId: f.supplierId,
    items: lines, total: sum(lines, (l) => l.cost * l.qty), photos: ready.map((r) => r.photo).filter(Boolean),
    by: myName(), note: 'استلام بالصور — ' + ready.length + ' موديل',
  };
  DB().purchases.push(rec);
  actAdd({ kind: 'supply', title: 'توريد بالصور ' + rec.no, ref: rec.id, amount: rec.total,
    detail: ready.length + ' موديل — استلام بالصور' });
  Store.save();
  UI.photoIn = null;
  UI.view = 'suppliers';
  render();
  toast('اتسجل ' + ready.length + ' صنف جديد في المخزون');
  showPurchase(rec.id);
}
