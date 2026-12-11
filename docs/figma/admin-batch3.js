// Figma use_figma script — batch 3 của wireframe admin (chưa chạy vì hết quota Figma MCP).
// File: https://www.figma.com/design/8WFIOjhQBTsIayZN82syjH/Jeyser  (page "02 Admin" = 4:3)
// Tạo: Dữ liệu danh mục (teams) + Dialog thêm đội bóng, Khuyến mãi, Voucher, Tin tức, Cấu hình.
// Component IDs trong trang "00 Components": Button/Primary 4:6, Button/Outline 4:8, Input 4:12,
// Image 4:14, Badge 4:16, AdminSidebar 4:124, AdminTopbar 4:131.
const fonts=[['Inter','Regular'],['Inter','Medium'],['Inter','Semi Bold'],['Inter','Bold'],['Archivo','Black']];
await Promise.all(fonts.map(([family,style])=>figma.loadFontAsync({family,style})));
const hex=h=>({r:parseInt(h.slice(0,2),16)/255,g:parseInt(h.slice(2,4),16)/255,b:parseInt(h.slice(4,6),16)/255});
const C={ink:hex('0B1220'),ink2:hex('1A2233'),t:hex('1F2937'),m:hex('6B7280'),l:hex('D1D5DB'),bg:hex('F4F6F9'),w:hex('FFFFFF'),ph:hex('DCE0E6'),phd:hex('2A3344'),lm:hex('9CA3AF')};
const S=c=>[{type:'SOLID',color:c}];
function T(s,o={}){const t=figma.createText();t.fontName={family:o.f||'Inter',style:o.w||'Regular'};t.characters=String(s);t.fontSize=o.s||14;t.fills=S(o.c||C.t);if(o.ls!=null)t.letterSpacing={unit:'PERCENT',value:o.ls};if(o.lh)t.lineHeight={unit:'PERCENT',value:o.lh};if(o.al)t.textAlignHorizontal=o.al;if(o.width){t.resize(o.width,t.height);t.textAutoResize='HEIGHT';}if(o.name)t.name=o.name;return t;}
function pad(f,p){if(p==null)return;const a=typeof p==='number'?[p,p,p,p]:p.length===2?[p[0],p[1],p[0],p[1]]:p;f.paddingTop=a[0];f.paddingRight=a[1];f.paddingBottom=a[2];f.paddingLeft=a[3];}
function sty(f,o){f.fills=o.fill?S(o.fill):[];f.itemSpacing=o.gap||0;pad(f,o.p);if(o.r)f.cornerRadius=o.r;if(o.st){f.strokes=S(o.st);f.strokeWeight=o.sw||1;}if(o.name)f.name=o.name;if(o.ai)f.counterAxisAlignItems=o.ai;if(o.jc)f.primaryAxisAlignItems=o.jc;if(o.w!=null||o.h!=null){f.resize(o.w??f.width,o.h??f.height);f.layoutSizingHorizontal=o.w!=null?'FIXED':'HUG';f.layoutSizingVertical=o.h!=null?'FIXED':'HUG';}if(o.wrap){f.layoutWrap='WRAP';f.counterAxisSpacing=o.cgap??o.gap??0;}if(o.clip!=null)f.clipsContent=o.clip;if(o.op)f.opacity=o.op;}
function put(p,k){if(!k)return;const arr=Array.isArray(k);const n=arr?k[0]:k;p.appendChild(n);if(arr&&k[1].includes('h'))n.layoutSizingHorizontal='FILL';if(arr&&k[1].includes('v'))n.layoutSizingVertical='FILL';return n;}
const FH=n=>[n,'h'],FV=n=>[n,'v'];
function A(dir,o={},kids=[]){const f=figma.createAutoLayout(dir==='V'?'VERTICAL':'HORIZONTAL');sty(f,o);for(const k of kids)put(f,k);return f;}
const [cBP,cBO,cIN,cIMG,cBD,cSB,cTB]=await Promise.all(['4:6','4:8','4:12','4:14','4:16','4:124','4:131'].map(id=>figma.getNodeByIdAsync(id)));
const btn=(l,o)=>{const i=(o?cBO:cBP).createInstance();i.setProperties({[o?'Label#4:1':'Label#4:0']:l});return i;};
const inp=(l,p)=>{const i=cIN.createInstance();i.setProperties({'Label#4:2':l,'Placeholder#4:3':p||' '});return i;};
const img=(l,w,h)=>{const i=cIMG.createInstance();i.setProperties({'Label#4:4':l});i.resize(w,h);return i;};
const badge=(l,dark)=>{const i=cBD.createInstance();i.setProperties({'Label#4:5':l});if(dark){i.fills=S(C.ink);i.findAll(n=>n.type==='TEXT').forEach(t=>t.fills=S(C.w));}return i;};
const panel=(o,kids)=>A('V',{fill:C.w,r:8,st:C.l,p:24,gap:16,...o},kids);
const div=()=>FH(A('H',{h:1,fill:C.l}));
const field=(l,h=40)=>A('H',{h,st:C.l,r:4,p:[0,12],ai:'CENTER',fill:C.w},[T(l,{c:C.lm})]);
const select=(l,w=180)=>A('H',{w,h:40,st:C.l,r:4,p:[0,12],ai:'CENTER',jc:'SPACE_BETWEEN',fill:C.w},[T(l),T('▾',{c:C.m})]);
const pager=()=>A('H',{gap:6},['‹','1','2','3','…','8','›'].map((x,i)=>A('H',{w:32,h:32,r:4,st:i===1?C.ink:C.l,fill:i===1?C.ink:C.w,jc:'CENTER',ai:'CENTER'},[T(x,{s:12,w:'Medium',c:i===1?C.w:C.t})])));
const pill=(l,sel)=>A('H',{r:999,p:[6,14],fill:sel?C.ink:C.w,st:sel?C.ink:C.l},[T(l,{s:13,w:'Medium',c:sel?C.w:C.t})]);
const head=(t,sub,acts=[])=>FH(A('H',{jc:'SPACE_BETWEEN',ai:'CENTER'},[A('V',{gap:4},[T(t,{s:26,w:'Bold'}),sub?T(sub,{s:13,c:C.m}):null]),A('H',{gap:8},acts)]));
function table(cols,rows){const t=A('V',{fill:C.w,r:8,st:C.l,clip:true});
 const mk=(cells,hd)=>{const r=A('H',{p:[0,16],h:hd?44:60,ai:'CENTER',fill:hd?C.bg:C.w});cells.forEach((c,i)=>{const w=cols[i][1];const cell=A('H',{p:[0,8],ai:'CENTER',gap:8,...(w?{w}:{})},[typeof c==='string'?T(c,hd?{s:12,w:'Bold',c:C.m,ls:6}:{s:14}):c]);put(r,w?cell:FH(cell));});return r;};
 put(t,FH(mk(cols.map(c=>c[0]),1)));rows.forEach(rw=>{put(t,div());put(t,FH(mk(rw)));});return t;}
const foot=(s)=>FH(A('H',{jc:'SPACE_BETWEEN',ai:'CENTER'},[T(s,{s:13,c:C.m}),pager()]));
const toolbar=kids=>FH(A('H',{gap:12,ai:'CENTER'},kids));
function adminScreen(name,x,active,content){const f=A('H',{w:1440,fill:C.bg,name});f.x=x;f.y=0;const sb=cSB.createInstance();put(f,FV(sb));
 const it=sb.findOne(n=>n.name==='nav/'+active);if(it){it.fills=S(C.ink2);it.findAll(n=>n.type==='TEXT').forEach(t=>t.fills=S(C.w));}
 const main=A('V',{},[FH(cTB.createInstance()),FH(A('V',{p:32,gap:24},content))]);put(f,FH(main));return f;}
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('4:3'));
const acts=()=>T('⋯',{s:18,w:'Bold',c:C.m});
const toggle=on=>A('H',{w:36,h:20,r:10,fill:on?C.ink:C.ph,p:2,jc:on?'MAX':'MIN'},[A('H',{w:16,h:16,r:8,fill:C.w})]);
const two=(a,b)=>FH(A('H',{gap:16},[FH(a),FH(b)]));
const logo=n=>A('H',{gap:10,ai:'CENTER'},[A('H',{w:32,h:32,r:16,fill:C.ph}),T(n,{w:'Medium'})]);
const kit=(a,b)=>A('H',{gap:4},[A('H',{w:20,h:20,r:10,fill:a,st:C.l}),A('H',{w:20,h:20,r:10,fill:b,st:C.l})]);

// Master data
const trows=[['Real Madrid','La Liga','CLB',kit(C.w,hex('5B2C83')),'24'],['Manchester United','Premier League','CLB',kit(hex('C8102E'),C.w),'22'],['Arsenal','Premier League','CLB',kit(hex('EF0107'),C.w),'18'],['Việt Nam','Đội tuyển quốc gia','ĐỘI TUYỂN',kit(hex('DA251D'),hex('FFCD00')),'12']];
const md=adminScreen('Admin – Dữ liệu danh mục (admin/master-data.html?entity=teams)',14760,'Dữ liệu danh mục',[head('Đội bóng','46 đội · dùng cho lọc sản phẩm và áo minh họa',[btn('THÊM ĐỘI BÓNG')]),
 A('H',{gap:8,wrap:true,w:1100},['Danh mục','Thương hiệu','Giải đấu','Đội bóng','Loại sản phẩm','Size','Màu','Chuyên mục tin'].map((x,i)=>pill(x,i===3))),
 toolbar([FH(field('Tìm đội bóng…')),select('Giải đấu: Tất cả',200),select('Loại: Tất cả',160)]),
 FH(table([['ĐỘI BÓNG',0],['GIẢI ĐẤU',200],['LOẠI',120],['MÀU ÁO',110],['SỐ SP',90],['',80]],trows.map(r=>[logo(r[0]),r[1],badge(r[2]),r[3],r[4],A('H',{gap:12},[T('Sửa',{s:13,w:'Semi Bold'}),T('Xóa',{s:13,w:'Semi Bold',c:C.m})])]))),foot('Hiển thị 1–10 / 46')]);
const dlg=A('V',{w:1440,h:md.height,fill:hex('4B5563'),jc:'CENTER',ai:'CENTER',name:'Admin – Dialog Thêm đội bóng (openFormDialog)'});dlg.x=16400;dlg.y=0;
put(dlg,panel({w:560,p:32,gap:18},[FH(A('H',{jc:'SPACE_BETWEEN',ai:'CENTER'},[T('Thêm đội bóng',{s:20,w:'Bold'}),T('×',{s:22,c:C.m})])),
 FH(inp('Tên đội *','VD: Real Madrid')),two(inp('Giải đấu *','Chọn giải ▾'),inp('Loại *','CLB ▾')),two(inp('Màu chính','#FFFFFF'),inp('Màu phụ','#5B2C83')),FH(inp('Kiểu áo','PLAIN / STRIPES / HOOPS… ▾')),
 A('H',{gap:16,ai:'CENTER'},[img('LOGO',72,72),T('Tải logo (PNG/JPG, ≤ 2MB)',{s:13,c:C.m})]),div(),FH(A('H',{gap:8,jc:'MAX'},[btn('HỦY',1),btn('LƯU')]))]));

// Promotions
const prm=[['Black Friday 2026','Tất cả sản phẩm','−20%','25/11 – 30/11/2026','SẮP DIỄN RA',1],['Retro Week','Danh mục: Retro','−15%','10/11 – 20/11/2026','ĐANG CHẠY',1],['Fan Real Madrid','Đội: Real Madrid','−100.000₫','01/11 – 30/11/2026','ĐANG CHẠY',1],['Mở bán mùa giải','Tất cả sản phẩm','−10%','01/08 – 31/08/2026','HẾT HẠN',0]];
const pm=adminScreen('Admin – Khuyến mãi (admin/promotions.html)',18040,'Khuyến mãi',[head('Khuyến mãi','Mỗi sản phẩm chỉ áp 1 khuyến mãi có lợi nhất',[btn('THÊM KHUYẾN MÃI')]),
 toolbar([FH(field('Tìm khuyến mãi…')),select('Phạm vi: Tất cả',200),select('Trạng thái',160)]),
 FH(table([['TÊN',0],['PHẠM VI',200],['MỨC GIẢM',120],['THỜI GIAN',210],['TRẠNG THÁI',140],['BẬT',70],['',48]],prm.map(r=>[T(r[0],{w:'Medium'}),r[1],r[2],r[3],badge(r[4],r[4]==='ĐANG CHẠY'),toggle(r[5]),acts()]))),foot('Hiển thị 1–4 / 4')]);

// Vouchers
const vch=[['JERSEY10','%','10% · tối đa 100K','500.000₫','34 / 200','31/12/2026','HOẠT ĐỘNG'],['FREESHIP50','Cố định','50.000₫','300.000₫','120 / 500','31/12/2026','HOẠT ĐỘNG'],['MATCHDAY15','%','15% · Retro','0₫','200 / 200','30/11/2026','HẾT LƯỢT']];
const vc=adminScreen('Admin – Voucher (admin/vouchers.html)',19680,'Voucher',[head('Voucher','3 mã giảm giá',[btn('THÊM VOUCHER')]),
 toolbar([FH(field('Tìm mã voucher…')),select('Loại: Tất cả',160),select('Trạng thái',160)]),
 FH(table([['MÃ',150],['LOẠI',100],['GIÁ TRỊ',0],['ĐƠN TỐI THIỂU',140],['ĐÃ DÙNG',110],['HẾT HẠN',120],['TRẠNG THÁI',130],['',48]],vch.map(r=>[T(r[0],{w:'Bold'}),r[1],r[2],r[3],r[4],r[5],badge(r[6],r[6]==='HOẠT ĐỘNG'),acts()]))),foot('Hiển thị 1–3 / 3')]);

// News admin
const nrows=[['Ra mắt áo sân nhà mùa giải 2026/27','Sản phẩm mới','XUẤT BẢN','18/11/2026'],['Cách chọn size áo đấu chuẩn','Hướng dẫn','XUẤT BẢN','12/11/2026'],['Ưu đãi Black Friday','Khuyến mãi','NHÁP','—'],['Áo đấu World Cup 2022','Câu chuyện','LƯU TRỮ','01/12/2022']];
const nw=adminScreen('Admin – Tin tức (admin/news.html)',21320,'Tin tức',[head('Tin tức','3 bài viết',[btn('VIẾT BÀI MỚI')]),
 toolbar([FH(field('Tìm tiêu đề…')),select('Chuyên mục',180),select('Trạng thái',160)]),
 FH(table([['BÀI VIẾT',0],['CHUYÊN MỤC',160],['TRẠNG THÁI',140],['NGÀY ĐĂNG',130],['',48]],nrows.map(r=>[A('H',{gap:10,ai:'CENTER'},[img('',64,40),T(r[0],{w:'Medium'})]),r[1],badge(r[2],r[2]==='XUẤT BẢN'),r[3],acts()]))),foot('Hiển thị 1–4 / 4')]);

// Settings
const stt=adminScreen('Admin – Cấu hình (admin/settings.html)',22960,'Cấu hình',[head('Cấu hình cửa hàng','Thông tin hiển thị và phí vận chuyển'),
 panel({w:760,p:32,gap:20},[T('Thông tin cửa hàng',{s:16,w:'Bold'}),two(inp('Tên cửa hàng','JERSEY'),inp('Email cửa hàng','support@jersey.vn')),two(inp('Số điện thoại','1900 1234'),inp('Tiền tệ','VND ▾')),div(),
  T('Vận chuyển',{s:16,w:'Bold'}),two(inp('Phí vận chuyển (₫)','30.000'),inp('Miễn phí từ (₫)','500.000')),A('H',{gap:12},[btn('LƯU CẤU HÌNH'),btn('HOÀN TÁC',1)])])]);
return {ids:[md.id,dlg.id,pm.id,vc.id,nw.id,stt.id]};
