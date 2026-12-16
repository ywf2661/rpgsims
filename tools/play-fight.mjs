// 대본의 예: 새 캐릭터로 초원에 나가 슬라임과 싸운다
// 개발 서버에서는 window.__w(세계)와 window.__v(화면)를 들여다보고 고칠 수 있다
export default async ({ go, shot, ev, until, press, tap, key, wait }) => {
  const find = (cond) => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const v=__v,w=__w;for(let y=c.top+120;y<c.bottom-60;y+=9)for(let x=c.left+50;x<c.right-50;x+=9){const h=v.hit(w,x,y);if(document.elementFromPoint(x,y)?.id==='view'&&(${cond}))return [x,y]}return null})()`);
  const open = async (cond, name) => { for (let i = 0; i < 15; i++) { const t = await find(cond); if (t) { await tap(...t); await wait(250); if ((await ev("document.querySelector('.menu')?.innerText||''")).includes(name)) return; await key('Escape'); } await wait(600); } throw Error('못 찾음: ' + name); };
  const state = () => ev("(()=>{const m=__w.people.find(p=>p.id==='me');return JSON.stringify({place:m.place,gold:__w.gold,hp:__w.hp,xp:__w.xp,log:__w.log[0].text})})()");
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w'); await ev('__w.t=600'); await wait(1200); await shot('village');
  await open("h.exit==='meadow'&&!h.p", '초원'); await press('초원으로 나가기'); await until("__w.people.find(p=>p.id==='me').place==='meadow'", 20000); await wait(1200); await shot('meadow');
  await open('h.foe!==null', '싸우기'); await press('싸우기'); await until('!!__w.fight', 20000); await wait(1000); await shot('fight');
  await until('!__w.fight', 60000); await wait(500); await shot('after'); console.log(await state());
};
