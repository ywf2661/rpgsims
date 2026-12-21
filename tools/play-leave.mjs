// 떠나기: 낌새(짐 보따리와 혼잣말, 누르면 보이는 말과 붙잡기), 떠나는 날 아침의 알림과 배웅을 찍는다
// node --experimental-websocket tools/play.mjs 390 844 tools/play-leave.mjs <앞>
export default async ({ go, shot, ev, until, press, wait, arg }) => {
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
};
