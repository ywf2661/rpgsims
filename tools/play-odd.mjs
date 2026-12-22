// 별과 호박: 밤 광장의 별과 묻는 창, 그대로 둔 별, 아젤의 등불, 밭의 큰 호박과 묻는 창, 호박집. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const put = (x, z, place = 'village') => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[{k:'stay',anim:'idle',dur:30,mins:true}];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  const start = (k, day, h) => ev(`(async()=>{const e=await import('/src/sim/event.ts');__w.ask=null;__w.vis=[];__w.t=(${day}-1)*1440+${h}*60;__w.day=${day};const s=e.KINDS['${k}'].spot(__w);__w.ev.on={k:'${k}',step:'on',t:__w.t,...s};})()`);
  const log = async (k) => console.log(k, await ev(`JSON.stringify([__w.ask,__w.ev.star,__w.ev.pump,__w.ev.then,__w.log.slice(-2).map(l=>l.text)])`));
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.gold=200;__w.greet=99;__w.ev.next=1e9;__w.foes=[];setInterval(()=>{__w.idle=0;__w.plea=null;__w.people.find(p=>p.id==='me').sleep=100},50)`);

  await start('star', 3, 19.5); await put(16.5, 16.5); await wait(2500); await shot(at + 'odd-star-ask'); await log('star-ask');
  await press('그대로 둔다'); await until('!__w.ev.on', 30000); await wait(1500); await shot(at + 'odd-star-stone'); await log('star-stone');
  await ev(`__w.ev.star={c:'lamp',t:__w.t};__w.t=3*1440+21*60;__w.day=4`); await put(16.5, 17.5); await wait(2000); await shot(at + 'odd-lamp'); await log('lamp');

  await ev(`__w.farm.beds[1]={crop:'pumpkin',ripe:5*1440,seed:'pumpkin'}`);
  await start('pumpkin', 5, 10); await put(7.5, 9.5, 'farm'); await wait(2500); await shot(at + 'odd-pumpkin-ask'); await log('pumpkin-ask');
  await press('속을 파서 집을 만든다'); await until('!__w.ev.on', 30000); await wait(1500); await shot(at + 'odd-pumpkin-house'); await log('pumpkin-house');
};
