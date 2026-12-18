/* ============ شاشة التكويد — نسخة من شاشة البرنامج القديم «تعديل بيانات صنف» ============
   نفس الحقول، نفس الترتيب، نفس الأسماء — وكل حقل شغال ومتحفظ في نفس قاعدة بيانات الديمو.
   الباركود تلات أجزاء: كود التوريد / الموردين / مجموعات الأصناف  (مثال 010/35/4) */

function ocTabsHTML() {
  return '<div class="cd-tabs">' +
    '<button class="cd-tab' + (!UI.cdOld ? ' on' : '') + '" data-act="cd-tab" data-mode="new">' + icon('spark') + 'الشاشة الجديدة</button>' +
    '<button class="cd-tab' + (UI.cdOld ? ' on' : '') + '" data-act="cd-tab" data-mode="old">' + icon('receipt') + 'شاشة التكويد القديمة — نسخة بالمللي</button>' +
  '</div>';
}

function ocTypes() {
  const t = DB().types || [];
  return t.length ? t : [{ no: '3', name: 'فساتين' }];
}
function ocSuppliers() {
  const s = DB().suppliers || [];
  return s.length ? s : [{ no: '201', name: 'مورد تجريبي للأقمشة' }];
}
function ocBlank() {
  return { sel: '', img: '', group: (ocTypes()[0] || {}).no || '3', sup: (ocSuppliers()[0] || {}).no || '201',
    supply: '', barcode: '', name: '', crit: '', carton: '', cost: '', costPrev: '', disc: '',
    price1: '', price1Prev: '', price2: '', price3: '', notes: '',
    tiers: [{ f: '', t: '', d: '' }, { f: '', t: '', d: '' }, { f: '', t: '', d: '' }],
    chk: { taw: false, auto: true, autoName: false, dec: false } };
}
function ocDraft() { if (!UI.ocDraft) UI.ocDraft = ocBlank(); return UI.ocDraft; }
function ocFromProduct(p) {
  const d = ocBlank();
  if (!p) return d;
  const v = (p.sizes || [])[0] || {};
  const g = p.bc || {};
  d.sel = p.id;
  d.img = p.img || '';
  d.supply = String(p.supplyNo || g.g1 || '').trim();
  d.sup = String(g.g2 || d.sup).trim();
  d.group = String(g.g3 || d.group).trim();
  d.barcode = itemCode(p) || String(v.barcode || '');
  d.name = p.name || '';
  d.crit = p.low != null ? String(p.low) : '';
  d.carton = p.carton || '';
  d.cost = p.costGross != null ? String(p.costGross) : (p.cost != null ? String(p.cost) : '');
  d.costPrev = p.costPrev != null ? String(p.costPrev) : '';
  d.disc = p.costDisc != null ? String(p.costDisc) : (p.discPct != null ? String(p.discPct) : '');
  d.price1 = p.price != null ? String(p.price) : '';
  d.price1Prev = p.priceOld != null ? String(p.priceOld) : '';
  d.price2 = p.price2 != null ? String(p.price2) : '';
  d.price3 = p.price3 != null ? String(p.price3) : '';
  d.notes = p.notes || '';
  d.tiers = (p.tiers && p.tiers.length ? p.tiers : d.tiers).map((t) => ({ f: t.f || '', t: t.t || '', d: t.d || '' }));
  d.chk = Object.assign({ taw: false, auto: true, autoName: false, dec: false }, p.chk || {});
  return d;
}

/* ====== الشاشة ====== */
function oldCodeScreen() {
  const d = ocDraft();
  const types = ocTypes(), sups = ocSuppliers();
  const sel = d.sel ? prodById(d.sel) : null;
  const lbl = (t) => '<label class="oc-lb">' + t + '</label>';
  const fld = (id, val, ph, extra) => '<input class="input oc-in" id="' + id + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + (ph || '') + '" ' + (extra || '') + ' autocomplete="off">';
  const row2 = (l1, i1, v1, l2, i2, v2, ro2) => '<div class="oc-row">' +
    '<div class="oc-cell">' + lbl(l1) + fld(i1, v1) + '</div>' +
    '<div class="oc-cell">' + lbl(l2) + fld(i2, v2, '', ro2 ? 'readonly' : '') + '</div></div>';
  const netCost = Math.max(0, Number(d.cost || 0) - Number(d.disc || 0));
  const profit = netCost > 0 ? ((Number(d.price1 || 0) - netCost) / netCost * 100) : 0;
  const tierRow = (i) => '<div class="oc-tier">' +
    '<span class="oc-tno">' + (i + 1) + '</span>' +
    '<span class="oc-tl">الكمية من</span>' + fld('oc-tf' + i, d.tiers[i].f, '') +
    '<span class="oc-tl">الى</span>' + fld('oc-tt' + i, d.tiers[i].t, '') +
    '<span class="oc-tl">خصم</span>' + fld('oc-td' + i, d.tiers[i].d, '') +
    '<span class="oc-z">%</span></div>';
  const chk = (id, text, on) => '<label class="chk oc-chk"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> ' + text + '</label>';

  return ocTabsHTML() +
    '<div class="page-head"><div><h1>التكويد — شاشة البرنامج القديم</h1>' +
      '<p>نسخة من شاشة «تعديل بيانات صنف» في البرنامج القديم: نفس الحقول وبنفس الترتيب وبنفس الأسماء. الباركود تلات أجزاء، وفيه تلات أسعار بيع وسعر شراء سابق وسعر بيع سابق ونسبة ربح محسوبة.</p></div>' +
      '<span class="chip gold">نسخة بالمللي</span></div>' +

    '<div class="oc-wrap">' +
      '<div class="panel oc-form">' +
        '<div class="panel-head"><h3>' + icon('receipt') + 'تعديل بيانات صنف' +
          (sel ? '<span class="chip">' + esc(itemCode(sel)) + '</span>' : '<span class="chip">صنف جديد</span>') + '</h3></div>' +

        /* --- الشريط العلوي --- */
        '<div class="oc-top">' +
          '<div class="oc-cell"><span class="oc-code">' + esc(d.group || '—') + '</span>' + lbl('مجموعات الأصناف') +
            '<select class="input oc-in" id="oc-group">' + types.map((t) => '<option value="' + esc(t.no) + '"' + (String(t.no) === String(d.group) ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</select></div>' +
          '<div class="oc-cell"><span class="oc-code">' + esc(d.sup || '—') + '</span>' + lbl('الموردين') +
            '<select class="input oc-in" id="oc-sup">' + sups.map((s) => '<option value="' + esc(s.no) + '"' + (String(s.no) === String(d.sup) ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></div>' +
          '<div class="oc-cell">' + lbl('كود التوريد') + fld('oc-supply', d.supply, '010') + '</div>' +
          '<div class="oc-cell oc-topbtn"><button class="btn sm" data-act="oc-group">' + icon('plus') + 'مجموعة جديدة</button>' +
            '<label class="btn sm ghost" for="oc-img-file">' + icon('image') + 'تحميل صورة</label>' +
            '<button class="btn sm ghost" data-act="oc-img-del"' + (d.img ? '' : ' disabled') + '>' + icon('x') + 'ازالة الصورة</button></div>' +
        '</div>' +

        /* --- الباركود واسم الصنف --- */
        '<div class="oc-row one"><div class="oc-cell">' + lbl('الباركود') + fld('oc-barcode', d.barcode, '010/35/4', 'dir="ltr" style="text-align:left"') +
          '<div class="oc-hint" id="oc-bchint">' + esc(ocBarcodeHint(d)) + '</div></div></div>' +
        '<div class="oc-row one"><div class="oc-cell">' + lbl('اسم الصنف') + fld('oc-name', d.name, 'بدي عزب ١٠٠١') +
          '<button class="oc-linkhint" data-act="oc-lastcode">اضغط لرؤية كود لاخر صنف</button></div></div>' +

        row2('الكمية الحرجة', 'oc-crit', d.crit, 'عبوه الكرتونة', 'oc-carton', d.carton) +
        '<div class="oc-hint" style="margin:-4px 0 10px">الكمية الحرجة = حد التنبيه / إعادة الطلب · عبوه الكرتونة = عدد القطع في الكرتونة</div>' +
        row2('سعر الشراء', 'oc-cost', d.cost, 'سعر الشراء السابق', 'oc-costprev', d.costPrev) +
        '<div class="oc-row">' +
          '<div class="oc-cell">' + lbl('خصم الشراء') + fld('oc-disc', d.disc, '0') + '</div>' +
          '<div class="oc-cell">' + lbl('من تكلفة') + '<input class="input oc-in" id="oc-discval" value="' + esc(netCost ? netCost.toFixed(2) : '') + '" readonly></div>' +
        '</div>' +
        '<div class="oc-row one"><div class="oc-cell">' + lbl('نسبة الربح') + '<input class="input oc-in" id="oc-profit" value="' + esc(profit ? profit.toFixed(2) + ' %' : '') + '" dir="ltr" style="text-align:left" readonly>' +
          '<div class="oc-hint">من تكلفة = سعر الشراء − خصم الشراء · نسبة الربح = (سعر البيع ١ − من تكلفة) ÷ من تكلفة × ١٠٠ — على التكلفة مش على البيع</div>' +
          '<button class="oc-linkhint" data-act="oc-example">جرّب مثال البرنامج القديم: تكلفة ٣٣٥ · خصم ٠ · بيع ٥٢٥ → ٥٦.٧٢٪</button></div></div>' +
        row2('سعر البيع ١', 'oc-price1', d.price1, 'سعر البيع السابق', 'oc-price1prev', d.price1Prev) +
        row2('سعر البيع ٢', 'oc-price2', d.price2, 'سعر البيع ٣', 'oc-price3', d.price3) +
        '<div class="oc-hint" style="margin:-4px 0 10px">سعر البيع ٢ = جملة · سعر البيع ٣ = تقسيط</div>' +

        '<div class="oc-row one"><div class="oc-cell">' + lbl('ملحوظات') +
          '<textarea class="input oc-in oc-ta" id="oc-notes" rows="2">' + esc(d.notes) + '</textarea></div></div>' +

        '<div class="oc-pol"><div class="oc-pol-h">اساسات الخصم</div>' + tierRow(0) + tierRow(1) + tierRow(2) + '</div>' +

        '<div class="oc-chks">' +
          chk('oc-chk-taw', 'تكويد تلقائى', d.chk.taw) +
          chk('oc-chk-auto', 'تكويد الباركود تلقائيا', d.chk.auto) +
          chk('oc-chk-name', 'تكويد اسم الصنف تلقائيا', d.chk.autoName) +
          chk('oc-chk-dec', 'ازالة الكسور العشرية فى سعر البيع', d.chk.dec) +
        '</div>' +

        '<div class="oc-btns">' +
          '<button class="btn gold" data-act="oc-save">' + icon('check') + 'حفظ</button>' +
          '<button class="btn ghost" data-act="oc-undo">' + icon('x') + 'تراجع</button>' +
        '</div>' +
      '</div>' +

      '<div class="oc-side">' +
        '<div class="panel oc-imgp"><div class="panel-head"><h3>' + icon('image') + 'صورة الصنف</h3></div>' +
          '<div class="oc-imgbox" id="oc-imgbox">' + (d.img ? '<img id="oc-img" src="' + d.img + '" alt="">' : '<span class="dim">مفيش صورة</span>') + '</div>' +
          '<input type="file" id="oc-img-file" accept="image/*" hidden>' +
        '</div>' +
        '<div class="panel oc-listp">' +
          '<div class="panel-head"><h3>' + icon('list') + 'قائمة الأصناف</h3>' +
            '<div class="more"><input class="input sm" id="oc-q" placeholder="دوّر بالاسم أو الباركود" value="' + esc(UI.ocQ || '') + '"></div></div>' +
          oldCodeListHTML() +
          '<div class="oc-listbtns">' +
            '<button class="btn sm" data-act="oc-new">' + icon('plus') + 'جديد</button>' +
            '<button class="btn sm" data-act="oc-edit"' + (d.sel ? '' : ' disabled') + '>' + icon('receipt') + 'تعديل</button>' +
            '<button class="btn sm ghost" data-act="oc-del"' + (d.sel ? '' : ' disabled') + '>' + icon('x') + 'حذف</button>' +
            '<button class="btn sm gold" data-act="oc-print"' + (d.sel ? '' : ' disabled') + '>' + icon('print') + 'طباعة باركود</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="oc-note">' + icon('alert') + 'الباركود بيتكوّن تلقائي من تلات أجزاء: <b>كود التوريد / كود المورد / كود مجموعة الأصناف</b> — ولمّا «تكويد الباركود تلقائيا» مفعّل بيتحدّث لوحده. «الكمية الحرجة» هي حد التنبيه/إعادة الطلب وبتتخزن على الصنف. الشاشة القديمة مفيهاش خانة مقاس، فالصنف بيتسجل بمقاس واحد «M» لحد ما تحدد المقاسات من الشاشة الجديدة.</div>';
}

function ocBarcodeHint(d) {
  const parts = String(d.barcode || '').split('/').filter((x) => x.trim());
  if (parts.length === 3) return 'كود التوريد ' + parts[0] + ' · المورد ' + parts[1] + ' · المجموعة ' + parts[2];
  return 'الباركود تلات أجزاء: كود التوريد / الموردين / مجموعات الأصناف';
}

function oldCodeListHTML() {
  const d = ocDraft();
  const q = String(UI.ocQ || '').trim();
  const rows = (DB().products || []).filter((p) => !q || String(p.name || '').includes(q) || String(itemCode(p) || '').includes(q));
  return '<div class="oc-tblwrap"><table class="oc-tbl"><thead><tr><th class="c2">اسم الصنف</th><th class="c3">كود الصنف</th></tr></thead><tbody>' +
    (rows.length ? rows.slice(0, 300).map((p) => {
      return '<tr class="oc-tr' + (p.id === d.sel ? ' on' : '') + '" data-act="oc-pick" data-id="' + p.id + '">' +
        '<td class="c2">' + esc(p.name) + '</td>' +
        '<td class="c3 mono">' + esc(itemCode(p) || '—') + '</td></tr>';
    }).join('') : '<tr><td colspan="2" class="dim">مفيش أصناف</td></tr>') +
  '</tbody></table></div>';
}

/* ====== قراءة الفورم والحسابات ====== */
function ocCollect() {
  const d = ocDraft();
  const g = (id) => { const el = document.getElementById(id); return el ? String(el.value || '') : ''; };
  const sel = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
  d.group = sel('oc-group') || d.group;
  d.sup = sel('oc-sup') || d.sup;
  d.supply = g('oc-supply').trim();
  d.barcode = g('oc-barcode').trim();
  d.name = g('oc-name').trim();
  d.crit = g('oc-crit').trim();
  d.carton = g('oc-carton').trim();
  d.cost = g('oc-cost').trim();
  d.costPrev = g('oc-costprev').trim();
  d.disc = g('oc-disc').trim();
  d.price1 = g('oc-price1').trim();
  d.price1Prev = g('oc-price1prev').trim();
  d.price2 = g('oc-price2').trim();
  d.price3 = g('oc-price3').trim();
  d.notes = g('oc-notes');
  d.tiers = [0, 1, 2].map((i) => ({ f: g('oc-tf' + i).trim(), t: g('oc-tt' + i).trim(), d: g('oc-td' + i).trim() }));
  const map = { 'oc-chk-taw': 'taw', 'oc-chk-auto': 'auto', 'oc-chk-name': 'autoName', 'oc-chk-dec': 'dec' };
  Object.keys(map).forEach((id) => { const el = document.getElementById(id); if (el) d.chk[map[id]] = !!el.checked; });
  return d;
}
function ocAutoBarcode() {
  const d = ocDraft();
  if (!d.chk.auto) return;
  const a = String(d.supply || '').trim(), b = String(d.sup || '').trim(), c = String(d.group || '').trim();
  if (!a || !b || !c) return;
  d.barcode = [a, b, c].join('/');
  const f = document.getElementById('oc-barcode'); if (f) f.value = d.barcode;
  const h = document.getElementById('oc-bchint'); if (h) h.textContent = ocBarcodeHint(d);
}
function ocCalc() {
  const d = ocCollect();
  const net = Math.max(0, Number(d.cost || 0) - Number(d.disc || 0));
  const dv = document.getElementById('oc-discval');
  if (dv) dv.value = net ? net.toFixed(2) : '';
  const pf = document.getElementById('oc-profit');
  if (pf) pf.value = net > 0 ? (((Number(d.price1 || 0) - net) / net) * 100).toFixed(2) + ' %' : '';
  const h = document.getElementById('oc-bchint'); if (h) h.textContent = ocBarcodeHint(d);
  ocAutoBarcode();
}

/* ====== حفظ / جديد / حذف / طباعة ====== */
function ocSave() {
  const d = ocCollect();
  if (!d.name && d.chk.autoName && String(d.supply || '').trim()) {
    const t = ocTypes().find((x) => String(x.no) === String(d.group));
    d.name = ((t && t.name) || 'صنف') + ' ' + String(d.supply).trim();
  }
  if (!d.name) { toast('اكتب اسم الصنف', 'warn'); return; }
  let price = Number(d.price1 || 0);
  if (!(price > 0)) { toast('اكتب سعر البيع ١', 'warn'); return; }
  if (d.chk.dec) price = Math.round(price);
  let parts = String(d.barcode || '').trim().split('/').map((s) => s.trim()).filter(Boolean);
  if (parts.length !== 3) {
    const auto = [d.supply, d.sup, d.group].map((x) => String(x || '').trim());
    if (auto.every(Boolean)) { parts = auto; d.barcode = auto.join('/'); }
  }
  if (parts.length !== 3) { toast('الباركود لازم تلات أجزاء: كود التوريد / المورد / المجموعة', 'warn'); return; }
  const code = parts.join('/');
  const dup = DB().products.find((p) => itemCode(p) === code && p.id !== d.sel);
  if (dup) { toast('الباركود ' + code + ' مستخدم بالفعل في ' + dup.name, 'bad'); return; }

  const costGross = Number(d.cost || 0);
  const costDisc = Number(d.disc || 0);
  const cost = Math.max(0, costGross - costDisc);
  const priceOld = Number(d.price1Prev || 0);
  const crit = Math.max(0, Number(d.crit || 0));
  let p = d.sel ? prodById(d.sel) : null;
  const isNew = !p;
  if (isNew) {
    p = { id: uid('p'), no: nextProductNo(DB()), name: d.name, cat: 'جديد', price: price, cost: cost,
      priceOld: priceOld > price ? priceOld : Math.ceil((price * 1.3) / 10) * 10,
      desc: d.name, grade: '', low: 4, color: '', bc: { g1: parts[0], g2: parts[1], g3: parts[2] },
      sizes: [{ size: 'M', barcode: code, qty: 0 }], low: crit };
    DB().products.push(p);
  } else {
    p.name = d.name;
    p.price = price;
    p.cost = cost;
    if (priceOld > 0) p.priceOld = priceOld;
    p.bc = { g1: parts[0], g2: parts[1], g3: parts[2] };
    p.sizes = p.sizes && p.sizes.length ? p.sizes : [{ size: 'M', barcode: code, qty: 0 }];
    p.low = crit;
  }
  p.supplyNo = d.supply;
  p.carton = d.carton;
  p.costPrev = d.costPrev;
  p.costGross = costGross;
  p.costDisc = costDisc;
  p.price2 = d.price2;
  p.price3 = d.price3;
  p.notes = d.notes;
  p.tiers = d.tiers;
  p.chk = d.chk;
  p.img = d.img || '';
  syncItemCodes(p);
  actAdd({ kind: 'code', title: (isNew ? 'تكويد جديد ' : 'تعديل تكويد ') + code, detail: p.name + ' — ' + price + ' ج.م' });
  Store.save();
  UI.ocDraft = ocFromProduct(p);
  render();
  toast((isNew ? 'اتضاف ' : 'اتعدّل ') + p.name + ' — ' + code);
}
/* تكويد تلقائى: أول رقم فاضي بعد آخر كود توريد مستخدم */
function ocNextSupply() {
  let mx = 0;
  (DB().products || []).forEach((p) => {
    const n = Number(String((p.bc && p.bc.g1) || (p.supplyNo || '')).replace(/[^0-9]/g, ''));
    if (n > mx) mx = n;
  });
  return String(mx + 1);
}
function ocPick(id) {
  const p = prodById(id);
  if (!p) return;
  UI.ocDraft = ocFromProduct(p);
  render();
}
function ocNew() {
  const d = ocBlank();
  const cur = UI.ocDraft || {};
  d.sup = cur.sup || d.sup; d.group = cur.group || d.group;
  d.chk = Object.assign({}, cur.chk || d.chk);
  if (d.chk.taw) d.supply = ocNextSupply();
  UI.ocDraft = d;
  render();
  const f = document.getElementById('oc-supply'); if (f) f.focus();
}
function ocUndo() {
  const cur = UI.ocDraft || {};
  UI.ocDraft = cur.sel ? ocFromProduct(prodById(cur.sel)) : ocBlank();
  render();
  toast('رجعنا لآخر حالة محفوظة');
}
function ocDel() {
  const d = ocDraft();
  const p = d.sel ? prodById(d.sel) : null;
  if (!p) { toast('اختار صنف الأول', 'warn'); return; }
  openModal('<div class="modal-head"><h3>حذف ' + esc(p.name) + '؟</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><p class="muted" style="margin:0;font-size:13px">الصنف ' + esc(itemCode(p)) + ' هيتشال من قاعدة بيانات الديمو.</p></div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="oc-del-go">' + icon('x') + 'احذف</button>' +
    '<button class="btn ghost" data-act="close-modal">إلغاء</button></div>', 'narrow');
}
function ocDelGo() {
  const d = ocDraft();
  const p = d.sel ? prodById(d.sel) : null;
  if (!p) return;
  DB().products = DB().products.filter((x) => x.id !== p.id);
  actAdd({ kind: 'code', title: 'حذف صنف ' + itemCode(p), detail: p.name });
  UI.ocDraft = ocBlank();
  closeModal(); Store.save(); render();
  toast('اتشال ' + p.name);
}
function ocPrint() {
  const d = ocDraft();
  const p = d.sel ? prodById(d.sel) : null;
  if (!p) { toast('اختار صنف الأول', 'warn'); return; }
  const v = (p.sizes || [])[0] || { size: 'M' };
  printLabel25([{ name: p.name, size: v.size, price: p.price, priceOld: p.priceOld || 0, desc: p.desc || p.name,
    grade: p.grade || '', modelNo: p.bc ? (p.bc.g1 || '') : '', showNo: (DB().settings || {}).labelShowModelNo !== false,
    head: labelHead(), code: itemCode(p) || v.barcode, groups: groupsText(p, v) }]);
}
function ocGroup() {
  const d = ocDraft();
  openModal('<div class="modal-head"><h3>مجموعة جديدة</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><p class="muted" style="margin:0 0 12px;font-size:12.5px">بيكوّن مجموعة أصناف بأكواد ورا بعض (كود التوريد / المورد / المجموعة) ويسيب الاسم فاضي لحد ما تسمّيهم.</p>' +
    '<div class="form-grid">' +
      '<div class="field"><label>أول كود توريد</label><input class="input" id="og-from" value="' + esc(d.supply || '') + '" placeholder="010"></div>' +
      '<div class="field"><label>عدد الأصناف</label><input class="input" id="og-n" value="5" inputmode="numeric"></div>' +
      '<div class="field"><label>الموردين</label><select class="input" id="og-sup">' +
        ocSuppliers().map((s) => '<option value="' + esc(s.no) + '"' + (String(s.no) === String(d.sup) ? ' selected' : '') + '>' + esc(s.no + ' — ' + s.name) + '</option>').join('') +
      '</select></div>' +
      '<div class="field"><label>مجموعات الأصناف</label><select class="input" id="og-group">' +
        ocTypes().map((t) => '<option value="' + esc(t.no) + '"' + (String(t.no) === String(d.group) ? ' selected' : '') + '>' + esc(t.no + ' — ' + t.name) + '</option>').join('') +
      '</select></div>' +
    '</div></div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="oc-group-go">' + icon('plus') + 'إنشاء المجموعة</button>' +
    '<button class="btn ghost" data-act="close-modal">إلغاء</button></div>', 'narrow');
}
function ocGroupGo() {
  const g = (id) => { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
  const from = Number(g('og-from') || 0);
  const n = Math.max(1, Math.min(50, Number(g('og-n') || 0)));
  const sup = g('og-sup'), group = g('og-group');
  if (!from) { toast('اكتب أول كود توريد', 'warn'); return; }
  let made = 0;
  for (let i = 0; i < n; i++) {
    const g1 = String(from + i);
    const code = [g1, sup, group].join('/');
    if (DB().products.some((p) => itemCode(p) === code)) continue;
    DB().products.push({ id: uid('p'), no: nextProductNo(DB()), name: 'صنف جديد ' + (i + 1), cat: 'جديد', price: 0, cost: 0,
      priceOld: 0, desc: 'صنف جديد ' + (i + 1), grade: '', low: 4, color: '', bc: { g1: g1, g2: sup, g3: group },
      sizes: [{ size: 'M', barcode: code, qty: 0 }] });
    made++;
  }
  if (made) actAdd({ kind: 'code', title: 'مجموعة جديدة ' + made + ' كود', detail: from + ' → ' + (from + made - 1) + ' / ' + sup + ' / ' + group });
  Store.save(); closeModal(); render();
  toast(made ? 'اتكوّد ' + made + ' صنف — سمّيهم من القائمة' : 'الأكواد دي موجودة بالفعل', made ? 'ok' : 'warn');
}
/* مثال البرنامج القديم: ٣٣٥ شراء · ٥٢٥ بيع → نسبة الربح ٥٦.٧٢٪ */
function ocExample() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  set('oc-cost', '335'); set('oc-disc', '0'); set('oc-price1', '525');
  ocCalc();
  const pf = document.getElementById('oc-profit');
  toast('مثال القديم: نسبة الربح ' + ((pf && pf.value) || '—'));
}
function ocLastCode() {
  const p = (DB().products || [])[(DB().products || []).length - 1];
  if (!p) { toast('مفيش أصناف لسه', 'warn'); return; }
  toast('آخر كود: ' + (itemCode(p) || '—') + ' — ' + p.name);
}

/* ====== الأحداث ====== */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act;
  if (a === 'cd-tab') { e.preventDefault(); if (UI.cdOld) ocCollect(); UI.cdOld = t.dataset.mode === 'old'; render(); }
  else if (a === 'oc-pick') { e.preventDefault(); ocCollect(); ocPick(t.dataset.id); }
  else if (a === 'oc-new') { e.preventDefault(); ocCollect(); ocNew(); }
  else if (a === 'oc-save') { e.preventDefault(); ocSave(); }
  else if (a === 'oc-undo') { e.preventDefault(); ocUndo(); }
  else if (a === 'oc-edit') { e.preventDefault(); const id = ocDraft().sel; if (id) ocPick(id); }
  else if (a === 'oc-del') { e.preventDefault(); ocDel(); }
  else if (a === 'oc-del-go') { e.preventDefault(); ocDelGo(); }
  else if (a === 'oc-print') { e.preventDefault(); ocPrint(); }
  else if (a === 'oc-group') { e.preventDefault(); ocCollect(); ocGroup(); }
  else if (a === 'oc-group-go') { e.preventDefault(); ocGroupGo(); }
  else if (a === 'oc-lastcode') { e.preventDefault(); ocLastCode(); }
  else if (a === 'oc-example') { e.preventDefault(); ocExample(); }
  else if (a === 'oc-img-del') { e.preventDefault(); ocCollect(); ocDraft().img = ''; render(); }
});

document.addEventListener('change', (e) => {
  const id = e.target.id;
  if (id === 'oc-sup' || id === 'oc-group') { ocCollect(); ocAutoBarcode(); }
  else if (id === 'oc-img-file') {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      ocCollect();
      ocDraft().img = String(r.result || '');
      const box = document.getElementById('oc-imgbox');
      if (box) box.innerHTML = '<img id="oc-img" src="' + ocDraft().img + '" alt="">';
      toast('الصورة اتحمّلت — اضغط حفظ');
    };
    r.readAsDataURL(f);
  }
});

document.addEventListener('input', (e) => {
  const id = (e.target && e.target.id) || '';
  if (id === 'oc-q') {
    UI.ocQ = e.target.value;
    ocCollect();
    const wrap = document.querySelector('.oc-listp .oc-tblwrap');
    if (wrap) wrap.outerHTML = oldCodeListHTML();
    const f = document.getElementById('oc-q');
    if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (er) {} }
    return;
  }
  if (id.indexOf('oc-') === 0) ocCalc();
});
