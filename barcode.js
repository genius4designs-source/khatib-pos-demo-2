/* ============ EAN-13: توليد الأكواد + رسم الباركود + شيت ملصقات A4 ============ */

const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const EAN_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

/* خانة التحقق (mod 10) */
function ean13Check(d12) {
  let s = 0;
  for (let i = 0; i < 12; i++) s += (+d12[i]) * (i % 2 ? 3 : 1);
  return (10 - (s % 10)) % 10;
}
function ean13Valid(code) {
  const c = String(code || '');
  return /^\d{13}$/.test(c) && ean13Check(c.slice(0, 12)) === +c[12];
}
/* كود لكل صنف × مقاس: 2 (بادئة داخلية) + رقم الصنف 6 + رقم المقاس 5 + خانة تحقق */
function eanFor(prodNo, varNo) {
  const body = '2' + String(prodNo).padStart(6, '0') + String(varNo).padStart(5, '0');
  return body + ean13Check(body);
}
function ean13Bits(code) {
  const d = String(code).split('').map(Number);
  const par = EAN_PARITY[d[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (par[i - 1] === 'L' ? EAN_L : EAN_G)[d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += EAN_R[d[i]];
  return bits + '101'; // 95 module
}
function ean13SVG(code, o) {
  o = o || {};
  const m = o.module || 2, h = o.height || 40;
  const guard = Math.round(h * 0.14);
  const qz = 9 * m;
  const bits = ean13Bits(code);
  let rects = '';
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== '1') continue;
    let w = 1;
    while (i + w < bits.length && bits[i + w] === '1') w++;
    const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
    rects += '<rect x="' + (qz + i * m) + '" y="0" width="' + (w * m) + '" height="' + (h + (isGuard ? guard : 0)) + '" fill="#000"/>';
    i += w - 1;
  }
  const W = bits.length * m + qz * 2;
  return '<svg class="ean" viewBox="0 0 ' + W + ' ' + (h + guard) + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">' + rects + '</svg>';
}
function codeDigitsHTML(code) {
  const c = String(code || '');
  if (!ean13Valid(c)) return '<div class="lbl-digits plain">' + esc(c) + '</div>';
  return '<div class="lbl-digits"><i>' + c[0] + '</i>' + c.slice(1) + '</div>';
}
/* أي كود: EAN-13 لو سليم، وإلا Code128 — عشان الأكواد القديمة تتطبع زي ما هي */
function codeSym(code) { return ean13Valid(code) ? 'ean13' : 'code128'; }
function anyBarcodeSVG(code, o) {
  o = o || {};
  const c = String(code || '');
  if (ean13Valid(c)) return ean13SVG(c, o);
  return code128SVG(c, { height: o.height || 40 });
}

/* ترحيل خفيف: يدّي كل صنف رقم داخلي للتوليد — ومش بيلمس أي كود موجود */
function migrateCodes(db) {
  if (!db || !db.products) return false;
  let changed = false, seq = db.settings.prodSeq || 0;
  const used = {};
  db.products.forEach((p) => { if (p.no) used[p.no] = (used[p.no] || 0) + 1; });
  db.products.forEach((p) => {
    if (!p.no || used[p.no] > 1) { do { seq++; } while (used[seq]); p.no = seq; used[seq] = (used[seq] || 0) + 1; changed = true; }
  });
  db.settings.prodSeq = Math.max(seq, db.settings.prodSeq || 0);
  return changed;
}
function nextProductNo(db) {
  let n = db.settings.prodSeq || 0;
  const used = {};
  db.products.forEach((p) => { if (p.no) used[p.no] = 1; });
  do { n++; } while (used[n]);
  db.settings.prodSeq = n;
  return n;
}

/* ---------------- شيت الملصقات ---------------- */
const LABEL_SIZES = {
  '38x25': { w: 38, h: 25, cols: 5, rows: 11, label: '38 × 25 مم' },
  '50x30': { w: 50, h: 30, cols: 4, rows: 9, label: '50 × 30 مم' },
};
function labelPageOptions(key) {
  const s = LABEL_SIZES[key] || LABEL_SIZES['38x25'];
  const out = [];
  for (let r = s.rows; r >= Math.max(2, s.rows - 5); r--) out.push({ per: r * s.cols, rows: r, cols: s.cols });
  return out;
}
/* شبكة الورقة: كل حاجة بالمليمتر — الهامش والفاصل يتغيّروا من الشاشة */
const SHEET_PAGE = { w: 210, h: 297 };
function sheetGrid(cellW, cellH, margin, gap) {
  const m = Number(margin); const g = Number(gap);
  const mx = isFinite(m) ? Math.max(0, m) : 6;
  const gx = isFinite(g) ? Math.max(0, g) : 2.5;
  const w = Number(cellW) || 38, h = Number(cellH) || 25;
  const cols = Math.max(1, Math.floor((SHEET_PAGE.w - 2 * mx + gx) / (w + gx)));
  const rows = Math.max(1, Math.floor((SHEET_PAGE.h - 2 * mx + gx) / (h + gx)));
  const usedW = cols * w + (cols - 1) * gx;
  const usedH = rows * h + (rows - 1) * gx;
  return { cols, rows, per: cols * rows, mx, gx, cellW: w, cellH: h,
    usedW: +usedW.toFixed(2), usedH: +usedH.toFixed(2),
    bottom: +(mx + usedH).toFixed(2), right: +(mx + usedW).toFixed(2) };
}
/* نفس الليبل بالظبط (قالب واحد) بس متظبّط على مقاس الخانة في ورقة A4 */
function sheetLabelHTML(it, wmm, hmm) {
  const w = Number(wmm) || 50, h = Number(hmm) || 25;
  const sx = w / 50, sy = h / 25;   /* بيملا الخانة بالكامل — مفيش فراغ تحت الليبل */
  const full = {
    head: it.head != null ? it.head : labelHead(),
    groups: it.groups || it.code || '',
    code: it.code || it.groups || '',
    price: it.price, priceOld: it.priceOld || 0,
    desc: it.desc || it.name || '', grade: it.grade || '',
    modelNo: it.modelNo || '', showNo: it.showNo !== false,
    size: it.size || '',
  };
  return '<div class="lbl-cell" style="--lw:' + w + 'mm;--lh:' + h + 'mm">' +
      '<div class="lbl-scale" style="transform:scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')">' + label25HTML(full) + '</div></div>';
}
function labelHTML(it) { return sheetLabelHTML(it, 50, 25); }
function buildLabelSheetHTML(items, key, perPage) {
  const s = LABEL_SIZES[key] || LABEL_SIZES['38x25'];
  const g = sheetGrid(s.w, s.h, sheetMarginMM(), sheetGapMM());
  const per = Math.max(1, Math.min(perPage || g.per, g.per));
  const style = '--cols:' + g.cols + ';--lw:' + s.w + 'mm;--lh:' + s.h + 'mm;--mx:' + g.mx + 'mm;--my:' + g.mx + 'mm;--gx:' + g.gx + 'mm';
  let html = '';
  for (let i = 0; i < items.length; i += per) {
    const chunk = items.slice(i, i + per);
    html += '<div class="lpage" style="' + style + '">' +
      chunk.map((it) => sheetLabelHTML(it, s.w, s.h)).join('') + '</div>';
  }
  return html;
}
function sheetMarginMM() { const v = Number(UI.sheetMargin); return isFinite(v) ? v : 6; }
function sheetGapMM() { const v = Number(UI.sheetGap); return isFinite(v) ? v : 0; }
function printSheetHTML(html) {
  let st = document.getElementById('pageSize');
  if (!st) { st = document.createElement('style'); st.id = 'pageSize'; document.head.appendChild(st); }
  st.textContent = '@page{size:A4;margin:0}';
  const pa = $('#printArea');
  pa.className = 'print-area';
  pa.innerHTML = html;
  setTimeout(() => window.print(), 170);
}

/* ============ ملصق ٢٥ × ٥٠ مم (رول ٨٠ مم) ============ */
LABEL_SIZES['50x25'] = { w: 50, h: 25, cols: 1, rows: 1, label: '50 × 25 مم (رول)' };

/* التلات مجموعات: بتتخزن على الصنف زي ما هي، مش محسوبة بمعادلة */
function codeGroups(p, v) {
  const raw = (p && p.bc) ? [p.bc.g1, p.bc.g2, p.bc.g3] : null;
  if (raw && raw.some((x) => String(x || '').trim())) {
    return { g1: String(raw[0] || '').trim(), g2: String(raw[1] || '').trim(), g3: String(raw[2] || '').trim() };
  }
  const code = String((v && v.barcode) || (p && p.sizes && p.sizes[0] && p.sizes[0].barcode) || '');
  const parts = code.split('/');
  if (parts.length >= 3) return { g1: parts[0].trim(), g2: parts[1].trim(), g3: parts[2].trim() };
  return { g1: '', g2: '', g3: '' };
}
function groupsText(p, v) {
  const g = codeGroups(p, v);
  if (!g.g1 && !g.g2 && !g.g3) return '';
  return [g.g1, g.g2, g.g3].filter((x) => x !== '').join('/');
}
function l25num(n) { const v = Number(n) || 0; return v % 1 ? v.toFixed(2) : String(v); }
/* ترتيب الليبل زي ليبل المحل بالحرف:
   اسم المحل في النص / الباركود بعرض الليبل / الكود التلاتي على الشمال /
   «Price: 650.00» على الشمال / سطر الوصف: * والسعر القديم على اليمين، والوصف، والمقاس على الشمال */
function label25HTML(it) {
  const head = it.head ? '<div class="l25-head">' + esc(it.head) + '</div>' : '';
  const code = it.groups ? '<div class="l25-code">' + esc(it.groups) + '</div>' : '';
  const oldp = (it.priceOld && Number(it.priceOld) > Number(it.price)) ? '<span class="l25-old">' + l25num(it.priceOld) + '</span>' : '';
  const base = String(it.desc || '').replace(/\s*مود\s*$/, '').trim();
  const descTxt = base ? (it.showNo && it.modelNo ? base + ' مود ' + it.modelNo : base) : '';
  const desc = descTxt ? '<span class="l25-desc">' + esc(descTxt) + '</span>' : '';
  const size = it.size ? '<span class="l25-size">' + esc(it.size) + '</span>' : '';
  const grade = it.grade ? '<span class="l25-grade">' + esc(it.grade) + '</span>' : '';
  const star = descTxt ? '<span class="l25-star">*</span>' : '';
  return '<div class="lbl25">' +
      head +
      '<div class="l25-bar">' + anyBarcodeSVG(it.code) + '</div>' +
      code +
      '<div class="l25-prow"><span class="l25-plabel">Price:</span><span class="l25-price">' + Number(it.price || 0).toFixed(2) + '</span></div>' +
      (oldp ? '<div class="l25-orow">' + oldp + '</div>' : '') +
      '<div class="l25-drow">' + star + desc + grade + size + '</div>' +
    '</div>';
}
function buildLabel25Pages(items) {
  return items.map((it) => '<div class="l25-page">' + label25HTML(it) + '</div>').join('');
}
function printLabel25(items, kind) {
  if (!items || !items.length) { toast('مفيش ملصقات للطباعة', 'warn'); return; }
  if (typeof logAdd === 'function') {
    const names = {};
    items.forEach((it) => { names[it.name || ''] = (names[it.name || ''] || 0) + 1; });
    Object.keys(names).forEach((nm) => logAdd({ kind: 'print', name: nm, qty: names[nm], note: kind === 'batch' ? 'دفعة بالمقاسات والكميات' : 'ملصق ٢٥×٥٠' }));
  }
  let st = document.getElementById('pageSize');
  if (!st) { st = document.createElement('style'); st.id = 'pageSize'; document.head.appendChild(st); }
  st.textContent = '@page{size:50mm 25mm;margin:0}';
  const pa = $('#printArea');
  pa.className = 'print-area';
  pa.innerHTML = buildLabel25Pages(items);
  setTimeout(() => window.print(), 170);
}
