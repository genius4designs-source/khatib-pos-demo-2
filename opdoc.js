/* ============ مستند العملية: كارتون موحّد لأي عملية (مرتجع / شراء / تحويل / دفعة) ============
   بيرسم مستند أبيض بنفس ستايل الفاتورة الضريبية، ويطلّعه PDF أو يبعته واتساب. */

function opDocCanvas(d) {
  const st = DB().settings || {};
  const W = 620, S = 2, pad = 30, rowH = 28;
  const headH = 218;
  const rows = d.items || [];
  const totals = d.totals || [];
  const rowsH = rows.length * rowH + 30;
  const totH = totals.length * 26 + 26;
  const footH = 74;
  const H = headH + rowsH + totH + footH;
  const cv = document.createElement('canvas');
  cv.width = W * S; cv.height = H * S;
  const x = cv.getContext('2d');
  x.scale(S, S);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.direction = 'rtl';

  /* الهيدر */
  x.textAlign = 'center'; x.fillStyle = '#111';
  x.font = cvFont(800, 24); x.fillText(st.shop || 'محلات الخطيب', W / 2, 42);
  x.font = cvFont(400, 12.5); x.fillStyle = '#444';
  x.fillText([st.tagline, st.phone ? 'ت: ' + st.phone : ''].filter(Boolean).join(' · '), W / 2, 64);
  x.strokeStyle = '#bbb'; x.setLineDash([5, 4]);
  x.beginPath(); x.moveTo(pad, 82); x.lineTo(W - pad, 82); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#111'; x.font = cvFont(800, 18); x.fillText(d.title, W / 2, 110);
  x.font = cvFont(700, 13); x.textAlign = 'right';
  x.fillText('رقم المستند: ' + d.no, W - pad, 136);
  x.textAlign = 'left'; x.fillText(fmtDT(new Date(d.ts)), pad, 136);
  x.textAlign = 'right'; x.font = cvFont(400, 12.5); x.fillStyle = '#333';
  x.fillText((d.partyLabel ? d.partyLabel + ': ' : '') + (d.party || '—'), W - pad, 158);
  x.fillText('الفرع: ' + (d.branch ? branchName(d.branch) : '—') + '  ·  ' + (d.by ? 'بواسطة: ' + d.by : ''), W - pad, 178);

  /* رأس الجدول */
  let y = headH;
  x.fillStyle = '#f1f1f1'; x.fillRect(pad, y - 18, W - pad * 2, 26);
  x.fillStyle = '#222'; x.font = cvFont(700, 12.5);
  x.textAlign = 'right'; x.fillText(d.col1 || 'الصنف', W - pad - 8, y);
  x.textAlign = 'center'; x.fillText('مقاس', W / 2 + 60, y);
  x.fillText('كمية', W / 2 - 20, y);
  x.textAlign = 'left'; x.fillText('إجمالي', pad + 8, y);

  /* البنود */
  y += 26;
  x.font = cvFont(400, 12.5); x.fillStyle = '#111';
  rows.forEach((it) => {
    x.textAlign = 'right'; x.fillText(String(it.name || '').slice(0, 34), W - pad - 8, y);
    x.textAlign = 'center'; x.fillText(it.size || '—', W / 2 + 60, y);
    x.fillText(String(it.qty || 0), W / 2 - 20, y);
    x.textAlign = 'left'; x.fillText(it.total != null ? money(it.total) : (it.price ? money(it.price * (it.qty || 0)) : '—'), pad + 8, y);
    x.strokeStyle = '#eee'; x.beginPath(); x.moveTo(pad, y + 8); x.lineTo(W - pad, y + 8); x.stroke();
    y += rowH;
  });

  /* الإجماليات */
  y += 18;
  x.font = cvFont(400, 13);
  totals.forEach((t, i) => {
    const big = /الإجمالي|المطلوب/.test(t.k);
    x.fillStyle = big ? '#111' : '#444';
    x.font = big ? cvFont(800, 15) : cvFont(400, 13);
    x.textAlign = 'right'; x.fillText(t.k, W - pad - 8, y);
    x.textAlign = 'left'; x.fillText(String(t.v), pad + 8, y);
    y += 26;
  });

  /* التذييل */
  x.fillStyle = '#666'; x.font = cvFont(400, 11); x.textAlign = 'center';
  x.fillText(st.footer || 'شكراً لزيارتكم', W / 2, H - 26);
  return cv;
}

async function opDocShare(d, fileName, text, phone) {
  await (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
  const cv = opDocCanvas(d);
  const blob = canvasToPDF(cv, 226);
  const how = await sharePDF(blob, fileName, text, phone || '');
  if (how !== 'cancel') toast(how === 'downloaded' ? 'الملف اتنزّل — وواتساب اتفتح برسالة جاهزة' : 'اتفتح المشاركة');
  return how;
}

/* ---------- بناء مستند لكل نوع ---------- */
function returnDoc(r) {
  return {
    title: 'إشعار مرتجع', no: r.no, ts: r.ts, branch: r.branch, by: r.by,
    partyLabel: 'الفاتورة الأصلية', party: r.saleNo || '—',
    items: (r.items || []).map((i) => ({ name: i.name, size: i.size, qty: i.qty, total: i.price * i.qty })),
    totals: [
      { k: 'إجمالي المرتجع', v: money(r.total) + ' ج.م' },
      { k: 'السبب', v: r.reason || '—' },
      { k: 'طريقة الرد', v: (typeof RET_METHODS !== 'undefined' ? RET_METHODS[r.method] : '') || 'كاش' },
    ],
  };
}
function purchaseDoc(p) {
  const s = supById(p.supplierId);
  return {
    title: 'فاتورة شراء', no: p.no, ts: p.ts, branch: p.branch, by: p.by,
    partyLabel: 'المورد', party: s ? s.name : '—',
    items: (p.items || []).map((i) => ({ name: i.name, size: i.size, qty: i.qty, total: i.cost * i.qty })),
    totals: [
      { k: 'عدد القطع', v: String(sum(p.items || [], (i) => i.qty)) },
      { k: 'الإجمالي', v: money(p.total) + ' ج.م' },
      { k: 'المدفوع', v: money(paidOf(p)) + ' ج.م' },
      { k: 'المتبقي', v: money(Math.max(0, p.total - paidOf(p))) + ' ج.م' },
    ],
  };
}
function transferDoc(t) {
  return {
    title: 'مستند تحويل', no: t.no, ts: t.ts, branch: t.from, by: t.by,
    partyLabel: 'من / إلى', party: locName(t.from) + '  ←  ' + locName(t.to),
    items: (t.lines || []).map((l) => ({ name: l.name, size: l.size, qty: l.qty, total: null })),
    totals: [
      { k: 'عدد القطع', v: String(transferPieces(t)) },
      { k: 'الحالة', v: t.status === 'cancelled' ? 'ملغي' : (t.status === 'transit' ? 'في الطريق' : 'تم الاستلام') },
    ],
  };
}

async function shareReturnPDF(id) {
  const r = (DB().returns || []).find((x) => x.id === id); if (!r) return;
  await opDocShare(returnDoc(r), 'مرتجع-' + r.no + '.pdf', 'إشعار مرتجع ' + r.no + ' — ' + money(r.total) + ' ج.م', '');
}
async function sharePurchasePDF(id) {
  const p = (DB().purchases || []).find((x) => x.id === id); if (!p) return;
  const s = supById(p.supplierId);
  await opDocShare(purchaseDoc(p), 'شراء-' + p.no + '.pdf', 'فاتورة شراء ' + p.no + ' — ' + money(p.total) + ' ج.م', s ? s.phone : '');
}
async function shareTransferPDF(id) {
  const t = (DB().transfers || []).find((x) => x.id === id); if (!t) return;
  await opDocShare(transferDoc(t), 'تحويل-' + t.no + '.pdf', 'تحويل ' + t.no + ' — ' + locName(t.from) + ' إلى ' + locName(t.to), '');
}
