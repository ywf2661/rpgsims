// 던전 작전: 내 정보의 작전 칸, 바꾼 뒤 다시 연 모습, 던전 준비 창의 작전 줄. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=2;__w.gold=200;__w.lv=2;__w.been.push('meadow','cave1')`);
  await press('내 정보'); await wait(500);
  await ev("document.querySelector('.plan').scrollIntoView()"); await wait(300); await shot(at + 'info');
  await ev("(()=>{const s=document.querySelector('select[aria-label=\"싸우는 태도\"]');s.value='rush';s.dispatchEvent(new Event('change'))})()");
  await ev("(()=>{const s=document.querySelector('select[aria-label=\"은화 나누기\"]');s.value='keep';s.dispatchEvent(new Event('change'))})()");
  console.log(await ev('JSON.stringify(__w.plan)'));
  await press('내 정보'); await wait(200); await press('내 정보'); await wait(400);
  await ev("document.querySelector('.plan').scrollIntoView()"); await wait(300); await shot(at + 'changed');
  console.log(await ev("[...document.querySelectorAll('.plan select')].map(s=>s.selectedOptions[0].text).join(', ')"));
  await press('지도'); await wait(300); await press('던전 1층'); await wait(400);
  console.log((await ev("document.querySelector('.menu')?.innerText||''")).replace(/\n+/g, ' | ')); await shot(at + 'prep');
};
