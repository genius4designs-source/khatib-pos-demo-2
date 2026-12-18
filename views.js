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
      '<button class="btn" data-act="a4" data-w="sales">' + icon('print') + 'طباعة A4</button>' +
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
        '<td>' + ({ cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي' }[s.pay] || '—') +
          (s.priceLevel && s.priceLevel !== 'retail' ? ' <span class="tag">' + esc(s.priceLevelLabel || (typeof priceLevelLabel === 'function' ? priceLevelLabel(s.priceLevel) : '')) + '</span>' : '') + '</td>' +
        '<td class="num">' + money(s.total) + '</td>' +
        '<td style="text-align:left"><button class="btn sm ghost" data-act="view-sale" data-id="' + s.id + '">' + icon('receipt') + 'عرض</button></td></tr>').join('')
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
      '<button class="btn" data-act="a4" data-w="stock">' + icon('print') + 'طباعة A4</button>' +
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
          '<td>' + sortSizes(p.sizes).map((s) => { const here = stockOf(s, UI.branch); return '<span class="stk ' + (here === 0 ? 'out' : here <= 2 ? 'low' : '') + '" style="margin-left:4px" title="' + esc(locBreakdown(s)) + '">' + esc(s.size) + ' · ' + here + '</span>'; }).join('') +
            '<div class="dim" style="font-size:10.5px;margin-top:3px">' + esc(branchName(UI.branch)) + ' — الإجمالي ' + prodQty(p) + '</div></td>' +
          '<td class="num">' + q + '</td><td>' + st + '</td>' +
          '<td style="text-align:left;white-space:nowrap"><button class="btn sm ghost" data-act="edit-product" data-id="' + p.id + '">' + icon('gear') + 'تعديل</button>' +
          '<button class="btn sm ghost" data-act="labels" data-id="' + p.id + '">' + icon('tag') + 'ملصقات</button>' +
          '<button class="btn sm ghost" data-act="label25" data-id="' + p.id + '">' + icon('tag') + '٢٥×٥٠</button></td></tr>';
      }).join('') : '<tr><td colspan="7"><div class="empty">مفيش أصناف مطابقة</div></td></tr>') +
    '</tbody></table></div>';
}

function locBreakdown(v) {
  if (!v.b) return 'الإجمالي ' + (v.qty || 0);
  return Object.keys(v.b).map((k) => branchName(k) + ': ' + (v.b[k] || 0)).join(' · ');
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
      '<div class="field full"><label>الكود — النوع ثم المورد ثم الموديل (كتابة بالكيبورد)</label>' +
        '<div class="code3">' +
          code3Field('g3', 'نوع الصنف', '3', p && p.bc ? p.bc.g3 : '', 'types') +
          code3Field('g2', 'المورد', '107', p && p.bc ? p.bc.g2 : '', 'suppliers') +
          code3Field('g1', 'الموديل', '700', p && p.bc ? p.bc.g1 : '', 'models') +
        '</div>' +
        '<div class="dim" id="f-code-preview" style="font-size:12.5px;margin-top:8px;direction:ltr;text-align:right;font-weight:700">' + esc(codePreviewText(p)) + '</div>' +
        '<div class="dim" style="font-size:11px">الاسم اللي جنب كل رقم بيتحدّث وانت بتكتب — لو الرقم غلط هتشوفه قبل الحفظ. الترتيب: نوع الصنف ثم المورد ثم الموديل، والكود بيطلع موديل/مورد/نوع زي الملصق.</div></div>' +
      '<div class="field full"><label>اسم الصنف</label><input class="input" id="f-name" value="' + esc(p ? p.name : '') + '" autofocus></div>' +
      '<div class="field"><label>الفئة</label><input class="input" id="f-cat" list="catlist" value="' + esc(p ? p.cat : 'عبايات') + '"><datalist id="catlist">' + cats.map((c) => '<option value="' + esc(c) + '">').join('') + '</datalist></div>' +
      '<div class="field"><label>اللون</label><input class="input" id="f-color" value="' + esc(p ? p.color : '') + '"></div>' +
      '<div class="field"><label>سعر البيع</label><input class="input" id="f-price" type="text" inputmode="decimal" data-num="1" value="' + (p ? p.price : '') + '"></div>' +
      '<div class="field"><label>السعر قبل الخصم (بيتطبع أصغر تحت السعر)</label><input class="input" id="f-priceold" type="text" inputmode="decimal" data-num="1" value="' + (p && p.priceOld ? p.priceOld : '') + '"></div>' +
      '<div class="field"><label>الوصف على الملصق</label><input class="input" id="f-desc" value="' + esc(p && p.desc ? p.desc : (p ? p.name : '')) + '"></div>' +
      '<div class="field"><label>الدرجة (اختياري — بتطبع لو اتكتبت)</label><input class="input" id="f-grade" list="gradelist" value="' + esc(p && p.grade ? p.grade : 'درجة أولى') + '"><datalist id="gradelist"><option value="درجة أولى"><option value="درجة تانية"><option value="درجة تالتة"></datalist></div>' +
      '<div class="field"><label>سعر التكلفة</label><input class="input" id="f-cost" type="text" inputmode="decimal" data-num="1" value="' + (p ? p.cost : '') + '"></div>' +
      '<div class="field"><label>حد التنبيه</label><input class="input" id="f-low" type="text" inputmode="decimal" data-num="1" value="' + (p ? p.low : 4) + '"></div>' +
      '<div class="field full"><label>المقاسات — دوس على المقاس يزيد أو يتشال (حروف وأرقام)</label>' +
        '<div class="size-chips" id="f-size-chips">' + SIZE_LADDER.map((sz) => '<button type="button" class="size-chip" data-act="size-toggle" data-size="' + sz + '">' + sz + '</button>').join('') + '</div>' +
        '<div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap">' +
          '<input class="input" id="f-sizes" style="flex:1;min-width:180px" value="' + esc(p ? p.sizes.map((s) => s.size).join(', ') : 'S, M, L, XL') + '">' +
          '<button type="button" class="btn sm" data-act="size-fix">' + icon('spark') + 'ظبط الناقص</button></div></div>' +
      (p ? '<div class="field full"><label>تعديل الكميات</label><div class="size-grid" style="margin-top:6px">' +
        sortSizes(p.sizes).map((s) => { const i = p.sizes.indexOf(s); return '<div class="size-opt" style="cursor:default"><b>' + esc(s.size) + '</b>' +
          '<div class="qty" style="justify-content:center;margin-top:6px"><button data-act="stock-" data-id="' + p.id + '" data-i="' + i + '">' + icon('minus') + '</button>' +
          '<span>' + stockOf(s, UI.branch) + '</span><button data-act="stock+" data-id="' + p.id + '" data-i="' + i + '">' + icon('plus') + '</button></div></div>'; }).join('') +
        '</div></div>' : '<div class="field full"><label>الكمية لكل مقاس</label><input class="input" id="f-qty" type="text" inputmode="decimal" data-num="1" value="6"></div>') +
    '</div></div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="save-product" data-id="' + (p ? p.id : '') + '">' + icon('check') + 'حفظ</button>' +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>');
  setTimeout(() => { if (typeof sizeChipSync === 'function') sizeChipSync(); }, 60);
}

function codePreviewText(p) {
  const g = p && p.bc ? [p.bc.g1, p.bc.g2, p.bc.g3].filter((x) => String(x || '').trim()) : [];
  return g.length ? 'الكود: ' + g.join('/') : 'لسه مفيش كود — اختار التلاتة';
}
function lookupName(kind, no) {
  const n = String(no == null ? '' : no).trim();
  if (!n) return '';
  const rows = kind === 'suppliers' ? (DB().suppliers || []) : (kind === 'models' ? (DB().models || []) : (DB().types || []));
  const hit = rows.find((r) => String(r.no) === n);
  return hit ? String(hit.name) : '';
}
function code3Field(id, label, ph, cur, kind) {
  const nm = lookupName(kind, cur);
  const rows = kind === 'suppliers' ? (DB().suppliers || []) : (kind === 'models' ? (DB().models || []) : (DB().types || []));
  const opts = rows.slice().sort((a, b) => String(a.no).localeCompare(String(b.no), 'en', { numeric: true }))
    .map((r) => '<option value="' + esc(r.no) + '">' + esc(r.name) + '</option>').join('');
  return '<div class="code3-f"><span class="code3-lb">' + label + '</span>' +
    '<input class="input code3-in" id="f-' + id + '" data-lookup="' + id + '" data-kind="' + kind + '" list="lk-' + id + '" inputmode="numeric" autocomplete="off" placeholder="' + ph + '" value="' + esc(cur || '') + '">' +
    '<datalist id="lk-' + id + '">' + opts + '</datalist>' +
    '<span class="code3-nm' + (nm ? ' on' : '') + '" id="nm-' + id + '">' + esc(nm || 'لسه مش معروف') + '</span></div>';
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
    p.priceOld = Number(($('#f-priceold') || {}).value || 0);
    p.desc = (($('#f-desc') || {}).value || '').trim() || name;
    p.grade = (($('#f-grade') || {}).value || '').trim();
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
      priceOld: Number(($('#f-priceold') || {}).value || 0),
      desc: (($('#f-desc') || {}).value || '').trim() || name,
      grade: (($('#f-grade') || {}).value || '').trim(),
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
  const g1 = ($('#f-g1') || {}).value || '', g2 = ($('#f-g2') || {}).value || '', g3 = ($('#f-g3') || {}).value || '';
  const prodBc = pid ? prodById(pid) : DB().products[DB().products.length - 1];
  if (prodBc && typeof syncItemCodes === 'function') syncItemCodes(prodBc);
  if (prodBc) {
    if (String(g1).trim() || String(g2).trim() || String(g3).trim()) prodBc.bc = { g1: String(g1).trim(), g2: String(g2).trim(), g3: String(g3).trim() };
    else delete prodBc.bc;
  }
  const target = pid || npid;
  if (UI.pendingPhoto && target) { savePhoto(target, UI.pendingPhoto); UI.pendingPhoto = null; }
  Store.save();
  if (!pid && prod) logAdd({ kind: 'code', pid: prod.id, name: prod.name, code: itemCode(prod), qty: sum(prod.sizes, (s2) => s2.qty) });
  closeModal(); render(); toast('تم الحفظ');
}

/* ---------- التقارير ---------- */
function ownerGauge(pct, label, sub) {
  const p = clamp(pct, 0, 100);
  const shown = Math.round(pct);
  const R = 78, C = 2 * Math.PI * R;
  const dash = (p / 100) * C * 0.75;
  return '<div class="gauge">' +
    '<svg viewBox="0 0 200 200" class="gauge-svg">' +
      '<circle cx="100" cy="100" r="' + R + '" class="gauge-track" transform="rotate(135 100 100)" ' +
        'stroke-dasharray="' + (C * 0.75) + ' ' + C + '" />' +
      '<circle cx="100" cy="100" r="' + R + '" class="gauge-fill" transform="rotate(135 100 100)" ' +
        'stroke-dasharray="' + dash + ' ' + C + '" />' +
    '</svg>' +
    '<div class="gauge-mid"><b>' + shown + '<small>%</small></b><span>' + esc(label) + '</span></div>' +
    '<div class="gauge-sub">' + sub + '</div></div>';
}

function ownerHeat(today, hours, byBranch) {
  const max = Math.max(1, ...hours.map((h) => h.v));
  return '<div class="heat"><div class="heat-head"><span></span>' +
      hours.map((h) => '<span>' + h.h + '</span>').join('') + '</div>' +
    byBranch.map((x) => {
      const cells = hours.map((h) => {
        const v = sum(today.filter((s) => s.branch === x.b.id && new Date(s.ts).getHours() === h.h), (s) => s.total);
        const a = v ? 0.16 + 0.84 * (v / max) : 0;
        return '<span class="heat-cell" style="--a:' + a.toFixed(2) + '" title="' + esc(x.b.name) + ' — ' + h.h + ':00 — ' + money(v) + ' ج.م">' +
          (v ? '<i>' + (v >= 1000 ? Math.round(v / 1000) + 'k' : v) + '</i>' : '') + '</span>';
      }).join('');
      return '<div class="heat-row"><span class="heat-lbl">' + esc(x.b.name) + '</span>' + cells + '</div>';
    }).join('') + '</div>';
}

/* الفروع اللي بتبيع بس — المخزن مكان تخزين مش فرع بيع */
function sellingBranches() { return (DB().branches || []).filter((b) => b.type !== 'warehouse'); }

function reportsHTML(compact) {
  const now = new Date();
  const today = salesOn(now);
  const yest = salesOn(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const t = stats(today), y = stats(yest);
  const dTotal = pctDelta(t.total, y.total);
  const low = DB().products.filter((p) => prodQty(p) <= p.low);
  const byBranch = sellingBranches().map((b) => ({ b, s: stats(today.filter((x) => x.branch === b.id)) }));
  const maxBranch = Math.max(1, ...byBranch.map((x) => x.s.total));
  const hours = [];
  const hNow = now.getHours();
  const hStart = Math.max(0, hNow - 8);
  for (let h = hStart; h <= hNow; h++) {
    const list = today.filter((s) => new Date(s.ts).getHours() === h);
    hours.push({ h: h, v: sum(list, (s) => s.total), n: list.length });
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
    ['آجل', stats(today.filter((s) => s.pay === 'credit')).total],
  ].filter((x) => x[1] > 0);
  const payMax = Math.max(1, ...payMix.map((p) => p[1]));
  const target = (DB().settings && DB().settings.target) || 40000;
  const targetPct = Math.round((t.total / target) * 100);
  const bestHour = hours.slice().sort((a, b) => b.v - a.v)[0];

  return '<div class="owner">' +
    '<div class="own-top">' +
      '<div><h1>شاشة صاحب المحل</h1><p class="dim">' + fmtDate(now) + ' · كل الفروع · <span class="live"><i class="dot pulse"></i>مباشر</span></p></div>' +
      '<div class="own-acts"><button class="btn sm ghost" data-act="a4" data-w="reports">' + icon('print') + 'طباعة A4</button>' +
        '<button class="btn sm ghost" data-act="phone-mode">' + icon('phone') + 'شكل الموبايل</button>' +
        '<button class="btn sm ghost" data-act="share-report">' + icon('download') + 'شير التقرير</button>' +
        (typeof instOverdueCount === 'function' && instOverdueCount() ? '<button class="btn sm ghost" data-act="nav" data-view="receivables" style="color:var(--bad)">' + icon('clock') + 'متأخر: ' + instOverdueCount() + ' قسط</button>' : '') +
        '<button class="btn sm ghost" data-act="refresh">' + icon('refresh') + 'تحديث</button></div>' +
    '</div>' +
    '<div class="own-hero">' +
      '<div class="own-main">' +
        '<span class="own-k">مبيعات النهاردة</span>' +
        '<div class="own-big">' + money(t.total) + '<small>ج.م</small></div>' +
        '<div class="own-sub"><span class="delta ' + (dTotal >= 0 ? 'up' : 'down') + '">' + (dTotal >= 0 ? '▲ ' + dTotal + '%' : '▼ ' + Math.abs(dTotal) + '%') + '</span> عن أمس · ' + money(y.total) + ' ج.م</div>' +
        '<div class="own-mini">' +
          '<div><b>' + t.n + '</b><span>فاتورة</span></div>' +
          '<div><b>' + t.qty + '</b><span>قطعة</span></div>' +
          '<div><b>' + money(Math.round(t.avg)) + '</b><span>متوسط الفاتورة</span></div>' +
          '<div><b>' + (bestHour ? bestHour.h + ':00' : '—') + '</b><span>أقوى ساعة</span></div>' +
          '<div><b style="color:' + (instOverdueCount() ? 'var(--bad)' : 'var(--tx)') + '">' + (typeof receivablesTotals === 'function' ? money(receivablesTotals().balance) : 0) + '</b><span>مستحقات على العملاء</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="own-gauge">' + ownerGauge(targetPct, targetPct >= 100 ? 'تجاوزت التارجت' : 'من التارجت',
        targetPct >= 100 ? 'التارجت ' + money(target) + ' ج.م · فوقه ' + money(t.total - target) + ' ج.م'
                         : 'التارجت ' + money(target) + ' ج.م · فاضل ' + money(Math.max(0, target - t.total))) + '</div>' +
    '</div>' +
    '<div class="own-grid2">' +
      '<div class="panel heat-panel"><div class="panel-head"><h3>خريطة الساعات</h3>' +
        '<span class="heat-legend inline"><span>أقل</span><i style="--a:.16"></i><i style="--a:.4"></i><i style="--a:.65"></i><i style="--a:.95"></i><span>أعلى</span></span></div>' +
        ownerHeat(today, hours, byBranch) + '</div>' +
      '<div class="own-col">' +
        '<div class="panel"><div class="panel-head"><h3>مبيعات الفروع</h3></div>' +
          byBranch.map((x) => '<div class="bbar2"><div class="bb-top"><span>' + esc(x.b.name) + '</span><b>' + money(x.s.total) + '</b></div>' +
            '<div class="track"><div class="fill" style="width:' + Math.round((x.s.total / maxBranch) * 100) + '%"></div></div>' +
            '<div class="bb-sub">' + x.s.n + ' فاتورة · ' + x.s.qty + ' قطعة</div></div>').join('') +
          '<div class="sep"></div>' +
          '<div class="pay-chips">' + (payMix.length ? payMix.map(([k, v]) => '<span class="pay-chip"><i>' + k + '</i><b>' + money(v) + '</b>' +
            '<small>' + Math.round((v / Math.max(1, t.total)) * 100) + '%</small></span>').join('') : '<span class="dim">مفيش مبيعات</span>') + '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="own-grid3">' +
      '<div class="panel"><div class="panel-head"><h3>الأصناف الأكثر بيعاً</h3></div><div class="list">' +
        (topItems.length ? topItems.map(([n, q], i) => '<div class="lrow"><span class="rank' + (i === 0 ? ' top' : '') + '">' + (i + 1) + '</span><div><div class="nm">' + esc(n) + '</div></div><span class="rt">' + q + ' قطعة</span></div>').join('') : '<div class="empty">مفيش مبيعات</div>') +
      '</div></div>' +
      '<div class="panel"><div class="panel-head"><h3>آخر عمليات البيع</h3><span class="more">لحظة بلحظة</span></div>' +
        '<div class="feed">' + (feed.length ? feed.map((s) => '<div class="feed-row clickable" data-act="view-sale" data-id="' + s.id + '" role="button" tabindex="0"><span class="who2">' + esc(branchName(s.branch).charAt(0)) + '</span>' +
          '<div><div class="t">' + esc(s.no) + '</div><div class="s">' + esc(branchName(s.branch)) + ' · ' + sum(s.items, (i) => i.qty) + ' قطعة · ' + ago(s.ts) + '</div></div>' +
          '<span class="amt">' + money(s.total) + '</span></div>').join('') : '<div class="empty">مفيش مبيعات</div>') + '</div></div>' +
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
      '<button class="btn" data-act="a4" data-w="reports">' + icon('print') + 'طباعة A4</button>' +
      '<div class="actions"><button class="btn" data-act="phone-mode">' + icon('chart') + 'عرض اللابتوب</button></div></div>' +
      '<div class="phone-wrap"><div class="phone"><div class="phone-bar"><span>' + fmtTime(new Date()) + '</span><span>' + esc(branchName(UI.branch)) + '</span></div>' +
      '<div class="phone-inner">' + reportsHTML(true) + '</div></div></div>';
  }
  return reportsHTML(false) + drawerPanel();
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
        '<div class="field"><label>الرقم الضريبي (بيطبع على الفاتورة الضريبية)</label><input class="input" id="st-taxno" value="' + esc(st.taxNo || '') + '" placeholder="000-000-000" dir="ltr" style="text-align:left"></div>' +
        '<div class="field"><label>نسبة ضريبة القيمة المضافة %</label><input class="input" id="st-vatrate" data-num="1" inputmode="decimal" value="' + esc(String(st.vatRate || 14)) + '"></div>' +
        '<div class="field"><label>اسم البائع على الفاتورة</label><input class="input" id="st-cashier" value="' + esc(st.cashier || '') + '"></div>' +
        '<div class="field"><label>رقم الموديل جنب اسم الصنف على الملصق</label><select class="input" id="st-l25no"><option value="0"' + (!st.labelShowModelNo ? ' selected' : '') + '>لأ — الاسم بس</option><option value="1"' + (st.labelShowModelNo ? ' selected' : '') + '>أيوه — الرقم والاسم</option></select></div>' +
        '<div class="field"><label>نص رأس الملصق ٢٥×٥٠</label><input class="input" id="st-l25head" value="' + esc(st.labelHeader || '') + '" placeholder="اسم الفرع على الملصق"></div>' +
        '<div class="field full"><label>جملة أسفل الفاتورة</label><input class="input" id="st-footer" value="' + esc(st.footer) + '"></div>' +
        '<div class="field full"><div class="dim" style="font-size:11.5px;line-height:1.8;border:1px solid var(--line);border-radius:10px;padding:10px 12px">' +
          '<b style="color:var(--gold)">الفاتورة الضريبية — شكل وطباعة فقط:</b> القالب بيطلع على الرول ٨٠ مم وعلى A4، وفيه الرقم الضريبي والضريبة والمبلغ بالحروف. ' +
          'مفيش ربط فعلي بمنظومة الفاتورة الإلكترونية المصرية (ETA) — الربط بيحتاج تسجيل المنشأة والتوقيع الإلكتروني من العميل، وده بره نطاق الديمو.</div></div>' +
        '<div class="field full"><label>صورة المحل (خلفية شاشة البداية)</label>' +
          '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
            '<div class="gate-thumb">' + (st.gateImage ? '<img src="' + st.gateImage + '" alt="">' : '<span>الخلفية المصممة</span>') + '</div>' +
            '<input id="st-gate" type="file" accept="image/png,image/jpeg,image/webp" hidden>' +
            '<label class="btn sm" for="st-gate" style="cursor:pointer">' + icon('image') + 'اختيار صورة المحل</label>' +
            '<button class="btn sm ghost" data-act="clear-gate">' + icon('trash') + 'رجّع الافتراضية</button>' +
          '</div>' +
          '<div class="dim" style="font-size:11.5px;margin-top:6px">ارفع صورة محلك الحقيقي وهتظهر خلف شاشة اختيار الفرع والدخول بدل الافتراضية، وتتحفظ على الجهاز. الافتراضية صورة بوتيك حرة الترخيص (CC BY-SA 4.0) — المصدر والترخيص في CREDITS.md.</div></div>' +
        '<div class="field full"><label>لوجو المحل</label><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">' +
          logoSlot('sm') +
          '<input id="st-logo" type="file" accept="image/png,image/jpeg,image/svg+xml" hidden>' +
          '<label class="btn sm" for="st-logo" style="cursor:pointer">' + icon('plus') + 'اختيار صورة اللوجو</label>' +
          '<button class="btn sm ghost" data-act="clear-logo">' + icon('trash') + 'مسح</button>' +
          '<span class="dim" id="logoName" style="font-size:12px">' + (st.logo ? 'اللوجو محفوظ' : 'مفيش لوجو') + '</span></div>' +
          '<div class="dim" style="font-size:11.5px">هيظهر في الواجهة وأعلى الفاتورة — الأفضل صورة مربعة بخلفية شفافة.</div></div>' +
        '<div class="field"><label>ضريبة</label><select class="input" id="st-vat"><option value="0"' + (!st.vat ? ' selected' : '') + '>بدون</option><option value="1"' + (st.vat ? ' selected' : '') + '>مضافة ' + st.vatRate + '%</option></select></div>' +
        '<div class="field"><label>طباعة تلقائية بعد البيع</label><select class="input" id="st-auto"><option value="0"' + (!st.autoPrint ? ' selected' : '') + '>لأ</option><option value="1"' + (st.autoPrint ? ' selected' : '') + '>أيوه</option></select></div>' +
      '</div><div class="sep"></div><div style="display:flex;gap:8px"><button class="btn gold" data-act="save-settings">' + icon('check') + 'حفظ</button>' +
        '<button class="btn" data-act="print-test">' + icon('print') + 'طباعة تجريبية</button></div></div>' +
      '<div class="panel"><div class="panel-head"><h3>الفروع وطابعاتها</h3></div><div class="list">' +
        DB().branches.map((b) => '<div class="lrow" style="align-items:flex-start"><span class="avatar">' + esc(initial(b.name)) + '</span><div style="flex:1"><div class="nm">' + esc(b.name) + '</div><div class="sb">' + esc(b.addr) + ' · ' + esc(b.phone) + '</div>' +
          '<div style="display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap">' +
            '<span class="dim" style="font-size:11.5px">عرض ورق الريسيت</span>' +
            '<select class="input" data-act="paper-set" data-id="' + b.id + '" style="max-width:130px;padding:5px 8px;font-size:12px">' +
              [58, 80].map((w) => '<option value="' + w + '"' + (Number(b.paper || 80) === w ? ' selected' : '') + '>' + w + ' مم</option>').join('') +
              '<option value="custom"' + ([58, 80].indexOf(Number(b.paper || 80)) === -1 ? ' selected' : '') + '>مخصص</option>' +
            '</select>' +
            '<input class="input" data-act="paper-custom" data-id="' + b.id + '" inputmode="numeric" value="' + esc(String(b.paper || 80)) + '" style="max-width:80px;padding:5px 8px;font-size:12px;direction:ltr">' +
            '<span class="dim" style="font-size:11px">مم</span>' +
            '<span class="dim" style="font-size:11.5px">رأس الملصق</span>' +
            '<input class="input" data-act="lh-set" data-id="' + b.id + '" value="' + esc(b.labelHeader || b.name) + '" style="max-width:190px;padding:5px 8px;font-size:12px" title="الاسم اللي بيطبع فوق الملصق">' +
          '</div></div></div>').join('') +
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

/* ================= درج النقدية + تقارير المخزن ================= */
const REP_RANGES = [['today', 'النهاردة'], ['week', 'آخر ٧ أيام'], ['month', 'الشهر'], ['all', 'الكل']];
function repStart() {
  const r = UI.repRange || 'today';
  const n = new Date();
  if (r === 'today') return new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  if (r === 'week') return Date.now() - 7 * 86400000;
  if (r === 'month') return new Date(n.getFullYear(), n.getMonth(), 1).getTime();
  return 0;
}
function repRangeBtns() {
  return REP_RANGES.map(([k, l]) => '<button class="btn sm' + ((UI.repRange || 'today') === k ? ' gold' : ' ghost') + '" data-act="rep-range" data-r="' + k + '">' + icon('clock') + '' + l + '</button>').join('');
}
function drawerData(from, branch) {
  const sales = (DB().sales || []).filter((s) => s.ts >= from && (branch === 'all' || s.branch === branch));
  const rets = (DB().returns || []).filter((r) => r.ts >= from && (branch === 'all' || r.branch === branch));
  const g = (k) => sum(sales.filter((s) => s.pay === k), (s) => s.total);
  const cash = g('cash');
  const cashRet = sum(rets.filter((r) => (r.method || 'cash') === 'cash'), (r) => r.total);
  return {
    n: sales.length, qty: sum(sales, (s) => sum(s.items || [], (i) => i.qty)), total: sum(sales, (s) => s.total),
    cash: cash, card: g('card'), insta: g('instapay'), credit: g('credit'),
    cashRet: cashRet, retN: rets.length, retTotal: sum(rets, (r) => r.total), drawer: cash - cashRet,
  };
}
function drawerPanel() {
  const from = repStart();
  const rows = sellingBranches().map((b) => {
    const d = drawerData(from, b.id);
    return '<tr><td>' + esc(b.name) + '</td><td class="num">' + d.n + '</td><td class="num">' + money(d.cash) + '</td>' +
      '<td class="num">' + money(d.card) + '</td><td class="num">' + money(d.insta) + '</td>' +
      '<td class="num">' + (d.cashRet ? '-' + money(d.cashRet) : '0') + '</td>' +
      '<td class="num"><b>' + money(d.drawer) + '</b></td></tr>';
  }).join('');
  const a = drawerData(from, 'all');
  const cell = (v, neg) => '<td class="num">' + (neg && v ? '-' + money(v) : money(v)) + '</td>';
  return '<div class="panel" style="margin-top:14px"><div class="panel-head"><h3>' + icon('cash') + 'درج النقدية — كل فرع لوحده وللكل</h3>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + repRangeBtns() +
    '<button class="btn sm ghost" data-act="a4" data-w="drawer">' + icon('print') + 'طباعة A4</button></div></div>' +
    '<div class="table-wrap"><table><thead><tr><th>الفرع</th><th class="num">فواتير</th><th class="num">كاش</th><th class="num">فيزا</th><th class="num">إنستاباي</th><th class="num">مرتجع كاش</th><th class="num">المتوقع في الدرج</th></tr></thead>' +
    '<tbody>' + rows + '</tbody>' +
    '<tfoot><tr><td>كل الفروع</td><td class="num">' + a.n + '</td><td class="num">' + money(a.cash) + '</td><td class="num">' + money(a.card) + '</td>' +
      '<td class="num">' + money(a.insta) + '</td>' + cell(a.cashRet, true) + '<td class="num"><b>' + money(a.drawer) + '</b></td></tr></tfoot></table></div>' +
    '<div class="dim" style="font-size:11.5px;margin-top:8px">المتوقع في الدرج = كاش المبيعات ناقص مرتجع الكاش. الفيزا والإنستاباي مش بتتحسب في الدرج. ' +
    'المرتجعات: ' + a.retN + ' مرتجع بقيمة ' + money(a.retTotal) + ' ج.م.</div></div>';
}

/* ---------- تقارير المخزن: بيتكوّد / بيتطبع / اتحوّل / الفاضل ---------- */
function renderWhReports() {
  const from = repStart();
  const logs = (DB().log || []).filter((x) => x.ts >= from);
  const coded = logs.filter((x) => x.kind === 'code').sort((a, b) => b.ts - a.ts);
  const printed = logs.filter((x) => x.kind === 'print').sort((a, b) => b.ts - a.ts);
  const trns = (DB().transfers || []).filter((t) => t.from === 'wh' && t.ts >= from).sort((a, b) => b.ts - a.ts);
  const inTransit = (DB().transfers || []).filter((t) => t.from === 'wh' && t.status === 'transit');
  const stockRows = DB().products.map((p) => ({ p: p, qty: sum(p.sizes, (s) => stockOf(s, 'wh')) }))
    .filter((x) => x.qty > 0).sort((a, b) => b.qty - a.qty);
  const whQty = sum(stockRows, (x) => x.qty);
  const whVal = sum(stockRows, (x) => x.qty * x.p.price);
  const whCost = sum(stockRows, (x) => x.qty * (x.p.cost || 0));
  const printedQty = sum(printed, (x) => x.qty || 0);
  const sentQty = sum(trns, (t) => transferPieces(t));

  const kpi = (v, l, sub) => '<div class="wh-kpi"><b>' + v + '</b><span>' + l + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  const tbl = (heads, rows, foot) => '<div class="table-wrap"><table><thead><tr>' +
      heads.map((h) => '<th class="' + (h.n ? 'num' : '') + '">' + h.h + '</th>').join('') + '</tr></thead><tbody>' +
      (rows.length ? rows.join('') : '<tr><td colspan="' + heads.length + '" class="dim">مفيش حركة في الفترة دي</td></tr>') +
      '</tbody>' + (foot ? '<tfoot><tr>' + foot.map((f, i) => '<td class="' + (heads[i] && heads[i].n ? 'num' : '') + '">' + f + '</td>').join('') + '</tr></tfoot>' : '') +
      '</table></div>';

  return '<div class="page-head"><div><h1>تقارير المخزن</h1><p>' + esc(locName('wh')) + ' — من ' +
      esc((UI.repRange || 'today') === 'all' ? 'أول حركة' : fmtDate(new Date(from))) + ' لحد النهاردة</p></div>' +
      '<div class="actions" style="display:flex;gap:6px;flex-wrap:wrap">' + repRangeBtns() +
      '<button class="btn" data-act="a4" data-w="wh">' + icon('print') + 'طباعة A4</button></div></div>' +

    '<div class="wh-kpis">' +
      kpi(coded.length, 'صنف اتكوّد', 'كود جديد على الكتالوج') +
      kpi(printedQty, 'ملصق اتطبع', printed.length + ' دفعة طباعة') +
      kpi(sentQty, 'قطعة اتحوّلت', trns.length + ' تحويل من المخزن' + (inTransit.length ? ' · ' + inTransit.length + ' في الطريق' : '')) +
      kpi(money(whQty), 'قطعة فاضلة في المخزن', 'بسعر البيع ' + money(whVal) + ' ج.م') +
    '</div>' +

    '<div class="panel"><div class="panel-head"><h3>' + icon('scan') + '١ · اللي اتكوّد</h3><span class="chip">' + coded.length + ' صنف</span></div>' +
      tbl([{ h: 'التاريخ والوقت' }, { h: 'الصنف' }, { h: 'الكود' }, { h: 'القطع', n: 1 }, { h: 'الموظف' }],
        coded.map((x) => '<tr><td>' + esc(fmtDT(new Date(x.ts))) + '</td><td>' + esc(x.name) + '</td>' +
          '<td class="num">' + esc(x.code || '—') + '</td><td class="num">' + (x.qty || 0) + '</td><td>' + esc(x.by || '—') + '</td></tr>')) +
    '</div>' +

    '<div class="panel"><div class="panel-head"><h3>' + icon('print') + '٢ · اللي اتطبع</h3><span class="chip">' + printedQty + ' ملصق</span></div>' +
      tbl([{ h: 'التاريخ والوقت' }, { h: 'الصنف' }, { h: 'ملصقات', n: 1 }, { h: 'الموظف' }, { h: 'ملاحظة' }],
        printed.map((x) => '<tr><td>' + esc(fmtDT(new Date(x.ts))) + '</td><td>' + esc(x.name) + '</td>' +
          '<td class="num">' + (x.qty || 0) + '</td><td>' + esc(x.by || '—') + '</td><td>' + esc(x.note || '—') + '</td></tr>'),
        ['الإجمالي', '', String(printedQty), '', '']) +
    '</div>' +

    '<div class="panel"><div class="panel-head"><h3>' + icon('refresh') + '٣ · اللي اتحوّل ومنه لفين</h3><span class="chip">' + trns.length + ' تحويل</span></div>' +
      tbl([{ h: 'التحويل' }, { h: 'التاريخ' }, { h: 'راح لفرع' }, { h: 'القطع', n: 1 }, { h: 'الحالة' }, { h: 'الموظف' }],
        trns.map((t) => '<tr><td>' + esc(t.no) + '</td><td>' + esc(fmtDT(new Date(t.ts))) + '</td><td>' + esc(locName(t.to)) + '</td>' +
          '<td class="num">' + transferPieces(t) + '</td><td>' + (t.status === 'received' ? 'اتسلم' : (t.status === 'cancelled' ? 'ملغي' : 'في الطريق')) + '</td>' +
          '<td>' + esc(t.by || '—') + '</td></tr>'),
        ['الإجمالي', '', '', String(sentQty), '', '']) +
    '</div>' +

    '<div class="panel"><div class="panel-head"><h3>' + icon('box') + '٤ · الفاضل في المخزن</h3>' +
      '<span class="chip">' + whQty + ' قطعة · تكلفة ' + money(whCost) + ' ج.م</span></div>' +
      tbl([{ h: 'الصنف' }, { h: 'الفئة' }, { h: 'الكود' }, { h: 'المقاسات', n: 1 }, { h: 'قطعة', n: 1 }, { h: 'قيمة بيع', n: 1 }],
        stockRows.map((x) => '<tr><td>' + esc(x.p.name) + '</td><td>' + esc(x.p.cat) + '</td><td class="num">' + esc(itemCode(x.p) || '—') + '</td>' +
          '<td class="num">' + x.p.sizes.length + '</td><td class="num">' + x.qty + '</td><td class="num">' + money(x.qty * x.p.price) + '</td></tr>'),
        ['الإجمالي', '', '', '', String(whQty), money(whVal)]) +
    '</div>';
}

/* ============ سجل النشاط — كل عملية ومين عملها (للمالك بس) ============ */
function actTime(ts) {
  const d = new Date(ts);
  return dayKey(d) + ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function renderActivity() {
  const all = actList();
  const branches = DB().branches || [];
  const br = UI.actBranch || 'all';
  const kind = UI.actKind || 'all';
  const q = normAr(UI.actQ || '');
  let list = all.filter((a) => (br === 'all' || a.branch === br) && (kind === 'all' || a.kind === kind));
  if (q) list = list.filter((a) => normAr((a.title || '') + ' ' + (a.detail || '') + ' ' + (a.by || '')).includes(q));
  const today = list.filter((a) => dayKey(new Date(a.ts)) === dayKey(new Date()));
  const cnt = (k) => list.filter((a) => a.kind === k).length;
  const rows = list.slice(0, 200);
  return '<div class="page-head"><div><h1>سجل النشاط</h1>' +
      '<p>كل حركة في النظام: بيع، توريد، تكويد، تحويل، مرتجع — والوقت والفرع واللي عملها. الشاشة دي للمالك بس.</p></div>' +
      '<div class="actions"><span class="chip gold">' + icon('clock') + all.length + ' حركة مسجّلة</span></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('clock') + 'النهاردة</div><div class="v">' + today.length + '</div><div class="d">حركة</div></div>' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'بيع</div><div class="v">' + cnt('sale') + '</div><div class="d">فاتورة</div></div>' +
      '<div class="stat"><div class="k">' + icon('bag') + 'توريد</div><div class="v">' + cnt('supply') + '</div><div class="d">فاتورة شراء</div></div>' +
      '<div class="stat"><div class="k">' + icon('scan') + 'تكويد</div><div class="v">' + cnt('code') + '</div><div class="d">عملية كود</div></div>' +
    '</div>' +
    '<div class="panel"><div class="panel-head"><h3>' + icon('clock') + 'الحركات</h3>' +
      '<div class="more" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
        '<select class="input sm" id="act-branch"><option value="all"' + (br === 'all' ? ' selected' : '') + '>كل الفروع</option>' +
          branches.map((b) => '<option value="' + b.id + '"' + (br === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '</select>' +
        '<select class="input sm" id="act-kind"><option value="all"' + (kind === 'all' ? ' selected' : '') + '>كل العمليات</option>' +
          Object.keys(ACT_KINDS).map((k) => '<option value="' + k + '"' + (kind === k ? ' selected' : '') + '>' + ACT_KINDS[k].label + '</option>').join('') + '</select>' +
        '<input class="input sm" id="act-q" placeholder="دوّر باسم الموظف أو العملية" value="' + esc(UI.actQ || '') + '">' +
      '</div></div>' +
      '<div class="tbl-wrap"><table><thead><tr><th>الوقت</th><th>الفرع</th><th>اللي عملها</th><th>العملية</th><th>التفاصيل</th><th>المبلغ</th></tr></thead><tbody>' +
      (rows.length ? rows.map((a) => {
        const k = ACT_KINDS[a.kind] || { label: a.kind || 'حركة' };
        return '<tr><td class="mono" style="white-space:nowrap">' + esc(actTime(a.ts)) + '</td>' +
          '<td>' + esc(locName(a.branch)) + '</td>' +
          '<td><b>' + esc(a.by || '—') + '</b>' + (a.role ? ' <span class="dim" style="font-size:11px">' + esc(roleLabel(a.role)) + '</span>' : '') + '</td>' +
          '<td><span class="tag ' + (a.kind === 'sale' ? 'ok' : a.kind === 'code' ? 'gold' : '') + '">' + esc(k.label) + '</span></td>' +
          '<td>' + esc(a.title || '') + (a.detail ? ' <span class="dim" style="font-size:11.5px">— ' + esc(a.detail) + '</span>' : '') + '</td>' +
          '<td class="num">' + (a.amount ? egp(a.amount) : '<span class="dim">—</span>') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="dim">مفيش حركات مطابقة</td></tr>') +
      '</tbody></table></div>' +
      (list.length > rows.length ? '<div class="dim" style="font-size:11.5px;margin-top:8px">بيبان آخر ٢٠٠ حركة من ' + list.length + ' — ضيّق الفلتر لو محتاج أقدم</div>' : '') +
    '</div>';
}


/* ============ المقاسات: حروف وأرقام + ظبط الناقص ============ */
const SIZE_LADDER = ['S', 'M', 'L', 'XL', 'XXL', '3XL', '36', '38', '40', '42', '44', '46'];
function sizeChipSync() {
  const inp = $('#f-sizes'); if (!inp) return;
  const have = String(inp.value || '').split(',').map((x) => x.trim()).filter(Boolean);
  document.querySelectorAll('#f-size-chips .size-chip').forEach((b) => {
    b.classList.toggle('on', have.includes(b.dataset.size));
  });
}
function sizeToggle(sz) {
  const inp = $('#f-sizes'); if (!inp || !sz) return;
  let have = String(inp.value || '').split(',').map((x) => x.trim()).filter(Boolean);
  have = have.includes(sz) ? have.filter((x) => x !== sz) : have.concat([sz]);
  const order = SIZE_LADDER.filter((x) => have.includes(x)).concat(have.filter((x) => !SIZE_LADDER.includes(x)));
  inp.value = order.join(', ');
  sizeChipSync();
}
function sizeFix() {
  const inp = $('#f-sizes'); if (!inp) return;
  const have = String(inp.value || '').split(',').map((x) => x.trim()).filter(Boolean);
  const add = SIZE_LADDER.filter((x) => !have.includes(x));
  inp.value = SIZE_LADDER.concat(have.filter((x) => !SIZE_LADDER.includes(x))).join(', ');
  sizeChipSync();
  toast(add.length ? 'اتضاف ' + add.length + ' مقاس ناقص: ' + add.join(' · ') : 'كل المقاسات القياسية موجودة', add.length ? 'ok' : 'warn');
}
