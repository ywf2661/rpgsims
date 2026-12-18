// 가게 안: 두 빈터에 넘긴 가게를 지어 연 마을에서 마을 앞, 가게 안 둘을 찍는다. 넘기는 값: 그림 이름 앞, 가게 둘(예: bakery,inn)
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const ks = (arg[1] ?? 'bakery,smithy').split(',');
  const put = (x, z, place = 'village') => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=1;__w.gold=200;__w.greet=1;__w.ev.next=1e8;__w.foes=[];setInterval(()=>{__w.idle=0;if(__w.ask)__w.ask=null;__w.plea=null;__w.people.find(p=>p.id==='me').sleep=100},50)`);
  await ev(`(async()=>{const t=await import('/src/sim/town.ts');__w.town.stage=2;__w.town.built=${JSON.stringify(ks)}.map(k=>({k,at:__w.t-3*1440,open:true}));t.raise(__w);for(const p of __w.people)if(p.id!=='me')p.food=40;})()`);
  await put(21.5, 22.5); await wait(15000); await shot(at + 'shops-front');
  for (const [i, k] of ks.entries()) {
    await put(5.5, 2.5, `shop${i + 1}`); await wait(4000); await shot(at + 'shops-' + k);
    console.log(k, await ev(`JSON.stringify([__w.people.filter(p=>p.place==='shop${i + 1}').map(p=>[p.id,p.anim]),document.querySelector('.place, .where')?.textContent])`));
  }
};
