// 내 집을 찍는다: 모양 셋 × 단계 셋의 방 안, 마을에서 본 바깥 집, 돌집의 2층 침실, 집 안에서 단계가 오를 때
// node --experimental-websocket tools/play.mjs 390 844 tools/play-home.mjs h-   (넓은 화면은 1280 800 … hw-)
// 둘째 값: rooms(방과 바깥만), ui(만들기와 내 정보만), deco(물건을 다 놓은 방). 없으면 다
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const only = arg[1] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  if (only !== 'rooms' && only !== 'deco') {
    await press('겉모습'); await wait(400);
    await ev(`document.querySelector('.panel').scrollTop=1e5`); await wait(300);
    await shot(at + 'make-house');
  }
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.ev.next=1e9;__w.idle=0;window.__at=null;setInterval(()=>{__w.idle=0;__w.orders=[];if(!__at)return;const m=__w.people.find(p=>p.id==='me');Object.assign(m,{place:__at[0],x:__at[1],z:__at[2],dir:0.4,on:null,seat:null,anim:'idle',steps:[{k:'stay',anim:'idle',dur:999}]})},50)`);
  const put = (place, x, z) => ev(`window.__at=['${place}',${x},${z}]`);
  await ev(`__w.t=(__w.day-1)*1440+11*60`);

  // deco: 나무집과 돌집에 물건을 표 차례로 놓고 1층과 2층을 찍는다
  if (only === 'deco') {
    for (const [house, tier, wall, floor] of [[1, 2, 'sage', 'walnut'], [0, 3, 'stone', 'tile']]) {
      await ev(`(async()=>{const H=await import('/src/sim/home.ts');const D=await import('/src/sim/deco.ts');const {ITEMS}=await import('/src/data/decor.ts');__w.hero.house=${house};__w.home.tier=${tier};H.settle(__w);__w.gold=1e6;const d=D.begin(__w);for(const k of Object.keys(ITEMS)){if(ITEMS[k].tier>${tier})continue;for(const fl of ['home','upstairs'])if(fl==='home'||${tier}>=3)D.add(__w,d,k,fl)}D.paint(__w,d,'wall','${wall}');D.paint(__w,d,'floor','${floor}');D.finish(__w,d);window.__deco=H.homeItems(__w).length})()`); await wait(600);
      await put('home', 2.5, 5.5); await wait(1500);
      await shot(`${at}deco-${tier}`);
      if (tier === 3) { await put('upstairs', 1.5, 3.5); await wait(1500); await shot(`${at}deco-up`); }
    }
    return;
  }
  if (only !== 'ui') {
    for (const house of [0, 1, 2]) for (const tier of [1, 2, 3]) {
      await ev(`(async()=>{const H=await import('/src/sim/home.ts');__w.hero.house=${house};__w.home.tier=${tier};H.settle(__w)})()`); await wait(300);
      await put('home', 3.5, 3.5); await wait(1500);
      await shot(`${at}room-${house}-${tier}`);
      await put('village', 4.5, 19.5); await wait(1500);
      await shot(`${at}out-${house}-${tier}`);
      if (tier === 3) { await put('upstairs', 3.5, 3.5); await wait(1500); await shot(`${at}up-${house}`); }
    }
    // 집 안에 있는 동안 단계가 오른다
    await ev(`__w.hero.house=0;__w.home.tier=1`); await put('home', 3.5, 3.5); await wait(1500);
    await ev(`__w.home.tier=2`); await wait(1200);
    await shot(at + 'grew-inside');
  }
  if (only !== 'rooms') {
    await ev(`__w.home.tier=1;__w.gold=640;__w.mats={scrap:9}`);
    await put('village', 12.5, 12.5);
    await press('내 정보'); await wait(500);
    await press('나무집으로 늘리기'); await wait(400);
    await ev(`document.querySelector('.home').scrollIntoView({block:'start'})`); await wait(300);
    await shot(at + 'info-short');
    await ev(`(async()=>{const W=await import('/src/sim/world.ts');__w.town.stage=1;__w.gold=1200;__w.mats={scrap:17,scale:1};for(const [id,v] of [['dorga',30],['sera',40]])__w.rel[W.pk('me',id)]=v})()`); await wait(800);
    await ev(`document.querySelector('.home').scrollIntoView({block:'start'})`); await wait(300);
    await shot(at + 'info-ready');
    await press('맡기기'); await wait(600);
    await ev(`document.querySelector('.home').scrollIntoView({block:'start'})`); await wait(300);
    await shot(at + 'info-ordered');
  }
};
