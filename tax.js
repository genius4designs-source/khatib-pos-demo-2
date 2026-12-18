/* ============ الفاتورة الضريبية (شكل وطباعة) + تصدير PDF + مشاركة واتساب ============
   ملاحظة: دي شكل وطباعة بس — مش مربوطة بمنظومة الفاتورة الإلكترونية المصرية (ETA). */

/* ---------- المبلغ بالحروف ---------- */
const AR_ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const AR_TEENS = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const AR_TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const AR_HUNDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
function arHundreds(x) {
  const out = [];
  const h = Math.floor(x / 100), r = x % 100;
  if (h) out.push(AR_HUNDS[h]);
  if (r) {
    if (r < 10) out.push(AR_ONES[r]);
    else if (r < 20) out.push(AR_TEENS[r - 10]);
    else {
      const t = Math.floor(r / 10), o = r % 10;
      out.push(o ? AR_ONES[o] + ' و' + AR_TENS[t] : AR_TENS[t]);
    }
  }
  return out.join(' و');
}
function arGroup(n, one, two, few, many) {
  if (!n) return '';
  if (n === 1) return one;
  if (n === 2) return two;
  const w = arHundreds(n);
  return (n >= 3 && n <= 10) ? (w + ' ' + few) : (w + ' ' + many);
}
function arWords(num) {
  let n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return 'صفر';
  const parts = [];
  const bill = Math.floor(n / 1000000000); n %= 1000000000;
  const mill = Math.floor(n / 1000000); n %= 1000000;
  const thou = Math.floor(n / 1000); n %= 1000;
  if (bill) parts.push(arGroup(bill, 'مليار', 'ملياران', 'مليارات', 'مليار'));
  if (mill) parts.push(arGroup(mill, 'مليون', 'مليونان', 'ملايين', 'مليون'));
  if (thou) parts.push(arGroup(thou, 'ألف', 'ألفان', 'آلاف', 'ألف'));
  if (n) parts.push(arHundreds(n));
  return parts.join(' و');
}
function moneyWords(total) {
  const v = Number(total) || 0;
  const int = Math.floor(v);
  const pi = Math.round((v - int) * 100);
  return 'فقط ' + arWords(int) + ' جنيهًا مصريًا' + (pi ? ' و' + arWords(pi) + ' قرشًا' : '') + ' لا غير';
}

/* ---------- بيانات الفاتورة الضريبية ---------- */
function taxRate() {
  const r = Number((DB().settings || {}).vatRate);
  return (r >= 0 && r <= 100) ? r : 14;
}
function taxNo() { return String((DB().settings || {}).taxNo || '').trim(); }
function taxBreakdown(sale) {
  const rate = taxRate();
  const total = Number(sale.total) || 0;
  /* الإجمالي المحصّل شامل الضريبة: بنفصل الضريبة منه */
  const net = total / (1 + rate / 100);
  const vat = total - net;
  return { rate: rate, net: net, vat: vat, total: total };
}
function saleCustomer(sale) {
  const c = sale.customerId && typeof custById === 'function' ? custById(sale.customerId) : null;
  return c || (sale.customerName ? { name: sale.customerName, phone: '' } : null);
}

/* ---------- قالب الطباعة (رول ٨٠مم + A4) ---------- */
function taxInvoiceHTML(sale, mode) {
  const st = DB().settings || {};
  const b = (DB().branches || []).find((x) => x.id === sale.branch) || {};
  const c = saleCustomer(sale);
  const t = taxBreakdown(sale);
  const a4 = mode === 'a4';
  const rows = sale.items.map((l, i) => '<tr>' +
      '<td class="ti-n">' + (i + 1) + '</td>' +
      '<td class="ti-d">' + esc(l.name) + (l.size ? '<small> · ' + esc(l.size) + '</small>' : '') + '</td>' +
      '<td class="ti-q">' + l.qty + '</td>' +
      '<td class="ti-p">' + money(l.price) + '</td>' +
      '<td class="ti-t">' + money(l.price * l.qty) + '</td></tr>').join('');
  const payLbl = { cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي', credit: 'آجل' }[sale.pay] || 'كاش';
  return '<div class="taxinv' + (a4 ? ' a4' : '') + '">' +
    '<div class="tx-head">' +
      '<div class="tx-shop">' + esc(st.shop || 'محلات الخطيب') + '</div>' +
      '<div class="tx-sub">' + esc(b.name || '') + (b.addr ? ' · ' + esc(b.addr) : '') + (st.phone ? ' · ت: ' + esc(st.phone) : '') + '</div>' +
      (taxNo() ? '<div class="tx-sub">الرقم الضريبي: <b>' + esc(taxNo()) + '</b></div>' : '') +
    '</div>' +
    '<div class="tx-title">فاتورة ضريبية</div>' +
    '<div class="tx-meta"><span>رقم الفاتورة: <b>' + esc(sale.no) + '</b></span><span>' + fmtDT(new Date(sale.ts)) + '</span></div>' +
    '<div class="tx-cust"><div><span>العميل:</span> <b>' + esc(c ? c.name : 'عميل نقدي') + '</b></div>' +
      (c && c.phone ? '<div><span>التليفون:</span> ' + esc(c.phone) + '</div>' : '') +
      '<div><span>الفرع:</span> ' + esc(b.name || '') + '</div>' +
      '<div><span>الكاشير:</span> ' + esc(sale.by || '') + '</div></div>' +
    '<table class="tx-tbl"><thead><tr><th class="ti-n">#</th><th class="ti-d">الصنف</th><th class="ti-q">كمية</th><th class="ti-p">السعر</th><th class="ti-t">الإجمالي</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="tx-tots">' +
      '<div><span>عدد القطع</span><b>' + sum(sale.items, (i) => i.qty) + '</b></div>' +
      '<div><span>الإجمالي قبل الضريبة</span><b>' + money(t.net) + '</b></div>' +
      (sale.discount ? '<div><span>الخصم</span><b>-' + money(sale.discount) + '</b></div>' : '') +
      '<div><span>ضريبة القيمة المضافة ' + t.rate + '%</span><b>' + money(t.vat) + '</b></div>' +
      '<div class="tx-big"><span>الصافي المستحق</span><b>' + money(t.total) + ' ج.م</b></div>' +
      '<div><span>طريقة الدفع</span><b>' + payLbl + '</b></div>' +
    '</div>' +
    '<div class="tx-words">' + esc(moneyWords(t.total)) + '</div>' +
    (sale.pay === 'credit' ? '<div class="tx-note">فاتورة آجلة — مقدم ' + money(sale.down || 0) + ' والباقي ' + money(Math.max(0, t.total - (sale.down || 0))) +
      (sale.months ? ' على ' + sale.months + ' قسط × ' + money(sale.monthly || 0) : '') + '</div>' : '') +
    '<div class="tx-foot">' + esc(st.footer || 'شكراً لتعاملكم معنا') + '</div>' +
    '<div class="tx-disc">شكل وطباعة فقط — غير مربوطة بمنظومة الفاتورة الإلكترونية المصرية (ETA)</div>' +
    '</div>';
}
function taxInvoiceCSS() {
  return '<style>' +
    '.taxinv{background:#fff;color:#111;direction:rtl;font-family:"Cairo","IBM Plex Sans Arabic",system-ui,sans-serif;' +
      'width:74mm;padding:0;font-size:9.2pt;line-height:1.45}' +
    '.taxinv .tx-head{text-align:center;border-bottom:1px dashed #999;padding-bottom:2mm;margin-bottom:2mm}' +
    '.taxinv .tx-shop{font-size:13pt;font-weight:800}' +
    '.taxinv .tx-sub{font-size:8pt;color:#333}' +
    '.taxinv .tx-title{text-align:center;font-weight:800;font-size:11pt;margin:1.5mm 0}' +
    '.taxinv .tx-meta{display:flex;justify-content:space-between;font-size:8pt;margin-bottom:1.5mm}' +
    '.taxinv .tx-cust{font-size:8pt;border:1px solid #ddd;border-radius:1.4mm;padding:1.4mm 2mm;margin-bottom:2mm;display:grid;grid-template-columns:1fr 1fr;gap:.6mm 3mm}' +
    '.taxinv .tx-tbl{width:100%;border-collapse:collapse;font-size:8pt}' +
    '.taxinv .tx-tbl th{border-bottom:1px solid #444;padding:1mm .6mm;font-size:7.6pt;text-align:right}' +
    '.taxinv .tx-tbl td{border-bottom:1px dotted #ccc;padding:1mm .6mm}' +
    '.taxinv .ti-n{width:6mm;text-align:center}' +
    '.taxinv .ti-q{width:10mm;text-align:center}' +
    '.taxinv .ti-p{width:16mm;text-align:left;direction:ltr}' +
    '.taxinv .ti-t{width:18mm;text-align:left;direction:ltr}' +
    '.taxinv .ti-d small{color:#666}' +
    '.taxinv .tx-tots{margin-top:2mm;font-size:8.4pt}' +
    '.taxinv .tx-tots>div{display:flex;justify-content:space-between;padding:.7mm 0}' +
    '.taxinv .tx-big{border-top:1px solid #333;margin-top:1mm;padding-top:1.4mm!important;font-size:10pt;font-weight:800}' +
    '.taxinv .tx-words{border:1px solid #333;border-radius:1.4mm;padding:1.4mm 2mm;margin-top:2mm;font-size:8pt;text-align:center;font-weight:700}' +
    '.taxinv .tx-note{font-size:7.6pt;color:#444;margin-top:1.4mm;text-align:center}' +
    '.taxinv .tx-foot{text-align:center;font-size:8pt;margin-top:2mm;border-top:1px dashed #999;padding-top:1.5mm}' +
    '.taxinv .tx-disc{text-align:center;font-size:6.6pt;color:#777;margin-top:1.2mm}' +
    '.taxinv.a4{width:auto;font-size:11pt;padding:0}' +
    '.taxinv.a4 .tx-shop{font-size:20pt}.taxinv.a4 .tx-title{font-size:15pt}.taxinv.a4 .tx-tbl{font-size:10pt}' +
    '.taxinv.a4 .tx-tbl th{font-size:9pt;padding:2mm 1mm}.taxinv.a4 .tx-tbl td{padding:2mm 1mm}' +
    '.taxinv.a4 .tx-cust{font-size:10pt;padding:3mm 4mm}.taxinv.a4 .tx-tots{font-size:11pt}.taxinv.a4 .tx-big{font-size:13pt}' +
    '.taxinv.a4 .tx-words{font-size:10.5pt;padding:3mm}.taxinv.a4 .tx-meta{font-size:10pt}' +
    '</style>';
}
function measureTax(html, widthPx) {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:absolute;left:-99999px;top:0;width:' + widthPx + 'px;background:#fff';
  holder.innerHTML = html;
  document.body.appendChild(holder);
  const h = holder.getBoundingClientRect().height;
  holder.remove();
  return h;
}
function printTaxInvoice(sale, mode) {
  const html = taxInvoiceCSS() + taxInvoiceHTML(sale, mode);
  const pa = $('#printArea');
  pa.className = 'print-area';
  pa.innerHTML = html;
  let st = document.getElementById('pageSize');
  if (!st) { st = document.createElement('style'); st.id = 'pageSize'; document.head.appendChild(st); }
  if (mode === 'a4') st.textContent = '@page{size:A4;margin:12mm}';
  else {
    const mm = Math.max(60, Math.ceil((measureTax(html, Math.round((74 * 96) / 25.4)) * 25.4) / 96) + 6);
    st.textContent = '@page{size:80mm ' + mm + 'mm;margin:0}';
  }
  setTimeout(() => window.print(), 160);
}

/* ---------- رسم الفاتورة على كانفس (للـPDF المشارَك) ---------- */
function cvFont(weight, px) { return weight + ' ' + px + 'px "Cairo","IBM Plex Sans Arabic",system-ui,sans-serif'; }
function taxInvoiceCanvas(sale) {
  const st = DB().settings || {};
  const b = (DB().branches || []).find((x) => x.id === sale.branch) || {};
  const c = saleCustomer(sale);
  const t = taxBreakdown(sale);
  const W = 620, S = 2, pad = 30;
  const rowH = 30, headH = 250, totH = 250, wordsH = 60, footH = 70;
  const H = headH + sale.items.length * rowH + totH + wordsH + footH;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const x = cv.getContext('2d');
  x.scale(S, S);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  x.direction = 'rtl';
  x.textAlign = 'center'; x.fillStyle = '#111';
  x.font = cvFont(800, 25); x.fillText(st.shop || 'محلات الخطيب', W / 2, 44);
  x.font = cvFont(400, 13); x.fillStyle = '#444';
  x.fillText([b.name, b.addr].filter(Boolean).join(' · '), W / 2, 68);
  if (st.phone) x.fillText('ت: ' + st.phone, W / 2, 88);
  if (taxNo()) { x.font = cvFont(700, 13); x.fillText('الرقم الضريبي: ' + taxNo(), W / 2, 108); }
  x.strokeStyle = '#bbb'; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(pad, 122); x.lineTo(W - pad, 122); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#111'; x.font = cvFont(800, 18); x.fillText('فاتورة ضريبية', W / 2, 148);
  x.font = cvFont(600, 13); x.textAlign = 'right';
  x.fillText('رقم الفاتورة: ' + sale.no, W - pad, 174);
  x.textAlign = 'left'; x.fillText(fmtDT(new Date(sale.ts)), pad, 174);
  x.textAlign = 'right'; x.font = cvFont(400, 13); x.fillStyle = '#333';
  x.fillText('العميل: ' + (c ? c.name : 'عميل نقدي') + (c && c.phone ? '  ·  ' + c.phone : ''), W - pad, 198);
  x.fillText('الفرع: ' + (b.name || '') + '  ·  الكاشير: ' + (sale.by || ''), W - pad, 218);

  /* جدول البنود */
  let y = headH;
  x.fillStyle = '#f1f1f1'; x.fillRect(pad, y - 18, W - pad * 2, 26);
  x.fillStyle = '#111'; x.font = cvFont(700, 12.5);
  x.textAlign = 'right'; x.fillText('الصنف', W - pad - 4, y);
  x.textAlign = 'center'; x.fillText('كمية', W / 2 + 40, y);
  x.textAlign = 'left'; x.fillText('السعر', W / 2 - 70, y); x.fillText('الإجمالي', pad + 4, y);
  y += 26;
  x.font = cvFont(400, 12.5);
  sale.items.forEach((l) => {
    x.fillStyle = '#111'; x.textAlign = 'right';
    x.fillText(String(l.name).slice(0, 34) + (l.size ? ' · ' + l.size : ''), W - pad - 4, y);
    x.textAlign = 'center'; x.fillText(String(l.qty), W / 2 + 40, y);
    x.textAlign = 'left'; x.fillText(money(l.price), W / 2 - 70, y); x.fillText(money(l.price * l.qty), pad + 4, y);
    x.strokeStyle = '#e3e3e3'; x.beginPath(); x.moveTo(pad, y + 9); x.lineTo(W - pad, y + 9); x.stroke();
    y += rowH;
  });

  /* الإجماليات */
  y += 16;
  const line = (label, val, bold) => {
    x.font = cvFont(bold ? 800 : 400, bold ? 16 : 13.5);
    x.fillStyle = '#111'; x.textAlign = 'right'; x.fillText(label, W - pad, y);
    x.textAlign = 'left'; x.fillText(val, pad, y);
    y += bold ? 30 : 24;
  };
  line('عدد القطع', String(sum(sale.items, (i) => i.qty)));
  line('الإجمالي قبل الضريبة', money(t.net));
  if (sale.discount) line('الخصم', '-' + money(sale.discount));
  line('ضريبة القيمة المضافة ' + t.rate + '%', money(t.vat));
  x.strokeStyle = '#333'; x.beginPath(); x.moveTo(pad, y - 14); x.lineTo(W - pad, y - 14); x.stroke();
  line('الصافي المستحق', money(t.total) + ' ج.م', true);
  line('طريقة الدفع', { cash: 'كاش', card: 'فيزا', instapay: 'إنستاباي', credit: 'آجل' }[sale.pay] || 'كاش');

  /* المبلغ بالحروف */
  y += 6;
  x.strokeStyle = '#333'; x.lineWidth = 1.2; x.strokeRect(pad, y, W - pad * 2, 40);
  x.fillStyle = '#111'; x.font = cvFont(700, 12.5); x.textAlign = 'center';
  const words = moneyWords(t.total);
  x.fillText(words.length > 62 ? words.slice(0, 60) + '…' : words, W / 2, y + 25);
  y += 58;
  if (sale.pay === 'credit') {
    x.font = cvFont(400, 12); x.fillStyle = '#444';
    x.fillText('فاتورة آجلة — مقدم ' + money(sale.down || 0) + ' والباقي ' + money(Math.max(0, t.total - (sale.down || 0))), W / 2, y);
    y += 20;
  }
  x.strokeStyle = '#bbb'; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(pad, y); x.lineTo(W - pad, y); x.stroke(); x.setLineDash([]);
  y += 22;
  x.font = cvFont(400, 12); x.fillStyle = '#333'; x.fillText(st.footer || 'شكراً لتعاملكم معنا', W / 2, y);
  y += 18;
  x.font = cvFont(400, 9.5); x.fillStyle = '#888';
  x.fillText('شكل وطباعة فقط — غير مربوطة بمنظومة الفاتورة الإلكترونية المصرية (ETA)', W / 2, y);
  return cv;
}

/* ---------- كشف حساب العميل على كانفس ---------- */
function statementCanvas(custId) {
  const c = custById(custId);
  const st = DB().settings || {};
  const sales = custSales(custId).slice().reverse();
  const total = sum(sales, (s) => s.total);
  const paid = sum(sales, (s) => paidOf(s));
  const bal = Math.max(0, total - paid);
  const rows = [];
  sales.forEach((s) => rows.push({ kind: 'فاتورة', no: s.no, ts: s.ts, amt: s.total, paid: paidOf(s) }));
  (DB().payments || []).filter((p) => p.kind === 'customer' && sales.some((s) => s.id === p.refId))
    .forEach((p) => rows.push({ kind: 'سداد', no: (p.note || '').slice(0, 18), ts: p.ts, amt: -p.amount, paid: 0 }));
  rows.sort((a, b) => a.ts - b.ts);
  const W = 620, S = 2, pad = 30, rowH = 26;
  const H = 250 + rows.length * rowH + 120;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const x = cv.getContext('2d'); x.scale(S, S);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = '#111';
  x.font = cvFont(800, 24); x.fillText(st.shop || 'محلات الخطيب', W / 2, 44);
  x.font = cvFont(400, 13); x.fillStyle = '#444'; x.fillText('كشف حساب عميل', W / 2, 68);
  x.strokeStyle = '#bbb'; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(pad, 84); x.lineTo(W - pad, 84); x.stroke(); x.setLineDash([]);
  x.textAlign = 'right'; x.fillStyle = '#111'; x.font = cvFont(700, 15);
  x.fillText((c ? c.name : '—') + (c && c.phone ? '  ·  ' + c.phone : ''), W - pad, 112);
  x.font = cvFont(400, 12); x.fillStyle = '#555';
  x.fillText('التاريخ: ' + fmtDate(new Date()), W - pad, 134);
  x.font = cvFont(700, 13); x.fillStyle = '#111';
  x.fillText('إجمالي المشتريات: ' + money(total) + ' ج.م', W - pad, 162);
  x.fillText('المدفوع: ' + money(paid) + ' ج.م', W - pad, 184);
  x.fillStyle = bal ? '#b3261e' : '#1b6e3c';
  x.fillText('المتبقي: ' + money(bal) + ' ج.م', W - pad, 206);
  let y = 240;
  x.fillStyle = '#f1f1f1'; x.fillRect(pad, y - 17, W - pad * 2, 24);
  x.fillStyle = '#111'; x.font = cvFont(700, 12); x.textAlign = 'right';
  x.fillText('الحركة', W - pad - 4, y);
  x.textAlign = 'center'; x.fillText('التاريخ', W / 2 + 30, y);
  x.textAlign = 'left'; x.fillText('المبلغ', pad + 4, y);
  y += 24;
  x.font = cvFont(400, 11.5);
  rows.slice(-28).forEach((r) => {
    x.fillStyle = r.amt < 0 ? '#1b6e3c' : '#111'; x.textAlign = 'right';
    x.fillText(r.kind + ' ' + r.no, W - pad - 4, y);
    x.fillStyle = '#444'; x.textAlign = 'center'; x.fillText(fmtDate(new Date(r.ts)), W / 2 + 30, y);
    x.textAlign = 'left'; x.fillText(money(Math.abs(r.amt)), pad + 4, y);
    x.strokeStyle = '#e6e6e6'; x.beginPath(); x.moveTo(pad, y + 8); x.lineTo(W - pad, y + 8); x.stroke();
    y += rowH;
  });
  x.textAlign = 'center'; x.fillStyle = '#333'; x.font = cvFont(400, 11.5);
  x.fillText(st.footer || 'شكراً لتعاملكم معنا', W / 2, y + 24);
  return cv;
}

/* ---------- كانفس → ملف PDF حقيقي ---------- */
function canvasToPDF(cv, pageWpt) {
  const dataUrl = cv.toDataURL('image/jpeg', 0.92);
  const b64 = dataUrl.split(',')[1];
  const bin = atob(b64);
  const jpg = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
  const pw = pageWpt || 226;                       /* 80mm = 226.77pt */
  const ph = Math.round((cv.height / cv.width) * pw);
  const enc = new TextEncoder();
  const chunks = [];
  let len = 0;
  const push = (v) => { const b = typeof v === 'string' ? enc.encode(v) : v; chunks.push(b); len += b.length; };
  const offs = [];
  const obj = (s) => { offs.push(len); push(s); };
  push('%PDF-1.4\n');
  obj('1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n');
  obj('2 0 obj\n<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');
  obj('3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + pw + ' ' + ph + ']/Resources<</XObject<</Im0 5 0 R>>>>/Contents 4 0 R>>\nendobj\n');
  const content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q\n';
  obj('4 0 obj\n<</Length ' + content.length + '>>\nstream\n' + content + 'endstream\nendobj\n');
  offs.push(len);
  push('5 0 obj\n<</Type/XObject/Subtype/Image/Width ' + cv.width + '/Height ' + cv.height +
    '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n');
  push(jpg);
  push('\nendstream\nendobj\n');
  const xref = len;
  let x = 'xref\n0 6\n0000000000 65535 f \n';
  offs.forEach((o) => { x += String(o).padStart(10, '0') + ' 00000 n \n'; });
  x += 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF';
  push(x);
  const out = new Uint8Array(len);
  let p = 0;
  chunks.forEach((c) => { out.set(c, p); p += c.length; });
  return new Blob([out], { type: 'application/pdf' });
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function sharePDF(blob, fileName, text, phone) {
  const file = new File([blob], fileName, { type: 'application/pdf' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: text, title: fileName });
      return 'shared';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancel';
  }
  /* المتصفح مش مدعوم: ننزّل الملف ونفتح واتساب برسالة جاهزة */
  downloadBlob(blob, fileName);
  const n = phone ? waNum(phone) : '';
  window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(text + '\n(ملف الـPDF اتنزّل على جهازك — ابعته هنا)'), '_blank', 'noopener');
  return 'downloaded';
}
async function shareInvoicePDF(saleId) {
  const sale = DB().sales.find((s) => s.id === saleId);
  if (!sale) return;
  await (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
  const cv = taxInvoiceCanvas(sale);
  const blob = canvasToPDF(cv, 226);
  const c = saleCustomer(sale);
  const text = 'فاتورة ضريبية ' + sale.no + ' — ' + (DB().settings.shop || '') + '\n' +
    'الإجمالي: ' + money(sale.total) + ' ج.م (شامل الضريبة ' + taxRate() + '%)';
  const how = await sharePDF(blob, 'فاتورة-' + sale.no + '.pdf', text, c ? c.phone : '');
  if (how !== 'cancel') actAdd({ kind: 'print', title: 'إرسال فاتورة PDF — ' + sale.no, detail: (c ? c.name : '') + ' · ' + (how === 'shared' ? 'مشاركة من الجهاز' : 'تنزيل + واتساب') });
  if (how === 'downloaded') toast('الملف اتنزّل — وواتساب اتفتح برسالة جاهزة');
}
async function shareStatementPDF(custId) {
  const c = custById(custId);
  if (!c) return;
  await (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
  const cv = statementCanvas(custId);
  const blob = canvasToPDF(cv, 226);
  const bal = custBalance(custId);
  const text = 'كشف حساب — ' + c.name + '\nإجمالي: ' + money(custTotal(custId)) + ' ج.م · متبقي: ' + money(bal) + ' ج.م';
  const how = await sharePDF(blob, 'كشف-حساب-' + c.name + '.pdf', text, c.phone);
  if (how !== 'cancel') actAdd({ kind: 'print', title: 'إرسال كشف حساب PDF — ' + c.name, detail: how === 'shared' ? 'مشاركة من الجهاز' : 'تنزيل + واتساب' });
  if (how === 'downloaded') toast('الملف اتنزّل — وواتساب اتفتح برسالة جاهزة');
}

/* ---------- الأزرار ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  if (a === 'tax-print') { e.preventDefault(); const s = DB().sales.find((x) => x.id === id); if (s) printTaxInvoice(s, 'roll'); }
  else if (a === 'tax-a4') { e.preventDefault(); const s = DB().sales.find((x) => x.id === id); if (s) printTaxInvoice(s, 'a4'); }
  else if (a === 'tax-share') { e.preventDefault(); shareInvoicePDF(id); }
  else if (a === 'stmt-share') { e.preventDefault(); shareStatementPDF(id); }
});
