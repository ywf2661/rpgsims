// 새 사람의 소품 꾸러미: 꾸러미 없이와 있게 × 동작(서기, 걷기, 앉기, 일하기, 휘두르기)을 앞과 옆에서 찍어 .shots/<앞>kit-<꾸러미>.png 한 장으로 붙인다
// node --experimental-websocket tools/play.mjs 390 844 tools/play-kit.mjs <앞> <꾸러미> <겉모습 JSON(선택)>
import { writeFileSync } from 'node:fs';
export default async ({ go, ev, until, press, arg }) => {
  const [at = '', kit = 'bram'] = arg;
  const look = arg[2] ?? '{"outfit":"warrior","color":null,"hair":"warrior","hairColor":0,"skin":2,"arms":"warrior","weapon":0,"armor":0}';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  const rows = [[null, 0.5], [kit, 0.5], [kit, 1.7], [kit, 3.6]]; // [꾸러미, 보는 쪽]
  const cols = [['idle', 0.3, 0], ['walk', 0.2, 0], ['walk', 0.55, 0], ['sit', 0.5, 0], ['eat', 0.6, 0], ['sword', 0.35, 1]]; // 마지막 값: 무기를 쥐었나
  if (arg[3] === 'crowd') { // 게임처럼 위에서 작게: 마을 사람 여섯(원래 그림)과 꾸러미를 입은 사람, 서기와 걷기
    const J = ['warrior', 'monk', 'ranger', 'rogue', 'wizard', 'cleric'];
    const url = await ev(`(async()=>{const J=${JSON.stringify(J)},n=110,W=[...J.map(j=>({outfit:j,color:null,hair:j,hairColor:null,skin:null,arms:j,weapon:0,armor:0})),{...${look},kit:'${kit}'},{...${look},kit:'${kit}',race:'dwarf'}],A=[['idle',0.3],['walk',0.4]],c=document.createElement('canvas');c.width=n*W.length;c.height=n*A.length;const g=c.getContext('2d');g.fillStyle='#7da35a';g.fillRect(0,0,c.width,c.height);
      for(const [x,w] of W.entries())for(const [y,[a,t]] of A.entries()){const im=new Image();im.src=__v.figure(w,a,t,0.8,false,3.4);await im.decode();g.drawImage(im,x*n,y*n,n,n)}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}kit-${kit}-crowd.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[3] === 'lineup') { // 겉모습 여럿(JSON 배열)을 한 줄로: 앞, 옆, 뒤, 걷기, 그리고 게임처럼 위에서 작게
    const R = [['face'], ['idle', 0.3, 0.5, 1.5], ['idle', 0.3, 1.5, 1.5], ['idle', 0.3, 3.4, 1.5], ['walk', 0.4, 0.8, 1.5], ['walk', 0.4, 0.8, 3.4]];
    const url = await ev(`(async()=>{const W=${look},R=${JSON.stringify(R)},n=200,c=document.createElement('canvas');c.width=n*W.length;c.height=n*R.length;const g=c.getContext('2d');g.fillStyle='#1d4b50';g.fillRect(0,0,c.width,c.height);g.fillStyle='#7da35a';g.fillRect(0,n*(R.length-1),c.width,n);
      for(const [x,w] of W.entries())for(const [y,[a,t,turn,up]] of R.entries()){const im=new Image();im.src=a==='face'?__v.face(w):__v.figure(w,a,t,turn,false,up,4.2);await im.decode();const s=up>2?110:n;g.drawImage(im,x*n+(n-s)/2,y*n+(n-s)/2,s,s)}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}lineup.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[3] === 'hairs') { // 머리 여섯(직업)과 민머리에 꾸러미를 입혀 서기 앞과 옆
    const H = ['warrior', 'monk', 'ranger', 'rogue', 'wizard', 'cleric', 'bald'];
    const url = await ev(`(async()=>{const H=${JSON.stringify(H)},C=[0.5,1.4],n=200,c=document.createElement('canvas');c.width=n*H.length;c.height=n*C.length;const g=c.getContext('2d');g.fillStyle='#1d4b50';g.fillRect(0,0,c.width,c.height);
      for(const [x,h] of H.entries())for(const [y,turn] of C.entries()){const im=new Image();im.src=__v.figure({...${look},hair:h,kit:'${kit}'},'idle',0.3,turn);await im.decode();g.drawImage(im,x*n,y*n,n,n)}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}kit-${kit}-hairs.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  if (arg[3] === 'outfits') { // 옷 여섯에 꾸러미를 입혀 서기 앞, 옆, 걷기, 앉기
    const J = ['warrior', 'monk', 'ranger', 'rogue', 'wizard', 'cleric'];
    const url = await ev(`(async()=>{const J=${JSON.stringify(J)},C=[['idle',0.3,0.5],['idle',0.3,1.7],['walk',0.2,0.5],['sit',0.5,0.9]],n=200,c=document.createElement('canvas');c.width=n*J.length;c.height=n*C.length;const g=c.getContext('2d');g.fillStyle='#1d4b50';g.fillRect(0,0,c.width,c.height);
      for(const [x,o] of J.entries())for(const [y,[a,t,turn]] of C.entries()){const im=new Image();im.src=__v.figure({...${look},outfit:o,kit:'${kit}'},a,t,turn);await im.decode();g.drawImage(im,x*n,y*n,n,n)}return c.toDataURL()})()`);
    writeFileSync(`.shots/${at}kit-${kit}-outfits.png`, Buffer.from(url.split(',')[1], 'base64'));
    return;
  }
  const url = await ev(`(async()=>{const R=${JSON.stringify(rows)},C=${JSON.stringify(cols)},n=200,c=document.createElement('canvas');c.width=n*C.length;c.height=n*R.length;const g=c.getContext('2d');g.fillStyle='#1d4b50';g.fillRect(0,0,c.width,c.height);
    for(const [y,[k,turn]] of R.entries())for(const [x,[a,t,arm]] of C.entries()){const im=new Image();im.src=__v.figure({...${look},...(k?{kit:k}:{})},a,t,turn,!!arm);await im.decode();g.drawImage(im,x*n,y*n,n,n)}return c.toDataURL()})()`);
  writeFileSync(`.shots/${at}kit-${kit}.png`, Buffer.from(url.split(',')[1], 'base64'));
};
