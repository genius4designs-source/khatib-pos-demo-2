/* ============ التحويلات بين المخزن والفروع ============ */

const locName = (id) => {
  const b = (DB().branches || []).find((x) => x.id === id);
  return b ? b.name : '—';
};
const locList = () => (DB().branches || []);

function transfersList() {
  return (DB().transfers || []).slice().sort((a, b) => b.ts - a.ts);
}
function transferPieces(t) { return sum(t.lines || [], (l) => l.qty); }
function trnStatusChip(t) {
  if (t.status === 'cancelled') return '<span class="chip bad">ملغي</span>';
  if (t.status === 'received') return '<span class="chip ok">اتسلم</span>';
  return '<span class="chip warn">في الطريق</span>';
}

function renderTransfers() {
  const list = transfersList();
  const posted = list.filter((t) => t.status !== 'cancelled');
  const totalPieces = sum(posted, transferPieces);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const month = posted.filter((t) => t.ts >= monthStart.getTime());
  return '<div class="page-head"><div><h1>التحويلات</h1><p>بين المخزن والفروع — كل تحويل مستند برقمه، والاستلام هو اللي بيدخّل الكمية للفرع</p></div>' +
      '<div class="actions"><button class="btn gold" data-act="trn-new">' + icon('plus') + 'تحويل جديد</button>' +
      '<button class="btn" data-act="a4" data-w="transfers">' + icon('print') + 'طباعة A4</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('box') + 'تحويلات الشهر</div><div class="v">' + month.length + '</div><div class="d">من أول الشهر</div></div>' +
      '<div class="stat"><div class="k">' + icon('bag') + 'قطع اتحوّلت</div><div class="v">' + money(totalPieces) + '</div><div class="d">' + posted.length + ' تحويل</div></div>' +
      '<div class="stat"><div class="k">' + icon('refresh') + 'ملغي</div><div class="v">' + (list.length - posted.length) + '</div><div class="d">المرتجع للمخزن</div></div>' +
      '<div class="stat"><div class="k">' + icon('bag') + 'المخزن</div><div class="v" style="font-size:18px">' + money(sum(DB().products, (p) => branchStockOf(p, 'wh'))) + '</div><div class="d">قطعة في المخزن المركزي</div></div>' +
    '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>التحويل</th><th>التاريخ</th><th>من</th><th>إلى</th><th>الأصناف</th><th class="num">قطع</th><th>الحالة</th><th></th></tr></thead><tbody>' +
    (list.length ? list.map((t) => '<tr>' +
      '<td><b>' + esc(t.no) + '</b></td>' +
      '<td class="muted">' + fmtDT(new Date(t.ts)) + '</td>' +
      '<td>' + esc(locName(t.from)) + '</td>' +
      '<td>' + esc(locName(t.to)) + '</td>' +
      '<td class="muted">' + esc((t.lines || []).slice(0, 2).map((l) => l.name + ' ' + l.size).join(' · ')) + ((t.lines || []).length > 2 ? ' +' + ((t.lines || []).length - 2) : '') + '</td>' +
      '<td class="num">' + transferPieces(t) + '</td>' +
      '<td>' + trnStatusChip(t) + '</td>' +
      '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="trn-view" data-id="' + t.id + '">' + icon('receipt') + 'عرض</button>' +
        (t.status === 'transit' && can('stock') ? '<button class="btn sm ghost" data-act="trn-recv" data-id="' + t.id + '">' + icon('check') + 'استلام</button>' : '') +
        (t.status === 'transit' && can('stock') ? '<button class="btn sm ghost" data-act="trn-cancel" data-id="' + t.id + '">' + icon('x') + 'إلغاء</button>' : '') +
        (t.status === 'received' && can('stock') ? '<button class="btn sm ghost" data-act="trn-reverse" data-id="' + t.id + '">' + icon('refresh') + 'تحويل عكسي</button>' : '') + '</td></tr>').join('')
      : '<tr><td colspan="8"><div class="empty">مفيش تحويلات لسه</div></td></tr>') +
    '</tbody></table></div>';
}

/* ---------- تحويل جديد ---------- */
function transferNew() {
  if (!UI.trn) UI.trn = { from: 'wh', to: 'b1', lines: [], q: '' };
  UI.trn.from = UI.trn.from || 'wh';
  UI.trn.to = UI.trn.to || 'b1';
  const t = UI.trn;
  const opts = (cur) => locList().map((b) => '<option value="' + b.id + '"' + (cur === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('');
  const prods = DB().products.filter((p) => !t.q || normAr(p.name).includes(normAr(t.q)) || itemCode(p).includes(t.q)).slice(0, 8);
  openModal('<div class="modal-head"><h3>تحويل جديد</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
        '<div class="field"><label>من</label><select class="input" id="trn-from">' + opts(t.from) + '</select></div>' +
        '<div class="field"><label>إلى</label><select class="input" id="trn-to">' + opts(t.to) + '</select></div>' +
      '</div>' +
      '<div class="field full"><label>ابحث عن صنف تضيفه</label><input class="input" id="trn-q" placeholder="اسم الصنف أو الكود" value="' + esc(t.q || '') + '" autofocus></div>' +
      (t.q ? '<div class="trn-pick">' + (prods.length ? prods.map((p) => '<button class="trn-pick-row" data-act="trn-add" data-id="' + p.id + '">' + icon('plus') + '<b>' + esc(p.name) + '</b><span class="dim" style="direction:ltr">' + esc(itemCode(p)) + '</span><span class="chip">' + branchStockOf(p, t.from) + ' في ' + esc(locName(t.from)) + '</span></button>').join('') : '<div class="dim" style="font-size:12px">مفيش نتايج</div>') + '</div>' : '') +
      (t.lines.length ? '<div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>الصنف</th><th>المقاس</th><th class="num">المتاح في ' + esc(locName(t.from)) + '</th><th class="num">الكمية</th><th></th></tr></thead><tbody>' +
        t.lines.map((l, i) => '<tr><td>' + esc(l.name) + '</td><td><b>' + esc(l.size) + '</b></td><td class="num">' + l.avail + '</td>' +
          '<td class="num"><input class="input" data-act="trn-qty" data-i="' + i + '" inputmode="numeric" value="' + l.qty + '" style="width:80px;text-align:center;padding:4px 6px"></td>' +
          '<td style="text-align:left"><button class="btn sm ghost" data-act="trn-del" data-i="' + i + '">' + icon('x') + 'شيل</button></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="dim" style="margin-top:10px;font-size:12.5px">لسه مضفتش أصناف</div>') +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="trn-save">' + icon('check') + 'ترحيل التحويل</button>' +
      '<span class="sp"></span><span class="dim" style="font-size:12px;align-self:center">' + sum(t.lines, (l) => l.qty) + ' قطعة</span>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'wide');
}

function transferAddSize(pid) {
  const p = prodById(pid);
  if (!p) return;
  const t = UI.trn;
  const sizes = p.sizes.filter((v) => stockOf(v, t.from) > 0);
  if (!sizes.length) { toast('مفيش مخزون من الصنف ده في ' + locName(t.from), 'warn'); return; }
  if (sizes.length === 1) { transferPush(p, sizes[0]); return; }
  openModal('<div class="modal-head"><h3>' + esc(p.name) + ' — اختار المقاس</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="size-grid">' + sizes.map((v) => '<button class="size-opt" data-act="trn-add-size" data-id="' + p.id + '" data-size="' + esc(v.size) + '"><b>' + esc(v.size) + '</b><small>' + stockOf(v, t.from) + ' متاح</small></button>').join('') + '</div></div>', 'narrow');
}
function transferPush(p, v) {
  const t = UI.trn;
  const ex = t.lines.find((l) => l.pid === p.id && l.size === v.size);
  if (ex) { ex.qty = Math.min(ex.avail, ex.qty + 1); }
  else t.lines.push({ pid: p.id, name: p.name, size: v.size, qty: 1, avail: stockOf(v, t.from) });
  transferNew();
}
function transferSave() {
  const t = UI.trn;
  if (!t.from || !t.to) { toast('اختار من وإلى', 'warn'); return; }
  if (t.from === t.to) { toast('مينفعش تحوّل لنفس المكان', 'warn'); return; }
  if (!t.lines.length) { toast('ضيف أصناف الأول', 'warn'); return; }
  /* تحقق: الكمية متاحة فعلاً في المصدر — مفيش مخزون بالسالب */
  for (const l of t.lines) {
    const p = prodById(l.pid); const v = p ? p.sizes.find((x) => x.size === l.size) : null;
    if (!v) { toast('صنف مش موجود', 'bad'); return; }
    if (l.qty <= 0) { toast('كمية غير صحيحة في ' + l.name, 'warn'); return; }
    if (stockOf(v, t.from) < l.qty) { toast('المتاح من ' + l.name + ' ' + l.size + ' في ' + locName(t.from) + ' هو ' + stockOf(v, t.from) + ' بس', 'warn'); return; }
  }
  const seq = (DB().seq.trn = (DB().seq.trn || 1000) + 1);
  const trn = {
    id: uid('t'), no: 'TRN-' + seq, ts: Date.now(), from: t.from, to: t.to, status: 'transit', by: myName(),
    lines: t.lines.map((l) => ({ pid: l.pid, name: l.name, size: l.size, qty: l.qty })),
  };
  /* الترحيل بيخرج الكمية من المصدر بس — الاستلام هو اللي بيدخّلها الفرع */
  trn.lines.forEach((l) => {
    const p = prodById(l.pid); const v = p ? p.sizes.find((x) => x.size === l.size) : null;
    if (!v) return;
    addStock(v, trn.from, -l.qty);
  });
  DB().transfers.push(trn);
  actAdd({ kind: 'transfer', title: 'تحويل ' + trn.no, ref: trn.id, detail: 'من ' + locName(trn.from) + ' إلى ' + locName(trn.to) + ' — ' + transferPieces(trn) + ' قطعة' });
  UI.trn = { from: trn.from, to: trn.to, lines: [], q: '' };
  Store.save(); closeModal(); UI.view = 'transfers'; render();
  toast('اترحّل ' + trn.no + ' — ' + transferPieces(trn) + ' قطعة في الطريق لـ ' + locName(trn.to) + ' (بانتظار الاستلام)');
}
function transferReceive(id) {
  const t = (DB().transfers || []).find((x) => x.id === id);
  if (!t || t.status !== 'transit') return;
  t.lines.forEach((l) => {
    const p = prodById(l.pid); const v = p ? p.sizes.find((x) => x.size === l.size) : null;
    if (!v) return;
    addStock(v, t.to, l.qty);
  });
  t.status = 'received'; t.receivedAt = Date.now(); t.receivedBy = myName();
  actAdd({ kind: 'transfer', title: 'استلام تحويل ' + t.no, ref: t.id, detail: 'استلم ' + locName(t.to) + ' — ' + transferPieces(t) + ' قطعة' });
  Store.save(); render(); toast('اتسلم ' + t.no + ' في ' + locName(t.to));
}
function transferReverse(id) {
  const t = (DB().transfers || []).find((x) => x.id === id);
  if (!t || t.status !== 'received') return;
  const avail = t.lines.every((l) => { const p = prodById(l.pid); const v = p ? p.sizes.find((x) => x.size === l.size) : null; return v && stockOf(v, t.to) >= l.qty; });
  if (!avail) { toast('مش كل الكميات لسه موجودة في ' + locName(t.to) + ' — التحويل العكسي بالمتاح', 'warn'); }
  UI.trn = { from: t.to, to: t.from, lines: t.lines.map((l) => { const p = prodById(l.pid); const v = p ? p.sizes.find((x) => x.size === l.size) : null; return { pid: l.pid, name: l.name, size: l.size, qty: Math.min(l.qty, v ? stockOf(v, t.to) : 0), avail: v ? stockOf(v, t.to) : 0 }; }).filter((l) => l.qty > 0), q: '' };
  transferNew();
  toast('تحويل عكسي من ' + locName(t.to) + ' لـ ' + locName(t.from));
}
function transferCancel(id) {
  const t = (DB().transfers || []).find((x) => x.id === id);
  if (!t || t.status !== 'transit') return;
  /* الإلغاء بيرجّع الكميات لمكانها */
  t.lines.forEach((l) => {
    const p = prodById(l.pid); const v = p ? p.sizes.find((x) => x.size === l.size) : null;
    if (!v) return;
    addStock(v, t.to, -l.qty);
    addStock(v, t.from, l.qty);
  });
  t.status = 'cancelled'; t.cancelledAt = Date.now(); t.cancelledBy = myName();
  Store.save(); render(); toast('اتلغى ' + t.no + ' والكميات رجعت للمخزن');
}
function transferView(id) {
  const t = (DB().transfers || []).find((x) => x.id === id);
  if (!t) return;
  openModal('<div class="modal-head"><h3>' + esc(t.no) + '</h3>' +
      '<span class="chip ' + (t.status === 'cancelled' ? 'bad' : 'ok') + '">' + (t.status === 'cancelled' ? 'ملغي' : 'مرحّل') + '</span>' +
      '<button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<div class="rc-meta"><span>من: ' + esc(locName(t.from)) + '</span><span>إلى: ' + esc(locName(t.to)) + '</span></div>' +
      '<div class="rc-meta"><span>' + fmtDT(new Date(t.ts)) + '</span><span>بواسطة: ' + esc(t.by || '—') + '</span></div>' +
      '<div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>الصنف</th><th>المقاس</th><th class="num">الكمية</th></tr></thead><tbody>' +
      t.lines.map((l) => '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.size) + '</td><td class="num">' + l.qty + '</td></tr>').join('') +
      '</tbody></table></div>' +
      '<div class="dim" style="margin-top:8px;font-size:12px">إجمالي ' + transferPieces(t) + ' قطعة</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn" data-act="trn-print" data-id="' + t.id + '">' + icon('print') + 'طباعة A4</button>' +
      '<button class="btn" data-act="trn-pdf" data-id="' + t.id + '">' + icon('download') + 'PDF واتساب</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إغلاق</button></div>', 'wide');
}
function transferPrintDoc(t) {
  a4Doc('تحويل مخزون ' + t.no, ['من: ' + locName(t.from), 'إلى: ' + locName(t.to), fmtDT(new Date(t.ts)), 'بواسطة: ' + (t.by || '—')],
    a4Table([{ h: 'الصنف' }, { h: 'المقاس' }, { h: 'الكمية', num: 1 }],
      t.lines.map((l) => [esc(l.name), esc(l.size), String(l.qty)]), ['الإجمالي', '', String(transferPieces(t))]));
}

/* ---------- أحداث ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (a === 'trn-new') { e.preventDefault(); UI.trn = { from: 'wh', to: 'b1', lines: [], q: '' }; transferNew(); }
  else if (a === 'trn-add') { e.preventDefault(); transferAddSize(el.dataset.id); }
  else if (a === 'trn-add-size') {
    e.preventDefault();
    const p = prodById(el.dataset.id); const v = p ? p.sizes.find((x) => x.size === el.dataset.size) : null;
    if (p && v) transferPush(p, v);
  }
  else if (a === 'trn-del') { e.preventDefault(); UI.trn.lines.splice(Number(el.dataset.i), 1); transferNew(); }
  else if (a === 'trn-save') { e.preventDefault(); transferSave(); }
  else if (a === 'trn-recv') { e.preventDefault(); transferReceive(el.dataset.id); }
  else if (a === 'trn-reverse') { e.preventDefault(); transferReverse(el.dataset.id); }
  else if (a === 'trn-cancel') { e.preventDefault(); transferCancel(el.dataset.id); }
  else if (a === 'trn-view') { e.preventDefault(); transferView(el.dataset.id); }
  else if (a === 'trn-print') { e.preventDefault(); const t = (DB().transfers || []).find((x) => x.id === el.dataset.id); if (t) transferPrintDoc(t); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'trn-q') { UI.trn.q = t.value; transferNew(); setTimeout(() => { const f = $('#trn-q'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }, 0); return; }
  if (t.dataset && t.dataset.act === 'trn-qty') { const i = Number(t.dataset.i); if (UI.trn.lines[i]) UI.trn.lines[i].qty = Math.max(0, Number(t.value || 0)); return; }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'trn-from') { UI.trn.from = t.value; transferNew(); }
  else if (t.id === 'trn-to') { UI.trn.to = t.value; transferNew(); }
});
