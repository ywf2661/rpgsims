// 밭: 마을 서쪽 길, 빈 밭에 당근 심기, 자라는 모습, 다 자란 밭, 거두기, 시장에서 팔기. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, tap, key, wait, arg }) => {
  const at = arg[0] ?? '';
  const find = (cond) => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const v=__v,w=__w;for(let y=c.top+80;y<c.bottom-60;y+=9)for(let x=c.left+20;x<c.right-20;x+=9){const h=v.hit(w,x,y);if(document.elementFromPoint(x,y)?.id==='view'&&(${cond}))return [x,y]}return null})()`);
  const menu = () => ev("document.querySelector('.menu')?.innerText||''");
  const open = async (cond, name) => { for (let i = 0; i < 15; i++) { const t = await find(cond); if (t) { await tap(...t); await wait(250); if ((await menu()).includes(name)) return console.log((await menu()).replace(/\n+/g, ' | ')); await key('Escape'); } await wait(600); } throw Error('못 찾음: ' + name); };
  const put = (place, x, z) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  const plot = (n) => `h.f===w.furn.filter(f=>f.kind==='plot')[${n}].id&&!h.p`;
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev('__w.t=600;__w.day=1;__w.gold=200;__w.greet=1;__w.foes=[];for(const p of __w.people)if(p.id!=="me"){p.steps=[];p.on=null;p.hidden="home"}for(const f of __w.furn)f.by.fill(null);setInterval(()=>{__w.idle=0;for(const p of __w.people)if(p.id!=="me")p.hidden="home"},200)');
  await put('village', 3.5, 10.5); await wait(1500); await shot(at + 'road');
  await open("h.exit==='farm'&&!h.p", '밭으로 나가기'); await press('밭으로 나가기'); await until("__w.people.find(p=>p.id==='me').place==='farm'", 20000); await wait(1200); await shot(at + 'empty');
  await put('farm', 8.5, 8.5); await wait(800);
  await open(plot(1), '밭 일구기'); await shot(at + 'dig'); await press('밭 일구기'); await until('__w.farm.beds[1]', 30000);
  await open(plot(0), '당근 심기'); await shot(at + 'menu'); await press('당근 심기'); await until("__w.people.find(p=>p.id==='me').on", 20000); await wait(1200); await shot(at + 'sow'); await until("__w.farm.beds[0].crop", 30000);
  await open(plot(0), '당근 거두기'); await shot(at + 'left'); await key('Escape');
  const D = 1440;
  await ev(`__w.farm.beds=[{crop:'carrot',ripe:__w.t+${D},seed:'carrot'},{crop:'wheat',ripe:__w.t+${2 * D},seed:'wheat'},{crop:'pumpkin',ripe:__w.t+${3 * D},seed:'pumpkin'}]`); await put('farm', 8.5, 8.5); await wait(500); await shot(at + 'half');
  await ev('for(const b of __w.farm.beds)b.ripe=__w.t'); await put('farm', 8.5, 8.5); await wait(500); await shot(at + 'ripe');
  await open(plot(0), '거두고 다시 심기'); await press('거두고 다시 심기'); await until('__w.farm.bag.carrot===1', 30000);
  await ev('__w.farm.bag.wheat=1'); await put('village', 15.5, 10.5); await press('내 정보'); await wait(1200); await shot(at + 'info');
  await open("h.f!==null&&w.furn.find(f=>f.id===h.f)?.kind==='stall'&&!h.p", '거둔 것 모두 팔기'); await shot(at + 'sell'); await press('거둔 것 모두 팔기'); await until('__w.farm.bag.wheat===0', 30000); await press('일지'); await wait(300); await shot(at + 'sold');
  console.log(await ev('JSON.stringify([__w.gold,__w.farm,__w.log.slice(0,6).map(l=>l.text)])'));
};
