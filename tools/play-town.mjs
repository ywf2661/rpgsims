// 마을 살림: 살림 창, 곳간에 보태기, 커지기, 모여서 고르기, 짓는 세 모습, 새 건물 메뉴. 넘기는 값: 그림 이름 앞, 첫 건물, 둘째 건물
export default async ({ go, shot, ev, until, press, tap, key, wait, arg }) => {
  const at = arg[0] ?? '';
  const [one, two] = [arg[1] ?? '빵집', arg[2] ?? '대장간'];
  const menu = () => ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')||''");
  const put = (x, z) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'village',x:${x},z:${z},food:100,sleep:100});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  // 그 가구의 한가운데를 누른다
  const open = async (cond) => { await press('멈춤'); await wait(900); const t = await ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const l=[];for(let y=c.top+100;y<c.bottom-60;y+=10)for(let x=c.left+20;x<c.right-70;x+=10){const h=__v.hit(__w,x,y);const f=__w.furn.find(f=>f.id===h.f);if(f&&!h.p&&(${cond})&&document.elementFromPoint(x,y)?.id==='view')l.push([x,y])}return l[l.length>>1]})()`); if (!t) throw Error('못 찾음: ' + cond); await tap(...t); await wait(300); console.log(await menu()); };
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=1;__w.gold=200;__w.greet=1;__w.foes=[];setInterval(()=>{__w.idle=0;if(__w.ask&&__w.ask!=='build')__w.ask=null;for(const p of __w.people)p.food=p.sleep=100},50)`);
  await put(9.5, 9.5); await wait(2500); await shot(at + 'town-start');
  await press('마을 살림 보기'); console.log(await menu()); await shot(at + 'town-ledger'); await press('닫기');
  await ev('__w.farm.bag.wheat=1');
  await open("f.kind==='barn'"); await shot(at + 'town-barn'); await press('은화 10닢 보태기'); await press('보통'); await until('__w.town.good===3', 30000);
  await ev('__w.town.good=39;__w.t=1439;'); await until('__w.town.stage===1', 20000); await wait(400); await shot(at + 'town-grew');
  await ev('__w.t=1440+538;'); await put(13.5, 12.5); await until("[...document.querySelectorAll('.toast')].some(t=>!t.hidden&&t.textContent.includes('기다려요'))", 30000); await shot(at + 'town-call');
  for (let i = 0; i < 3; i++) { await wait(1500); } await put(10.5, 10.5);
  await until("!!document.querySelector('.menu.ask')", 60000); await wait(1200); console.log(await menu()); await shot(at + 'town-ask');
  await press(one); await wait(2500); await shot(at + 'town-said');
  await put(16.5, 21.5); await wait(4000); await shot(at + 'town-frame');
  await open("f.kind==='house'"); await shot(at + 'town-help'); await key('Escape'); await press('보통');
  await ev('__w.town.built[0].at=__w.t-1500'); await put(16.5, 21.5); await wait(2500); await shot(at + 'town-walls');
  await ev('__w.town.built[0].at=__w.t-2900'); await until('__w.town.built[0].open', 20000); await put(16.5, 21.5); await wait(1500); await shot(at + 'town-open');
  await ev('__w.farm.bag.wheat=1'); await open("f.kind==='house'"); await shot(at + 'town-shop'); await key('Escape'); await press('보통');
  await ev('__w.town.good=119;__w.t=(__w.day)*1440-1'); await until('__w.town.stage===2', 20000); await ev('__w.t=Math.floor(__w.t/1440)*1440+545'); await put(10.5, 10.5); await until("!!document.querySelector('.menu.ask')", 90000); console.log(await menu()); await press(two);
  await ev('__w.town.built[1].at=__w.t-2900'); await until('__w.town.built[1].open', 20000); await ev('__w.t=Math.floor(__w.t/1440)*1440+660'); await put(21.5, 21.5); await wait(3000); await shot(at + 'town-both');
  for (let i = 0; i < 3; i++) await press('멀리 보기'); await put(22.5, 14.5); await wait(3000); await shot(at + 'town-far');
  await put(19.5, 16.5); await wait(2500); await shot(at + 'town-behind');
  await press('마을 살림 보기'); console.log(await menu()); await press('닫기');
  console.log(await ev("JSON.stringify(__w.log.slice(0,12).map(l=>l.text))"));
};
