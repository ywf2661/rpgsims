// 새 사람 아홉: 둘째 새 사람이 오는 알림과 맞이하기, 열 명이 다 사는 마을의 낮(시장, 어귀)과 저녁(주점에서 노래)을 찍는다
// node --experimental-websocket tools/play.mjs 390 844 tools/play-nine.mjs <앞>
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  const meAt = (place, x, z) => `for(const p of __w.people)if(p.id==='me')Object.assign(p,{place:'${place}',x:${x},z:${z},steps:[{k:'stay',anim:'idle',dur:999}],on:null,seat:null,hidden:''});`;
  // 북적이는 마을, 브람은 벌써 산다. 여드레째 8시 58분, 나는 광장에
  await ev(`(()=>{const w=__w;w.town.stage=1;w.ask=null;w.ev.next=1e8;__come(w,'bram');w.came.bram=2;w.told['welcome:bram']=2;w.t=7*1440+538;w.day=8;${meAt('village', 12.5, 12.5)}})()`);
  await until("!!document.querySelector('.happen')", 60000);
  await shot(`${at}nine-card`);
  console.log('알림:', await ev("document.querySelector('.happen')?.innerText.replace(/\\n+/g,' | ')"), '/ 일지:', await ev('__w.log[0].text'));
  const id = await ev("Object.keys(__w.came).find(k=>k!=='bram')");
  await ev("document.querySelector('.happen button').click()"); await wait(2500);
  await shot(`${at}nine-walk`);
  await until(`__w.ask==='welcome'||__w.days['in:${id}']===8`, 120000);
  if (!(await ev("__w.ask==='welcome'"))) await ev(`(()=>{const b=__w.people.find(p=>p.id==='${id}');for(const p of __w.people)if(p.id==='me')Object.assign(p,{x:b.x-1,z:b.z,steps:[]});})()`);
  await until("__w.ask==='welcome'", 30000); await wait(600);
  console.log('창:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')"));
  await shot(`${at}nine-ask`);
  await press('반갑게 맞는다'); await wait(1500);
  await shot(`${at}nine-after`);
  // 열 명이 다 산다. 이튿날 10시 시장 앞
  await ev(`(()=>{const w=__w;w.town.stage=2;for(const k of ['bram','rina','osk','teo','nia','god','mora','isol','kail','bern']){if(w.came[k]===undefined)__come(w,k);w.came[k]=2;w.told['welcome:'+k]=2;}w.ask=null;w.t=8*1440+580;w.day=9;${meAt('village', 18.5, 9.5)}})()`);
  await until("__w.people.some(p=>p.id==='mora'&&p.anim==='talk'&&p.place==='village')", 90000); await wait(800);
  await shot(`${at}nine-day`);
  console.log('낮:', await ev("__w.people.filter(p=>!p.hidden&&p.place==='village').map(p=>p.id+':'+p.anim).join(' ')"));
  // 저녁 7시, 주점 안
  await ev(`(()=>{const w=__w;w.ask=null;w.t=8*1440+1130;${meAt('tavern', 9.5, 2.5)}})()`);
  await until("__w.people.some(p=>p.id==='rina'&&p.anim==='talk'&&p.place==='tavern')", 90000); await wait(800);
  await shot(`${at}nine-tavern`);
  console.log('주점:', await ev("__w.people.filter(p=>!p.hidden&&p.place==='tavern').map(p=>p.id+':'+p.anim+(p.say?'('+p.say+')':'')).join(' ')"));
};
