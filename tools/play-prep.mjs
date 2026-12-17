// 던전 준비: 시장에서 준비 창, 지도에서 던전을 고를 때의 준비 창, 사고 떠나서 1층에 닿은 모습. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, tap, key, wait, arg }) => {
  const at = arg[0] ?? '';
  const find = (cond) => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const v=__v,w=__w;for(let y=c.top+80;y<c.bottom-60;y+=9)for(let x=c.left+20;x<c.right-20;x+=9){const h=v.hit(w,x,y);if(document.elementFromPoint(x,y)?.id==='view'&&(${cond}))return [x,y]}return null})()`);
  const menu = () => ev("document.querySelector('.menu')?.innerText||''");
  const open = async (cond, name) => { for (let i = 0; i < 15; i++) { const t = await find(cond); if (t) { await tap(...t); await wait(250); if ((await menu()).includes(name)) return console.log((await menu()).replace(/\n+/g, ' | ')); await key('Escape'); } await wait(600); } throw Error('못 찾음: ' + name); };
  const put = (place, x, z) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=2;__w.gold=200;__w.greet=2;__w.lv=2;__w.gear={weapon:1,armor:1};__w.worn={weapon:3,armor:1};__w.been.push('meadow','cave1');for(const f of __w.furn)f.by.fill(null)`);
  await put('village', 15.5, 10.5); await wait(800);
  await open("h.f!==null&&w.furn.find(f=>f.id===h.f)?.kind==='stall'&&!h.p", '던전 준비하기'); await shot(at + 'stall');
  await press('던전 준비하기'); await wait(300); console.log((await menu()).replace(/\n+/g, ' | ')); await shot(at + 'panel');
  await press('그만두기'); await press('내 정보'); await wait(600); console.log(await ev("document.querySelector('.info').innerText.split('\\n').find(l=>l.startsWith('무기'))")); await shot(at + 'info');
  await press('지도'); await wait(300); await press('던전 1층'); await wait(300); console.log((await menu()).replace(/\n+/g, ' | ')); await shot(at + 'map');
  await ev("__w.gold=10"); await press('하나 더'); await wait(200); await shot(at + 'poor'); await ev("__w.gold=200");
  await press('그만두기'); await press('던전 1층'); await wait(300); await press('사고 떠나기');
  await until("__w.people.find(p=>p.id==='me').place==='cave1'", 120000); await wait(1200); await shot(at + 'cave');
  console.log(await ev('JSON.stringify([__w.gold,__w.lunch,__w.potion,__w.worn,__w.log.slice(0,4).map(l=>l.text)])'));
};
