// Đổi mọi khối tối của wireframe sang tông xám (chưa chạy vì hết quota Figma MCP).
// Đổi nền: #0B1220 → #6B7280, #1A2233 → #4B5563, #2A3344 → #9CA3AF.
// Chữ / viền xám nhạt #9CA3AF nằm trên các khối này → #E5E7EB / #D1D5DB để giữ tương phản.
// Không đụng tới nút, chip đang chọn, badge (các trạng thái "selected" vẫn giữ màu đen).
// Chạy 2 lệnh use_figma riêng (mỗi lệnh chỉ chuyển trang một lần).

// ===== PART 1 — trang "00 Components" (4:2): Footer, top bar của Header, AdminSidebar =====
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('4:2'));
const hex=h=>({r:parseInt(h.slice(0,2),16)/255,g:parseInt(h.slice(2,4),16)/255,b:parseInt(h.slice(4,6),16)/255});
const key=c=>[c.r,c.g,c.b].map(v=>Math.round(v*255)).join(',');
const fillMap={[key(hex('0B1220'))]:hex('6B7280'),[key(hex('1A2233'))]:hex('4B5563'),[key(hex('2A3344'))]:hex('9CA3AF')};
const textMap={[key(hex('9CA3AF'))]:hex('E5E7EB')};
const strokeMap={[key(hex('9CA3AF'))]:hex('D1D5DB')};
const [ft,hd,sb]=await Promise.all(['4:80','4:47','4:124'].map(id=>figma.getNodeByIdAsync(id)));
const roots=[ft,hd.children[0],sb];const changed=[];
const sw=(arr,m)=>{if(!Array.isArray(arr)||!arr.length||arr[0].type!=='SOLID')return null;const to=m[key(arr[0].color)];return to?[{...arr[0],color:to}]:null;};
for(const r of roots)for(const n of [r,...r.findAll(()=>true)]){
 if('fills' in n){const v=sw(n.fills,n.type==='TEXT'?textMap:fillMap);if(v){n.fills=v;changed.push(n.id);}}
 if('strokes' in n&&n.type!=='TEXT'){const v=sw(n.strokes,strokeMap);if(v){n.strokes=v;changed.push(n.id);}}
}
return {changed:changed.length};

// ===== PART 2 — trang "01 Storefront" (0:1): banner Matchday, 5 ô Shop by Category, panel trái Login/Register =====
/*
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('0:1'));
const hex=h=>({r:parseInt(h.slice(0,2),16)/255,g:parseInt(h.slice(2,4),16)/255,b:parseInt(h.slice(4,6),16)/255});
const key=c=>[c.r,c.g,c.b].map(v=>Math.round(v*255)).join(',');
const fillMap={[key(hex('0B1220'))]:hex('6B7280'),[key(hex('1A2233'))]:hex('4B5563'),[key(hex('2A3344'))]:hex('9CA3AF')};
const textMap={[key(hex('9CA3AF'))]:hex('E5E7EB'),[key(hex('6B7280'))]:hex('374151')};
const [home,login,reg]=await Promise.all(['5:3','7:805','7:840'].map(id=>figma.getNodeByIdAsync(id)));
const roots=[home.children[7].children[0],home.children[5],login.children[0],reg.children[0]];
const sw=(arr,m)=>{if(!Array.isArray(arr)||!arr.length||arr[0].type!=='SOLID')return null;const to=m[key(arr[0].color)];return to?[{...arr[0],color:to}]:null;};
const changed=[];
for(const r of roots)for(const n of [r,...r.findAll(()=>true)]){
 if(!('fills' in n))continue;
 const v=sw(n.fills,n.type==='TEXT'?textMap:fillMap);if(v){n.fills=v;changed.push(n.id);}
}
return {changed:changed.length};
*/
