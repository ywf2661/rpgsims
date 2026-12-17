// 겉모습: 만들기 화면의 직업 여섯과 옷 색, 마을 사람 여섯을 한자리에 세운 모습. 넘기는 값은 그림 이름 앞에 붙는다
// 둘째 값이 grid면 옷 여섯 × 머리 일곱의 얼굴 그림을 .shots/<앞>grid.png 한 장으로 붙인다(셋째 값: 머리색, 넷째 값: 피부색)
import { writeFileSync } from 'node:fs';
export default async ({ go, shot, ev, until, press, wait, arg }) => {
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
