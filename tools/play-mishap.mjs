// 뜻밖의 일: 사고마다 벌어진 모습과 알림, 묻는 창, 수습한 뒤의 흔적을 찍는다. 넘기는 값은 그림 이름 앞에 붙는다
// 곳은 mishap.ts의 spot과 같게 손으로 적었다(술통 앞, 첫 뙈기, 첫 빈터 앞, 곳간 앞)
const SPOT = {
  dry: { place: 'tavern', x: 6, z: 1.7, far: [6.5, 6.5], near: [6.5, 3.5], pick: '차를 마시자고 한다' },
  slime: { place: 'farm', x: 3.5, z: 5, bed: 0, far: [10.5, 8.5], near: [5.5, 7.5], pick: '직접 쫓아낸다' },
  fire: { place: 'village', x: 19, z: 21.6, lot: 0, far: [12.5, 20.5], near: [17.5, 20.5], pick: '물을 나른다' },
  theft: { place: 'village', x: 8, z: 8.4, far: [14.5, 10.5], near: [9.5, 10.5], pick: '밤새 곳간을 지킨다' },
};
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const only = arg[1];
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  for (const [k, s] of Object.entries(SPOT)) {
    if (only && only !== k) continue;
    const { far, near, pick, ...spot } = s;
    const stand = ([x, z]) => `for(const p of __w.people)if(p.id==='me')Object.assign(p,{place:${JSON.stringify(spot.place)},x:${x},z:${z},steps:[{k:'stay',anim:'idle',dur:999}],on:null,seat:null,hidden:''});`;
    // 둘째 날 10시. 밭 두 뙈기, 문을 연 빵집, 북적이는 마을
    await ev(`(()=>{const w=__w;w.t=1440+600;w.day=2;w.ask=null;w.gold=100;w.town.stage=1;w.town.good=60;w.town.built=[{k:'bakery',at:0,open:true}];if(!w.furn.some(f=>f.kind==='house'))w.furn.push({id:900,place:'village',kind:'house',x:17,z:18,r:0,by:[null,null]});w.farm.beds=[{crop:'carrot',ripe:w.t+2000,seed:'carrot'},{crop:'wheat',ripe:w.t+3000,seed:'wheat'},null];w.ev.marks=[];w.ev.next=1e8;${stand(far)}w.ev.on={k:'${k}',step:'hint',t:w.t-19,...${JSON.stringify(spot)}};})()`);
    await until("!!document.querySelector('.happen')", 30000); await wait(900);
    console.log(k, '알림:', await ev("document.querySelector('.happen')?.innerText.replace(/\\n+/g,' | ')"), '/ 일지:', await ev('__w.log[0].text'));
    await shot(`${at}${k}-on`);
    await ev(`(()=>{${stand(near)}})()`);
    await until("__w.ask==='event'", 30000); await wait(600);
    console.log(k, '창:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')"));
    await shot(`${at}${k}-ask`);
    if (k === 'theft') await ev("__w.ev.on.who='fin'");
    await press(pick);
    await until("!__w.ev.on||__w.ask==='thief'", 60000); await wait(800);
    if (k === 'theft') {
      console.log(k, '두 번째:', await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')"));
      await shot(`${at}${k}-who`);
      await press('모두에게 알린다'); await wait(800);
    }
    console.log(k, '결과:', await ev("__w.log.slice(0,3).map(l=>l.text).join(' / ')"));
    await shot(`${at}${k}-after`);
  }
};
