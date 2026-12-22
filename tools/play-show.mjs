// 무엇을 하는지 보이기: 넷이 함께 싸울 때 떠오르는 글, 상자 열기, 시장에서 준비하기. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=1440+600;__w.day=2;__w.lv=6;__w.dawn=1;__w.potion=3`);
  // 동료 셋과 1층 괴물 곁에 선다
  await ev(`(()=>{const w=__w;const ids=w.people.filter(p=>p.id!=='me'&&!p.hidden).slice(0,3).map(p=>p.id);w.party=ids;const f=w.foes.find(q=>q.place==='cave1');for(const [i,id] of ['me',...ids].entries()){const p=w.people.find(q=>q.id===id);p.steps=[];Object.assign(p,{place:'cave1',x:f.x-0.3+(i%2)*0.6,z:f.z-0.3+(i>>1)*0.6,hidden:'',food:100,sleep:100})}w.orders=[];w.calm=0;let n=Math.max(...w.foes.map(q=>q.id))+1;for(let k=0;k<4;k++){const c=JSON.parse(JSON.stringify(f));Object.assign(c,{id:n++,hp:c.hp*2,x:f.x+((k%2)-0.5)*0.5,z:f.z+((k>>1)-0.5)*0.5});w.foes.push(c)}f.hp*=2;w.hp=300})()`);
  await ev(`(async()=>{const {order}=await import('/src/sim/orders.ts');const f=__w.foes.find(q=>q.place==='cave1');return order(__w,{k:'fight',foe:f.id})})()`);
  await until('!!__w.fight', 20000);
  for (let i = 0; i < 8; i++) { await wait(300); await shot(`${at}fight${i}`); }
  await until('!__w.fight', 60000);
  // 상자 곁에 선다
  await ev(`(async()=>{const {chestOf}=await import('/src/sim/floor.ts');const c=chestOf(__w,'cave1');const m=__w.people.find(p=>p.id==='me');m.steps=[];__w.orders=[];__w.foes=__w.foes.filter(f=>f.place!=='cave1');Object.assign(m,{place:'cave1',hidden:'',x:c.stand[0]+0.5,z:c.stand[1]+0.5});__w.fight=null;__w.hurt=0;__w.hp=60})()`);
  await until("__w.people.find(p=>p.id==='me').steps[0]?.icon==='📦'", 10000); await wait(500); await shot(`${at}chest`);
  await until("!!__w.people.find(p=>p.id==='me').face", 10000); await shot(`${at}chest-done`);
  // 마을 시장에서 준비하기
  await ev(`(async()=>{const {order}=await import('/src/sim/orders.ts');const w=__w;w.party=[];for(const p of w.people){if(p.id==='me'){p.steps=[];Object.assign(p,{place:'village',hidden:'',anim:'idle',x:19.5,z:22.5})}}w.hurt=0;w.fight=null;w.gold=300;w.orders=[];const f=w.furn.find(q=>q.kind==='stall');return order(w,{k:'prep',f:f.id,pack:{lunch:1,potion:0,fix:false}})})()`).then((r) => console.log('준비', r));
  await until("__w.people.find(p=>p.id==='me').steps[0]?.icon==='🛒'&&__w.people.find(p=>p.id==='me').steps[0].on", 30000); await wait(500); await shot(`${at}prep`);
  await until("!!__w.people.find(p=>p.id==='me').face", 10000); await shot(`${at}prep-done`);
};
