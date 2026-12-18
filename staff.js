/* ============ المستخدمين والصلاحيات ============ */
const ROLES = {
  owner: { label: 'المالك', rank: 3, desc: 'كل الفروع: بيع وتكويد وموردين وتقارير وإعدادات ومستخدمين' },
  manager: { label: 'مدير', rank: 2, desc: 'فرعه: بيع، مرتجعات، مخزون، تحويلات، عملاء، تقارير' },
  supervisor: { label: 'مشرف', rank: 2, desc: 'المخزن بس: تكويد، موردين، طباعة، تحويلات، مخزون المخزن' },
  cashier: { label: 'كاشير', rank: 1, desc: 'بيع ومخزون وعملاء — من غير خصم ولا تقارير ولا موردين' },
};
const PERMS = {
  owner: ['pos', 'sales', 'returns', 'transfers', 'stock', 'code', 'suppliers', 'customers', 'receivables', 'alerts', 'reports', 'whrep', 'staff', 'settings', 'activity', 'discount', 'cost', 'price'],
  manager: ['pos', 'sales', 'returns', 'transfers', 'stock', 'code', 'suppliers', 'customers', 'receivables', 'alerts', 'reports', 'staff', 'settings', 'discount', 'cost', 'price'],
  supervisor: ['code', 'suppliers', 'transfers', 'stock', 'reports', 'whrep', 'alerts', 'receivables'],
  cashier: ['pos', 'sales', 'stock', 'customers', 'receivables'],
};
function me() { return (DB().users || []).find((u) => u.id === UI.uid) || null; }
function myRole() { const u = me(); return (u && ROLES[u.role]) ? u.role : 'cashier'; }
function can(what) { return (PERMS[myRole()] || []).includes(what); }
function roleLabel(r) { return (ROLES[r] || ROLES.cashier).label; }
function myName() { const u = me(); return u ? u.name : 'مستخدم'; }
function activeUsers() { return (DB().users || []).filter((u) => u.active !== false); }

/* ---------- شاشة الدخول ---------- */
function renderLogin() {
  const g = $('#gate');
  document.body.classList.add('gate-open');
  g.hidden = false;
  $('#shell').hidden = true;
  const users = activeUsers();
  const sel = users.find((u) => u.id === UI.loginUid) || null;
  g.innerHTML = '<div class="gate-brand">' +
      '<div class="logo">' + logoSlot('lg') + '<span class="logo-txt"><b>' + esc(DB().settings.shop) + '</b><span>الخطيب ستور · ديور · بيانكو</span></span></div>' +
      '<div class="gate-hero"><h1>كل مستخدم بصلاحيته.<br>وكل حركة باسمه.</h1>' +
        '<p>الكاشير بيبيع ويسجّل المخزون. الخصم والمرتجعات والتقارير والموردين للمدير بس — وكل عملية متسجلة باسم اللي عملها.</p></div>' +
      '<div class="gate-facts"><div><b>' + users.length + '</b><span>مستخدم على النظام</span></div><div><b>' + esc(branchName(UI.branch)) + '</b><span>الفرع المختار</span></div><div><b>PIN</b><span>دخول سريع</span></div></div>' +
    '</div>' +
    '<div class="gate-panel"><div class="gate-card">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:18px">' +
        '<span class="chip gold">' + icon('finger') + esc(branchName(UI.branch)) + '</span>' +
        '<button class="btn sm ghost" data-act="change-branch" style="margin-inline-start:auto">' + icon('bag') + 'تغيير الفرع</button></div>' +
      (sel ? pinPadHTML(sel) : userPickHTML(users)) +
      '<div class="dim" style="font-size:11.5px;text-align:center;margin-top:14px">ديمو — سارة (مدير) ١٢٣٤ · منى (كاشير) ١١١١</div>' +
    '</div></div>';
}

function userPickHTML(users) {
  return '<h2 style="font-size:20px;margin-bottom:4px">مين اللي على الجهاز؟</h2>' +
    '<p class="muted" style="margin:0 0 14px;font-size:13px">اختار اسمك وادخل الـ PIN</p>' +
    '<div class="user-list">' + users.map((u) =>
      '<button class="user-pick" data-act="login-pick" data-id="' + u.id + '">' +
        '<span class="u-av">' + esc(initial(u.name)) + '</span>' +
        '<span><b>' + esc(u.name) + '</b><small>' + roleLabel(u.role) + '</small></span>' +
        '<span class="go">' + icon('arrow') + '</span></button>').join('') + '</div>';
}

function pinPadHTML(u) {
  return '<h2 style="font-size:19px;margin-bottom:2px">أهلاً ' + esc(u.name.split(' ')[0]) + '</h2>' +
    '<p class="muted" style="margin:0 0 14px;font-size:13px">اكتب الـ PIN بتاعك (' + roleLabel(u.role) + ')</p>' +
    '<div class="pin-dots">' + [0, 1, 2, 3].map((i) => '<span class="' + (UI.pin.length > i ? 'on' : '') + '"></span>').join('') + '</div>' +
    '<div class="pin-pad">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => '<button class="pin-key" data-act="pin" data-k="' + n + '">' + n + '</button>').join('') +
      '<button class="pin-key ghost" data-act="pin-back">' + icon('arrow') + '</button>' +
      '<button class="pin-key" data-act="pin" data-k="0">0</button>' +
      '<button class="pin-key ok" data-act="pin-ok">' + icon('check') + '</button></div>' +
    '<button class="btn ghost sm" data-act="login-back" style="width:100%;margin-top:12px">' + icon('arrow') + 'مش أنا — رجّع الأسماء</button>';
}

function loginPick(id) {
  UI.loginUid = id; UI.pin = ''; UI.pinErr = '';
  renderLogin();
}
function pinKey(k) {
  if (UI.pin.length >= 4) return;
  UI.pin += k;
  renderLogin();
  if (UI.pin.length === 4) setTimeout(pinOk, 120);
}
function pinBack() { UI.pin = UI.pin.slice(0, -1); renderLogin(); }
function pinOk() {
  const u = (DB().users || []).find((x) => x.id === UI.loginUid);
  if (!u) { renderLogin(); return; }
  if (String(u.pin) !== UI.pin) {
    UI.pin = ''; UI.pinErr = 'الـ PIN غلط — جرّب تاني';
    renderLogin();
    toast('الـ PIN غلط', 'bad');
    return;
  }
  login(u);
}
function login(u) {
  UI.uid = u.id; UI.pin = ''; UI.loginUid = null;
  UI.session = { branch: UI.branch, uid: u.id, at: Date.now() };
  try { sessionStorage.setItem(SKEY, JSON.stringify(UI.session)); } catch (e) {}
  sessUnlockMark();
  sessCreatedHere = true;
  UI.view = can('pos') ? 'pos' : 'sales';
  enterShell();
  toast('أهلاً ' + u.name.split(' ')[0] + ' — ' + roleLabel(u.role));
}
function logout() {
  UI.uid = null; UI.loginUid = null; UI.pin = '';
  UI.session = { branch: UI.branch, at: Date.now() };
  try { sessionStorage.setItem(SKEY, JSON.stringify(UI.session)); } catch (e) {}
  UI.view = 'pos';
  renderLogin();
}

/* الكيبورد العادي شغال على الـ PIN كمان — مش الأزرار بس */
document.addEventListener('keydown', (e) => {
  const g = $('#gate');
  if (!g || g.hidden || !UI.loginUid) return;
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pinKey(e.key); return; }
  if (e.key === 'Backspace') { e.preventDefault(); pinBack(); return; }
  if (e.key === 'Enter') { e.preventDefault(); pinOk(); }
});

/* ---------- موافقة مدير (PIN) ---------- */
let PENDING_MGR = null;
function askManager(why, cb) {
  PENDING_MGR = cb || null;
  UI.mgrPin = '';
  openModal('<div class="modal-head"><h3>موافقة مدير</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body"><p class="muted" style="margin:0 0 12px">' + esc(why) + ' — اكتب PIN المدير عشان تكمل.</p>' +
      '<input class="input" id="mgr-pin" data-num="1" inputmode="numeric" maxlength="4" placeholder="••••" style="text-align:center;letter-spacing:8px;font-size:20px">' +
      '<div id="mgr-err" class="dim" style="color:var(--bad);font-size:12px;min-height:16px;margin-top:6px"></div></div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="mgr-ok">' + icon('check') + 'موافق</button><button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
  setTimeout(() => { const el = $('#mgr-pin'); if (el) el.focus(); }, 60);
}
function mgrOk() {
  const el = $('#mgr-pin');
  const pin = el ? toAsciiDigits(el.value).trim() : '';
  const u = (DB().users || []).find((x) => x.role === 'manager' && String(x.pin) === pin);
  if (!u) { const er = $('#mgr-err'); if (er) er.textContent = 'PIN غلط'; toast('PIN غلط', 'bad'); return; }
  const cb = PENDING_MGR; PENDING_MGR = null;
  closeModal();
  toast('موافقة ' + u.name.split(' ')[0]);
  if (cb) cb(u);
}

/* ---------- شاشة المستخدمين ---------- */
function renderStaff() {
  const users = DB().users || [];
  const managerN = users.filter((u) => u.role === 'manager').length;
  const cashierN = users.filter((u) => u.role === 'cashier').length;
  const salesBy = {};
  DB().sales.forEach((s) => { if (s.by) salesBy[s.by] = (salesBy[s.by] || 0) + 1; });
  return '<div class="page-head"><div><h1>المستخدمين والصلاحيات</h1><p>كل واحد بيدخل بالـ PIN بتاعه — والصلاحية بتحدد هو يشوف إيه ويعمل إيه</p></div>' +
      '<div class="actions"><button class="btn gold" data-act="new-user">' + icon('plus') + 'مستخدم جديد</button></div></div>' +
    '<div class="stat-grid">' +
      '<div class="stat"><div class="k">' + icon('users') + 'إجمالي المستخدمين</div><div class="v">' + users.length + '</div><div class="d">' + users.filter((u) => u.active !== false).length + ' نشط</div></div>' +
      '<div class="stat"><div class="k">' + icon('gear') + 'مديرين</div><div class="v">' + managerN + '</div><div class="d">صلاحية كاملة</div></div>' +
      '<div class="stat"><div class="k">' + icon('cart') + 'كاشير</div><div class="v">' + cashierN + '</div><div class="d">بيع ومخزون بس</div></div>' +
      '<div class="stat"><div class="k">' + icon('receipt') + 'اللي مسجّل دخول</div><div class="v" style="font-size:17px">' + esc(myName()) + '</div><div class="d">' + roleLabel(myRole()) + ' · ' + esc(branchName(UI.branch)) + '</div></div>' +
    '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>المستخدم</th><th>الصلاحية</th><th>التليفون</th><th>الحالة</th><th class="num">فواتير باسمه</th><th></th></tr></thead><tbody>' +
      (users.length ? users.map((u) => {
        const on = u.active !== false;
        return '<tr' + (u.id === UI.uid ? ' class="row-me"' : '') + '><td><div class="cell-user"><span class="u-av sm">' + esc(initial(u.name)) + '</span><span><b>' + esc(u.name) + '</b>' + (u.id === UI.uid ? '<div class="dim" style="font-size:11px">إنت دلوقتي</div>' : '') + '</span></div></td>' +
          '<td><span class="stk ' + (u.role === 'manager' ? 'gold' : '') + '">' + roleLabel(u.role) + '</span></td>' +
          '<td class="muted" style="direction:ltr;text-align:right">' + esc(u.phone || '—') + '</td>' +
          '<td>' + (on ? '<span class="stk">نشط</span>' : '<span class="stk out">موقوف</span>') + '</td>' +
          '<td class="num">' + (salesBy[u.name] || 0) + '</td>' +
          '<td style="text-align:left;white-space:nowrap">' +
            '<button class="btn sm ghost" data-act="edit-user" data-id="' + u.id + '">' + icon('gear') + 'تعديل</button> ' +
            '<button class="btn sm ghost" data-act="toggle-user" data-id="' + u.id + '">' + icon('refresh') + '' + (on ? 'إيقاف' : 'تنشيط') + '</button></td></tr>';
      }).join('') : '<tr><td colspan="6"><div class="empty">مفيش مستخدمين</div></td></tr>') +
    '</tbody></table></div>' +
    '<div class="card" style="margin-top:14px"><h3 style="margin:0 0 10px;font-size:14px">الصلاحيات بالتفصيل</h3>' +
      '<div class="perm-grid">' +
        '<div class="perm-head"><span>الصلاحية</span><span>مدير</span><span>كاشير</span></div>' +
        ['بيع', 'خصم', 'مرتجعات', 'مخزون', 'تكويد', 'تقارير', 'موردين', 'مستخدمين', 'إعدادات'].map((lbl, i) => {
          const keys = ['pos', 'discount', 'returns', 'stock', 'code', 'reports', 'suppliers', 'staff', 'settings'];
          const k = keys[i];
          return '<div class="perm-row"><span>' + lbl + '</span>' +
            '<span class="' + (PERMS.manager.includes(k) ? 'yes' : 'no') + '">' + (PERMS.manager.includes(k) ? icon('check') : icon('x')) + '</span>' +
            '<span class="' + (PERMS.cashier.includes(k) ? 'yes' : 'no') + '">' + (PERMS.cashier.includes(k) ? icon('check') : icon('x')) + '</span></div>';
        }).join('') +
      '</div>' +
    '</div>';
}

function userForm(id) {
  const u = id ? (DB().users || []).find((x) => x.id === id) : null;
  openModal('<div class="modal-head"><h3>' + (u ? 'تعديل مستخدم' : 'مستخدم جديد') + '</h3><button class="x" data-act="close-modal">' + icon('x') + '</button></div>' +
    '<div class="modal-body">' +
      '<label class="fl">الاسم<input class="input" id="u-name" value="' + esc(u ? u.name : '') + '" placeholder="اسم المستخدم"></label>' +
      '<label class="fl">التليفون<input class="input" id="u-phone" data-num="1" inputmode="numeric" value="' + esc(u ? (u.phone || '') : '') + '" placeholder="01xxxxxxxxx"></label>' +
      '<label class="fl">الصلاحية<select class="input" id="u-role">' +
        '<option value="manager"' + (u && u.role === 'manager' ? ' selected' : '') + '>مدير — كل الصلاحيات</option>' +
        '<option value="cashier"' + (u && u.role === 'cashier' ? ' selected' : '') + '>كاشير — بيع ومخزون بس</option></select></label>' +
      '<label class="fl">PIN (٤ أرقام)<input class="input" id="u-pin" data-num="1" inputmode="numeric" maxlength="4" value="' + esc(u ? u.pin : '') + '" placeholder="1234"></label>' +
      '<div class="dim" style="font-size:11.5px">الـ PIN بيتخزن على الجهاز — في النسخة الكاملة بيتخزن مشفّر على السيرفر.</div>' +
    '</div>' +
    '<div class="modal-foot"><button class="btn gold" data-act="save-user" data-id="' + (u ? u.id : '') + '">' + icon('check') + 'حفظ</button>' +
      (u ? '<button class="btn danger ghost" data-act="del-user" data-id="' + u.id + '">' + icon('trash') + 'حذف</button>' : '') +
      '<button class="btn ghost" data-act="close-modal">' + icon('x') + 'إلغاء</button></div>', 'narrow');
}

function saveUser(id) {
  const name = ($('#u-name').value || '').trim();
  const phone = ($('#u-phone').value || '').trim();
  const role = $('#u-role').value;
  const pin = toAsciiDigits($('#u-pin').value || '').trim();
  if (!name) { toast('اكتب الاسم', 'warn'); return; }
  if (!/^\d{4}$/.test(pin)) { toast('الـ PIN لازم ٤ أرقام', 'warn'); return; }
  const users = DB().users;
  if (id) {
    const u = users.find((x) => x.id === id);
    Object.assign(u, { name, phone, role, pin });
  } else {
    if (users.some((x) => String(x.pin) === pin)) { toast('الـ PIN ده مستخدم بالفعل', 'warn'); return; }
    users.push({ id: uid('u'), name, phone, role, pin, active: true });
  }
  Store.save(); closeModal(); render(); toast('اتحفظ');
}
function toggleUser(id) {
  const u = (DB().users || []).find((x) => x.id === id);
  if (!u) return;
  if (u.id === UI.uid) { toast('مينفعش توقف نفسك', 'warn'); return; }
  if (u.active !== false && (DB().users || []).filter((x) => x.role === 'manager' && x.active !== false).length < 2) {
    toast('لازم يفضل مدير نشط واحد على الأقل', 'warn'); return;
  }
  u.active = u.active === false;
  Store.save(); render(); toast(u.active ? 'اتنشط' : 'اتوقف');
}
function delUser(id) {
  if (id === UI.uid) { toast('مينفعش تحذف نفسك', 'warn'); return; }
  DB().users = DB().users.filter((x) => x.id !== id);
  Store.save(); closeModal(); render(); toast('اتحذف');
}
