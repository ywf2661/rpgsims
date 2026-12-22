// 날씨: 비 오는 날 마을(가까이, 멀리), 초원, 밭, 주점 안, 눈 오는 날 마을과 초원. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const put = (place, x, z) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.gold=200;__w.greet=99;__w.ev.next=1e9;__w.foes=[];setInterval(()=>{__w.idle=0;__w.ask=null;__w.plea=null;for(const p of __w.people)p.food=p.sleep=100},50)`);
  const first = (sky, from) => ev(`(async()=>{const s=await import('/src/sim/season.ts');for(let d=${from};d<${from}+60;d++)if(s.skyOf(__w,d)==='${sky}')return d})()`);
  for (const [sky, from] of [['rain', 3], ['snow', 22]]) {
    const day = await first(sky, from);
    console.log(sky, day);
    await ev(`__w.t=${day - 1}*1440+13*60;__w.day=${day}`);
    await put('village', 20.5, 12.5); await wait(3000); await shot(`${at}weather-${sky}-village`);
    for (let i = 0; i < 3; i++) await press('멀리 보기');
    await wait(1500); await shot(`${at}weather-${sky}-far`);
    for (let i = 0; i < 3; i++) await press('가까이 보기');
    await put('meadow', 8.5, 10.5); await wait(2500); await shot(`${at}weather-${sky}-meadow`);
    if (sky === 'rain') {
      await put('farm', 8.5, 8.5); await wait(2500); await shot(`${at}weather-rain-farm`);
      await put('tavern', 8.5, 4.5); await wait(2500); await shot(`${at}weather-rain-tavern`);
    }
  }
  console.log(await ev("document.querySelector('.top')?.innerText||document.body.innerText.slice(0,60)"));
};
