// 꾸미기 목록에 쓰는 물건 그림(View.thing)을 모두 한 장에 모아 .shots/things.png로 남긴다
// node --experimental-websocket tools/play.mjs 390 844 tools/play-things.mjs
import { writeFileSync } from 'node:fs';
export default async ({ go, ev, until, press }) => {
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  const url = await ev(`(async()=>{const {ITEMS}=await import('/src/data/decor.ts');const ks=Object.keys(ITEMS);const n=8,s=160;const c=document.createElement('canvas');c.width=n*s;c.height=Math.ceil(ks.length/n)*(s+20);const g=c.getContext('2d');g.fillStyle='#1d4b52';g.fillRect(0,0,c.width,c.height);g.font='14px sans-serif';g.fillStyle='#fff1df';
    for(let i=0;i<ks.length;i++){const im=new Image();im.src=__v.thing(ks[i]);await im.decode();const x=(i%n)*s,y=Math.floor(i/n)*(s+20);g.fillStyle='#123a41';g.fillRect(x+4,y+4,s-8,s-8);g.drawImage(im,x,y);g.fillStyle='#fff1df';g.fillText(ITEMS[ks[i]].name,x+6,y+s+14)}
    return c.toDataURL()})()`);
  writeFileSync('.shots/things.png', Buffer.from(url.split(',')[1], 'base64'));
};
