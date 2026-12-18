// 꾸미는 중에 다른 창(마을 살림)이 끼어들거나 메뉴를 눌러도 산 것이 남지 않는지 본다
// node --experimental-websocket tools/play.mjs 390 844 tools/play-edit-close.mjs
export default async ({ go, ev, until, press, wait, key }) => {
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.ev.next=1e9;const m=__w.people.find(p=>p.id==='me');Object.assign(m,{place:'home',x:6.5,z:5.5,steps:[]});__w.gold=500`); await wait(1200);
  const check = async (what) => console.log(what, JSON.stringify(await ev(`({panel:!!document.querySelector('.deco'),gold:__w.gold,chest:__w.furn.filter(f=>f.item==='chest').length,saved:JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>localStorage.getItem(k).includes('"seed"'))||'null'))?.home?.items?.filter(i=>i.k==='chest').length??null})`)));
  await press('꾸미기'); await press('수납'); await press('궤짝'); await wait(300);
  await ev(`document.querySelector('.now').click()`); await wait(300);
  await key('Escape'); await wait(500);
  await check('마을 살림 뒤');
  await press('꾸미기'); await press('수납'); await press('궤짝'); await wait(300);
  await press('메뉴'); await wait(800);
  await check('메뉴 뒤');
};
