// 마을 사람의 집 안을 찍는다: 집 문을 누른 메뉴, 낮의 집 셋, 새벽에 자는 도르가와 미렌, 오후에 놀러 온 세라
// node --experimental-websocket tools/play.mjs 390 844 tools/play-houses.mjs h-   (넓은 화면은 1280 800 … hw-: 윈도는 대소문자를 가리지 않는다)
export default async ({ go, shot, ev, until, tap, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  // 나를 한자리에 붙잡아 둔다. 뜻밖의 일과 새 사람은 끼어들지 않게
  await ev(`__w.ev.next=1e9;__w.idle=0;window.__at=null;setInterval(()=>{__w.idle=0;__w.orders=[];if(!__at)return;const m=__w.people.find(p=>p.id==='me');Object.assign(m,{place:__at[0],x:__at[1],z:__at[2],dir:0.4,on:null,seat:null,anim:'idle',steps:[{k:'stay',anim:'idle',dur:999}]})},50)`);
  const put = (place, x, z) => ev(`window.__at=['${place}',${x},${z}]`);
  const time = (h) => ev(`__w.t=(__w.day-1)*1440+${h * 60}`);

  // ① 낮 11시, 마을에서 도르가와 미렌의 집 앞
  await time(11); await put('village', 12.5, 7.5); await wait(1500);
  await shot(at + 'village');

  // ② 낮의 집 셋(주인들은 밖에 있다)
  for (const h of ['house1', 'house2', 'house3']) { await time(11); await put(h, 5.5, 3.5); await wait(1800); await shot(at + h); }
  // 집 안의 문을 누르면 「문」 메뉴가 뜬다
  const door = await ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();for(let y=c.top;y<c.bottom;y+=8)for(let x=c.left;x<c.right;x+=8)if(__v.hit(__w,x,y).exit)return [x,y];return null})()`);
  if (door) { await tap(...door); await wait(600); await shot(at + 'door-menu'); await tap(5, 5); }

  // ③ 새벽 1시 도르가와 미렌이 자는 집. 둘을 집 안에 두면 스스로 눕는다
  await time(1 + 24); await put('house1', 6.5, 6.5);
  await ev(`for(const id of ['dorga','miren']){const p=__w.people.find(q=>q.id===id);Object.assign(p,{place:'house1',x:5.5,z:2.5,hidden:'',steps:[],on:null,seat:null})}`);
  await wait(5000); await shot(at + 'night');

  // ④ 오후 4시 반, 도르가가 세라를 불러 식탁에 앉는다
  await time(16.5); await put('house1', 8.5, 6.5);
  await ev(`(async()=>{const L=await import('/src/sim/live.ts');const W=await import('/src/sim/world.ts');const d=__w.people.find(q=>q.id==='dorga'),s=__w.people.find(q=>q.id==='sera');for(const p of [d,s])Object.assign(p,{place:'village',x:12.5,z:7.5,hidden:'',steps:[],on:null,seat:null});s.x=13.5;__w.rel[W.pk('dorga','sera')]=40;delete __w.days['invite:dorga'];return L.invite(__w,d)})()`);
  await until(`(()=>{const d=__w.people.find(q=>q.id==='dorga'),s=__w.people.find(q=>q.id==='sera');return !!(d.seat&&s.seat)})()`, 30000);
  await wait(2500); await shot(at + 'guest');
};
