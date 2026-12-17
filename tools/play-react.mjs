// 반응: 세라에게 선물하기를 되풀이해 결과 넷과 뜸, 여운을 보고, 말 걸기, 앉은 사람과 밥 먹기, 화면 위쪽의 사람을 본다. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, tap, key, wait, arg }) => {
  const at = arg[0] ?? '';
  const S = "__w.people.find(p=>p.id==='sera')";
  const find = (cond) => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const v=__v,w=__w;for(let y=c.top+70;y<c.bottom-40;y+=8)for(let x=c.left+12;x<c.right-12;x+=8){const h=v.hit(w,x,y);if(document.elementFromPoint(x,y)?.id==='view'&&(${cond}))return [x,y]}return null})()`);
  const menu = () => ev("document.querySelector('.menu')?.innerText||''");
  const open = async (name) => { for (let i = 0; i < 10; i++) { const t = await find("h.p&&h.p.id==='sera'"); if (t) { await tap(...t); await wait(250); if ((await menu()).startsWith('세라') && (await menu()).includes(name)) return console.log((await menu()).replace(/\n+/g, ' | ')); await key('Escape'); } await wait(400); } throw Error('못 찾음: ' + name); };
  const put = (who, place, x, z) => ev(`(()=>{const p=__w.people.find(p=>p.id==='${who}');p.steps=[{k:'stay',anim:'idle',dur:600}];p.on=null;p.seat=null;Object.assign(p,{place:'${place}',x:${x},z:${z},hidden:'',face:null,say:'',later:null});if(p.id==='me'){p.steps=[];__w.orders=[];__w.busy=false;__w.idle=0}for(const f of __w.furn)f.by=f.by.map(b=>b==='${who}'?null:b)})()`);
  const reset = (food) => ev(`(()=>{__w.gift={};__w.met={};__w.rel={};__w.gold=300;__w.arcs=[];__w.wished={};Object.assign(${S},{food:${food},sleep:80,social:80})})()`);
  const snap = async (name) => { await press('멈춤'); await shot(at + name); await press('보통'); }; // 찍는 동안 시간을 멈춘다(그래픽 카드가 없으면 한 장에 1초 넘게 걸린다)
  const popped = `${S}.face&&${S}.face.t>2.25`;
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev("__w.t=2*1440+600;__w.day=3;__w.greet=3;__w.foes=[];__w.wish={};for(const p of __w.people)if(p.id!=='me'&&p.id!=='sera'){p.steps=[];p.on=null;p.hidden='home'}setInterval(()=>{for(const p of __w.people)if(p.id!=='me'&&p.id!=='sera')p.hidden='home';__w.t=Math.min(__w.t,2*1440+16*60)},200)");
  // 선물하기를 결과 넷이 다 나올 때까지
  const TIER = { '😍': 'best', '😊': 'good', '😐': 'flat', '😒': 'bad' };
  const seen = new Set();
  let waited = false;
  let lingered = false;
  for (let i = 0; i < 40 && seen.size < 4 && arg[1] !== 'rest'; i++) { // 둘째 값이 rest면 선물은 건너뛴다
    await put('me', 'village', 12.5, 10.5); await put('sera', 'village', 14.5, 10.5);
    await reset(i % 2 ? 50 : 90); await ev(`__w.seed=${1000 + i * 7919}`); await wait(300);
    await open('선물하기'); await press('선물하기');
    try { await until(`${S}.say==='…'`, 15000); } catch { console.log('뜸이 안 옴', await ev(`JSON.stringify({note:__w.note,orders:__w.orders,busy:__w.busy,me:__w.people.find(p=>p.id==='me').steps.map(s=>s.k),sera:${S}.steps.map(s=>s.k),hidden:${S}.hidden,place:${S}.place,toast:document.querySelector('.toast')?.textContent})`)); continue; }
    if (!waited) { await snap('wait'); waited = true; }
    await until(popped, 20000);
    await press('멈춤');
    const t = TIER[await ev(`${S}.face.e`)];
    if (!seen.has(t)) { console.log('이모지', await ev("(()=>{const e=[...document.querySelectorAll('.face')].find(f=>!f.hidden)?.querySelector('.e');return e?e.textContent+' '+getComputedStyle(e).opacity+' '+e.getBoundingClientRect().height:'없음'})()")); await shot(at + 'pop-' + t); seen.add(t); console.log('선물', t, await ev(`${S}.say`), '/', await ev('__w.log[0].text')); }
    await press('보통');
    if (!lingered && t !== 'bad') { await until(`!${S}.face||${S}.face.t<1.6`, 20000); if (await ev(`!!${S}.face`)) { await snap('linger'); lingered = true; } }
    await until(`!${S}.face`, 20000);
  }
  console.log('본 결과', [...seen]);
  // 말 걸기
  await put('me', 'village', 12.5, 10.5); await put('sera', 'village', 14.5, 10.5); await reset(90);
  await open('말 걸기'); await press('말 걸기');
  await until(popped, 20000); await press('멈춤'); await shot(at + 'talk'); console.log('말 걸기', await ev(`${S}.face.e`), await ev(`${S}.say`)); await press('보통');
  await until(`!${S}.face`, 20000);
  // 주점에서 앉은 세라와 밥 먹기
  await put('me', 'tavern', 3.5, 6.5); await put('sera', 'tavern', 6.5, 6.5); await reset(50);
  await ev(`${S}.steps=[]`);
  await ev(`import('/src/sim/live.ts').then(m=>m.sit(__w,${S}))`);
  await until(`!!${S}.on`, 20000); await ev(`Object.assign(${S}.steps[0],{dur:600,left:600})`); await wait(500); // 찍는 동안 일어나지 않게
  await open('같이 밥 먹기'); await shot(at + 'menu'); await press('같이 밥 먹기');
  await until(popped, 20000); await press('멈춤'); await shot(at + 'seated'); console.log('앉아서', await ev(`${S}.face.e`), await ev(`${S}.say`), !!(await ev(`${S}.on`))); await press('보통');
  await until(`!${S}.face`, 20000);
  // 화면 맨 위의 사람: 크게 확대하고 세라를 위쪽에 둔다
  await put('me', 'village', 14.5, 14.5); await put('sera', 'village', 12.5, 12.5); await reset(90);
  for (let i = 0; i < 6; i++) await press('가까이 보기').catch(() => {});
  await wait(800);
  console.log('세라 머리 높이', await ev(`(()=>{const r=document.querySelector('#view').getBoundingClientRect();return Math.round(r.height)})()`));
  await ev("(async()=>{const {cheer}=await import('/src/sim/react.ts');const q=__w.people.find(p=>p.id==='sera');const from=0;__w.rel['me-sera']=9;q.say='고마워요';q.sayT=3;cheer(__w,q,from)})()");
  await press('멈춤'); await shot(at + 'top');
  // 멈춤: 이모지가 그대로 남는다
  await wait(1500); console.log('멈춤에도 남음', await ev(`!!${S}.face&&${S}.face.t>2.25`));
};
