// Plugin cục bộ hoàn thiện wireframe JERSEY trong file Figma "Jeyser" (8WFIOjhQBTsIayZN82syjH).
// 1) Đổi các khối tối sang xám (component Footer / Header top bar / AdminSidebar).
// 2) Đổi khối tối trên trang Storefront (banner Matchday, 5 ô Shop by Category, panel trái Đăng nhập/Đăng ký).
// 3) Vẽ 5 màn admin còn thiếu + dialog (bỏ qua nếu đã có, nên chạy lại nhiều lần vẫn an toàn).
// 4) Gói Starter giới hạn 3 trang → gộp màn admin vào trang "01 Wireframe" (không liên kết),
//    trang cũ "02 Admin" đổi thành "02 Prototype": bản sao mọi màn hình + liên kết. Chạy lại sẽ dựng lại trang 02.

const hex = h => ({ r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 });
const key = c => [c.r, c.g, c.b].map(v => Math.round(v * 255)).join(',');
const swap = (arr, m) => {
  if (!Array.isArray(arr) || !arr.length || arr[0].type !== 'SOLID') return null;
  const to = m[key(arr[0].color)];
  return to ? [Object.assign({}, arr[0], { color: to })] : null;
};
const DARK_FILLS = { [key(hex('0B1220'))]: hex('6B7280'), [key(hex('1A2233'))]: hex('4B5563'), [key(hex('2A3344'))]: hex('9CA3AF') };

async function grayComponents() {
  await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('4:2'));
  const textMap = { [key(hex('9CA3AF'))]: hex('E5E7EB') };
  const strokeMap = { [key(hex('9CA3AF'))]: hex('D1D5DB') };
  const [ft, hd, sb] = await Promise.all(['4:80', '4:47', '4:124'].map(id => figma.getNodeByIdAsync(id)));
  let n = 0;
  for (const r of [ft, hd.children[0], sb]) for (const node of [r, ...r.findAll(() => true)]) {
    if ('fills' in node) { const v = swap(node.fills, node.type === 'TEXT' ? textMap : DARK_FILLS); if (v) { node.fills = v; n++; } }
    if ('strokes' in node && node.type !== 'TEXT') { const v = swap(node.strokes, strokeMap); if (v) { node.strokes = v; n++; } }
  }
  return n;
}

async function grayStorefront() {
  await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('0:1'));
  const textMap = { [key(hex('9CA3AF'))]: hex('E5E7EB'), [key(hex('6B7280'))]: hex('374151') };
  const [home, login, reg] = await Promise.all(['5:3', '7:805', '7:840'].map(id => figma.getNodeByIdAsync(id)));
  let n = 0;
  for (const r of [home.children[7].children[0], home.children[5], login.children[0], reg.children[0]])
    for (const node of [r, ...r.findAll(() => true)]) {
      if (!('fills' in node)) continue;
      const v = swap(node.fills, node.type === 'TEXT' ? textMap : DARK_FILLS);
      if (v) { node.fills = v; n++; }
    }
  return n;
}

async function adminBatch3() {
  const page = await figma.getNodeByIdAsync('4:3');
  await figma.setCurrentPageAsync(page);
  const store = await figma.getNodeByIdAsync('0:1'); await store.loadAsync();
  // Sau khi gộp trang, màn admin wireframe nằm ở trang 0:1 (trang 4:3 chỉ còn bản sao prototype)
  if ([page, store].some(p => p.children.some(c => c.name.startsWith('Admin – Cấu hình')))) return 'đã có, bỏ qua';

  const fonts = [['Inter', 'Regular'], ['Inter', 'Medium'], ['Inter', 'Semi Bold'], ['Inter', 'Bold'], ['Archivo', 'Black']];
  await Promise.all(fonts.map(([family, style]) => figma.loadFontAsync({ family, style })));
  const C = { ink: hex('0B1220'), ink2: hex('1A2233'), t: hex('1F2937'), m: hex('6B7280'), l: hex('D1D5DB'), bg: hex('F4F6F9'), w: hex('FFFFFF'), ph: hex('DCE0E6'), lm: hex('9CA3AF') };
  const S = c => [{ type: 'SOLID', color: c }];
  function T(s, o = {}) { const t = figma.createText(); t.fontName = { family: o.f || 'Inter', style: o.w || 'Regular' }; t.characters = String(s); t.fontSize = o.s || 14; t.fills = S(o.c || C.t); if (o.ls != null) t.letterSpacing = { unit: 'PERCENT', value: o.ls }; if (o.width) { t.resize(o.width, t.height); t.textAutoResize = 'HEIGHT'; } return t; }
  function pad(f, p) { if (p == null) return; const a = typeof p === 'number' ? [p, p, p, p] : p.length === 2 ? [p[0], p[1], p[0], p[1]] : p; f.paddingTop = a[0]; f.paddingRight = a[1]; f.paddingBottom = a[2]; f.paddingLeft = a[3]; }
  function sty(f, o) { f.fills = o.fill ? S(o.fill) : []; f.itemSpacing = o.gap || 0; pad(f, o.p); if (o.r) f.cornerRadius = o.r; if (o.st) { f.strokes = S(o.st); f.strokeWeight = o.sw || 1; } if (o.name) f.name = o.name; if (o.ai) f.counterAxisAlignItems = o.ai; if (o.jc) f.primaryAxisAlignItems = o.jc; if (o.w != null || o.h != null) { f.resize(o.w != null ? o.w : f.width, o.h != null ? o.h : f.height); f.layoutSizingHorizontal = o.w != null ? 'FIXED' : 'HUG'; f.layoutSizingVertical = o.h != null ? 'FIXED' : 'HUG'; } if (o.wrap) { f.layoutWrap = 'WRAP'; f.counterAxisSpacing = o.gap || 0; } if (o.clip != null) f.clipsContent = o.clip; }
  function put(p, k) { if (!k) return; const arr = Array.isArray(k); const n = arr ? k[0] : k; p.appendChild(n); if (arr && k[1].includes('h')) n.layoutSizingHorizontal = 'FILL'; if (arr && k[1].includes('v')) n.layoutSizingVertical = 'FILL'; return n; }
  const FH = n => [n, 'h'], FV = n => [n, 'v'];
  function A(dir, o = {}, kids = []) { const f = figma.createFrame(); f.layoutMode = dir === 'V' ? 'VERTICAL' : 'HORIZONTAL'; f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO'; sty(f, o); for (const k of kids) put(f, k); return f; }
  const [cBP, cBO, cIN, cIMG, cBD, cSB, cTB] = await Promise.all(['4:6', '4:8', '4:12', '4:14', '4:16', '4:124', '4:131'].map(id => figma.getNodeByIdAsync(id)));
  const btn = (l, o) => { const i = (o ? cBO : cBP).createInstance(); i.setProperties({ [o ? 'Label#4:1' : 'Label#4:0']: l }); return i; };
  const inp = (l, p) => { const i = cIN.createInstance(); i.setProperties({ 'Label#4:2': l, 'Placeholder#4:3': p || ' ' }); return i; };
  const img = (l, w, h) => { const i = cIMG.createInstance(); i.setProperties({ 'Label#4:4': l }); i.resize(w, h); return i; };
  const badge = (l, dark) => { const i = cBD.createInstance(); i.setProperties({ 'Label#4:5': l }); if (dark) { i.fills = S(C.ink); i.findAll(n => n.type === 'TEXT').forEach(t => t.fills = S(C.w)); } return i; };
  const panel = (o, kids) => A('V', Object.assign({ fill: C.w, r: 8, st: C.l, p: 24, gap: 16 }, o), kids);
  const div = () => FH(A('H', { h: 1, fill: C.l }));
  const field = (l, h = 40) => A('H', { h, st: C.l, r: 4, p: [0, 12], ai: 'CENTER', fill: C.w }, [T(l, { c: C.lm })]);
  const select = (l, w = 180) => A('H', { w, h: 40, st: C.l, r: 4, p: [0, 12], ai: 'CENTER', jc: 'SPACE_BETWEEN', fill: C.w }, [T(l), T('▾', { c: C.m })]);
  const pager = () => A('H', { gap: 6 }, ['‹', '1', '2', '3', '…', '8', '›'].map((x, i) => A('H', { w: 32, h: 32, r: 4, st: i === 1 ? C.ink : C.l, fill: i === 1 ? C.ink : C.w, jc: 'CENTER', ai: 'CENTER' }, [T(x, { s: 12, w: 'Medium', c: i === 1 ? C.w : C.t })])));
  const pill = (l, sel) => A('H', { r: 999, p: [6, 14], fill: sel ? C.ink : C.w, st: sel ? C.ink : C.l }, [T(l, { s: 13, w: 'Medium', c: sel ? C.w : C.t })]);
  const head = (t, sub, acts = []) => FH(A('H', { jc: 'SPACE_BETWEEN', ai: 'CENTER' }, [A('V', { gap: 4 }, [T(t, { s: 26, w: 'Bold' }), sub ? T(sub, { s: 13, c: C.m }) : null]), A('H', { gap: 8 }, acts)]));
  function table(cols, rows) {
    const t = A('V', { fill: C.w, r: 8, st: C.l, clip: true });
    const mk = (cells, hd) => { const r = A('H', { p: [0, 16], h: hd ? 44 : 60, ai: 'CENTER', fill: hd ? C.bg : C.w }); cells.forEach((c, i) => { const w = cols[i][1]; const cell = A('H', Object.assign({ p: [0, 8], ai: 'CENTER', gap: 8 }, w ? { w } : {}), [typeof c === 'string' ? T(c, hd ? { s: 12, w: 'Bold', c: C.m, ls: 6 } : { s: 14 }) : c]); put(r, w ? cell : FH(cell)); }); return r; };
    put(t, FH(mk(cols.map(c => c[0]), 1))); rows.forEach(rw => { put(t, div()); put(t, FH(mk(rw))); }); return t;
  }
  const foot = s => FH(A('H', { jc: 'SPACE_BETWEEN', ai: 'CENTER' }, [T(s, { s: 13, c: C.m }), pager()]));
  const toolbar = kids => FH(A('H', { gap: 12, ai: 'CENTER' }, kids));
  function adminScreen(name, x, active, content) {
    const f = A('H', { w: 1440, fill: C.bg, name }); f.x = x; f.y = 0;
    const sb = cSB.createInstance(); put(f, FV(sb));
    const it = sb.findOne(n => n.name === 'nav/' + active); if (it) { it.fills = S(C.ink2); it.findAll(n => n.type === 'TEXT').forEach(t => t.fills = S(C.w)); }
    const main = A('V', {}, [FH(cTB.createInstance()), FH(A('V', { p: 32, gap: 24 }, content))]); put(f, FH(main)); return f;
  }
  const acts = () => T('⋯', { s: 18, w: 'Bold', c: C.m });
  const toggle = on => A('H', { w: 36, h: 20, r: 10, fill: on ? C.ink : C.ph, p: 2, jc: on ? 'MAX' : 'MIN' }, [A('H', { w: 16, h: 16, r: 8, fill: C.w })]);
  const two = (a, b) => FH(A('H', { gap: 16 }, [FH(a), FH(b)]));
  const logo = n => A('H', { gap: 10, ai: 'CENTER' }, [A('H', { w: 32, h: 32, r: 16, fill: C.ph }), T(n, { w: 'Medium' })]);
  const kit = (a, b) => A('H', { gap: 4 }, [A('H', { w: 20, h: 20, r: 10, fill: a, st: C.l }), A('H', { w: 20, h: 20, r: 10, fill: b, st: C.l })]);

  // Dữ liệu danh mục (đội bóng)
  const trows = [['Real Madrid', 'La Liga', 'CLB', kit(C.w, hex('5B2C83')), '24'], ['Manchester United', 'Premier League', 'CLB', kit(hex('C8102E'), C.w), '22'], ['Arsenal', 'Premier League', 'CLB', kit(hex('EF0107'), C.w), '18'], ['Việt Nam', 'Đội tuyển quốc gia', 'ĐỘI TUYỂN', kit(hex('DA251D'), hex('FFCD00')), '12']];
  const md = adminScreen('Admin – Dữ liệu danh mục (admin/master-data.html?entity=teams)', 14760, 'Dữ liệu danh mục', [head('Đội bóng', '46 đội · dùng cho lọc sản phẩm và áo minh họa', [btn('THÊM ĐỘI BÓNG')]),
    A('H', { gap: 8, wrap: true, w: 1100 }, ['Danh mục', 'Thương hiệu', 'Giải đấu', 'Đội bóng', 'Loại sản phẩm', 'Size', 'Màu', 'Chuyên mục tin'].map((x, i) => pill(x, i === 3))),
    toolbar([FH(field('Tìm đội bóng…')), select('Giải đấu: Tất cả', 200), select('Loại: Tất cả', 160)]),
    FH(table([['ĐỘI BÓNG', 0], ['GIẢI ĐẤU', 200], ['LOẠI', 120], ['MÀU ÁO', 110], ['SỐ SP', 90], ['', 80]], trows.map(r => [logo(r[0]), r[1], badge(r[2]), r[3], r[4], A('H', { gap: 12 }, [T('Sửa', { s: 13, w: 'Semi Bold' }), T('Xóa', { s: 13, w: 'Semi Bold', c: C.m })])]))), foot('Hiển thị 1–10 / 46')]);
  const dlg = A('V', { w: 1440, h: md.height, fill: hex('4B5563'), jc: 'CENTER', ai: 'CENTER', name: 'Admin – Dialog Thêm đội bóng (openFormDialog)' }); dlg.x = 16400; dlg.y = 0;
  put(dlg, panel({ w: 560, p: 32, gap: 18 }, [FH(A('H', { jc: 'SPACE_BETWEEN', ai: 'CENTER' }, [T('Thêm đội bóng', { s: 20, w: 'Bold' }), T('×', { s: 22, c: C.m })])),
    FH(inp('Tên đội *', 'VD: Real Madrid')), two(inp('Giải đấu *', 'Chọn giải ▾'), inp('Loại *', 'CLB ▾')), two(inp('Màu chính', '#FFFFFF'), inp('Màu phụ', '#5B2C83')), FH(inp('Kiểu áo', 'PLAIN / STRIPES / HOOPS… ▾')),
    A('H', { gap: 16, ai: 'CENTER' }, [img('LOGO', 72, 72), T('Tải logo (PNG/JPG, ≤ 2MB)', { s: 13, c: C.m })]), div(), FH(A('H', { gap: 8, jc: 'MAX' }, [btn('HỦY', 1), btn('LƯU')]))]));

  // Khuyến mãi
  const prm = [['Black Friday 2026', 'Tất cả sản phẩm', '−20%', '25/11 – 30/11/2026', 'SẮP DIỄN RA', 1], ['Retro Week', 'Danh mục: Retro', '−15%', '10/11 – 20/11/2026', 'ĐANG CHẠY', 1], ['Fan Real Madrid', 'Đội: Real Madrid', '−100.000₫', '01/11 – 30/11/2026', 'ĐANG CHẠY', 1], ['Mở bán mùa giải', 'Tất cả sản phẩm', '−10%', '01/08 – 31/08/2026', 'HẾT HẠN', 0]];
  adminScreen('Admin – Khuyến mãi (admin/promotions.html)', 18040, 'Khuyến mãi', [head('Khuyến mãi', 'Mỗi sản phẩm chỉ áp 1 khuyến mãi có lợi nhất', [btn('THÊM KHUYẾN MÃI')]),
    toolbar([FH(field('Tìm khuyến mãi…')), select('Phạm vi: Tất cả', 200), select('Trạng thái', 160)]),
    FH(table([['TÊN', 0], ['PHẠM VI', 200], ['MỨC GIẢM', 120], ['THỜI GIAN', 210], ['TRẠNG THÁI', 140], ['BẬT', 70], ['', 48]], prm.map(r => [T(r[0], { w: 'Medium' }), r[1], r[2], r[3], badge(r[4], r[4] === 'ĐANG CHẠY'), toggle(r[5]), acts()]))), foot('Hiển thị 1–4 / 4')]);

  // Voucher
  const vch = [['JERSEY10', '%', '10% · tối đa 100K', '500.000₫', '34 / 200', '31/12/2026', 'HOẠT ĐỘNG'], ['FREESHIP50', 'Cố định', '50.000₫', '300.000₫', '120 / 500', '31/12/2026', 'HOẠT ĐỘNG'], ['MATCHDAY15', '%', '15% · Retro', '0₫', '200 / 200', '30/11/2026', 'HẾT LƯỢT']];
  adminScreen('Admin – Voucher (admin/vouchers.html)', 19680, 'Voucher', [head('Voucher', '3 mã giảm giá', [btn('THÊM VOUCHER')]),
    toolbar([FH(field('Tìm mã voucher…')), select('Loại: Tất cả', 160), select('Trạng thái', 160)]),
    FH(table([['MÃ', 150], ['LOẠI', 100], ['GIÁ TRỊ', 0], ['ĐƠN TỐI THIỂU', 140], ['ĐÃ DÙNG', 110], ['HẾT HẠN', 120], ['TRẠNG THÁI', 130], ['', 48]], vch.map(r => [T(r[0], { w: 'Bold' }), r[1], r[2], r[3], r[4], r[5], badge(r[6], r[6] === 'HOẠT ĐỘNG'), acts()]))), foot('Hiển thị 1–3 / 3')]);

  // Tin tức
  const nrows = [['Ra mắt áo sân nhà mùa giải 2026/27', 'Sản phẩm mới', 'XUẤT BẢN', '18/11/2026'], ['Cách chọn size áo đấu chuẩn', 'Hướng dẫn', 'XUẤT BẢN', '12/11/2026'], ['Ưu đãi Black Friday', 'Khuyến mãi', 'NHÁP', '—'], ['Áo đấu World Cup 2022', 'Câu chuyện', 'LƯU TRỮ', '01/12/2022']];
  adminScreen('Admin – Tin tức (admin/news.html)', 21320, 'Tin tức', [head('Tin tức', '3 bài viết', [btn('VIẾT BÀI MỚI')]),
    toolbar([FH(field('Tìm tiêu đề…')), select('Chuyên mục', 180), select('Trạng thái', 160)]),
    FH(table([['BÀI VIẾT', 0], ['CHUYÊN MỤC', 160], ['TRẠNG THÁI', 140], ['NGÀY ĐĂNG', 130], ['', 48]], nrows.map(r => [A('H', { gap: 10, ai: 'CENTER' }, [img('', 64, 40), T(r[0], { w: 'Medium' })]), r[1], badge(r[2], r[2] === 'XUẤT BẢN'), r[3], acts()]))), foot('Hiển thị 1–4 / 4')]);

  // Cấu hình
  adminScreen('Admin – Cấu hình (admin/settings.html)', 22960, 'Cấu hình', [head('Cấu hình cửa hàng', 'Thông tin hiển thị và phí vận chuyển'),
    panel({ w: 760, p: 32, gap: 20 }, [T('Thông tin cửa hàng', { s: 16, w: 'Bold' }), two(inp('Tên cửa hàng', 'JERSEY'), inp('Email cửa hàng', 'support@jersey.vn')), two(inp('Số điện thoại', '1900 1234'), inp('Tiền tệ', 'VND ▾')), div(),
      T('Vận chuyển', { s: 16, w: 'Bold' }), two(inp('Phí vận chuyển (₫)', '30.000'), inp('Miễn phí từ (₫)', '500.000')), A('H', { gap: 12 }, [btn('LƯU CẤU HÌNH'), btn('HOÀN TÁC', 1)])])]);
  return 'đã vẽ 5 màn + dialog';
}

// ---------------- 4) Prototype: gắn liên kết On click → Navigate to ----------------
const TRANSITION = { type: 'DISSOLVE', easing: { type: 'EASE_OUT' }, duration: 0.2 };
const proto = { ok: 0, fail: [] };
const BUTTON_IDS = new Set(['4:6', '4:8']);
const CARD_ID = '4:24';

async function linkNode(node, destId, label) {
  if (!node || !destId) { proto.fail.push(label + ': không tìm thấy'); return; }
  try {
    await node.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: destId, navigation: 'NAVIGATE', transition: TRANSITION, preserveScrollPosition: false }] }]);
    proto.ok++;
  } catch (e) { proto.fail.push(label + ': ' + e.message); }
}
// Vùng bấm của một dòng chữ: nút (instance Button), mục menu admin (nav/…), icon tròn nhỏ, hoặc chính dòng chữ.
async function hotspot(text) {
  let n = text.parent;
  if (n && n.type === 'FRAME' && n.width <= 60 && n.height <= 60) return n;
  while (n && n.type !== 'PAGE') {
    if (n.type === 'INSTANCE') { const mc = await n.getMainComponentAsync(); if (mc && BUTTON_IDS.has(mc.id)) return n; }
    if (n.type === 'FRAME' && n.name.startsWith('nav/')) return n;
    n = n.parent;
  }
  return text;
}
async function link(frame, text, destId, all = false) {
  if (!frame) return;
  const hits = frame.findAll(n => n.type === 'TEXT' && n.characters === text);
  if (!hits.length) { proto.fail.push(`${frame.name} › "${text}": không có`); return; }
  for (const t of all ? hits : hits.slice(0, 1)) await linkNode(await hotspot(t), destId, `${frame.name} › ${text}`);
}
async function linkCards(frame, destId) {
  if (!frame) return;
  for (const i of frame.findAllWithCriteria({ types: ['INSTANCE'] })) {
    const mc = await i.getMainComponentAsync();
    if (mc && mc.id === CARD_ID) await linkNode(i, destId, `${frame.name} › thẻ sản phẩm`);
  }
}

// Gói Starter chỉ cho 3 trang → bố trí: 00 Components · 01 Wireframe (storefront + admin, không liên kết)
// · 02 Prototype (bản sao mọi màn, liên kết gắn trên bản sao). Chạy lại sẽ dựng lại trang 02.
const WIRE_PAGE = '01 Wireframe';
const PROTO_PAGE = '02 Prototype';
const clones = {}; // id màn gốc → bản sao trên trang prototype

async function clearReactions(page) {
  let n = 0;
  for (const node of page.findAll(x => 'reactions' in x && x.reactions.length > 0)) { await node.setReactionsAsync([]); n++; }
  try { page.flowStartingPoints = []; } catch (e) { /* bỏ qua */ }
  return n;
}

async function buildPrototypePage() {
  const store = await figma.getNodeByIdAsync('0:1'), admin = await figma.getNodeByIdAsync('4:3');
  await store.loadAsync(); await admin.loadAsync();
  const removed = (await clearReactions(store)) + (await clearReactions(admin));
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
  const frames = p => p.children.filter(c => c.type === 'FRAME');
  const minX = a => Math.min(...a.map(f => f.x)), minY = a => Math.min(...a.map(f => f.y)), maxY = a => Math.max(...a.map(f => f.y + f.height));
  const label = (page, text, x, y) => { const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Bold' }; t.characters = text; t.fontSize = 64; page.appendChild(t); t.x = x; t.y = y; t.name = 'label/' + text; };

  // 1) Lần đầu: chuyển màn admin wireframe từ trang 4:3 sang trang 0:1 (đặt bên dưới storefront)
  if (!frames(store).some(f => f.name.startsWith('Admin – '))) {
    const sf = frames(store), all = [...admin.children]; // chuyển toàn bộ nội dung trang admin, không chỉ frame
    if (all.length) {
      const x0 = minX(sf), top = maxY(sf) + 800;
      if (!store.children.some(c => c.name === 'label/STOREFRONT')) label(store, 'STOREFRONT', x0, minY(sf) - 200);
      label(store, 'ADMIN', x0, top - 200);
      const ax = minX(all), ay = minY(all);
      for (const f of all) { const nx = x0 + f.x - ax, ny = top + f.y - ay; store.appendChild(f); f.x = nx; f.y = ny; }
    }
  }
  // 2) Trang 4:3 thành trang prototype: xóa nội dung cũ (bản sao lần chạy trước) rồi sao chép lại
  for (const c of [...admin.children]) c.remove();
  store.name = WIRE_PAGE; admin.name = PROTO_PAGE;
  for (const n of store.children) {
    if (n.type === 'FRAME') { const c = n.clone(); admin.appendChild(c); c.x = n.x; c.y = n.y; clones[n.id] = c; }
    else if (n.type === 'TEXT' && n.name.startsWith('label/')) { const c = n.clone(); admin.appendChild(c); c.x = n.x; c.y = n.y; c.characters = n.characters + ' – PROTOTYPE'; }
  }
  return { page: admin, removed };
}

async function prototypeStorefront(page) {
  const SRC = { home: '5:3', products: '6:367', product: '6:611', cart: '6:759', checkout: '6:913', order: '6:1075', profile: '8:741', orders: '8:913', news: '8:1063', newsDetail: '8:1187', login: '7:805', register: '7:840', forgot: '7:849', notFound: '7:918' };
  const F = {}, ID = {};
  for (const [k, id] of Object.entries(SRC)) { F[k] = clones[id]; ID[k] = F[k] && F[k].id; if (!F[k]) proto.fail.push(`thiếu màn ${k} (${id})`); }
  const withHeader = ['home', 'products', 'product', 'cart', 'checkout', 'order', 'profile', 'orders', 'news', 'newsDetail', 'notFound'];
  for (const k of withHeader) {
    const f = F[k];
    if (!f) continue;
    await link(f, 'JERSEY', ID.home, true);
    await link(f, 'Cửa hàng', ID.products);
    await link(f, 'Bộ sưu tập', ID.products);
    await link(f, 'Hàng mới', ID.products);
    await link(f, 'Tin tức', ID.news, true);
    await link(f, 'TK', ID.login);
    await link(f, 'Giỏ', ID.cart);
  }
  // Trang chủ
  await link(F.home, 'MUA NGAY', ID.products, true);
  await link(F.home, 'XEM BỘ SƯU TẬP', ID.products);
  await link(F.home, 'Xem tất cả →', ID.products, true);
  await link(F.home, 'XEM CHI TIẾT', ID.product);
  await link(F.home, 'THÊM VÀO GIỎ', ID.cart, true);
  await linkCards(F.home, ID.product);
  // Danh sách → chi tiết → giỏ → thanh toán → đơn
  await linkCards(F.products, ID.product);
  await link(F.product, 'THÊM VÀO GIỎ', ID.cart);
  await linkCards(F.product, ID.product);
  await link(F.cart, 'THANH TOÁN', ID.checkout);
  await link(F.cart, '← Tiếp tục mua sắm', ID.products);
  await link(F.cart, 'MUA SẮM NGAY', ID.products);
  await link(F.checkout, 'ĐẶT HÀNG', ID.order);
  // Tài khoản
  for (const f of [F.profile, F.orders]) {
    await link(f, 'Hồ sơ cá nhân', ID.profile);
    await link(f, 'Đổi mật khẩu', ID.profile);
    await link(f, 'Đơn hàng', ID.orders);
    await link(f, 'Sổ địa chỉ', ID.orders);
    await link(f, 'Đăng xuất', ID.home);
  }
  await link(F.orders, 'Xem chi tiết →', ID.order, true);
  // Đăng nhập / đăng ký / quên mật khẩu
  await link(F.login, 'ĐĂNG NHẬP', ID.profile, true); // chữ tiêu đề cũng là "ĐĂNG NHẬP" nhưng chỉ nút có vùng bấm rõ
  await link(F.login, 'Quên mật khẩu?', ID.forgot);
  await link(F.login, 'Chưa có tài khoản? Đăng ký', ID.register);
  await link(F.login, '← Về trang chủ', ID.home);
  await link(F.register, 'ĐĂNG KÝ', ID.home);
  await link(F.register, 'Đã có tài khoản? Đăng nhập', ID.login);
  await link(F.register, '← Về trang chủ', ID.home);
  await link(F.forgot, 'ĐẶT LẠI MẬT KHẨU', ID.login);
  // Tin tức
  await link(F.news, 'Đọc tiếp →', ID.newsDetail);
  await link(F.newsDetail, 'Trang chủ / Tin tức / Hướng dẫn', ID.news);
  // 404
  await link(F.notFound, 'VỀ TRANG CHỦ', ID.home);
  await link(F.notFound, 'XEM CỬA HÀNG', ID.products);
  return [{ nodeId: ID.home, name: 'Khách mua hàng' }, { nodeId: ID.login, name: 'Đăng nhập & tài khoản' }];
}

async function prototypeAdmin(page) {
  const byName = prefix => page.children.find(c => c.type === 'FRAME' && c.name.startsWith(prefix));
  const nav = {
    'Dashboard': 'Admin – Dashboard', 'Đơn hàng': 'Admin – Đơn hàng', 'Đánh giá': 'Admin – Đánh giá', 'Khuyến mãi': 'Admin – Khuyến mãi',
    'Voucher': 'Admin – Voucher', 'Sản phẩm': 'Admin – Sản phẩm', 'Tồn kho': 'Admin – Tồn kho', 'Dữ liệu danh mục': 'Admin – Dữ liệu danh mục',
    'Tin tức': 'Admin – Tin tức', 'Tài khoản': 'Admin – Tài khoản', 'Vai trò & quyền': 'Admin – Vai trò', 'Cấu hình': 'Admin – Cấu hình',
  };
  const dest = {}; for (const [label, prefix] of Object.entries(nav)) dest[label] = byName(prefix) && byName(prefix).id;
  const screens = page.children.filter(c => c.type === 'FRAME' && c.name.startsWith('Admin – ') && !c.name.includes('Dialog'));
  for (const f of screens) for (const [label, id] of Object.entries(dest)) {
    const item = f.findOne(n => n.type === 'FRAME' && n.name === 'nav/' + label);
    if (item && id) await linkNode(item, id, `${f.name} › menu ${label}`);
  }
  const orders = byName('Admin – Đơn hàng'), detail = byName('Admin – Chi tiết đơn'), dash = byName('Admin – Dashboard');
  const products = byName('Admin – Sản phẩm'), edit = byName('Admin – Sửa sản phẩm');
  const md = byName('Admin – Dữ liệu danh mục'), dlg = byName('Admin – Dialog');
  if (orders && detail) for (const code of ['JS261118A7K2', 'JS261118B2LM', 'JS261117Q8ZX']) await link(orders, code, detail.id);
  if (dash && orders) { await link(dash, 'Xem tất cả →', orders.id); await link(dash, 'JS261118A7K2', detail && detail.id); }
  if (products && edit) { await link(products, 'THÊM SẢN PHẨM', edit.id); await link(products, 'Áo sân nhà Real Madrid 2026/27', edit.id); }
  if (edit && products) await link(edit, 'LƯU', products.id);
  if (md && dlg) { await link(md, 'THÊM ĐỘI BÓNG', dlg.id); await link(dlg, 'HỦY', md.id); await link(dlg, 'LƯU', md.id); await link(dlg, '×', md.id); }
  return dash ? [{ nodeId: dash.id, name: 'Quản trị' }] : [];
}

// ---------------- 5) Tô màu + ảnh thật cho trang Prototype (wireframe giữ xám) ----------------
// Màu theo Design System (CLAUDE.md mục 7). Ảnh lấy từ website đang chạy ở localhost:3000 (npm run dev).
const SITE = 'http://localhost:3000';
const COLOR = { ink: hex('0B1220'), ink2: hex('1A2233'), ink3: hex('2A3344'), accent: hex('FFB709'), surface2: hex('F4F6F9'), white: hex('FFFFFF') };
const UNGRAY = { [key(hex('6B7280'))]: COLOR.ink, [key(hex('4B5563'))]: COLOR.ink2, [key(hex('9CA3AF'))]: COLOR.ink3, [key(hex('DCE0E6'))]: COLOR.surface2 };
const IMAGE_ID = '4:14', BADGE_ID = '4:16', BTN_PRIMARY_ID = '4:6';
// [từ khóa trong nhãn badge, nền, chữ] — kiểm tra theo thứ tự
const BADGE_COLORS = [
  [['NEW'], 'FFB709', '0B1220'],
  [['Hết hàng', 'Đã hủy', 'Hủy', 'CANCELLED', 'Ngừng', 'Khóa', 'LOCKED', 'Ẩn', 'Thất bại', 'FAILED', 'INACTIVE'], 'FEE2E2', 'B91C1C'],
  [['Đã giao', 'DELIVERED', 'Hoàn thành', 'Đang bán', 'ACTIVE', 'Hoạt động', 'Hiển thị', 'Còn hàng', 'Đã thanh toán', 'PAID', 'Đang chạy', 'Đã xuất bản', 'PUBLISHED'], 'DCFCE7', '15803D'],
  [['Đang giao', 'SHIPPING', 'Sắp hết', 'Chưa thanh toán', 'UNPAID', 'Sắp diễn ra'], 'FEF3C7', 'B45309'],
  [['Đang xử lý', 'PROCESSING', 'Đang chuẩn bị'], 'EDE9FE', '6D28D9'],
  [['Đã xác nhận', 'CONFIRMED'], 'DBEAFE', '1D4ED8'],
  [['Chờ', 'PENDING', 'Nháp', 'DRAFT', 'Lưu trữ', 'ARCHIVED', 'Hết hạn'], 'F3F4F6', '374151'],
];

async function loadImages() {
  const get = async path => { const r = await fetch(SITE + path); if (!r.ok) throw new Error(path + ' → ' + r.status); return r.json(); };
  const cache = {};
  const imageOf = async url => {
    if (cache[url] !== undefined) return cache[url];
    try { const r = await fetch(SITE + url); cache[url] = r.ok ? figma.createImage(new Uint8Array(await r.arrayBuffer())).hash : null; }
    catch (e) { cache[url] = null; }
    return cache[url];
  };
  // API giới hạn limit ≤ 48 → lấy 2 trang
  const products = [...(await get('/api/products?limit=48&sort=best_selling')).data, ...(await get('/api/products?limit=48&page=2&sort=best_selling')).data].filter(p => p.image);
  const jerseys = products.filter(p => p.image.includes('/clothes/'));
  const teams = (await get('/api/teams')).data.filter(t => t.logoUrl);
  const pool = (list, field) => { let i = 0; return async () => { for (let k = 0; k < list.length; k++) { const h = await imageOf(list[i++ % list.length][field]); if (h) return h; } return null; }; };
  return { jersey: pool(jerseys.length ? jerseys : products, 'image'), product: pool(products, 'image'), logo: pool(teams, 'logoUrl') };
}

// Cách 2 (không cần website): mở hộp thoại cho người dùng chọn thư mục D:\Football_main\image
const PICKER_HTML = `<!doctype html><meta charset="utf-8"><style>
body{font:13px Inter,system-ui,sans-serif;margin:16px;color:#1F2937}h3{margin:0 0 8px;font-size:15px}
p{margin:6px 0;color:#6B7280}button,label.btn{display:inline-block;padding:9px 14px;border-radius:4px;border:0;font-weight:600;cursor:pointer;margin-top:10px}
label.btn{background:#FFB709;color:#0B1220}button{background:#E5E7EB}#st{margin-top:10px;font-weight:600}</style>
<h3>Chọn thư mục ảnh</h3>
<p>Không kết nối được website, hãy chọn thư mục <b>D:\\Football_main\\image</b> (thư mục chứa clothes, teams, shoes…).</p>
<label class="btn">Chọn thư mục image<input id="f" type="file" webkitdirectory multiple hidden></label>
<button id="skip">Bỏ qua ảnh</button><div id="st"></div>
<script>
const st=document.getElementById('st');
document.getElementById('skip').onclick=()=>parent.postMessage({pluginMessage:{type:'images',groups:null}},'*');
document.getElementById('f').onchange=async e=>{
  const files=[...e.target.files].filter(f=>/\\.(jpe?g|png)$/i.test(f.name));
  const dir=f=>(f.webkitRelativePath||'').toLowerCase().split('/').slice(-2,-1)[0]||'';
  const pick=(list,n)=>list.slice(0,n);
  const g={jersey:pick(files.filter(f=>dir(f)==='clothes'),60),product:pick(files.filter(f=>['shoes','gloves','accessories','clothes'].includes(dir(f))).sort(()=>Math.random()-.5),40),logo:pick(files.filter(f=>['teams','national'].includes(dir(f))),50)};
  const total=g.jersey.length+g.product.length+g.logo.length;
  if(!total){st.textContent='Không thấy ảnh. Hãy chọn đúng thư mục image.';return;}
  let done=0;const out={};
  for(const k in g){out[k]=[];for(const f of g[k]){out[k].push(new Uint8Array(await f.arrayBuffer()));st.textContent='Đang đọc ảnh '+(++done)+'/'+total+'…';}}
  parent.postMessage({pluginMessage:{type:'images',groups:out}},'*');
};
</script>`;

function pickImagesFromFolder() {
  return new Promise(resolve => {
    figma.showUI(PICKER_HTML, { width: 380, height: 230, title: 'JERSEY – ảnh cho Prototype' });
    figma.ui.onmessage = msg => {
      if (!msg || msg.type !== 'images') return;
      figma.ui.hide();
      if (!msg.groups) return resolve(null);
      const pool = arr => { const hashes = arr.map(b => { try { return figma.createImage(b).hash; } catch (e) { return null; } }).filter(Boolean); let i = 0; return async () => hashes.length ? hashes[i++ % hashes.length] : null; };
      resolve({ jersey: pool(msg.groups.jersey.length ? msg.groups.jersey : msg.groups.product), product: pool(msg.groups.product.length ? msg.groups.product : msg.groups.jersey), logo: pool(msg.groups.logo) });
    };
  });
}

const paint = (c, extra = {}) => Object.assign({ type: 'SOLID', color: c }, extra);
function setTextColor(node, c) { for (const t of node.findAll(n => n.type === 'TEXT')) t.fills = [paint(c)]; }

async function colorize(page) {
  const stat = { recolor: 0, buttons: 0, badges: 0, images: 0, imageNote: '' };
  for (const [family, style] of [['Inter', 'Regular'], ['Inter', 'Medium'], ['Inter', 'Semi Bold'], ['Inter', 'Bold'], ['Archivo', 'Black']]) {
    try { await figma.loadFontAsync({ family, style }); } catch (e) { /* font không có thì bỏ qua */ }
  }
  // 1) Khối xám → màu tối gốc; nền placeholder → surface-2 (không đụng chữ)
  for (const n of page.findAll(x => x.type !== 'TEXT' && 'fills' in x)) {
    const f = swap(n.fills, UNGRAY); if (f) { n.fills = f; stat.recolor++; }
  }
  const instances = page.findAllWithCriteria({ types: ['INSTANCE'] });
  const mainOf = new Map();
  for (const i of instances) { const mc = await i.getMainComponentAsync(); mainOf.set(i, mc ? mc.id : null); }
  // 2) Nút chính: nền vàng, chữ mực
  for (const [i, id] of mainOf) if (id === BTN_PRIMARY_ID) { i.fills = [paint(COLOR.accent)]; setTextColor(i, COLOR.ink); stat.buttons++; }
  // 3) Badge theo trạng thái
  // Badge = instance component Badge, hoặc khung "viên thuốc" (bo tròn hết, thấp, chỉ chứa 1 dòng chữ)
  const pills = page.findAll(n => n.type === 'FRAME' && typeof n.cornerRadius === 'number' && n.cornerRadius >= 99 && n.height <= 32
    && n.findAll(x => x.type === 'TEXT').length === 1 && !n.findOne(x => x.type === 'INSTANCE'));
  const badgeNodes = [...[...mainOf].filter(([, id]) => id === BADGE_ID).map(([i]) => i), ...pills];
  for (const i of badgeNodes) {
    const t = i.findOne(n => n.type === 'TEXT'); if (!t) continue;
    const row = BADGE_COLORS.find(([keys]) => keys.some(k => t.characters.includes(k)));
    if (row) { i.fills = [paint(hex(row[1]))]; t.fills = [paint(hex(row[2]))]; stat.badges++; }
  }
  // 4) Ảnh thật
  let img;
  // Footer / top bar header / sidebar admin: luôn nền tối, chữ sáng
  const lum = t => { const f = Array.isArray(t.fills) && t.fills[0]; return f && f.type === 'SOLID' ? 0.299 * f.color.r + 0.587 * f.color.g + 0.114 * f.color.b : 1; };
  const lightText = root => { for (const t of root.findAll(n => n.type === 'TEXT')) {
    const display = typeof t.fontName === 'object' && t.fontName.family === 'Archivo';
    if (display) t.fills = [paint(COLOR.white)]; else if (lum(t) < 0.6) t.fills = [paint(hex('9CA3AF'))];
  } };
  for (const [i, id] of mainOf) {
    if (id === '4:80' || id === '4:124') { i.fills = [paint(COLOR.ink)]; lightText(i); stat.recolor++; }
    if (id === '4:47' && i.children[0]) { i.children[0].fills = [paint(COLOR.ink)]; setTextColor(i.children[0], COLOR.white); stat.recolor++; }
  }
  try { img = await loadImages(); }
  catch (e) {
    console.log('Không tải được ảnh từ website: ' + e.message + ' → mở hộp thoại chọn thư mục');
    img = typeof figma.showUI === 'function' ? await pickImagesFromFolder() : null;
    if (!img) { stat.imageNote = 'bỏ qua ảnh'; return stat; }
  }
  // Ô "Shop by Category" trên trang chủ: khung tối cỡ vừa → ảnh áo + lớp phủ tối để chữ trắng dễ đọc
  const home = clones['5:3'];
  if (home) for (const tile of home.findAll(n => n.type === 'FRAME' && n.width >= 150 && n.width <= 400 && n.height >= 200 && Array.isArray(n.fills) && n.fills[0] && n.fills[0].type === 'SOLID' && key(n.fills[0].color) === key(COLOR.ink))) {
    const h = await img.jersey(); if (!h) continue;
    tile.fills = [paint(COLOR.surface2), { type: 'IMAGE', imageHash: h, scaleMode: 'FIT', blendMode: 'MULTIPLY' },
      { type: 'GRADIENT_LINEAR', gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0.45, color: Object.assign({ a: 0 }, COLOR.ink) }, { position: 1, color: Object.assign({ a: 0.9 }, COLOR.ink) }] }];
    setTextColor(tile, COLOR.white);
    stat.images++;
  }
  for (const [i, id] of mainOf) if (id === IMAGE_ID) {
    const t = i.findOne(n => n.type === 'TEXT'); const label = t ? t.characters.toUpperCase() : '';
    const isLogo = label.includes('LOGO');
    const hash = isLogo ? await img.logo() : (label.includes('ÁO') || label.includes('SẢN PHẨM') || label.includes('PREVIEW')) ? await img.jersey() : await img.product();
    if (!hash) continue;
    i.fills = [paint(isLogo ? COLOR.white : COLOR.surface2), { type: 'IMAGE', imageHash: hash, scaleMode: 'FIT', blendMode: isLogo ? 'NORMAL' : 'MULTIPLY' }];
    for (const c of i.children) c.visible = false; // ẩn chữ "ẢNH …" của placeholder
    stat.images++;
  }
  return stat;
}

async function prototype() {
  const { page, removed } = await buildPrototypePage();
  await figma.setCurrentPageAsync(page);
  const flows = [...(await prototypeStorefront(page)), ...(await prototypeAdmin(page))];
  try { page.flowStartingPoints = flows; } catch (e) { proto.fail.push('flow: ' + e.message); }
  const color = await colorize(page);
  return { removed, color };
}

(async () => {
  try {
    const a = await grayComponents();
    const b = await grayStorefront();
    const c = await adminBatch3();
    const { removed, color: k } = await prototype();
    if (proto.fail.length) console.log('Liên kết lỗi:\n' + proto.fail.join('\n'));
    figma.closePlugin(`Xong: admin ${c} · "${PROTO_PAGE}": ${proto.ok} liên kết, ${k.images} ảnh, ${k.buttons} nút vàng, ${k.badges} badge, ${k.recolor} khối màu`
      + (k.imageNote ? ` · ${k.imageNote}` : '') + (proto.fail.length ? ` · ${proto.fail.length} lỗi liên kết (xem Console)` : ''));
  } catch (e) {
    figma.closePlugin('Lỗi: ' + (e && e.message ? e.message : e));
  }
})();
