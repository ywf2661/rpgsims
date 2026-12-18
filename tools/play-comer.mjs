// 새 사람: 브람이 걸어 들어오는 알림, 걸어오는 모습, 맞이하기 창, 누르면 보이는 한 줄을 찍는다. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, tap, wait, w, h, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  // 사흘째 8시 58분. 나는 광장에 서 있다
  await ev("(()=>{const w=__w;w.t=2*1440+538;w.day=3;w.ask=null;w.ev.next=1e8;for(const p of w.people)if(p.id==='me')Object.assign(p,{place:'village',x:12.5,z:12.5,steps:[{k:'stay',anim:'idle',dur:999}],on:null,seat:null,hidden:''});})()");
  await until("!!document.querySelector('.happen')", 60000);
  await shot(`${at}comer-card`); // 카드는 8초 뒤 저절로 닫힌다
  console.log('알림:', await ev("document.querySelector('.happen')?.innerText.replace(/\\n+/g,' | ')"), '/ 일지:', await ev('__w.log[0].text'));
  await ev("document.querySelector('.happen button').click()"); await wait(2500);
  await shot(`${at}comer-walk`);
  await until("__w.ask==='welcome'||__w.days['in:bram']===3", 120000); // 자기소개를 마쳤다
  // 곁에 가면 묻는다
  if (!(await ev("__w.ask==='welcome'"))) await ev("(()=>{const b=__w.people.find(p=>p.id==='bram');for(const p of __w.people)if(p.id==='me')Object.assign(p,{x:b.x-1,z:b.z,steps:[]});})()");
  await until("__w.ask==='welcome'", 30000); await wait(600);
  console.log('창:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')"));
  await shot(`${at}comer-ask`);
  await press('반갑게 맞는다'); await wait(1200);
  await shot(`${at}comer-after`);
  // 브람을 따라가며 보고 가운데를 누른다
  await press('멈춤'); await ev("__v.follow('bram')"); await wait(3000);
  // 화면을 훑어 브람이 잡히는 곳을 누른다
  const xy = await ev(`(()=>{for(let y=60;y<${h}-60;y+=8)for(let x=8;x<${w};x+=8){const r=__v.hit(__w,x,y);if(r.p?.id==='bram'&&!r.f)return [x,y];}return null})()`);
  if (!xy) throw Error('브람이 화면에 없다');
  await tap(...xy); await wait(500);
  console.log('누름:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')"));
  await shot(`${at}comer-tap`);
};
