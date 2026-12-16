/* ============ views: sales, stock, reports, settings ============ */

function salesOn(day, branch) {
  const k = dayKey(day);
  return DB().sales.filter((s) => dayKey(new Date(s.ts)) === k && (!branch || s.branch === branch));
}
function stats(list) {
  return {
    n: list.length,
    total: sum(list, (s) => s.total),
    qty: sum(list, (s) => sum(s.items, (i) => i.qty)),
    avg: list.length ? sum(list, (s) => s.total) / list.length : 0,
    cash: sum(list.filter((s) => s.pay === 'cash'), (s) => s.total),
    card: sum(list.filter((s) => s.pay !== 'cash'), (s) => s.total),
  };
}
/* every "today" figure on every screen comes from this one helper */
function todayStats(branchId) { return stats(salesOn(new Date(), branchId || null)); }
function pctDelta(a, b) { if (!b) return a ? 100 : 0; return Math.round(((a - b) / b) * 100); }

/* ---------- المبيعات ---------- */
function renderSales() {
  const f = UI.invFilter;
  let list = DB().sales.slice().sort((a, b) => b.ts - a.ts);
  if (f.branch !== 'all') list = list.filter((s) => s.branch === f.branch);
  if (f.pay !== 'all') list = list.filter((s) => s.pay === f.pay);
  if (f.q.trim()) {
    const q = f.q.trim().toLowerCase();
    list = list.filter((s) => s.no.toLowerCase().includes(q) || s.items.some((i) => i.name.includes(q) || i.barcode.includes(q)));
  }
  const t = stats(list);
  const today = stats(salesOn(new Date(), f.branch === 'all' ? null : f.branch));
  return '<div class="page-head"><div><h1>المبيعات</h1><p>كل فاتورة محفوظة — تقدر ترجع لها أو تطبعها تاني في أي وقت</p></div>' +
      '<div class="actions"><button class="btn" data-act="export">' + icon('download') + 'تصدير CSV</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'فواتير اليوم · ' + (f.branch === 'all' ? 'كل الفروع' : esc(branchName(f.branch))) + '</div><div class="v">' + today.n + '</div><div class="d">' + egp(today.total) + '</div></div>' +
      '<div class="stat"><div class="k">' + icon('bag') + 'قطع اليوم</div><div class="v">' + today.qty + '</div><div class="d">متوسط الفاتورة ' + money(Math.round(today.avg)) + ' ج.م</div></div>' +
      '<div class="stat"><div class="k">' + icon('cash') + 'كاش</div><div class="v" style="font-size:20px">' + money(today.cash) + '</div><div class="d">فيزا / إنستاباي ' + money(today.card) + '</div></div>' +
      '<div class="stat"><div class="k">' + icon('chart') + 'نتيجة البحث</div><div class="v">' + t.n + '</div><div class="d">' + egp(t.total) + '</div></div>' +
    '</div>' +
    '<div class="toolbar">' +
      '<input class="input" id="invQ" placeholder="ابحث برقم الفاتورة أو الصنف..." value="' + esc(f.q) + '">' +
      '<select class="input" id="invBranch"><option value="all">كل الفروع</option>' +
        DB().branches.map((b) => '<option value="' + b.id + '"' + (f.branch === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '</select>' +
      '<select class="input" id="invPay"><option value="all">كل طرق الدفع</option>' +
        '<option value="cash"' + (f.pay === 'cash' ? ' selected' : '') + '>كاش</option>' +
        '<option value="card"' + (f.pay === 'card' ? ' selected' : '') + '>فيزا</option>' +
        '<option value="instapay"' + (f.pay === 'instapay' ? ' selected' : '') + '>إنستاباي</option></select>' +
    '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>الفاتورة</th><th>الوقت</th><th>الفرع</th><th>الأصناف</th><th class="num">قطع</th><th>الدفع</th><th class="num">الإجمالي</th><th></th></tr></thead><tbody>' +
      (list.length ? list.slice(0, 150).map((s) => '<tr>' +
        '<td><b>' + esc(s.no) + '</b></td>' +
        '<td class="muted">' + fmtDT(new Date(s.ts)) + '</td>' +
        '<td>' + esc(branchName(s.branch)) + '</td>' +
        '<td class="muted">' + esc(s.items.map((i) => i.name).slice(0, 2).join(' · ')) + (s.items.length > 2 ? ' +' + (s.items.length - 2) : '') + '</td>' +
        '<td class="num">' + sum(s.items, (i) => i.qty) + '</td>' +
        '<td>' + ({ cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي' }[s.pay] || '—') + '</td>' +
        '<td class="num">' + money(s.total) + '</td>' +
        '<td style="text-align:left"><button class="btn sm ghost" data-act="view-sale" data-id="' + s.id + '">عرض</button></td></tr>').join('')
        : '<tr><td colspan="8"><div class="empty">مفيش فواتير مطابقة</div></td></tr>') +
    '</tbody></table></div>';
}

/* ---------- المخزون ---------- */
function renderStock() {
  let list = DB().products.slice();
  if (UI.stockQ.trim()) { const q = UI.stockQ.trim().toLowerCase(); list = list.filter((p) => p.name.toLowerCase().includes(q) || p.sizes.some((s) => s.barcode.includes(q))); }
  if (UI.stockLow) list = list.filter((p) => prodQty(p) <= p.low);
  const totalUnits = sum(DB().products, prodQty);
  const stockValue = sum(DB().products, (p) => sum(p.sizes, (s) => s.qty * p.price));
  const lowList = DB().products.filter((p) => prodQty(p) <= p.low);
  return '<div class="page-head"><div><h1>المخزون</h1><p>بيقل لوحده مع كل بيعة — والتنبيه بيظهر قبل ما الصنف يخلص</p></div>' +
      '<div class="actions"><button class="btn" data-act="low-only">' + icon('alert') + (UI.stockLow ? 'إظهار الكل' : 'الأصناف الناقصة') + '</button>' +
      '<button class="btn gold" data-act="new-product">' + icon('plus') + 'صنف جديد</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('box') + 'إجمالي القطع</div><div class="v">' + money(totalUnits) + '</div><div class="d">' + DB().products.length + ' صنف</div></div>' +
      '<div class="stat"><div class="k">' + icon('tag') + 'قيمة المخزون</div><div class="v" style="font-size:20px">' + money(stockValue) + '</div><div class="d">بسعر البيع</div></div>' +
      '<div class="stat"><div class="k">' + icon('alert') + 'تحت حد الطلب</div><div class="v" style="color:var(--warn)">' + lowList.length + '</div><div class="d">محتاجة طلب</div></div>' +
      '<div class="stat"><div class="k">' + icon('x') + 'خلصانة</div><div class="v" style="color:var(--bad)">' + DB().products.filter((p) => prodQty(p) === 0).length + '</div><div class="d">صفر مخزون</div></div>' +
    '</div>' +
    '<div class="toolbar"><input class="input" id="stockQ" placeholder="ابحث بالاسم أو الباركود..." value="' + esc(UI.stockQ) + '"></div>' +
    '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>الفئة</th><th class="num">السعر</th><th>المقاسات (المتاح)</th><th class="num">الإجمالي</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map((p) => {
        const q = prodQty(p);
        const st = q === 0 ? '<span class="stk out">خلص</span>' : q <= p.low ? '<span class="stk low">قرب يخلص</span>' : '<span class="stk">متاح</span>';
        return '<tr><td><b>' + esc(p.name) + '</b><div class="dim" style="font-size:11.5px">' + esc(p.color) + '</div></td>' +
          '<td class="muted">' + esc(p.cat) + '</td>' +
          '<td class="num">' + money(p.price) + '</td>' +
          '<td>' + p.sizes.map((s) => '<span class="stk ' + (s.qty === 0 ? 'out' : s.qty <= 2 ? 'low' : '') + '" style="margin-left:4px">' + esc(s.size) + ' · ' + s.qty + '</span>').join('') + '</td>' +
          '<td class="num">' + q + '</td><td>' + st + '</td>' +
          '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="edit-product" data-id="' + p.id + '">تعديل</button>' +
          '<button class="btn sm ghost" data-act="labels" data-id="' + p.id + '">ملصقات</button></td></tr>';
      }).join('') : '<tr><td colspan="7"><div class="empty">مفيش أصناف مطابقة</div></td></tr>') +
    '</tbody></table></div>';
}

function productForm(pid) {
  UI.pendingPhoto = null;
  const p = pid ? prodById(pid) : null;
  const cats = Array.from(new Set(DB().products.map((x) => x.cat)));
  openModal(
    '<div class="modal-head"><h3>' + (p ? 'تعديل صنف' : 'صنف جديد') + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="form-grid">' +
      '<div class="field full"><label>صورة الصنف</label><div class="ph-row">' +
        '<div class="ph-prev" id="f-photo-prev">' + (photoOf(p ? p.id : '') ? '<img src="' + photoOf(p.id) + '" alt="">' : '<span class="ph-ph">' + icon('image') + 'مفيش صورة</span>') + '</div>' +
        '<div class="ph-actions">' +
          '<input id="f-photo" type="file" accept="image/*" capture="environment" hidden>' +

function salesOn(day, branch) {
  const k = dayKey(day);
  return DB().sales.filter((s) => dayKey(new Date(s.ts)) === k && (!branch || s.branch === branch));
}
function stats(list) {
  return {
    n: list.length,
    total: sum(list, (s) => s.total),
    qty: sum(list, (s) => sum(s.items, (i) => i.qty)),
    avg: list.length ? sum(list, (s) => s.total) / list.length : 0,
    cash: sum(list.filter((s) => s.pay === 'cash'), (s) => s.total),
    card: sum(list.filter((s) => s.pay !== 'cash'), (s) => s.total),
  };
}
/* every "today" figure on every screen comes from this one helper */
function todayStats(branchId) { return stats(salesOn(new Date(), branchId || null)); }
function pctDelta(a, b) { if (!b) return a ? 100 : 0; return Math.round(((a - b) / b) * 100); }

/* ---------- المبيعات ---------- */
function renderSales() {
  const f = UI.invFilter;
  let list = DB().sales.slice().sort((a, b) => b.ts - a.ts);
  if (f.branch !== 'all') list = list.filter((s) => s.branch === f.branch);
  if (f.pay !== 'all') list = list.filter((s) => s.pay === f.pay);
  if (f.q.trim()) {
    const q = f.q.trim().toLowerCase();
    list = list.filter((s) => s.no.toLowerCase().includes(q) || s.items.some((i) => i.name.includes(q) || i.barcode.includes(q)));
  }
  const t = stats(list);
  const today = stats(salesOn(new Date(), f.branch === 'all' ? null : f.branch));
  return '<div class="page-head"><div><h1>المبيعات</h1><p>كل فاتورة محفوظة — تقدر ترجع لها أو تطبعها تاني في أي وقت</p></div>' +
      '<div class="actions"><button class="btn" data-act="export">' + icon('download') + 'تصدير CSV</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'فواتير اليوم · ' + (f.branch === 'all' ? 'كل الفروع' : esc(branchName(f.branch))) + '</div><div class="v">' + today.n + '</div><div class="d">' + egp(today.total) + '</div></div>' +
      '<div class="stat"><div class="k">' + icon('bag') + 'قطع اليوم</div><div class="v">' + today.qty + '</div><div class="d">متوسط الفاتورة ' + money(Math.round(today.avg)) + ' ج.م</div></div>' +
      '<div class="stat"><div class="k">' + icon('cash') + 'كاش</div><div class="v" style="font-size:20px">' + money(today.cash) + '</div><div class="d">فيزا / إنستاباي ' + money(today.card) + '</div></div>' +
      '<div class="stat"><div class="k">' + icon('chart') + 'نتيجة البحث</div><div class="v">' + t.n + '</div><div class="d">' + egp(t.total) + '</div></div>' +
    '</div>' +
    '<div class="toolbar">' +
      '<input class="input" id="invQ" placeholder="ابحث برقم الفاتورة أو الصنف..." value="' + esc(f.q) + '">' +
      '<select class="input" id="invBranch"><option value="all">كل الفروع</option>' +
        DB().branches.map((b) => '<option value="' + b.id + '"' + (f.branch === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '</select>' +
      '<select class="input" id="invPay"><option value="all">كل طرق الدفع</option>' +
        '<option value="cash"' + (f.pay === 'cash' ? ' selected' : '') + '>كاش</option>' +
        '<option value="card"' + (f.pay === 'card' ? ' selected' : '') + '>فيزا</option>' +
        '<option value="instapay"' + (f.pay === 'instapay' ? ' selected' : '') + '>إنستاباي</option></select>' +
    '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>الفاتورة</th><th>الوقت</th><th>الفرع</th><th>الأصناف</th><th class="num">قطع</th><th>الدفع</th><th class="num">الإجمالي</th><th></th></tr></thead><tbody>' +
      (list.length ? list.slice(0, 150).map((s) => '<tr>' +
        '<td><b>' + esc(s.no) + '</b></td>' +
        '<td class="muted">' + fmtDT(new Date(s.ts)) + '</td>' +
        '<td>' + esc(branchName(s.branch)) + '</td>' +
        '<td class="muted">' + esc(s.items.map((i) => i.name).slice(0, 2).join(' · ')) + (s.items.length > 2 ? ' +' + (s.items.length - 2) : '') + '</td>' +
        '<td class="num">' + sum(s.items, (i) => i.qty) + '</td>' +
        '<td>' + ({ cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي' }[s.pay] || '—') + '</td>' +
        '<td class="num">' + money(s.total) + '</td>' +
        '<td style="text-align:left"><button class="btn sm ghost" data-act="view-sale" data-id="' + s.id + '">عرض</button></td></tr>').join('')
        : '<tr><td colspan="8"><div class="empty">مفيش فواتير مطابقة</div></td></tr>') +
    '</tbody></table></div>';
}

/* ---------- المخزون ---------- */
function renderStock() {
  let list = DB().products.slice();
  if (UI.stockQ.trim()) { const q = UI.stockQ.trim().toLowerCase(); list = list.filter((p) => p.name.toLowerCase().includes(q) || p.sizes.some((s) => s.barcode.includes(q))); }
  if (UI.stockLow) list = list.filter((p) => prodQty(p) <= p.low);
  const totalUnits = sum(DB().products, prodQty);
  const stockValue = sum(DB().products, (p) => sum(p.sizes, (s) => s.qty * p.price));
  const lowList = DB().products.filter((p) => prodQty(p) <= p.low);
  return '<div class="page-head"><div><h1>المخزون</h1><p>بيقل لوحده مع كل بيعة — والتنبيه بيظهر قبل ما الصنف يخلص</p></div>' +
      '<div class="actions"><button class="btn" data-act="low-only">' + icon('alert') + (UI.stockLow ? 'إظهار الكل' : 'الأصناف الناقصة') + '</button>' +
      '<button class="btn gold" data-act="new-product">' + icon('plus') + 'صنف جديد</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('box') + 'إجمالي القطع</div><div class="v">' + money(totalUnits) + '</div><div class="d">' + DB().products.length + ' صنف</div></div>' +
      '<div class="stat"><div class="k">' + icon('tag') + 'قيمة المخزون</div><div class="v" style="font-size:20px">' + money(stockValue) + '</div><div class="d">بسعر البيع</div></div>' +
      '<div class="stat"><div class="k">' + icon('alert') + 'تحت حد الطلب</div><div class="v" style="color:var(--warn)">' + lowList.length + '</div><div class="d">محتاجة طلب</div></div>' +
      '<div class="stat"><div class="k">' + icon('x') + 'خلصانة</div><div class="v" style="color:var(--bad)">' + DB().products.filter((p) => prodQty(p) === 0).length + '</div><div class="d">صفر مخزون</div></div>' +
    '</div>' +
    '<div class="toolbar"><input class="input" id="stockQ" placeholder="ابحث بالاسم أو الباركود..." value="' + esc(UI.stockQ) + '"></div>' +
    '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>الفئة</th><th class="num">السعر</th><th>المقاسات (المتاح)</th><th class="num">الإجمالي</th><th>الحالة</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map((p) => {
        const q = prodQty(p);
        const st = q === 0 ? '<span class="stk out">خلص</span>' : q <= p.low ? '<span class="stk low">قرب يخلص</span>' : '<span class="stk">متاح</span>';
        return '<tr><td><b>' + esc(p.name) + '</b><div class="dim" style="font-size:11.5px">' + esc(p.color) + '</div></td>' +
          '<td class="muted">' + esc(p.cat) + '</td>' +
          '<td class="num">' + money(p.price) + '</td>' +
          '<td>' + p.sizes.map((s) => '<span class="stk ' + (s.qty === 0 ? 'out' : s.qty <= 2 ? 'low' : '') + '" style="margin-left:4px">' + esc(s.size) + ' · ' + s.qty + '</span>').join('') + '</td>' +
          '<td class="num">' + q + '</td><td>' + st + '</td>' +
          '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="edit-product" data-id="' + p.id + '">تعديل</button>' +
          '<button class="btn sm ghost" data-act="labels" data-id="' + p.id + '">ملصقات</button></td></tr>';
      }).join('') : '<tr><td colspan="7"><div class="empty">مفيش أصناف مطابقة</div></td></tr>') +
    '</tbody></table></div>';
}

function productForm(pid) {
  UI.pendingPhoto = null;
  const p = pid ? prodById(pid) : null;
  const cats = Array.from(new Set(DB().products.map((x) => x.cat)));
  openModal(
    '<div class="modal-head"><h3>' + (p ? 'تعديل صنف' : 'صنف جديد') + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="form-grid">' +
      '<div class="field full"><label>صورة الصنف</label><div class="ph-row">' +
        '<div class="ph-prev" id="f-photo-prev">' + (photoOf(p ? p.id : '') ? '<img src="' + photoOf(p.id) + '" alt="">' : '<span class="ph-ph">' + icon('image') + 'مفيش صورة</span>') + '</div>' +
        '<div class="ph-actions">' +
          '<input id="f-photo" type="file" accept="image/*" capture="environment" hidden>' +
          '<label class="btn gold" for="f-photo">' + icon('image') + 'صوّر أو اختار صورة</label>' +
          '<button class="btn ghost" data-act="photo-clear" data-id="' + (p ? p.id : '') + '">' + icon('trash') + 'شيل الصورة</button>' +
          '<span class="dim" id="f-photo-note" style="font-size:11.5px">بتتصغّر لـ 600px وتتحفظ على الجهاز</span>' +
        '</div>' +
      '</div></div>' +
      '<div class="field"><label>الباركود (بيتقرا من الصورة تلقائي)</label>' +
        '<input class="input" id="f-code" placeholder="امسح بالاسكانر أو اكتب الكود" autocomplete="off">' +
        '<div class="dim" id="f-code-status" style="font-size:11.5px">صوّر القطعة والباركود ظاهر — النظام هيحاول يقراه لوحده</div></div>' +
      '<div class="field"><label>الكود تابع لمقاس</label><select class="input" id="f-code-size">' +
        (p ? p.sizes.map((s) => '<option>' + esc(s.size) + '</option>').join('') : ['S', 'M', 'L', 'XL'].map((s) => '<option>' + s + '</option>').join('')) + '</select></div>' +
      '<div class="field full"><label>اسم الصنف</label><input class="input" id="f-name" value="' + esc(p ? p.name : '') + '" autofocus></div>' +
      '<div class="field"><label>الفئة</label><input class="input" id="f-cat" list="catlist" value="' + esc(p ? p.cat : 'عبايات') + '"><datalist id="catlist">' + cats.map((c) => '<option value="' + esc(c) + '">').join('') + '</datalist></div>' +
      '<div class="field"><label>اللون</label><input class="input" id="f-color" value="' + esc(p ? p.color : '') + '"></div>' +
      '<div class="field"><label>سعر البيع</label><input class="input" id="f-price" type="number" value="' + (p ? p.price : '') + '"></div>' +
      '<div class="field"><label>سعر التكلفة</label><input class="input" id="f-cost" type="number" value="' + (p ? p.cost : '') + '"></div>' +
      '<div class="field"><label>حد التنبيه</label><input class="input" id="f-low" type="number" value="' + (p ? p.low : 4) + '"></div>' +
      '<div class="field"><label>المقاسات (بفاصلة)</label><input class="input" id="f-sizes" value="' + esc(p ? p.sizes.map((s) => s.size).join(', ') : 'S, M, L, XL') + '"></div>' +
      (p ? '<div class="field full"><label>تعديل الكميات</label><div class="size-grid" style="margin-top:6px">' +
        p.sizes.map((s, i) => '<div class="size-opt" style="cursor:default"><b>' + esc(s.size) + '</b>' +
          '<div class="qty" style="justify-content:center;margin-top:6px"><button data-act="stock-" data-id="' + p.id + '" data-i="' + i + '">' + icon('minus') + '</button>' +
          '<span>' + s.qty + '</span><button data-act="stock+" data-id="' + p.id + '" data-i="' + i + '">' + icon('plus') + '</button></div></div>').join('') +
        '</div></div>' : '<div class="field full"><label>الكمية لكل مقاس</label><input class="input" id="f-qty" type="number" value="6"></div>') +
    '</div></div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="save-product" data-id="' + (p ? p.id : '') + '">حفظ</button>' +
      '<button class="btn ghost" data-act="close-modal">إلغاء</button></div>');
}

function saveProduct(pid) {
  let npid = '';
  const name = $('#f-name').value.trim();
  const price = Number($('#f-price').value || 0);
  if (!name || !price) { toast('الاسم والسعر مطلوبين', 'warn'); return; }
  const sizes = $('#f-sizes').value.split(',').map((s) => s.trim()).filter(Boolean);
  if (pid) {
    const p = prodById(pid);
    p.name = name; p.cat = $('#f-cat').value.trim() || 'عام'; p.color = $('#f-color').value.trim();
    p.price = price; p.cost = Number($('#f-cost').value || 0); p.low = Number($('#f-low').value || 4);
    const existing = p.sizes.map((s) => s.size);
    if (!p.no) p.no = nextProductNo(DB());
    sizes.forEach((sz) => { if (!existing.includes(sz)) p.sizes.push({ size: sz, barcode: eanFor(p.no, p.sizes.length + 1), qty: 0 }); });
    p.sizes = p.sizes.filter((s) => sizes.includes(s.size));
  } else {
    const qty = Number($('#f-qty').value || 0);
    const no = nextProductNo(DB());
    npid = uid('p');
    DB().products.push({
      id: npid, no, name, cat: $('#f-cat').value.trim() || 'عام', color: $('#f-color').value.trim(),
      price, cost: Number($('#f-cost').value || 0), low: Number($('#f-low').value || 4),
      sizes: sizes.map((sz, i) => ({ size: sz, barcode: eanFor(no, i + 1), qty })),
    });
  }
  const prod = pid ? prodById(pid) : DB().products[DB().products.length - 1];
  const codeVal = ($('#f-code') ? $('#f-code').value.trim() : '');
  if (codeVal && prod) {
    const wantSize = $('#f-code-size') ? $('#f-code-size').value : '';
    const v = prod.sizes.find((x) => x.size === wantSize) || prod.sizes[0];
    const owner = (typeof codeOwner === 'function') ? codeOwner(codeVal) : null;
    if (v && (!owner || owner.v === v)) v.barcode = codeVal;
    else if (owner) toast('الكود ' + codeVal + ' مستخدم بالفعل — مش هيتغير', 'warn');
  }
  const target = pid || npid;
  if (UI.pendingPhoto && target) { savePhoto(target, UI.pendingPhoto); UI.pendingPhoto = null; }
  Store.save(); closeModal(); render(); toast('تم الحفظ');
}

/* ---------- التقارير ---------- */
function reportsHTML(compact) {
  const now = new Date();
  const today = salesOn(now);
  const yest = salesOn(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const t = stats(today), y = stats(yest);
  const dTotal = pctDelta(t.total, y.total);
  const low = DB().products.filter((p) => prodQty(p) <= p.low);
  const byBranch = DB().branches.map((b) => ({ b, s: stats(today.filter((x) => x.branch === b.id)) }));
  const maxBranch = Math.max(1, ...byBranch.map((x) => x.s.total));
  const hours = [];
  const hNow = now.getHours();
  const hStart = Math.max(0, hNow - 8);
  for (let h = hStart; h <= hNow; h++) {
    const list = today.filter((s) => new Date(s.ts).getHours() === h);
    hours.push({ h, v: sum(list, (s) => s.total), n: list.length });
  }
  const maxHour = Math.max(1, ...hours.map((x) => x.v));
  const itemCount = {};
  today.forEach((s) => s.items.forEach((i) => { itemCount[i.name] = (itemCount[i.name] || 0) + i.qty; }));
  const topItems = Object.entries(itemCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const feed = DB().sales.slice().sort((a, b) => b.ts - a.ts).slice(0, 8);
  const payMix = [
    ['كاش', stats(today.filter((s) => s.pay === 'cash')).total],
    ['فيزا', stats(today.filter((s) => s.pay === 'card')).total],
    ['إنستاباي', stats(today.filter((s) => s.pay === 'instapay')).total],
  ];
  const payMax = Math.max(1, ...payMix.map((p) => p[1]));

  return '<div class="owner">' +
    '<div style="display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap">' +
      '<div><h1 style="font-size:' + (compact ? '19px' : '23px') + '">مبيعات النهاردة</h1>' +
        '<p class="dim" style="margin:2px 0 0;font-size:12.5px">' + fmtDate(now) + ' · كل الفروع · <span style="color:var(--ok)"><i class="dot pulse"></i> مباشر</span></p></div>' +
      '<div style="margin-right:auto;display:flex;gap:6px">' +
        '<button class="btn sm ghost" data-act="refresh">' + icon('refresh') + 'تحديث</button></div>' +
    '</div>' +
    '<div class="owner-hero">' +
      '<div class="kpi gold"><div class="k">مبيعات اليوم · كل الفروع</div><div class="v">' + money(t.total) + '</div><div class="d">' +
        (dTotal >= 0 ? '<span style="color:var(--ok)">▲ ' + dTotal + '%</span>' : '<span style="color:var(--bad)">▼ ' + Math.abs(dTotal) + '%</span>') + ' عن أمس</div></div>' +
      '<div class="kpi"><div class="k">عدد الفواتير</div><div class="v">' + t.n + '</div><div class="d">' + t.qty + ' قطعة مباعة</div></div>' +
      '<div class="kpi"><div class="k">متوسط الفاتورة</div><div class="v">' + money(Math.round(t.avg)) + '</div><div class="d">أمس ' + money(Math.round(y.avg)) + ' ج.م</div></div>' +
      '<div class="kpi"><div class="k">تنبيهات المخزون</div><div class="v" style="color:' + (low.length ? 'var(--warn)' : 'var(--ok)') + '">' + low.length + '</div><div class="d">صنف محتاج طلب</div></div>' +
    '</div>' +
    '<div class="owner-grid">' +
      '<div class="panel"><div class="panel-head"><h3>آخر عمليات البيع</h3><span class="more">لحظة بلحظة</span></div>' +
        '<div class="feed">' + (feed.length ? feed.map((s) => '<div class="feed-row"><span class="who2">' + esc(branchName(s.branch).charAt(0)) + '</span>' +
          '<div><div class="t">' + esc(s.no) + '</div><div class="s">' + esc(branchName(s.branch)) + ' · ' + sum(s.items, (i) => i.qty) + ' قطعة · ' + ago(s.ts) + '</div></div>' +
          '<span class="amt">' + money(s.total) + '</span></div>').join('') : '<div class="empty">مفيش مبيعات</div>') + '</div></div>' +
      '<div class="panel"><div class="panel-head"><h3>مبيعات الفروع</h3></div><div class="branchbars">' +
        byBranch.map((x) => '<div class="bbar"><span>' + esc(x.b.name) + '</span><div class="track"><div class="fill" style="width:' + Math.round((x.s.total / maxBranch) * 100) + '%"></div></div>' +
          '<span class="val">' + money(x.s.total) + '</span></div>').join('') +
        '</div><div class="sep"></div><div class="panel-head"><h3>المبيعات بالساعة</h3></div>' +
        '<div class="hbars">' + hours.map((x) => '<div class="b"><i style="height:' + Math.max(3, Math.round((x.v / maxHour) * 100)) + '%" title="' + money(x.v) + '"></i><span>' + x.h + '</span></div>').join('') + '</div>' +
        '<div class="sep"></div><div class="panel-head"><h3>طرق الدفع</h3></div><div class="branchbars">' +
        payMix.map(([k, v]) => '<div class="bbar"><span>' + k + '</span><div class="track"><div class="fill" style="width:' + Math.round((v / payMax) * 100) + '%"></div></div><span class="val">' + money(v) + '</span></div>').join('') +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="owner-grid">' +
      '<div class="panel"><div class="panel-head"><h3>الأصناف الأكثر بيعاً</h3></div><div class="list">' +
        (topItems.length ? topItems.map(([n, q], i) => '<div class="lrow"><span class="rank' + (i === 0 ? ' top' : '') + '">' + (i + 1) + '</span><div><div class="nm">' + esc(n) + '</div></div><span class="rt">' + q + ' قطعة</span></div>').join('') : '<div class="empty">مفيش مبيعات</div>') +
      '</div></div>' +
      '<div class="panel"><div class="panel-head"><h3>محتاج طلب</h3></div><div class="list">' +
        (low.length ? low.slice(0, 6).map((p) => '<div class="lrow"><span class="stk low">' + prodQty(p) + '</span><div><div class="nm">' + esc(p.name) + '</div><div class="sb">' + esc(p.color) + '</div></div>' +
          '<span class="rt dim" style="font-family:var(--font);font-weight:400;font-size:11.5px">' + esc(p.cat) + '</span></div>').join('') : '<div class="empty">كل الأصناف متوفرة</div>') +
      '</div></div>' +
    '</div>' +
  '</div>';
}

function renderReports() {
  if (UI.phoneMode) {
    return '<div class="page-head"><div><h1>التقارير</h1><p>نفس الشاشة اللي بتفتح على موبايل صاحب المحل — بتتحدث لحظة بلحظة</p></div>' +
      '<div class="actions"><button class="btn" data-act="phone-mode">' + icon('chart') + 'عرض اللابتوب</button></div></div>' +
      '<div class="phone-wrap"><div class="phone"><div class="phone-bar"><span>' + fmtTime(new Date()) + '</span><span>' + esc(branchName(UI.branch)) + '</span></div>' +
      '<div class="phone-inner">' + reportsHTML(true) + '</div></div></div>';
  }
  return '<div class="page-head"><div><h1>التقارير</h1><p>النهاردة وأمس، كل فرع لوحده، وأكثر الأصناف مبيعاً</p></div>' +
    '<div class="actions"><button class="btn" data-act="phone-mode">' + icon('phone') + 'شكل الموبايل</button></div></div>' + reportsHTML(false);
}

/* ---------- الإعدادات ---------- */
function renderSettings() {
  const st = DB().settings;
  return '<div class="page-head"><div><h1>الإعدادات</h1><p>بيانات المحل اللي بتطبع على الفاتورة</p></div></div>' +
    '<div class="owner-grid">' +
      '<div class="panel"><div class="panel-head"><h3>بيانات المحل</h3></div><div class="form-grid">' +
        '<div class="field full"><label>اسم المحل (بيطبع كبير أعلى الفاتورة)</label><input class="input" id="st-shop" placeholder="محلات الخطيب" value="' + esc(st.shop) + '"></div>' +
        '<div class="field"><label>الوصف على الفاتورة</label><input class="input" id="st-tag" value="' + esc(st.tagline) + '"></div>' +
        '<div class="field"><label>التليفون</label><input class="input" id="st-phone" value="' + esc(st.phone) + '"></div>' +
        '<div class="field"><label>اسم البائع على الفاتورة</label><input class="input" id="st-cashier" value="' + esc(st.cashier || '') + '"></div>' +
        '<div class="field full"><label>جملة أسفل الفاتورة</label><input class="input" id="st-footer" value="' + esc(st.footer) + '"></div>' +
        '<div class="field full"><label>لوجو المحل</label><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
          logoSlot('sm') +
          '<input id="st-logo" type="file" accept="image/png,image/jpeg,image/svg+xml" hidden>' +
          '<label class="btn sm" for="st-logo" style="cursor:pointer">' + icon('plus') + 'اختيار صورة اللوجو</label>' +
          '<button class="btn sm ghost" data-act="clear-logo">مسح</button>' +
          '<span class="dim" id="logoName" style="font-size:12px">' + (st.logo ? 'اللوجو محفوظ' : 'مفيش لوجو') + '</span></div>' +
          '<div class="dim" style="font-size:11.5px">هيظهر في الواجهة وأعلى الفاتورة — الأفضل صورة مربعة بخلفية شفافة.</div></div>' +
        '<div class="field"><label>ضريبة</label><select class="input" id="st-vat"><option value="0"' + (!st.vat ? ' selected' : '') + '>بدون</option><option value="1"' + (st.vat ? ' selected' : '') + '>مضافة ' + st.vatRate + '%</option></select></div>' +
        '<div class="field"><label>طباعة تلقائية بعد البيع</label><select class="input" id="st-auto"><option value="0"' + (!st.autoPrint ? ' selected' : '') + '>لأ</option><option value="1"' + (st.autoPrint ? ' selected' : '') + '>أيوه</option></select></div>' +
      '</div><div class="sep"></div><div style="display:flex;gap:8px"><button class="btn gold" data-act="save-settings">حفظ</button>' +
        '<button class="btn" data-act="print-test">' + icon('print') + 'طباعة تجريبية</button></div></div>' +
      '<div class="panel"><div class="panel-head"><h3>الفروع</h3></div><div class="list">' +
        DB().branches.map((b) => '<div class="lrow"><span class="avatar">' + esc(initial(b.name)) + '</span><div><div class="nm">' + esc(b.name) + '</div><div class="sb">' + esc(b.addr) + ' · ' + esc(b.phone) + '</div></div></div>').join('') +
      '</div><div class="sep"></div><div class="panel-head"><h3>النظام</h3></div>' +
        '<div class="muted" style="font-size:12.5px;line-height:1.9">' +
          'نسخة كل فرع على كمبيوتر الفرع (باركود · طابعة)، والويب والموبايل لصاحب المحل. النسخة النهائية بتزامن على السحابة، والبرنامج بيشتغل أوفلاين ويزامن أول ما النت يرجع.<br>' +
          '<span class="chip ok" style="margin-top:8px">' + icon('wifi') + 'الديمو ده شغال أوفلاين ١٠٠٪ — مفيش أي نت مطلوب</span>' +
        '</div><div class="sep"></div>' +
        '<div class="muted" style="font-size:12.5px;line-height:1.9">نسخة احتياطية واحدة فيها كل حاجة: الأصناف والمقاسات والأكواد والمبيعات والفواتير والإعدادات وصور الأصناف. الملف بينزل على الجهاز وبيرجع منه في أي وقت على أي جهاز.</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn gold" data-act="backup">' + icon('download') + 'نسخة احتياطية (كل حاجة)</button>' +
        '<button class="btn" data-act="restore-pick">' + icon('refresh') + 'استرجاع من نسخة</button>' +
        '<input id="restore-file" type="file" accept=".json,application/json" hidden>' +
        '<button class="btn" data-act="export">' + icon('download') + 'تصدير فواتير CSV</button>' +
        '<button class="btn danger" data-act="reset-demo">' + icon('refresh') + 'تصفير بيانات الديمو</button></div>' +
      '</div>' +
    '</div>';
}
