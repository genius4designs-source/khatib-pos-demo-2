/* ============ قراءة Code 128 من صورة (بدون أي مكتبة خارجية) ============
   بيشتغل على أي متصفح: بنقرا البكسلات، بنحوّلها أبيض/أسود، وبنمشي على خطوط
   أفقية بزوايا صغيرة لحد ما نلاقي بداية Code 128 صحيحة وتتحقق خانة الفحص. */
function c128Canvas(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const W = Math.min(1600, iw), S = W / iw;
  const c = document.createElement('canvas');
  c.width = W; c.height = Math.max(1, Math.round(ih * S));
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, c.width, c.height);
  return { ctx: x, w: c.width, h: c.height };
}
function c128Gray(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = (d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114) | 0;
  return g;
}
function c128Otsu(g) {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < g.length; i++) hist[g[i]]++;
  let total = g.length, sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = -1, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue;
    const wF = total - wB; if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; thr = t; }
  }
  return thr;
}
/* خط مائل: بناخد عيّنة على طول الخط ونطلع 0/1 */
function c128Line(g, w, h, cx, cy, ang) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  /* أطول خط آمن من غير ما نخرج بره الصورة */
  let tmax = 1e9;
  if (Math.abs(dx) > 1e-6) tmax = Math.min(tmax, Math.abs((w - 1 - cx) / dx), Math.abs(cx / dx));
  if (Math.abs(dy) > 1e-6) tmax = Math.min(tmax, Math.abs((h - 1 - cy) / dy), Math.abs(cy / dy));
  const len = Math.max(40, tmax * 2 * 0.99);
  const n = Math.max(40, Math.round(len));
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const t = i - n / 2;
    const x = Math.round(cx + dx * t), y = Math.round(cy + dy * t);
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    out[i] = g[y * w + x];
  }
  return out;
}
function c128Runs(bits, thr) {
  const runs = [];
  /* 1 = بار أسود (الباركود بيبدأ ببار) */
  let cur = bits[0] > thr ? 0 : 1, len = 1;
  for (let i = 1; i < bits.length; i++) {
    const v = bits[i] > thr ? 0 : 1;
    if (v === cur) len++;
    else { runs.push({ v: cur, n: len }); cur = v; len = 1; }
  }
  runs.push({ v: cur, n: len });
  return runs;
}
/* مطابقة ٦ عناصر (٣ بارات + ٣ مسافات) بنسبة العرض للمقاس القياسي */
function c128Match(runs, i, pattern) {
  const pw = String(pattern).split('').map(Number);
  if (i + pw.length > runs.length) return 1e9;
  let sum = 0;
  for (let k = 0; k < pw.length; k++) sum += runs[i + k].n;
  const unit = sum / pw.reduce((a, b) => a + b, 0);
  if (!(unit > 0)) return 1e9;
  let err = 0;
  for (let k = 0; k < pw.length; k++) {
    const want = pw[k] * unit;
    err += Math.abs(runs[i + k].n - want) / want;
  }
  return err / pw.length;
}
function c128DecodeRuns(runs, C128, thr) {
  const total = runs.length;
  for (let s = 0; s + 6 < total; s++) {
    if (runs[s].v !== 1) continue;
    if (c128Match(runs, s, C128[103]) > 0.34 && c128Match(runs, s, C128[104]) > 0.34 && c128Match(runs, s, C128[105]) > 0.34) continue;
    for (const start of [103, 104, 105]) {
      if (c128Match(runs, s, C128[start]) > 0.28) continue;
      const out = [];
      let set = start === 105 ? 'C' : (start === 104 ? 'B' : 'A');
      let i = s + 6, sum = start, n = 1, ok = true, stopAt = -1, lastErr = 0;
      const codes = [];
      while (i + 5 < total) {
        let bestV = -1, bestE = 1e9;
        for (let v = 0; v < 107; v++) {
          const e = c128Match(runs, i, C128[v]);
          if (e < bestE) { bestE = e; bestV = v; }
        }
        if (bestE > 0.3) { ok = false; break; }
        lastErr = bestE;
        if (bestV === 106) { stopAt = i; break; }
        codes.push(bestV);
        i += 6;
      }
      if (!ok || !codes.length) continue;
      /* خانة الفحص = (البداية + مجموع القيم × ترتيبها) % 103 — والقيمة الأخيرة هي خانة الفحص نفسها */
      const last = codes[codes.length - 1];
      let chk = start;
      for (let k = 0; k < codes.length - 1; k++) chk += codes[k] * (k + 1);
      if (chk % 103 !== last) continue;
      const data = codes.slice(0, -1);
      let text = '';
      for (let k = 0; k < data.length; k++) {
        const v = data[k];
        if (set === 'C') {
          if (v === 100) { set = 'B'; continue; }
          if (v === 101) { set = 'A'; continue; }
          if (v === 102) { continue; }
          text += (v < 100 ? String(v).padStart(2, '0') : '');
        } else {
          if (v === 99) { set = 'C'; continue; }
          if (v === 100 && set === 'A') { set = 'B'; continue; }
          if (v === 101 && set === 'B') { set = 'A'; continue; }
          if (v === 102) { continue; }
          if (set === 'B') text += String.fromCharCode(v < 96 ? v + 32 : v - 96);
          else text += String.fromCharCode(v < 64 ? v + 32 : v - 64);
        }
      }
      /* حماية من القراءة الغلط: لازم ٥ حروف على الأقل وفيها رقمين */
      const digits = (text.match(/[0-9]/g) || []).length;
      if (text && text.length >= 5 && digits >= 2) return { text: text, stopAt: stopAt, err: lastErr };
    }
  }
  return null;
}
/* المحاولة الرئيسية: خطوط كتير × زوايا صغيرة */
function decodeCode128(img) {
  const C = (typeof C128 !== 'undefined') ? C128 : null;
  if (!C) return { ok: false, reason: 'no-table' };
  const { ctx, w, h } = c128Canvas(img);
  const g = c128Gray(ctx, w, h);
  const thr = c128Otsu(g);
  const degs = [];
  [0, 0.7, -0.7, 1.5, -1.5, 2.5, -2.5, 4, -4, 6, -6, 90, 89.3, 90.7, 88.5, 91.5, 87.5, 92.5].forEach((d) => degs.push(d));
  const angles = degs.map((d) => d * Math.PI / 180);
  let tried = 0;
  for (const ang of angles) {
    const step = Math.max(2, Math.round(h / 90));
    for (let y = Math.round(h * 0.12); y < h * 0.92; y += step) {
      for (const cx of [w / 2, w * 0.45, w * 0.55]) {
        const bits = c128Line(g, w, h, cx, y, ang);
        if (!bits) continue;
        tried++;
        const runs = c128Runs(bits, thr);
        if (runs.length < 20) continue;
        const r = c128DecodeRuns(runs, C, thr);
        if (r) return { ok: true, text: r.text, thr: thr, angle: +(ang * 180 / Math.PI).toFixed(1) };
      }
    }
  }
  return { ok: false, reason: 'not-found', thr: thr, tried: tried };
}
/* كود الصنف 700/201/3 → موديل/مورد/نوع */
function code128Groups(text) {
  const parts = String(text || '').split(/[^0-9]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  return parts;
}

/* ---------- تحديد منطقة الباركود وتكبيرها قبل القراءة ----------
   الصور من الموبايل بيبقى الملصق فيها صغير ومايل، فبنلاقي أكتر منطقة فيها
   تغيّر سريع (البارات) ونقصها ونكبّرها ٤ مرات ونعيد القراءة جواها بس. */
function c128Region(g, w, h, thr) {
  /* تغيّرات أفقية (سكان أفقي) وتغيّرات رأسية (سكان رأسي) — الباركود ممكن يكون مايل ٩٠° */
  const sh = new Int32Array(h), sv = new Int32Array(w);
  for (let y = 0; y < h; y++) {
    let c = 0, prev = g[y * w] > thr;
    for (let x = 1; x < w; x++) { const b = g[y * w + x] > thr; if (b !== prev) { c++; prev = b; } }
    sh[y] = c;
  }
  for (let x = 0; x < w; x++) {
    let c = 0, prev = g[x] > thr;
    for (let y = 1; y < h; y++) { const b = g[y * w + x] > thr; if (b !== prev) { c++; prev = b; } }
    sv[x] = c;
  }
  let mxH = 0, mxV = 0;
  for (let y = 0; y < h; y++) if (sh[y] > mxH) mxH = sh[y];
  for (let x = 0; x < w; x++) if (sv[x] > mxV) mxV = sv[x];
  /* نختار الاتجاه اللي فيه ذروة أوضح */
  const useH = (mxH / Math.max(1, h)) >= (mxV / Math.max(1, w));
  const score = useH ? sh : sv;
  const along = useH ? h : w;              /* المحور اللي فيه الباند */
  const across = useH ? w : h;             /* المحور التاني */
  let mx = 0; for (let i = 0; i < along; i++) if (score[i] > mx) mx = score[i];
  if (mx < 8) return null;
  let bs = -1, bl = 0, cur = -1;
  for (let i = 0; i < along; i++) {
    const on = score[i] > mx * 0.45;
    if (on) { if (cur < 0) cur = i; }
    else if (cur >= 0) { if (i - cur > bl) { bl = i - cur; bs = cur; } cur = -1; }
  }
  if (cur >= 0 && along - cur > bl) { bl = along - cur; bs = cur; }
  if (bl < 6) return null;
  /* المدى على المحور التاني: الأعمدة/الصفوف اللي فيها خليط أسود وأبيض */
  const frac = new Float32Array(across);
  for (let a = 0; a < across; a++) {
    let dark = 0;
    for (let i = bs; i < bs + bl; i++) {
      const v = useH ? g[i * w + a] : g[a * w + i];
      if (v <= thr) dark++;
    }
    frac[a] = dark / bl;
  }
  let cs = -1, cl = 0, cc = -1;
  for (let a = 0; a < across; a++) {
    const mixed = frac[a] > 0.05 && frac[a] < 0.95;
    if (mixed) { if (cc < 0) cc = a; }
    else if (cc >= 0) { if (a - cc > cl) { cl = a - cc; cs = cc; } cc = -1; }
  }
  if (cc >= 0 && across - cc > cl) { cl = across - cc; cs = cc; }
  if (cl < 20) return null;
  const pad = 3;
  if (useH) return { x: Math.max(0, cs - pad), y: Math.max(0, bs - pad), w: Math.min(w - Math.max(0, cs - pad), cl + pad * 2), h: Math.min(h - Math.max(0, bs - pad), bl + pad * 2) };
  return { x: Math.max(0, bs - pad), y: Math.max(0, cs - pad), w: Math.min(w - Math.max(0, bs - pad), bl + pad * 2), h: Math.min(h - Math.max(0, cs - pad), cl + pad * 2) };
}
/* نسخة مكبّرة من منطقة معيّنة */
function c128Zoom(img, reg, scale) {
  const c = document.createElement('canvas');
  c.width = Math.round(reg.w * scale); c.height = Math.round(reg.h * scale);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  const src = document.createElement('canvas');
  src.width = img.naturalWidth || img.width; src.height = img.naturalHeight || img.height;
  src.getContext('2d').drawImage(img, 0, 0);
  x.drawImage(src, reg.x, reg.y, reg.w, reg.h, 0, 0, c.width, c.height);
  return c;
}
/* قراءة على منطقة مكبّرة بزوايا أدق */
function decodeCode128Region(img, scale) {
  const C = (typeof C128 !== 'undefined') ? C128 : null;
  if (!C) return null;
  const { ctx, w, h } = c128Canvas(img);
  const g = c128Gray(ctx, w, h);
  const thr = c128Otsu(g);
  const reg = c128Region(g, w, h, thr);
  if (!reg) return null;
  const zoom = c128Zoom(img, reg, scale || 4);
  const g2 = c128Gray(zoom.getContext('2d'), zoom.width, zoom.height);
  const thr2 = c128Otsu(g2);
  for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4, -6, 6, 90, 89, 91, 88, 92]) {
    const ang = d * Math.PI / 180;
    for (let y = Math.round(zoom.height * 0.2); y < zoom.height * 0.85; y += Math.max(2, Math.round(zoom.height / 40))) {
      const bits = c128Line(g2, zoom.width, zoom.height, zoom.width / 2, y, ang);
      if (!bits) continue;
      const r = c128DecodeRuns(c128Runs(bits, thr2), C, thr2);
      if (r) return { ok: true, text: r.text, region: reg, scale: scale || 4, angle: d };
    }
  }
  return { ok: false, region: reg };
}
/* الدالة اللي بتستخدمها الواجهة: الصورة كاملة، ولو فشلت → منطقة مكبّرة */
function decodeLabelPhoto(img) {
  const a = decodeCode128(img);
  if (a && a.ok) return a;
  for (const sc of [4, 3, 6]) {
    const b = decodeCode128Region(img, sc);
    if (b && b.ok) return { ok: true, text: b.text, via: 'region', scale: b.scale, angle: b.angle, region: b.region };
  }
  return { ok: false, reason: 'not-found' };
}

/* ---------- مرشّحات لمنطقة الباركود: أكتر من باند، بالاتجاهين ---------- */
function c128Candidates(g, w, h, thr) {
  const sh = new Int32Array(h), sv = new Int32Array(w);
  for (let y = 0; y < h; y++) { let c = 0, prev = g[y * w] > thr; for (let x = 1; x < w; x++) { const b = g[y * w + x] > thr; if (b !== prev) { c++; prev = b; } } sh[y] = c; }
  for (let x = 0; x < w; x++) { let c = 0, prev = g[x] > thr; for (let y = 1; y < h; y++) { const b = g[y * w + x] > thr; if (b !== prev) { c++; prev = b; } } sv[x] = c; }
  const out = [];
  const bands = (score, along, useH) => {
    let mx = 0; for (let i = 0; i < along; i++) if (score[i] > mx) mx = score[i];
    if (mx < 6) return;
    let cur = -1;
    const push = (s, e) => {
      const bl = e - s; if (bl < 5) return;
      const across = useH ? w : h;
      const frac = new Float32Array(across);
      for (let a = 0; a < across; a++) { let dark = 0; for (let i = s; i < e; i++) { const v = useH ? g[i * w + a] : g[a * w + i]; if (v <= thr) dark++; } frac[a] = dark / bl; }
      let cs = -1, cl = 0, cc = -1;
      for (let a = 0; a < across; a++) {
        const mixed = frac[a] > 0.04 && frac[a] < 0.96;
        if (mixed) { if (cc < 0) cc = a; }
        else if (cc >= 0) { if (a - cc > cl) { cl = a - cc; cs = cc; } cc = -1; }
      }
      if (cc >= 0 && across - cc > cl) { cl = across - cc; cs = cc; }
      if (cl < 18) return;
      const pad = 4;
      if (useH) out.push({ x: Math.max(0, cs - pad), y: Math.max(0, s - pad), w: Math.min(w - Math.max(0, cs - pad), cl + pad * 2), h: Math.min(h - Math.max(0, s - pad), bl + pad * 2), score: mx });
      else out.push({ x: Math.max(0, s - pad), y: Math.max(0, cs - pad), w: Math.min(w - Math.max(0, s - pad), bl + pad * 2), h: Math.min(h - Math.max(0, cs - pad), cl + pad * 2), score: mx });
    };
    for (let i = 0; i < along; i++) {
      const on = score[i] > mx * 0.35;
      if (on && cur < 0) cur = i;
      if (!on && cur >= 0) { push(cur, i); cur = -1; }
    }
    if (cur >= 0) push(cur, along);
  };
  bands(sh, h, true);
  bands(sv, w, false);
  /* الأكبر مساحة الأول */
  out.sort((a, b) => (b.w * b.h) - (a.w * a.h));
  return out.slice(0, 8);
}
function decodeLabelPhoto2(img) {
  const C = (typeof C128 !== 'undefined') ? C128 : null;
  if (!C) return { ok: false, reason: 'no-table' };
  const first = decodeCode128(img);
  if (first && first.ok) return first;
  const { ctx, w, h } = c128Canvas(img);
  const g = c128Gray(ctx, w, h);
  const thr = c128Otsu(g);
  const cands = c128Candidates(g, w, h, thr);
  for (const reg of cands) {
    for (const sc of [4, 3, 6, 8]) {
      const zoom = c128Zoom(img, reg, sc);
      const g2 = c128Gray(zoom.getContext('2d'), zoom.width, zoom.height);
      const thr2 = c128Otsu(g2);
      for (const d of [0, 90, -1, 1, 89, 91, -2, 2, 88, 92, -3, 3, -4, 4, -6, 6]) {
        const ang = d * Math.PI / 180;
        for (let y = Math.round(zoom.height * 0.15); y < zoom.height * 0.9; y += Math.max(2, Math.round(zoom.height / 30))) {
          const bits = c128Line(g2, zoom.width, zoom.height, zoom.width / 2, y, ang);
          if (!bits) continue;
          const r = c128DecodeRuns(c128Runs(bits, thr2), C, thr2);
          if (r) return { ok: true, text: r.text, via: 'region', scale: sc, angle: d, region: reg };
        }
      }
    }
  }
  return { ok: false, reason: 'not-found', candidates: cands.length };
}
