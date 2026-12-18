/* ============ شاشة التكويد والملصقات: استيراد أكواد موجودة، توليد الناقص، طباعة ============ */

function codeStats() {
  let vars = 0, withCode = 0, printed = 0;
  DB().products.forEach((p) => (p.sizes || []).forEach((v) => {
    vars++;
    if (String(v.barcode || '').trim()) withCode++;
    if (v.printedAt) printed++;
  }));
  return { prods: DB().products.length, vars, withCode, noCode: vars - withCode, printed };
}
const normAr = (s) => String(s || '').replace(/[\u0640\u064B-\u0652]/g, '').replace(/\s+/g, ' ').trim();
function codeOwner(code) {
  code = String(code || '').trim();
  for (const p of DB().products) for (const v of (p.sizes || [])) if (String(v.barcode) === code) return { p, v };
  return null;
}
function findVariant(name, size) {
  const n = normAr(name), sz = normAr(size);
  if (!n) return null;
  let pool = DB().products.filter((p) => normAr(p.name) === n);
  if (!pool.length) pool = DB().products.filter((p) => n.length > 2 && normAr(p.name).includes(n));
  if (!pool.length) return null;
  const p = pool[0];
  const sizes = p.sizes || [];
  if (!sz) return sizes.length === 1 ? { p, v: sizes[0] } : null;
  const v = sizes.find((x) => normAr(x.size) === sz) || sizes.find((x) => normAr(x.size).includes(sz) || sz.includes(normAr(x.size)));
  return v ? { p, v } : null;
}

/* ---------- جداول الأكواد: موديلات · موردين · أنواع ---------- */
function lookupPanel() {
  const cols = [
    { key: 'models', title: 'الموديلات', rows: DB().models || [], hint: 'رقم الموديل من المصنع' },
    { key: 'suppliers', title: 'الموردين', rows: (DB().suppliers || []).map((x) => ({ no: x.no, name: x.name })), hint: 'رقم المورد' },
    { key: 'types', title: 'أنواع الأصناف', rows: DB().types || [], hint: 'فستان ٣ · بلوزة ٢ …' },
  ];
  return '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>' + icon('list') + 'جداول الأكواد — موديل / مورد / نوع</h3>' +
    '<span class="chip">الكود بيتكوّن منهم</span></div>' +
    '<div class="lk-grid">' + cols.map((c) => {
      const rows = c.rows.slice().sort((a, b) => String(a.no).localeCompare(String(b.no), 'en', { numeric: true }));
      return '<div class="lk-col"><div class="lk-head"><b>' + c.title + '</b><span class="dim">' + c.hint + '</span></div>' +
        '<div class="lk-rows">' + (rows.length ? rows.map((r) =>
          '<div class="lk-row"><span class="lk-no">' + esc(r.no) + '</span><span class="lk-nm">' + esc(r.name) + '</span>' +
          '<button class="lk-del" data-act="lk-del" data-kind="' + c.key + '" data-no="' + esc(r.no) + '" title="حذف">×</button></div>').join('')
          : '<div class="dim" style="font-size:12px">فاضي</div>') + '</div>' +
        '<div class="lk-add"><input class="input" id="lk-' + c.key + '-no" placeholder="الرقم" inputmode="numeric" style="max-width:80px">' +
        '<input class="input" id="lk-' + c.key + '-nm" placeholder="الاسم">' +
        '<button class="btn sm" data-act="lk-add" data-kind="' + c.key + '">' + icon('plus') + '</button></div></div>';
    }).join('') + '</div></div>';
}

/* ---------- الشاشة ---------- */
function renderCode() {
  if (UI.cdOld) return oldCodeScreen();
  const st = codeStats();
  const prods = DB().products;
  const pid = UI.cdProd && prodById(UI.cdProd) ? UI.cdProd : ((prods[18] || prods[0]) || {}).id;
  const p = prodById(pid);
  const copies = UI.sheetCopies || 1;
  const only = UI.sheetOnly !== false;
  const sample = (p && itemCode(p)) || '700/201/3';
  const imp = UI.impMsg;
  const q = normAr(UI.cdQ || '');
  const rows = [];
  DB().products.forEach((pp) => (pp.sizes || []).forEach((v, i) => {
    if (q && !(normAr(pp.name).includes(q) || String(v.barcode).includes(q))) return;
    rows.push({ p: pp, v, i });
  }));

  return ocTabsHTML() + '<div class="page-head"><div><h1>التكويد والملصقات</h1>' +
      '<p>عندك أكواد من النظام القديم؟ استوردها أو امسحها زي ما هي — والنظام يولّد كود بس للمقاس اللي مالوش كود، ويطبع اللي ناقص ملصقاته</p></div></div>' +

    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('box') + 'أصناف</div><div class="v">' + st.prods + '</div><div class="d">' + st.vars + ' مقاس</div></div>' +
      '<div class="stat"><div class="k">' + icon('scan') + 'مقاسات عليها كود</div><div class="v">' + st.withCode + '</div><div class="d">جاهزة للبيع بالباركود</div></div>' +
      '<div class="stat"><div class="k">' + icon('alert') + 'من غير كود</div><div class="v" style="color:' + (st.noCode ? 'var(--warn)' : 'var(--ok)') + '">' + st.noCode + '</div><div class="d">' + (st.noCode ? 'محتاجة كود' : 'كل حاجة متكوّدة') + '</div></div>' +
      '<div class="stat"><div class="k">' + icon('print') + 'ملصقات مطبوعة</div><div class="v">' + st.printed + '</div><div class="d">من ' + st.vars + ' مقاس</div></div>' +
    '</div>' +

    quickEntryHTML() +
    importPanelHTML() +
    (function () {
      const pv = (p && p.sizes && p.sizes[0]) || null;
      const it = { name: p ? p.name : 'اسم الصنف', size: pv ? pv.size : '36', price: p ? p.price : 650,
        priceOld: p ? (p.priceOld || 0) : 620, desc: p ? (p.desc || p.name) : 'فستان كتان نقش ورد',
        grade: p ? (p.grade || '') : '', modelNo: p && p.bc ? (p.bc.g1 || '') : '700', showNo: (DB().settings || {}).labelShowModelNo !== false,
        head: labelHead(), code: (p && itemCode(p)) || (pv && pv.barcode) || sample, groups: p ? groupsText(p, pv) : '700/201/3' };
      return '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>' + icon('tag') + rollHeaderText() +
        '<span class="chip gold">مقاس حقيقي 1:1</span></div>' +
        '<div class="l25-wrap"><div class="l25-preview">' + label25HTML(it) + '</div>' +
        '<div><div class="l25-note">ده المقاس اللي الطابعة عندك متظبطة عليه (٢٥ ارتفاع × ٥٠ عرض). ' +
        'نفس ترتيب ليبل المحل: اسم الفرع فوق في النص، الباركود بعرض الليبل، الكود التلاتي تحته على الشمال، «Price:» والسعر الحالي على الشمال، وفي السطر الأخير النجمة والسعر القديم على اليمين والوصف والمقاس.' +
        '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
        '<button class="btn gold" data-act="l25-print">' + icon('print') + 'طباعة الملصق</button>' +
        '<button class="btn" data-act="batch-open">' + icon('print') + 'طباعة دفعة (بالمقاسات والكميات)</button>' +
        '<button class="btn" data-act="l25-pick">' + icon('box') + 'اختار صنف تاني</button></div>' +
        '<div class="dim" style="font-size:11.5px;margin-top:8px">في نافذة الطباعة: الهوامش None و Scale 100%.</div></div></div></div></div>';
    })() +
    lookupPanel() +
    '<div class="code-grid">' +
      '<div class="panel"><div class="panel-head"><h3>' + icon('download') + 'استيراد أكواد موجودة</h3></div>' +
        '<p class="muted" style="margin:0 0 10px;font-size:12.5px">ملف CSV بثلاث خانات: اسم الصنف، المقاس، الباركود. لو الأكواد عندك على ورق أو في النظام القديم — نزّل القالب، املا الأكواد، وارفعه.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
          '<input id="im-file" type="file" accept=".csv,.txt,text/csv" hidden>' +
          '<label class="btn gold" for="im-file">' + icon('download') + 'اختيار ملف الأكواد</label>' +
          '<button class="btn" data-act="im-template">' + icon('receipt') + 'تنزيل قالب CSV</button>' +
          '<input id="old-label-file" type="file" accept="image/*" capture="environment" hidden>' +
          '<button class="btn" data-act="old-label-photo" title="صوّر الملصق القديم والبرنامج يقرا الباركود منه">' + icon('image') + 'صوّر الملصق</button>' +
          '<button class="btn ghost" data-act="link-manual" data-code="" title="لو الصورة مش واضحة: اكتب الباركود واربطه بنفسك">' + icon('scan') + 'اربط باركود</button>' +
        '</div>' +
        '<div class="dim" style="font-size:11.5px;line-height:1.7;margin-bottom:8px">' +
          ((UI.oldLabel && UI.oldLabel.msg) ? '<span style="color:var(--warn);font-weight:700">' + esc(UI.oldLabel.msg) + '</span><br>' : '') +
          '«صوّر الملصق» بيقرا الباركود من الصورة (Code 128) ويكوّد على طول. لو الصورة مش واضحة، «اربط باركود» تكتب الأرقام مرة واحدة وتتربط بالصنف وتفضل محفوظة. الاسم والسعر والمقاس مش بيتقروا من الصورة.</div>' +
        (imp ? '<div class="imp-res ' + (imp.ok ? 'ok' : 'bad') + '">اتظبط <b>' + imp.ok + '</b> كود' +
          (imp.dup ? ' · مكرر <b>' + imp.dup + '</b>' : '') + (imp.miss ? ' · مش لاقي الصنف <b>' + imp.miss + '</b>' : '') +
          (imp.bad ? ' · كود غلط <b>' + imp.bad + '</b>' : '') +
          (imp.list.length ? '<div class="imp-list">' + imp.list.slice(0, 6).map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') + '</div>'
          : '<div class="imp-res">لسه مفيش ملف اترفع</div>') +
      '</div>' +

      '<div class="panel"><div class="panel-head"><h3>' + icon('scan') + 'كود لمقاس واحد (مسح أو كتابة)</h3></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>الصنف</label><select class="input" id="code-prod">' +
            prods.map((x) => '<option value="' + x.id + '"' + (x.id === pid ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
          '<div class="field"><label>المقاس</label><select class="input" id="code-size">' +
            (p && p.sizes ? p.sizes.map((s, i) => '<option value="' + i + '">' + esc(s.size) + (s.barcode ? ' — ' + esc(s.barcode) : ' — من غير كود') + '</option>').join('') : '') + '</select></div>' +
          '<div class="field full"><label>الباركود (امسح بالماسح أو اكتبه)</label><input class="input" id="code-val" placeholder="امسح الكود هنا... أو اكتبه بالإيد" autocomplete="off"></div>' +
        '</div>' +
        '<div style="margin-top:10px"><button class="btn gold" data-act="assign-code">' + icon('check') + 'حفظ الكود للمقاس ده</button></div>' +
      '</div>' +
    '</div>' +

    '<div class="code-grid">' +
      '<div class="panel"><div class="panel-head"><h3>' + icon('spark') + 'توليد الأكواد الناقصة</h3></div>' +
        '<p class="muted" style="margin:0 0 10px;font-size:12.5px">بيولّد EAN-13 لبادئة داخلية (2…) لكل مقاس مالوش كود — ومش بيلمس أي كود موجود.</p>' +
        '<div style="display:flex;align-items:center;gap:10px"><button class="btn gold" data-act="gen-missing"' + (st.noCode ? '' : ' disabled') + '>' + icon('spark') + 'ولّد ' + (st.noCode || '') + ' كود ناقص</button>' +
        '<span class="dim" style="font-size:12px">' + (st.noCode ? 'باقي ' + st.noCode + ' مقاس' : 'مفيش ناقص') + '</span></div>' +
      '</div>' +

      '<div class="panel"><div class="panel-head"><h3>' + icon('print') + 'طباعة على الرول</h3>' +
        '<span class="chip gold">٥٠ مم × طول مستمر</span></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label>الصنف</label><select class="input" id="sheet-prod">' +
            '<option value="all"' + ((UI.sheetScope || 'all') === 'all' ? ' selected' : '') + '>كل الأصناف</option>' + prods.map((x) => '<option value="' + x.id + '"' + (UI.sheetScope === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
          '<div class="field"><label>نسخ لكل مقاس</label><input class="input" id="sheet-copies" type="text" inputmode="decimal" data-num="1" value="' + copies + '"></div>' +
          '<div class="field full"><label class="chk"><input type="checkbox" id="sheet-only"' + (only ? ' checked' : '') + '> اطبع اللي لسه ما اتطبعش بس</label></div>' +
        '</div>' +
        '<div style="display:flex;gap:10px;align-items:center;margin-top:12px"><button class="btn gold" data-act="sheet-print">' + icon('print') + 'طباعة الدفعة على الرول</button>' +
        '<span class="dim" style="font-size:12px">رول ٥٠ مم — الليبل ٥٠ × ٢٥ مم ورا بعضه، من غير أي ورقة أو هوامش</span></div>' +
        '<div class="dim" style="font-size:11.5px;margin-top:6px">كل ليبل بيطلع بنفس قالب الملصق الواحد بالحرف — السعرين، والمشطوب على اليمين، والنجمة والمقاس.</div>' +
        '<div class="sheet-prev"><div class="prev-wrap" style="--lw:50mm;--lh:25mm">' +
          label25HTML({ name: p ? p.name : 'اسم الصنف', desc: p ? (p.desc || p.name) : 'اسم الصنف', grade: p ? (p.grade || '') : '',
            modelNo: p && p.bc ? (p.bc.g1 || '') : '', showNo: (DB().settings || {}).labelShowModelNo !== false,
            head: labelHead(), size: (p && p.sizes && p.sizes[0]) ? p.sizes[0].size : 'M', price: p ? p.price : 1250, priceOld: p ? (p.priceOld || 0) : 0,
            code: sample, groups: (p && p.sizes && p.sizes[0]) ? groupsText(p, p.sizes[0]) : '' }) +
        '</div></div>' +
      '</div>' +
    '</div>' +

    '<div class="panel"><div class="panel-head"><h3>' + icon('scan') + 'كل المقاسات وأكوادها</h3>' +
        '<div class="more"><input class="input sm" id="cdQ" placeholder="دوّر باسم الصنف أو الكود" value="' + esc(UI.cdQ || '') + '"></div></div>' +
      '<div class="tbl-wrap"><table><thead><tr><th>الصنف</th><th>المقاس</th><th>الباركود</th><th>النوع</th><th>ملصق</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.slice(0, 80).map((r) => '<tr><td>' + esc(r.p.name) + '</td><td>' + esc(r.v.size) + '</td>' +
        '<td class="mono">' + (itemCode(r.p) ? esc(itemCode(r.p)) : '<span class="dim">—</span>') + '</td>' +
        '<td>' + (itemCode(r.p) ? '<span class="tag ok">كود الصنف</span>' : '<span class="tag bad">من غير كود</span>') + '</td>' +
        '<td>' + (r.v.printedAt ? '<span class="tag ok">اتطبع</span>' : '<span class="dim">—</span>') + '</td>' +
        '<td style="text-align:left"><button class="btn sm ghost" data-act="labels" data-id="' + r.p.id + '">' + icon('tag') + 'ملصقات</button></td></tr>').join('')
        : '<tr><td colspan="6" class="dim">مفيش نتايج</td></tr>') +
      '</tbody></table></div></div>';
}

/* ---------- استيراد ---------- */
function importTemplate() {
  const lines = ['الصنف,المقاس,الباركود'];
  DB().products.forEach((p) => (p.sizes || []).forEach((v) => lines.push([p.name, v.size, v.barcode || ''].join(','))));
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'قالب-أكواد-الخطيب.csv';
  document.body.appendChild(a); a.click(); a.remove();
  toast('القالب اتنزّل — املا عمود الباركود وارفعه');
}
function handleImportFile(file) {
  const r = new FileReader();
  r.onload = () => {
    const text = String(r.result || '');
    const res = { ok: 0, dup: 0, miss: 0, list: [] };
    text.replace(/\r/g, '').split('\n').forEach((line) => {
      if (!line.trim()) return;
      const cells = line.split(/[,;\t]/).map((s) => s.trim().replace(/^"|"$/g, ''));
      const code = cells.find((c) => /^\d{6,14}$/.test(c));
      if (!code) return; // سطر العناوين أو سطر مش كود
      const rest = cells.filter((c) => c !== code);
      if (/^\d{13}$/.test(code) && !ean13Valid(code)) { res.bad = (res.bad || 0) + 1; if (res.list.length < 8) res.list.push('خانة تحقق غلط: ' + code); return; }
      const hit = findVariant(rest[0], rest[1]);
      if (!hit) { res.miss++; if (res.list.length < 8) res.list.push('مش لاقي: ' + (rest[0] || '؟') + ' / ' + (rest[1] || '؟')); return; }
      const owner = codeOwner(code);
      if (owner && owner.v !== hit.v) { res.dup++; if (res.list.length < 8) res.list.push('مكرر: ' + code); return; }
      hit.v.barcode = code; res.ok++;
    });
    UI.impMsg = res;
    if (res.ok) Store.save();
    render();
    toast(res.ok ? 'اتظبط ' + res.ok + ' كود' : 'مفيش أكواد اتظبطت', res.ok ? 'ok' : 'warn');
  };
  r.readAsText(file, 'utf-8');
}

/* ---------- حفظ كود لمقاس ---------- */
function assignCode() {
  const pid = $('#code-prod') && $('#code-prod').value;
  const idx = Number($('#code-size') && $('#code-size').value || 0);
  const code = ($('#code-val') && $('#code-val').value || '').trim();
  const p = prodById(pid);
  if (!p) return;
  const v = (p.sizes || [])[idx];
  if (!v) return;
  if (!code) { toast('امسح الكود الأول', 'warn'); return; }
  if (!/^[0-9A-Za-z\-\.\/\+\$%]{4,20}$/.test(code)) { toast('الكود فيه حروف مش مقروءة للماسح', 'warn'); return; }
  if (/^\d{13}$/.test(code) && !ean13Valid(code)) { toast('الكود ١٣ رقم بس خانة التحقق غلط — راجع الرقم', 'bad'); return; }
  const owner = codeOwner(code);
  if (owner && owner.v !== v) { toast('الكود ده مستخدم بالفعل في ' + owner.p.name + ' — ' + owner.v.size, 'bad'); return; }
  v.barcode = code;
  actAdd({ kind: 'code', title: 'حفظ كود ' + code, detail: p.name + ' — مقاس ' + v.size });
  Store.save(); render();
  toast('الكود اتحفظ: ' + p.name + ' — ' + v.size);
  const f = $('#code-val'); if (f) { f.value = ''; f.focus(); }
}

/* ---------- توليد الناقص ---------- */
function genMissing() {
  let n = 0;
  DB().products.forEach((p) => {
    if (!p.no) p.no = nextProductNo(DB());
    const c = itemCode(p);
    if (!c) return;
    (p.sizes || []).forEach((v) => { if (String(v.barcode || '') !== c) { v.barcode = c; n++; } });
  });
  Store.save(); render();
  if (n) actAdd({ kind: 'code', title: 'توليد/تظبيط ' + n + ' كود', detail: 'كل المقاسات على كود الصنف (موديل/مورد/نوع)' });
  toast(n ? 'اتظبط ' + n + ' مقاس على كود الصنف (موديل/مورد/نوع)' : 'كل المقاسات على كود الصنف', n ? 'ok' : 'warn');
}

/* ---------- طباعة الملصقات ---------- */
function sheetModal(pid) {
  if (pid) { UI.cdProd = pid; UI.sheetScope = pid; }
  UI.view = 'code';
  render();
  const el = document.querySelector('[data-act="sheet-print"]');
  if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function doPrintSheet() {
  const scope = ($('#sheet-prod') && $('#sheet-prod').value) || 'all';
  const only = !!($('#sheet-only') && $('#sheet-only').checked);
  const copies = Math.max(1, Math.min(30, Number($('#sheet-copies') && $('#sheet-copies').value || 1)));
  const items = [];
  DB().products.forEach((p) => {
    if (scope !== 'all' && p.id !== scope) return;
    (p.sizes || []).forEach((v) => {
      if (!String(v.barcode || '').trim()) return;
      if (only && v.printedAt) return;
      for (let i = 0; i < copies; i++) items.push({ name: p.name, desc: p.desc || p.name, grade: p.grade || '', modelNo: p.bc ? (p.bc.g1 || '') : '',
        showNo: (DB().settings || {}).labelShowModelNo !== false, head: labelHead(),
        size: v.size, price: p.price, priceOld: p.priceOld || 0, code: itemCode(p) || v.barcode, groups: groupsText(p, v) });
      v.printedAt = Date.now();
    });
  });
  if (!items.length) { toast('مفيش مقاسات مطابقة للطباعة', 'warn'); return; }
  printRoll(items);
  Store.save();
  toast('بيتطبع ' + items.length + ' ملصق على الرول');
  setTimeout(render, 400);
}

function labelHead() {
  const st = DB().settings || {};
  const b = (DB().branches || []).find((x) => x.id === UI.branch) || {};
  return String(b.labelHeader || '').trim() || String(st.labelHeader || '').trim() || (typeof branchName === 'function' ? branchName(UI.branch) : '');
}
function label25Items() {
  const scope = UI.cdProd && prodById(UI.cdProd) ? UI.cdProd : ((DB().products[18] || DB().products[0]) || {}).id;
  const p = prodById(scope);
  if (!p) return [];
  const copies = Math.max(1, Math.min(30, Number(UI.l25Copies || 1)));
  const out = [];
  (p.sizes || []).forEach((v) => {
    if (!String(v.barcode || '').trim()) return;
    for (let i = 0; i < copies; i++) {
      out.push({ name: p.name, size: v.size, price: p.price, priceOld: p.priceOld || 0, desc: p.desc || p.name, grade: p.grade || '', modelNo: p.bc ? (p.bc.g1 || '') : '', showNo: (DB().settings || {}).labelShowModelNo !== false, head: labelHead(), code: itemCode(p) || v.barcode, groups: groupsText(p, v) });
    }
  });
  return out;
}

function lookupList(kind) {
  if (kind === 'suppliers') return DB().suppliers || [];
  return (kind === 'models' ? DB().models : DB().types) || [];
}
function lookupAdd(kind) {
  const no = (($('#lk-' + kind + '-no') || {}).value || '').trim();
  const nm = (($('#lk-' + kind + '-nm') || {}).value || '').trim();
  if (!no || !nm) { toast('الرقم والاسم مطلوبين', 'warn'); return; }
  const list = lookupList(kind);
  if (list.some((r) => String(r.no) === no)) { toast('الرقم ' + no + ' موجود بالفعل', 'warn'); return; }
  if (kind === 'suppliers') list.push({ id: uid('sp'), no, name: nm, phone: '', notes: '', items: [] });
  else list.push({ no, name: nm });
  Store.save(); render(); toast('اتضاف ' + no + ' — ' + nm);
}
function lookupDel(kind, no) {
  const list = lookupList(kind);
  const used = (DB().products || []).some((p) => p.bc && (String(p.bc.g1) === no || String(p.bc.g2) === no || String(p.bc.g3) === no));
  if (used) { toast('الرقم ' + no + ' مستخدم على صنف — مش هيتشال', 'warn'); return; }
  if (kind === 'suppliers') DB().suppliers = list.filter((r) => String(r.no) !== no);
  else if (kind === 'models') DB().models = list.filter((r) => String(r.no) !== no);
  else DB().types = list.filter((r) => String(r.no) !== no);
  Store.save(); render(); toast('اتشال ' + no);
}

/* ---------- طباعة بالجملة: دفعة بمقاسات وكميات على الرول ---------- */
function batchModal() {
  const p = prodById(UI.cdProd) || DB().products[18] || DB().products[0];
  if (!p) { toast('مفيش أصناف', 'warn'); return; }
  const rows = sortSizes(p.sizes || []).map((v) => { const i = (p.sizes || []).indexOf(v); return '<tr><td><b>' + esc(v.size) + '</b></td>' +
    '<td class="dim" style="font-size:11px">' + (v.qty || 0) + ' متاح</td>' +
    '<td style="width:110px"><input class="input bq" id="bq-' + i + '" data-num="1" inputmode="numeric" value="1" style="text-align:center;padding:6px 8px"></td></tr>'; }).join('');
  openModal('<div class="modal-head"><h3>طباعة دفعة — ' + esc(p.name) + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><div class="dim" style="font-size:12px;margin-bottom:10px;direction:ltr;text-align:right">' + esc(itemCode(p) || '') + '</div>' +
    '<p class="muted" style="margin:0 0 10px;font-size:12.5px">حدّد كمية الليبلات لكل مقاس — الملصقات بتطلع ورا بعضها على الرول في جوب واحد.</p>' +
    '<table class="tbl" style="width:100%"><thead><tr><th>المقاس</th><th>المتاح</th><th>عدد الليبلات</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="dim" id="bq-total" style="margin-top:10px;font-size:12.5px">الإجمالي: ' + (p.sizes || []).length + ' ملصق</div></div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="batch-print" data-id="' + p.id + '">' + icon('print') + 'طباعة الدفعة</button>' +
    '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
  setTimeout(() => { const el = $('#bq-0'); if (el) { el.focus(); el.select(); } }, 80);
  batchTotal();
}
function batchItems() {
  const p = prodById(UI.cdProd) || DB().products[18] || DB().products[0];
  if (!p) return [];
  const out = [];
  (p.sizes || []).forEach((v, i) => {
    const el = $('#bq-' + i);
    const n = Math.max(0, Math.min(200, Number((el || {}).value || 0)));
    for (let k = 0; k < n; k++) out.push({ name: p.name, size: v.size, price: p.price, priceOld: p.priceOld || 0, desc: p.desc || p.name, grade: p.grade || '', modelNo: p.bc ? (p.bc.g1 || '') : '', showNo: (DB().settings || {}).labelShowModelNo !== false, head: labelHead(), code: itemCode(p) || v.barcode, groups: groupsText(p, v) });
  });
  return out;
}
function batchTotal() {
  const el = $('#bq-total'); if (!el) return;
  const p = prodById(UI.cdProd) || DB().products[18] || DB().products[0];
  let n = 0;
  (p ? p.sizes : []).forEach((v, i) => { const f = $('#bq-' + i); n += Math.max(0, Number((f || {}).value || 0)); });
  el.textContent = 'الإجمالي: ' + n + ' ملصق' + (n ? ' — ورا بعضه على الرول (' + n * 25 + ' مم)' : '');
}

/* ---------- أحداث الشاشة ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act;
  if (a === 'im-template') { e.preventDefault(); importTemplate(); }
  else if (a === 'assign-code') { e.preventDefault(); assignCode(); }
  else if (a === 'gen-missing') { e.preventDefault(); genMissing(); }
  else if (a === 'sheet-print') { e.preventDefault(); doPrintSheet(); }
  else if (a === 'l25-print') { e.preventDefault(); printLabel25(label25Items()); }
  else if (a === 'batch-open') { e.preventDefault(); batchModal(); }
  else if (a === 'batch-print') { e.preventDefault(); const it = batchItems(); if (!it.length) { toast('حدّد كمية الأول', 'warn'); return; } closeModal(); printLabel25(it, 'batch'); }
  else if (a === 'lk-add') { e.preventDefault(); lookupAdd(t.dataset.kind); }
  else if (a === 'lk-del') { e.preventDefault(); lookupDel(t.dataset.kind, t.dataset.no); }
});
document.addEventListener('change', (e) => {
  const id = e.target.id;
  if (id === 'im-file') { const f = e.target.files && e.target.files[0]; if (f) handleImportFile(f); }
  else if (id === 'code-prod') { UI.cdProd = e.target.value; render(); const f = $('#code-val'); if (f) f.focus(); }
  else if (id === 'sheet-prod') { UI.sheetScope = e.target.value; }
  else if (id === 'sheet-copies') { UI.sheetCopies = Number(e.target.value); }
  else if (id === 'sheet-only') { UI.sheetOnly = e.target.checked; }
});
document.addEventListener('input', (e) => {
  if (e.target && e.target.className && String(e.target.className).indexOf('bq') >= 0) { batchTotal(); return; }
  if (e.target.id === 'cdQ') {
    UI.cdQ = e.target.value;
    $('#view').innerHTML = renderCode();
    const f = $('#cdQ');
    if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (er) {} }
  }
});


/* ============ إدخال سريع — مدخلات زي البرنامج القديم ============ */
function quickEntryHTML() {
  const sups = DB().suppliers || [];
  const types = DB().types || [];
  const f = (id, label, ph, val) => '<div class="field"><label>' + label + '</label><input class="input" id="' + id + '" placeholder="' + ph + '" value="' + (val || '') + '"></div>';
  return '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>' + icon('plus') + 'إدخال سريع — نفس مدخلات البرنامج القديم</h3>' +
      '<span class="chip gold">موديل / مورد / نوع / مقاس / سعر</span></div>' +
    '<div class="form-grid">' +
      f('qe-name', 'اسم الصنف', 'فستان كتان') +
      f('qe-model', 'الموديل (رقم)', '700') +
      '<div class="field"><label>المورد</label><select class="input" id="qe-sup">' +
        sups.map((x) => '<option value="' + esc(x.no) + '">' + esc(x.no + ' — ' + x.name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>النوع</label><select class="input" id="qe-type">' +
        types.map((x) => '<option value="' + esc(x.no) + '">' + esc(x.no + ' — ' + x.name) + '</option>').join('') + '</select></div>' +
      f('qe-size', 'المقاس', '36 أو M') +
      f('qe-price', 'السعر', '0') +
      f('qe-priceold', 'السعر قبل الخصم', '0') +
      f('qe-qty', 'الكمية الافتتاحية', '0') +
      f('qe-desc', 'الوصف على الليبل', '') +
    '</div>' +
    '<div style="margin-top:10px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
      '<button class="btn gold" data-act="qe-save">' + icon('check') + 'حفظ الصنف</button>' +
      '<span class="dim" style="font-size:11.5px">الكود بيتكوّن من الموديل/المورد/النوع (مثال 700/201/3) وبيبقى هو الباركود المطبوع.</span></div></div>';
}
function qeSave() {
  const name = ($('#qe-name') && $('#qe-name').value || '').trim();
  const model = ($('#qe-model') && $('#qe-model').value || '').trim();
  const sup = ($('#qe-sup') && $('#qe-sup').value || '').trim();
  const type = ($('#qe-type') && $('#qe-type').value || '').trim();
  const size = ($('#qe-size') && $('#qe-size').value || '').trim();
  const price = Number(($('#qe-price') && $('#qe-price').value) || 0);
  const priceOld = Number(($('#qe-priceold') && $('#qe-priceold').value) || 0);
  const qty = Math.max(0, Number(($('#qe-qty') && $('#qe-qty').value) || 0));
  const desc = ($('#qe-desc') && $('#qe-desc').value || '').trim();
  if (!name) { toast('اكتب اسم الصنف', 'warn'); return; }
  if (!model || !sup || !type) { toast('الموديل والمورد والنوع مطلوبين — منهم بيتكوّن الكود', 'warn'); return; }
  if (!(price > 0)) { toast('اكتب سعر الصنف', 'warn'); return; }
  const code = model + '/' + sup + '/' + type;
  const dup = DB().products.find((p) => p.bc && (String(p.bc.g1) + '/' + String(p.bc.g2) + '/' + String(p.bc.g3)) === code);
  if (dup) { toast('الكود ' + code + ' مستخدم بالفعل في ' + dup.name, 'bad'); return; }
  const no = nextProductNo(DB());
  const prod = {
    id: uid('p'), no, name, cat: 'جديد', price, cost: Math.round(price * 0.5),
    priceOld: priceOld > price ? priceOld : Math.ceil((price * 1.3) / 10) * 10,
    desc: desc || name, grade: '', low: 4, color: '',
    bc: { g1: model, g2: sup, g3: type },
    sizes: [{ size: size || 'M', barcode: code, qty: 0 }],
  };
  if (qty) prod.sizes[0].qty = qty;
  syncItemCodes(prod);
  DB().products.push(prod);
  actAdd({ kind: 'code', title: 'صنف جديد ' + code, detail: name + ' — ' + (prod.sizes[0].size) + ' — ' + price + ' ج.م' });
  Store.save();
  UI.cdProd = prod.id;
  render();
  toast('اتضاف ' + name + ' — ' + code + ' بسعر ' + price);
}
