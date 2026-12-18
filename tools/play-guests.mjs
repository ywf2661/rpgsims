// 손님: 주점의 용사 파티와 묻는 창, 광장의 떠돌이 상인과 묻는 창, 수상한 씨앗에서 난 것(밤), 관리와 마을 이름. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const put = (x, z, place = 'village') => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[{k:'stay',anim:'idle',dur:30,mins:true}];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  // k를 벌인다. 손님은 그 자리에 바로 선다
  const start = (k, day, h, more = '{}') => ev(`(async()=>{const e=await import('/src/sim/event.ts');__w.ask=null;__w.vis=[];__w.t=(${day}-1)*1440+${h}*60;__w.day=${day};const s=e.KINDS['${k}'].spot(__w);__w.ev.on={k:'${k}',step:'on',t:__w.t,...s,...${more}};})()`);
  const log = async (k) => console.log(k, await ev(`JSON.stringify([__w.ask,__w.vis.map(g=>[g.id,g.place,g.anim,g.say]),document.querySelector('header .now')?.textContent])`));
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.gold=200;__w.greet=99;__w.ev.next=1e9;__w.foes=[];setInterval(()=>{__w.idle=0;__w.plea=null;__w.people.find(p=>p.id==='me').sleep=100},50)`);

  await start('band', 3, 18.2); await put(1.5, 7.5, 'tavern'); await wait(9000); await shot(at + 'guests-band'); await log('band');
  await put(6.5, 6.5, 'tavern'); await wait(2500); await shot(at + 'guests-band-ask'); await log('band-ask'); await press('밥을 산다'); await wait(6000); await shot(at + 'guests-band-treat'); await log('band-treat');

  await start('peddler', 4, 11, "{seed:'gold'}"); await put(17.5, 15.5); await wait(7000); await shot(at + 'guests-peddler'); await log('peddler');
  await put(12.5, 12.5); await wait(2500); await shot(at + 'guests-peddler-ask'); await log('peddler-ask'); await press('씨앗을 산다'); await wait(3000);

  await ev(`__w.ask=null;__w.ev.on=null;__w.vis=[];__w.t=4*1440+20*60;__w.day=5;__w.farm.beds=[{crop:'gold',ripe:0,seed:null},{crop:'glow',ripe:0,seed:null},{crop:'weed',ripe:0,seed:null}]`);
  await put(8.5, 9.5, 'farm'); await wait(5000); await shot(at + 'guests-farm'); await log('farm');

  await ev(`__w.town.stage=2;__w.ev.last.fire=0`);
  await start('clerk', 6, 10); await put(10.5, 13.5); await wait(2500); await shot(at + 'guests-clerk-ask'); await log('clerk-ask');
  await press('그을음골'); await until('!!__w.ev.name'); await wait(1500); await shot(at + 'guests-named'); await log('named');
};
