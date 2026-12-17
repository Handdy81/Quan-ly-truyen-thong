import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const storeCode=html.split('/* ---------- state & store ---------- */')[1].split('/* ---------- lookups & derived ---------- */')[0];
function setup(fetchImpl=async()=>({ok:true,json:async()=>({draft:'Bản nháp'})})){
  const storage=new Map();
  const context=vm.createContext({console,crypto:globalThis.crypto,AbortSignal,Date,Math,JSON,Map,Promise,Error,String,Array,Object,
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    fetch:fetchImpl,document:{activeElement:null},
    requestAnimationFrame:()=>0,clearTimeout:()=>{},setTimeout:()=>{},COLLS:['posts','projects','designs'],NAMES:{posts:'bài',designs:'thiết kế'},PREFIX:{posts:['B',3]},
    SEED:{posts:[],projects:[],designs:[],settings:{}},h:x=>x,celebrate:null,render:()=>{},
    $:()=>({style:{},classList:{toggle(){},add(){},remove(){}}}),IMG:{},edit:null
  });
  vm.runInContext(storeCode+"\nmode='local'; notifyAll(S); const by=(c,id)=>S[c].find(p=>p.id===id);",context);
  return {run:code=>vm.runInContext(code,context),storage};
}
const item="{id:'B001',title:'Chủ đề',brief:'Nội dung',ideaStatus:'Đã duyệt',wStatus:'Chưa viết'}";
test('tự tạo sau khi duyệt đơn; bản nháp không tự duyệt',async()=>{
  let count=0; const t=setup(async()=>{count++;return {ok:true,json:async()=>({draft:'Bản nháp'})}});
  await t.run("put('posts',"+item+")"); await t.run('aiTail');
  assert.equal(count,1);assert.equal(t.run("by('posts','B001').wDraft"),'Bản nháp');
  assert.equal(t.run("by('posts','B001').wStatus"),'Chờ duyệt');
  assert.equal(JSON.parse(t.storage.get('affina-truyenthong-v1')).posts[0].wDraft,'Bản nháp');
});
test('duyệt hàng loạt; không tự gọi lại khi đã duyệt hoặc có link',async()=>{
  let count=0;const t=setup(async()=>{count++;return {ok:true,json:async()=>({draft:'Bản nháp'})}});
  await t.run("putMany([['posts',"+item+"],['posts',{..."+item+",id:'B002',wLink:'existing'}]])");await t.run('aiTail');
  await t.run("put('posts',{...by('posts','B001'),title:'đổi tên'})");await t.run('aiTail');
  assert.equal(count,1);
});
test('không ghi đè nội dung chỉnh sửa khi đang gọi API',async()=>{
  let resolve;const t=setup(()=>new Promise(r=>{resolve=r}));
  await t.run("put('posts',"+item+")");
  await t.run("put('posts',{...by('posts','B001'),wDraft:'Bản người viết'})");
  resolve({ok:true,json:async()=>({draft:'Bản AI'})});await t.run('aiTail');
  assert.equal(t.run("by('posts','B001').wDraft"),'Bản người viết');
});
test('API lỗi giữ duyệt ý tưởng; có thể thử lại',async()=>{
  let count=0;const t=setup(async()=>++count===1?{ok:false,json:async()=>({error:'Lỗi thử'})}:{ok:true,json:async()=>({draft:'Bản mới'})});
  await t.run("put('posts',"+item+")");await t.run('aiTail');
  assert.equal(t.run("by('posts','B001').ideaStatus"),'Đã duyệt');
  assert.equal(t.run("by('posts','B001').wStatus"),'Chưa viết');
  assert.equal(t.run("aiErrors.get('B001')"),'Lỗi thử');
  await t.run("queueAI('B001'); aiTail");assert.equal(t.run("by('posts','B001').wDraft"),'Bản mới');
});

test('chuông báo duyệt ý tưởng, AI hoàn thành và duyệt bài cuối; không tạo thông báo lặp',async()=>{
  const t=setup();
  await t.run("put('posts',"+item+")");await t.run('aiTail');
  assert.equal(t.run("noticeLoad().events.map(n=>n.type).join(',')"),'ai,idea');
  assert.equal(t.run("noticeLoad().events.filter(n=>n.type==='ai').length"),1);
  await t.run("put('posts',{...by('posts','B001'),wStatus:'Đã duyệt'})");
  await t.run("put('posts',{...by('posts','B001'),wNote:'đã xác minh'})");
  assert.equal(t.run("noticeLoad().events.map(n=>n.type).join(',')"),'approved,ai,idea');
});
test('thiết kế chờ duyệt rồi hoàn tất; đọc từng mục và đọc tất cả độc lập theo profile',async()=>{
  const t=setup();
  await t.run("put('designs',{id:'TK001',item:'Banner',status:'Đang thiết kế'})");
  await t.run("put('designs',{id:'TK001',item:'Banner',status:'Chờ duyệt'})");
  await t.run("put('designs',{id:'TK001',item:'Banner',status:'Hoàn tất'})");
  assert.equal(t.run("noticeLoad().events.map(n=>n.type).join(',')"),'approved,design');
  t.run("noticeMark(noticeLoad().events[0].id,'Long')");
  assert.equal(t.run("noticeLoad().events.filter(n=>noticeUnread(n,'Long')).length"),1);
  assert.equal(t.run("noticeLoad().events.filter(n=>noticeUnread(n,'Vân')).length"),2);
  t.run("noticeMark(null,'Long');noticeMode='';noticeLoad()");
  assert.equal(t.run("noticeLoad().events.filter(n=>noticeUnread(n,'Long')).length"),0);
});
test('lần đầu chỉ đưa mục đang chờ duyệt vào chuông; không báo bài cũ đã duyệt',()=>{
  const t=setup();
  t.run("noticeMode='';localStorage.setItem(NOTICE_KEY+'local','null');noticeSync('posts',[{id:'B1',ideaStatus:'Đã duyệt',wStatus:'Đã duyệt'},{id:'B2',ideaStatus:'Đã duyệt',wStatus:'Chờ duyệt'}])");
  assert.equal(t.run("noticeLoad().events.map(n=>n.record).join(',')"),'B2');
  t.run("noticeSync('posts',[{id:'B1',ideaStatus:'Đã duyệt',wStatus:'Đã duyệt'},{id:'B2',ideaStatus:'Đã duyệt',wStatus:'Chờ duyệt'}])");
  assert.equal(t.run("noticeLoad().events.length"),1);
});
test('AI lỗi không tạo thông báo viết xong',async()=>{
  const t=setup(async()=>({ok:false,json:async()=>({error:'Backend chưa hoạt động'})}));
  await t.run("put('posts',"+item+")");await t.run('aiTail');
  assert.equal(t.run("noticeLoad().events.map(n=>n.type).join(',')"),'idea');
});
test('snapshot một record đã lưu không làm mất trạng thái các record khác',()=>{
  const t=setup();
  t.run("noticeSync('designs',[{id:'TK1',status:'Chờ duyệt'},{id:'TK2',status:'Chờ duyệt'}]);noticeSync('designs',[{id:'TK1',status:'Hoàn tất'}],false);noticeSync('designs',[{id:'TK1',status:'Hoàn tất'},{id:'TK2',status:'Chờ duyệt'}])");
  assert.equal(t.run("noticeLoad().events.filter(n=>n.record==='TK2').length"),1);
});
