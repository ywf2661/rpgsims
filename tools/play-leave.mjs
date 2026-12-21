// 떠나기와 돌아오기: 낌새(짐 보따리와 혼잣말, 누르면 보이는 말과 붙잡기), 떠나는 날 아침의 알림과 배웅, 돌아오는 알림과 그동안의 이야기를 찍는다
// node --experimental-websocket tools/play.mjs 390 844 tools/play-leave.mjs <앞>
export default async ({ go, shot, ev, until, press, tap, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  const meAt = (place, x, z) => `for(const p of __w.people)if(p.id==='me')Object.assign(p,{place:'${place}',x:${x},z:${z},steps:[{k:'stay',anim:'idle',dur:999}],on:null,seat:null,hidden:''});`;
  // 열이틀째 10시. 세라가 사흘 전부터 고향 숲을 그리워한다. 세라 곁에 선다
  await ev(`(()=>{const w=__w;w.ask=null;w.ev.next=1e8;__come(w,'bram');w.came.bram=2;w.told['welcome:bram']=2;w.told['stay:bram']=4;w.t=11*1440+600;w.day=12;w.leave.sera={day:10,why:'call'};w.told['hint:sera']=0;const s=w.people.find(p=>p.id==='sera');Object.assign(s,{place:'village',x:20.5,z:10.5,steps:[{k:'stay',anim:'idle',dur:30}],hidden:''});${meAt('village', 18.5, 11.5)}})()`);
  await wait(1500); await press('나중에');
  await ev("(()=>{const s=__w.people.find(p=>p.id==='sera');s.say='고향 숲이 그리워요';s.sayT=30;})()");
  await press('+'); await press('+'); await wait(1500);
  await shot(`${at}leave-hint`);
  // 세라를 누르면 보이는 말과 붙잡기 단추
  await press('멈춤'); await wait(600);
  const spot = await ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const l=[];for(let y=c.top+80;y<c.bottom-60;y+=6)for(let x=c.left+20;x<c.right-70;x+=6)if(__v.hit(__w,x,y).p?.id==='sera'&&document.elementFromPoint(x,y)?.id==='view')l.push([x,y]);return l.length&&[0,1].map(i=>l.reduce((n,q)=>n+q[i],0)/l.length)})()`);
  if (spot) { await tap(...spot); await wait(400); await shot(`${at}leave-menu`); console.log('창:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')")); await press('붙잡기'); await wait(400); }
  await press('보통');
  // 떠나는 날 아침 6시 58분
  await ev(`(()=>{const w=__w;w.ask=null;w.t=12*1440+418;w.day=13;w.leave.sera={day:10,why:'call'};const s=w.people.find(p=>p.id==='sera');Object.assign(s,{place:'village',x:26.5,z:10.5,steps:[],hidden:''});${meAt('village', 28.5, 11.5)}})()`);
  await until("!!document.querySelector('.happen')", 90000);
  console.log('알림:', await ev("document.querySelector('.happen')?.innerText.replace(/\\n+/g,' | ')"), '/ 일지:', await ev('__w.log[0].text'));
  await shot(`${at}leave-card`);
  await ev("document.querySelector('.happen button').click()"); await wait(1800);
  await shot(`${at}leave-wave`);
  console.log('배웅:', await ev("__w.people.filter(p=>p.place==='village'&&!p.hidden&&p.say).map(p=>p.id+'('+p.say+')').join(' ')"));
  await until("!__w.people.some(p=>p.id==='sera')", 120000);
  console.log('떠났다:', await ev("JSON.stringify(__w.gone)"));
  // 돌아오는 날 아침 9시 직전, 어귀 가까이에 선다
  await ev(`(()=>{const w=__w;w.ask=null;w.orders=[];w.busy=false;w.gone.sera.back=20;w.t=19*1440+538;w.day=20;${meAt('village', 34.5, 10.5)}})()`);
  await until("document.querySelector('.happen')?.innerText.includes('돌아왔어요')", 90000);
  console.log('알림:', await ev("document.querySelector('.happen')?.innerText.replace(/\\n+/g,' | ')"), '/ 일지:', await ev('__w.log[0].text'));
  await shot(`${at}back-card`);
  await press('나중에'); await wait(2500);
  await ev("(()=>{const s=__w.people.find(p=>p.id==='sera');Object.assign(s,{x:32.5,z:10.5,steps:[{k:'stay',anim:'idle',dur:20}]});})()"); await press('+'); await press('+'); await wait(1500); await press('멈춤'); await wait(500);
  const spot2 = await ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const l=[];for(let y=c.top+80;y<c.bottom-60;y+=6)for(let x=c.left+20;x<c.right-70;x+=6)if(__v.hit(__w,x,y).p?.id==='sera'&&document.elementFromPoint(x,y)?.id==='view')l.push([x,y]);return l.length&&[0,1].map(i=>l.reduce((n,q)=>n+q[i],0)/l.length)})()`);
  if (spot2) { await tap(...spot2); await wait(400); console.log('창:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')")); await shot(`${at}back-menu`); await press('말 걸기'); await press('보통'); }
  await until("__w.told['tale:sera']!==undefined", 60000); await wait(300);
  await shot(`${at}back-tale`);
  console.log('이야기:', await ev("__w.people.filter(p=>p.say).map(p=>p.id+'('+p.say+')').join(' ')"));
};
