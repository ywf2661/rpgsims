// 나의 작은 바람: 아침의 세 칸, 칸을 누른 메뉴, 하러 가기, 이룬 알림과 ✓, 셋 다 빈 밤. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const log = async (k) => console.log(k, await ev(`JSON.stringify([__w.aims,__w.orders,__w.note])`));
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.gold=120;__w.greet=99;__w.ev.next=1e9;setInterval(()=>{__w.plea=null;__w.people.find(p=>p.id==='me').sleep=100},50)`);
  // 셋째 날 아침 9시, 칸을 비우고 다시 채운다
  await ev(`(async()=>{const a=await import('/src/sim/aim.ts');__w.t=2*1440+9*60;__w.day=3;__w.aims.cells=[null,null,{k:'train',day:3}];__w.aims.day=0;a.aimTick(__w);})()`);
  await wait(1500); await shot(at + 'aims-morning'); await log('morning');
  await ev(`document.querySelector('.aims button').click()`); await wait(600); await shot(at + 'aims-menu');
  await press('하러 가기'); await wait(800); await shot(at + 'aims-go'); await log('go');
  await ev(`(async()=>{const a=await import('/src/sim/aim.ts');a.did(__w,'train');})()`); await wait(400); await shot(at + 'aims-won'); await log('won');
  await ev(`__w.aims.cells=[null,null,null];__w.t=2*1440+22*60`); await wait(2600); await shot(at + 'aims-empty');
  await press('일지'); await wait(500); await shot(at + 'aims-folded');
};
