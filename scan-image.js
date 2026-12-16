/* ============ قراءة الباركود من صورة: BarcodeDetector + قارئ EAN-13 مدمج ============ */
const EAN_L7 = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G7 = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R7 = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
const EAN_PAR7 = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

function eanDecodeBits(b) {
  if (!b || b.length < 95) return '';
  if (b.slice(0, 3) !== '101' || b.slice(45, 50) !== '01010' || b.slice(92, 95) !== '101') return '';
  let par = '', ds = '';
  for (let i = 0; i < 6; i++) {
    const g = b.slice(3 + i * 7, 10 + i * 7);
    const li = EAN_L7.indexOf(g), gi = EAN_G7.indexOf(g);
    if (li >= 0) { par += 'L'; ds += li; } else if (gi >= 0) { par += 'G'; ds += gi; } else return '';
  }
  for (let i = 0; i < 6; i++) {
    const ri = EAN_R7.indexOf(b.slice(50 + i * 7, 57 + i * 7));
    if (ri < 0) return '';
    ds += ri;
  }
  const p = EAN_PAR7.indexOf(par);
  return p >= 0 ? String(p) + ds : '';
}

function loadImageEl(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad-image')); };
    img.src = url;
  });
}

/* قارئ EAN-13 من البكسل — بيشتغل في أي متصفح، من غير أي مكتبة */
async function builtinEan13(file) {
  const img = await loadImageEl(file);
  const maxW = 1500;
  const sc = Math.min(1, maxW / (img.naturalWidth || img.width));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * sc));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * sc));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const lum = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < w * h; i++, j += 4) lum[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000;

  for (let y = 0; y < h; y += 2) {
    let mn = 255, mx = 0;
    for (let x = 0; x < w; x++) { const v = lum[y * w + x]; if (v < mn) mn = v; if (v > mx) mx = v; }
    if (mx - mn < 40) continue;
    const range = mx - mn;
    for (const f of [0.5, 0.36, 0.64]) {
      const thr = mn + range * f;
      let x0 = -1, x1 = -1, dark = 0;
      for (let x = 0; x < w; x++) { if (lum[y * w + x] < thr) { dark++; if (x0 < 0) x0 = x; x1 = x; } }
      if (dark < 40 || x0 < 0 || x1 - x0 < 90) continue;
      const row = new Uint8Array(w);
      for (let x = x0; x <= x1; x++) row[x] = lum[y * w + x] < thr ? 1 : 0;
      for (let pad = 0; pad <= 8; pad++) {
        const a = x0 + pad, b = x1 - pad, span = b - a + 1;
        const mod = span / 95;
        if (mod < 0.8) break;
        let bits = '';
        for (let i = 0; i < 95; i++) bits += row[Math.min(w - 1, Math.floor(a + (i + 0.5) * mod))] ? '1' : '0';
        const code = eanDecodeBits(bits);
        if (code && ean13Valid(code)) return code;
      }
    }
  }
  return '';
}

/* بيجرّب BarcodeDetector الأول (ويندوز/أندرويد)، وبعده القارئ المدمج */
async function readBarcodeFromImage(file) {
  const tried = [];
  if ('BarcodeDetector' in window) {
    try {
      let fmts;
      try { fmts = await BarcodeDetector.getSupportedFormats(); } catch (e) { fmts = null; }
      const want = ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'itf'];
      const opts = fmts && fmts.length ? { formats: want.filter((f) => fmts.includes(f)) } : undefined;
      const det = new BarcodeDetector(opts);
      const bmp = await createImageBitmap(file);
      const res = await det.detect(bmp);
      if (res && res.length && res[0].rawValue) {
        return { code: String(res[0].rawValue).trim(), format: res[0].format || 'barcode', via: 'detector' };
      }
      tried.push('detector');
    } catch (e) { tried.push('detector-failed'); }
  } else { tried.push('no-detector'); }
  try {
    const code = await builtinEan13(file);
    if (code) return { code, format: 'ean_13', via: 'builtin' };
    tried.push('builtin-miss');
  } catch (e) { tried.push('builtin-failed'); }
  return { code: '', tried };
}
