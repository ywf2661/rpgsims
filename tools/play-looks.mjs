// 겉모습: 만들기 화면의 직업 여섯과 옷 색, 마을 사람 여섯을 한자리에 세운 모습. 넘기는 값은 그림 이름 앞에 붙는다
// 둘째 값이 grid면 옷 여섯 × 머리 일곱의 얼굴 그림을 .shots/<앞>grid.png 한 장으로 붙인다(셋째 값: 머리색, 넷째 값: 피부색)
import { writeFileSync } from 'node:fs';
export default async ({ go, shot, ev, until, press, tap, wait, send, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  if (arg[1] === 'grid') {
    await press('무작위'); await press('모험 시작'); await until('!!window.__w');
    const [hc, sk] = [arg[2] ?? 'null', arg[3] ?? 'null'];
    const url = await ev(`(async()=>{const J=['warrior','monk','ranger','rogue','wizard','cleric'],H=[...J,'bald'],n=112,c=document.createElement('canvas');c.width=n*H.length;c.height=n*J.length;const g=c.getContext('2d');g.fillStyle='#1d4b50';g.fillRect(0,0,c.width,c.height);
      for(const [y,o] of J.entries())for(const [x,h] of H.entries()){const im=new Image();im.src=__v.face({outfit:o,color:${hc} === null ? null : 1,hair:h,hairColor:${hc},skin:${sk}});await im.decode();g.drawImage(im,x*n,y*n)}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}grid.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[1] === 'colors') { // 옷 여섯 × 원래 색과 옷 색 넷
    await press('무작위'); await press('모험 시작'); await until('!!window.__w');
    const url = await ev(`(async()=>{const J=['warrior','monk','ranger','rogue','wizard','cleric'],C=[null,0,1,2,3],n=112,c=document.createElement('canvas');c.width=n*C.length;c.height=n*J.length;const g=c.getContext('2d');g.fillStyle='#1d4b50';g.fillRect(0,0,c.width,c.height);
      for(const [y,o] of J.entries())for(const [x,k] of C.entries()){const im=new Image();im.src=__v.face({outfit:o,color:k,hair:o,hairColor:null,skin:null});await im.decode();g.drawImage(im,x*n,y*n)}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}colors.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[1] === 'poses') { // 옷 여섯 × 머리 일곱을 셋째 값의 자세(sit, lay, walk)로 가까이 찍어 .shots/<앞>poses-<자세>.png 한 장으로 붙인다
    const anim = arg[2] ?? 'sit';
    await press('무작위'); await press('모험 시작'); await until('!!window.__w');
    await ev(`__w.t=__w.day*1440-1440+660;__w.foes=[];setInterval(()=>{__w.idle=0;__w.orders=[];for(const p of __w.people){if(p.id!=='me'){p.hidden='home';continue}Object.assign(p,{place:'village',x:12.5,z:17.5,dir:0.6,on:null,seat:null,anim:'${anim}',steps:[{k:'stay',anim:'${anim}',dur:999}]})}},50)`);
    await press('일지'); await press('일지'); // 아래 창을 접어 화면을 넓힌다
    for (let i = 0; i < 6; i++) { await press('가까이 보기'); await wait(150); }
    await wait(1500);
    const r = await ev("(()=>{const c=document.querySelector('#view').getBoundingClientRect();return [c.left+c.width/2,c.top+c.height/2]})()");
    const J = ['warrior', 'monk', 'ranger', 'rogue', 'wizard', 'cleric'], H = [...J, 'bald'], n = 150, tiles = [];
    for (const o of J) for (const h of H) {
      await ev(`Object.assign(__w.hero,{outfit:'${o}',hair:'${h}',hairColor:1,skin:1})`); await wait(450);
      const c = await send('Page.captureScreenshot', { format: 'png', clip: { x: r[0] - n / 2, y: r[1] - n * 0.75, width: n, height: n, scale: 1 } });
      tiles.push(c.result.data);
    }
    const html = `<canvas id=c width=${n * H.length} height=${n * J.length}></canvas>`;
    const url = await ev(`(async()=>{const c=document.createElement('canvas');c.width=${n * H.length};c.height=${n * J.length};const g=c.getContext('2d');const T=${JSON.stringify(tiles)};for(let i=0;i<T.length;i++){const im=new Image();im.src='data:image/png;base64,'+T[i];await im.decode();g.drawImage(im,(i%${H.length})*${n},Math.floor(i/${H.length})*${n},${n},${n})}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}poses-${anim}.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[1] === 'gear') { // 직업 여섯(옷과 무기가 같은 직업) × 장비 단계 셋을 서 있기와 칼 휘두르기로 가까이 찍어 .shots/<앞>gear.png 한 장으로 붙인다
    await press('무작위'); await press('모험 시작'); await until('!!window.__w');
    await ev(`__w.t=__w.day*1440-1440+660;__w.foes=[];window.__anim='idle';setInterval(()=>{__w.idle=0;__w.orders=[];for(const p of __w.people){if(p.id!=='me'){p.hidden='home';continue}Object.assign(p,{place:'village',x:12.5,z:17.5,dir:0.6,on:null,seat:null,anim:__anim,hold:'weapon',steps:[{k:'stay',anim:__anim,hold:'weapon',dur:999}]})}},50)`);
    await press('일지'); await press('일지');
    for (let i = 0; i < 6; i++) { await press('가까이 보기'); await wait(150); }
    await wait(1500);
    const r = await ev("(()=>{const c=document.querySelector('#view').getBoundingClientRect();return [c.left+c.width/2,c.top+c.height/2]})()");
    const J = ['warrior', 'monk', 'ranger', 'rogue', 'wizard', 'cleric'], cols = [['idle', 0], ['idle', 1], ['idle', 2], ['sword', 0], ['sword', 1], ['sword', 2]], n = 150, tiles = [];
    for (const o of J) for (const [anim, t] of cols) {
      await ev(`window.__anim='${anim}';Object.assign(__w.hero,{job:'${o}',outfit:'${o}',hair:'${o}',hairColor:-1,skin:-1});__w.gear={weapon:${t},armor:${t}}`); await wait(anim === 'sword' ? 700 : 450);
      const c = await send('Page.captureScreenshot', { format: 'png', clip: { x: r[0] - n / 2, y: r[1] - n * 0.75, width: n, height: n, scale: 1 } });
      tiles.push(c.result.data);
    }
    const url = await ev(`(async()=>{const c=document.createElement('canvas');c.width=${n * cols.length};c.height=${n * J.length};const g=c.getContext('2d');const T=${JSON.stringify(tiles)};for(let i=0;i<T.length;i++){const im=new Image();im.src='data:image/png;base64,'+T[i];await im.decode();g.drawImage(im,(i%${cols.length})*${n},Math.floor(i/${cols.length})*${n},${n},${n})}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}gear.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[1] === 'buy') { // 시장에서 도적 옷을 사고 「내 정보」에서 머리와 옷을 바꾼다
    await press('전사'); await press('무작위'); await press('전사'); await press('모험 시작'); await until('!!window.__w');
    await ev(`__w.t=__w.day*1440-1440+660;__w.gold=200;__w.foes=[];for(const p of __w.people)if(p.id!=='me'){p.steps=[];p.on=null;p.hidden='home'}setInterval(()=>{__w.idle=0;for(const p of __w.people)if(p.id!=='me')p.hidden='home'},200);Object.assign(__w.people.find(p=>p.id==='me'),{place:'village',x:15.5,z:9.5,steps:[],on:null,seat:null})`);
    await wait(1500);
    const find = (cond) => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const v=__v,w=__w;for(let y=c.top+80;y<c.bottom-60;y+=9)for(let x=c.left+20;x<c.right-20;x+=9){const h=v.hit(w,x,y);if(document.elementFromPoint(x,y)?.id==='view'&&(${cond}))return [x,y]}return null})()`);
    const t = await find("h.f!==null&&w.furn.find(f=>f.id===h.f)?.kind==='stall'&&!h.p"); await tap(...t); await wait(300);
    console.log((await ev("document.querySelector('.menu')?.innerText||''")).replace(/\n+/g, ' | ')); await shot(`${at}menu`);
    await press('도적 옷 사기'); await until("__w.hero.outfit==='rogue'", 30000); await wait(800); await shot(`${at}bought`);
    await press('내 정보'); await wait(500); await press('겉모습 바꾸기'); await wait(800); await shot(`${at}info`);
    await press('민머리'); await press('전사 옷'); await wait(800); await shot(`${at}info2`);
    await ev("document.querySelector('.sheet .body').scrollTop=999"); await wait(300); await shot(`${at}info3`);
    console.log(await ev('JSON.stringify([__w.gold,__w.closet,__w.hero.outfit,__w.hero.hair,__w.log[0].text])'));
    return;
  }
  if (arg[1] === 'make') { // 「겉모습」 탭을 열어 머리 일곱, 머리색 다섯, 피부색 넷을 차례로 누른다
    await press('도적'); await press('겉모습'); await wait(800); await shot(`${at}look`);
    for (const hair of ['앞머리', '머리와 수염', '수염', '두건', '복면', '가면', '민머리']) { await press(hair); await wait(500); await shot(`${at}hair-${hair}`); }
    await press('앞머리');
    for (let i = 1; i <= 5; i++) { await press(`머리색 ${i}`); await wait(400); await shot(`${at}hc${i}`); }
    for (let i = 1; i <= 4; i++) { await press(`피부색 ${i}`); await wait(400); await shot(`${at}skin${i}`); }
    await ev("document.querySelector('.panel').scrollTop=999"); await wait(300); await shot(`${at}look-end`);
    return;
  }
  for (const job of ['전사', '수도사', '궁수', '도적', '마법사', '성직자']) { await press(job); await wait(700); await shot(`${at}make-${job}`); }
  await press('전사'); await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  // 마을 사람을 내 앞에 한 줄로 세우고 그대로 둔다
  await ev(`(()=>{__w.t=__w.day*1440-1440+660;__w.foes=[];const me=__w.people.find(p=>p.id==='me');Object.assign(me,{place:'village',x:12,z:9,steps:[],on:null,seat:null,dir:0});
    const hold=()=>{__w.idle=0;__w.orders=[];let i=0;for(const p of __w.people){p.steps=[];p.on=null;p.seat=null;p.hidden='';p.food=p.sleep=p.social=100;if(p.id==='me')continue;Object.assign(p,{place:'village',x:9+i*1.2,z:11,dir:0});i++}};hold();setInterval(hold,100)})()`);
  await wait(2500); await shot(`${at}folk`);
};
