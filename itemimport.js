/* ============ استيراد أصناف من Excel / CSV ============
   ملف → عرض الأعمدة → مطابقة الأعمدة → معاينة → استيراد. بيستحمل آلاف الصفوف. */

const IMP_FIELDS = [
  { key: 'code', label: 'الكود (إجباري)', hint: 'مثال 700/201/3' },
  { key: 'name', label: 'اسم الصنف (إجباري)', hint: '' },
  { key: 'size', label: 'المقاس', hint: 'M أو 38' },
  { key: 'color', label: 'اللون', hint: '' },
  { key: 'cost', label: 'سعر الشراء', hint: '' },
  { key: 'price', label: 'سعر البيع (إجباري)', hint: '' },
  { key: 'qty', label: 'الكمية', hint: '' },
];

/* ---------- قراءة CSV / TSV ---------- */
function parseDelimited(text) {
  const t = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const firstLine = t.split('\n')[0] || '';
  const delim = (firstLine.split('\t').length > firstLine.split(',').length) ? '\t'
    : (firstLine.split(';').length > firstLine.split(',').length ? ';' : ',');
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

/* ---------- قراءة xlsx (فك ضغط zip بالمتصفح) ---------- */
function zipRead(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('الملف مش zip صالح');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = {};
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const cmtLen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
    const lNameLen = dv.getUint16(lho + 26, true);
    const lExtra = dv.getUint16(lho + 28, true);
    const start = lho + 30 + lNameLen + lExtra;
    out[name] = { data: buf.subarray(start, start + csize), method: method };
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return out;
}
async function inflateRaw(data) {
  if (typeof DecompressionStream === 'undefined') throw new Error('nofs');
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([data]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function readXLSX(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const zip = zipRead(buf);
  const dec = new TextDecoder();
  const shared = [];
  if (zip['xl/sharedStrings.xml']) {
    const xml = dec.decode(zip['xl/sharedStrings.xml'].method === 8 ? await inflateRaw(zip['xl/sharedStrings.xml'].data) : zip['xl/sharedStrings.xml'].data);
    const items = xml.split(/<si>/).slice(1);
    items.forEach((si) => {
      const texts = si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
      shared.push(texts.map((t) => t.replace(/<[^>]+>/g, '')).join('').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
    });
  }
  const sheetName = Object.keys(zip).filter((n) => /^xl\/worksheets\/sheet\d*\.xml$/.test(n)).sort()[0];
  if (!sheetName) throw new Error('مفيش شيت في الملف');
  const sx = zip[sheetName];
  const xml = dec.decode(sx.method === 8 ? await inflateRaw(sx.data) : sx.data);
  const rows = [];
  (xml.match(/<row[\s\S]*?<\/row>/g) || []).forEach((rowXml) => {
    const cells = [];
    (rowXml.match(/<c[^>]*>[\s\S]*?<\/c>|<c[^>]*\/>/g) || []).forEach((c) => {
      const ref = (c.match(/r="([A-Z]+)\d+"/) || [])[1] || '';
      let idx = 0;
      for (let i = 0; i < ref.length; i++) idx = idx * 26 + (ref.charCodeAt(i) - 64);
      idx = Math.max(0, idx - 1);
      const t = (c.match(/t="([^"]+)"/) || [])[1];
      const v = (c.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      const isT = (c.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/) || [])[1];
      let val = '';
      if (t === 's' && v != null) val = shared[Number(v)] || '';
      else if (t === 'inlineStr') val = isT || '';
      else val = v != null ? v : (isT || '');
      cells[idx] = String(val).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    });
    if (cells.some((c) => String(c || '').trim() !== '')) rows.push(cells.map((c) => c == null ? '' : c));
  });
  return rows;
}

/* ---------- مطابقة الأعمدة تلقائي ---------- */
function guessMap(headers) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  const H = headers.map(norm);
  const used = {};
  const take = (re, notRe) => {
    for (let i = 0; i < H.length; i++) {
      if (used[i]) continue;
      if (!re.test(H[i])) continue;
      if (notRe && notRe.test(H[i])) continue;
      used[i] = 1;
      return i;
    }
    return -1;
  };
  const map = {};
  /* بالترتيب ده عشان «سعر الشراء» متاخدش خانة سعر البيع */
  map.cost = take(/شراء|تكلف|cost|purchase/);
  map.price = take(/بيع|price|sale|retail|سعر/, /شراء|تكلف|cost|purchase/);
  map.code = take(/كود|باركود|code|barcode|sku/);
  map.name = take(/اسم|صنف|منتج|name|item|product/);
  map.size = take(/مقاس|size/);
  map.color = take(/لون|color/);
  map.qty = take(/كمي|qty|quantity|stock|مخزون/);
  return map;
}

/* ---------- الواجهة ---------- */
function importPanelHTML() {
  const st = UI.imp2 || {};
  const head = '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>' + icon('download') + 'استيراد أصناف من Excel / CSV</h3>' +
    '<span class="chip">' + (st.rows ? st.rows.length + ' صف' : 'ملف جديد') + '</span></div>';
  if (!st.rows) {
    return head +
      '<p class="muted" style="margin:0 0 10px;font-size:12.5px">ارفع ملف فيه أصنافك (xlsx أو csv)، والنظام يعرضلك الأعمدة وتظبّط المطابقة بنفسك، وتشوف معاينة قبل أي حفظ.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<input id="imp2-file" type="file" accept=".csv,.txt,.tsv,.xlsx" hidden>' +
        '<label class="btn gold" for="imp2-file">' + icon('download') + 'اختيار ملف الأصناف</label>' +
        '<button class="btn ghost" data-act="imp2-template">' + icon('receipt') + 'تنزيل قالب CSV</button>' +
      '</div>' +
      (st.err ? '<div class="imp-res bad" style="margin-top:10px">' + esc(st.err) + '</div>' : '') + '</div>';
  }
  const cols = st.headers.map((h, i) => ({ i: i, label: (h && String(h).trim()) ? String(h).trim() : 'عمود ' + (i + 1) }));
  const sel = (f) => '<select class="input" id="imp2-' + f.key + '">' +
    '<option value="-1">— مش موجود —</option>' +
    cols.map((c) => '<option value="' + c.i + '"' + (Number(st.map[f.key]) === c.i ? ' selected' : '') + '>' + esc(c.label) + '</option>').join('') + '</select>';
  const prev = st.rows.slice(1, 7).map((r) => '<tr>' +
    IMP_FIELDS.map((f) => '<td>' + esc(String(r[st.map[f.key]] == null ? '' : r[st.map[f.key]]).slice(0, 28)) + '</td>').join('') + '</tr>').join('');
  const plan = imp2Plan();
  return head +
    '<div class="form-grid" style="margin-bottom:10px">' +
      IMP_FIELDS.map((f) => '<div class="field"><label>' + f.label + '</label>' + sel(f) + (f.hint ? '<span class="dim" style="font-size:10.5px">' + f.hint + '</span>' : '') + '</div>').join('') +
    '</div>' +
    '<div class="tbl-wrap" style="max-height:260px"><table><thead><tr>' + IMP_FIELDS.map((f) => '<th>' + f.label.replace(' (إجباري)', '') + '</th>').join('') + '</tr></thead><tbody>' +
      (prev || '<tr><td colspan="7" class="dim">مفيش صفوف</td></tr>') + '</tbody></table></div>' +
    '<div class="imp-res ' + (plan.bad ? 'bad' : 'ok') + '" style="margin-top:10px">' +
      'هيضاف <b>' + plan.add + '</b> صنف · هيتعدّل <b>' + plan.upd + '</b> · صفوف فيها مشكلة <b>' + plan.bad + '</b>' +
      (plan.badList.length ? '<div class="imp-list">' + plan.badList.slice(0, 6).map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') +
    '</div>' +
    (st.busy ? '<div class="imp-res ok" style="margin-top:10px">بيستورد ' + st.busy + ' صنف… استنى ثانية</div>' : '') +
    '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="btn gold" data-act="imp2-run"' + (plan.add + plan.upd ? '' : ' disabled') + '>' + icon('check') + 'استيراد ' + (plan.add + plan.upd) + ' صنف</button>' +
      '<button class="btn ghost" data-act="imp2-clear">' + icon('x') + 'إلغاء الملف</button>' +
    '</div></div>';
}

/* ---------- خطة الاستيراد (بدون حفظ) ---------- */
function imp2Plan() {
  const st = UI.imp2 || {};
  const plan = { add: 0, upd: 0, bad: 0, badList: [], rows: [] };
  if (!st.rows) return plan;
  const map = imp2Map();
  const seen = {};
  st.rows.slice(1).forEach((r, idx) => {
    const get = (k) => String(r[map[k]] == null ? '' : r[map[k]]).trim();
    const code = get('code').replace(/\s/g, '');
    const name = get('name');
    const price = Number(get('price').replace(/[^\d.]/g, ''));
    const line = idx + 2;
    if (!code) { plan.bad++; if (plan.badList.length < 8) plan.badList.push('سطر ' + line + ': مفيش كود'); return; }
    if (!name) { plan.bad++; if (plan.badList.length < 8) plan.badList.push('سطر ' + line + ': مفيش اسم'); return; }
    if (!(price > 0)) { plan.bad++; if (plan.badList.length < 8) plan.badList.push('سطر ' + line + ': سعر البيع مش صحيح'); return; }
    if (seen[code]) { plan.bad++; if (plan.badList.length < 8) plan.badList.push('سطر ' + line + ': الكود ' + code + ' مكرر في الملف'); return; }
    seen[code] = 1;
    const exists = (DB().products || []).find((p) => itemCode(p) === code);
    if (exists) plan.upd++; else plan.add++;
    plan.rows.push({ code: code, name: name, price: price, cost: Number(get('cost').replace(/[^\d.]/g, '')) || 0,
      size: get('size') || 'M', color: get('color'), qty: Math.max(0, Number(get('qty').replace(/[^\d.]/g, '')) || 0), exists: !!exists });
  });
  return plan;
}
function imp2Map() {
  const st = UI.imp2 || {};
  const out = {};
  IMP_FIELDS.forEach((f) => {
    const el = document.getElementById('imp2-' + f.key);
    out[f.key] = el ? Number(el.value) : Number(st.map && st.map[f.key] != null ? st.map[f.key] : -1);
  });
  return out;
}
function imp2Template() {
  const lines = ['الكود,اسم الصنف,المقاس,اللون,سعر الشراء,سعر البيع,الكمية',
    '700/201/3,فستان كتان نقش ورد,38,بيج,240,480,5',
    '704/201/2,بلوزة ساتان, M,أسود,180,390,8'];
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, 'قالب-استيراد-أصناف.csv');
  toast('القالب اتنزّل — املا الأصناف وارفعه');
}
async function imp2Load(file) {
  const name = String(file.name || '').toLowerCase();
  try {
    let rows;
    if (name.endsWith('.xlsx')) rows = await readXLSX(file);
    else rows = parseDelimited(await file.text());
    if (!rows.length) throw new Error('الملف فاضي');
    const headers = rows[0].map((h, i) => String(h || '').trim() || 'عمود ' + (i + 1));
    UI.imp2 = { rows: rows, headers: headers, map: guessMap(headers), fileName: file.name, err: '' };
    render();
    toast('اتقرأ ' + (rows.length - 1) + ' صف — ظبّط الأعمدة');
  } catch (e) {
    UI.imp2 = { err: 'مش عارف أقرا الملف ده (' + (e && e.message === 'nofs' ? 'المتصفح مش بيفك ضغط xlsx — احفظه CSV UTF-8 من إكسل' : (e && e.message) || 'خطأ') + ')' };
    render();
  }
}
function imp2Run() {
  const plan = imp2Plan();
  if (!plan.rows.length) { toast('مفيش صفوف صالحة', 'warn'); return; }
  /* بنعرض «بيستورد…» الأول ونفك الواجهة، عشان الملفات الكبيرة متجمّدش الشاشة */
  UI.imp2 = Object.assign({}, UI.imp2, { busy: plan.rows.length });
  render();
  setTimeout(() => imp2Do(plan), 40);
}
function imp2Do(plan) {
  let added = 0, updated = 0;
  const byCode = {};
  (DB().products || []).forEach((x) => { const c = itemCode(x); if (c) byCode[c] = x; });
  let nextNo = nextProductNo(DB());
  plan.rows.forEach((r) => {
    const parts = r.code.split('/').map((s) => s.trim()).filter(Boolean);
    const bc = { g1: parts[0] || r.code, g2: parts[1] || '0', g3: parts[2] || '0' };
    let p = byCode[r.code] || null;
    if (p) {
      p.name = r.name;
      p.price = r.price;
      if (r.cost > 0) p.cost = r.cost;
      if (r.color) p.color = r.color;
      p.desc = p.desc || r.name;
      p.bc = bc;
      let v = (p.sizes || []).find((s) => String(s.size) === String(r.size));
      if (!v) { v = { size: r.size, barcode: r.code, qty: 0 }; p.sizes = p.sizes || []; p.sizes.push(v); }
      if (r.qty) v.qty = r.qty;
      syncItemCodes(p);
      updated++;
    } else {
      const prod = { id: uid('p'), no: nextNo++, name: r.name, cat: 'جديد', price: r.price,
        cost: r.cost || Math.round(r.price * 0.5), priceOld: Math.ceil((r.price * 1.3) / 10) * 10,
        desc: r.name, grade: '', low: 4, color: r.color || '', bc: bc,
        sizes: [{ size: r.size, barcode: r.code, qty: r.qty || 0 }] };
      syncItemCodes(prod);
      DB().products.push(prod);
      byCode[r.code] = prod;
      added++;
    }
  });
  /* actAdd بيحفظ البيانات بنفسه — مفيش حفظ تاني */
  actAdd({ kind: 'code', title: 'استيراد أصناف: ' + added + ' جديد و ' + updated + ' تعديل', detail: (UI.imp2 && UI.imp2.fileName) || '' });
  UI.imp2 = null;
  render();
  toast('اتضاف ' + added + ' واتعدّل ' + updated + (plan.bad ? ' · ' + plan.bad + ' صف مشكلة اتجاهل' : ''), 'ok');
}

document.addEventListener('change', (e) => {
  if ((e.target && e.target.id) === 'imp2-file') {
    const f = e.target.files && e.target.files[0];
    if (f) imp2Load(f);
  }
  if (e.target && /^imp2-(code|name|size|color|cost|price|qty)$/.test(e.target.id)) {
    if (UI.imp2) { UI.imp2.map = imp2Map(); render(); }
  }
});
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act;
  if (a === 'imp2-template') { e.preventDefault(); imp2Template(); }
  else if (a === 'imp2-run') { e.preventDefault(); imp2Run(); }
  else if (a === 'imp2-clear') { e.preventDefault(); UI.imp2 = null; render(); }
});
