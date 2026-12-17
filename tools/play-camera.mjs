// 카메라: 단추, 휠이나 두 손가락, 밀기, 따라가며 보기, 나에게. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, tap, wait, send, w, arg }) => {
  const at = arg[0] ?? '';
  const touch = w < 700;
  const ok = (name, v) => console.log(v ? '맞음' : '틀림', name);
  // 나에게서 땅 한 칸이 화면에서 몇 픽셀인지, 한가운데가 어디인지
  const look = () => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const x=c.left+c.width/2,y=c.top+c.height/2;const a=__v.floor(x,y),b=__v.floor(x+100,y);return {x:a.x,z:a.z,wide:Math.hypot(a.x-b.x,a.z-b.z)*c.width/100,px:x,py:y}})()`);
  const away = () => ev("[...document.querySelectorAll('.eye button')].some(b=>b.textContent==='나에게'&&!b.hidden)");
  const me = "__w.people.find(p=>p.id==='me')";
  const fin = "__w.people.find(p=>p.id==='fin')";
  const orders = () => ev(`__w.orders.length+(document.querySelector('.menu')?1:0)`);
  const swipe = async (x0, y0, x1, y1) => {
    const n = 8;
    const at = (i) => ({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n });
    if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(0)] }); for (let i = 1; i <= n; i++) await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(i)] }); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at(0), button: 'left', clickCount: 1 }); for (let i = 1; i <= n; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at(i), button: 'left', buttons: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at(n), button: 'left', clickCount: 1 }); }
  };
  // 두 손가락 사이가 a에서 b로. 한 손가락을 먼저 떼고 조금 움직인 뒤 마저 뗀다
  const pinch = async (x, y, a, b) => {
    const two = (d) => [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }];
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [two(a)[0]] });
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: two(a) });
    for (let i = 1; i <= 8; i++) await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: two(a + ((b - a) * i) / 8) });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [two(b)[0]] });
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - b - 30, y: y + 20, id: 1 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=1;__w.greet=1;__w.foes=[];setInterval(()=>{__w.idle=0;for(const p of __w.people){p.food=p.sleep=p.social=100;if(p.id!=='me'&&p.id!=='fin'){p.steps=[];p.hidden='home'}}if(window.__pin){const q=${fin};q.steps=[];q.on=null;q.hidden=null;q.say='';Object.assign(q,window.__pin)}},50)`);
  await ev(`(()=>{const m=${me};m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'village',x:14.5,z:10.5});__w.orders=[];__w.busy=false;window.__pin={place:'village',x:17.5,z:10.5}})()`);
  await wait(2500);
  const a = await look(); await shot(at + 'cam-base');
  await press('가까이 보기'); await press('가까이 보기'); await wait(200);
  const b = await look(); await shot(at + 'cam-near');
  ok('단추로 가까워진다', Math.abs(a.wide / b.wide - 1.69) < 0.05); ok('확대해도 나를 따라간다', !(await away()));
  for (let i = 0; i < 12; i++) await press('가까이 보기'); await wait(1200); const n = await look(); await shot(at + 'cam-max');
  for (let i = 0; i < 14; i++) await press('멀리 보기'); await wait(1200); const f = await look(); await shot(at + 'cam-far');
  ok(`가장 먼 폭 ${f.wide.toFixed(1)}칸, 가장 가까운 폭 ${n.wide.toFixed(1)}칸`, Math.abs(f.wide / n.wide - 3) < 0.05);
  if (touch) { await pinch(a.px, a.py, 40, 80); await wait(300); const p = await look(); ok('두 손가락으로 두 배', Math.abs(f.wide / p.wide - 2) < 0.1); ok('뗄 때 누르거나 밀리지 않는다', !(await orders()) && !(await away())); }
  else { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: a.px, y: a.py, deltaX: 0, deltaY: -400 }); await wait(300); const p = await look(); ok('휠로 가까워진다', p.wide < f.wide * 0.7); }
  await wait(800);
  const c = await look();
  const under = `(()=>{const g=__v.floor(${a.px + 60},${a.py + 20});return [g.x,g.z]})()`; const held = await ev(under);
  await swipe(a.px + 60, a.py + 20, a.px - 40, a.py + 70); await wait(200);
  const d = await look(); const now = await ev(`(()=>{const g=__v.floor(${a.px - 40},${a.py + 70});return [g.x,g.z]})()`);
  ok('잡은 땅이 손가락을 따라온다', Math.hypot(now[0] - held[0], now[1] - held[1]) < 0.1); ok('밀어도 걸어가지 않는다', !(await orders())); ok('나에게 단추가 뜬다', await away()); await shot(at + 'cam-pan');
  for (let i = 0; i < 12; i++) await swipe(a.px - 80, a.py - 80, a.px + 80, a.py + 80);
  const e = await look(); ok(`끝까지 밀어도 장소 안 (${e.x.toFixed(1)}, ${e.z.toFixed(1)})`, e.x > -1.2 && e.z > -1.2); await shot(at + 'cam-edge');
  await press('나에게'); await wait(1800); const g = await look(); ok('나에게 돌아온다', Math.hypot(g.x - c.x, g.z - c.z) < 0.4 && !(await away()));
  await press('멈춤'); await wait(600); // 짚는 사이에 움직이지 않게
  const spot = await ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const l=[];for(let y=c.top+120;y<c.bottom-60;y+=8)for(let x=c.left+20;x<c.right-70;x+=8)if(__v.hit(__w,x,y).p?.id==='fin'&&document.elementFromPoint(x,y)?.id==='view')l.push([x,y]);return l.length&&[0,1].map(i=>l.reduce((n,q)=>n+q[i],0)/l.length)})()`);
  await tap(...spot); await wait(300); await shot(at + 'cam-menu'); await press('따라가며 보기'); await press('보통'); await ev("window.__pin.x=24.5;window.__pin.z=14.5"); await wait(2500);
  const q = await look(); ok('다른 사람을 따라간다', q.x > c.x + 5 && (await away()) && !(await orders())); await press('멀리 보기'); await wait(200); ok('축소해도 안 풀린다', await away()); await shot(at + 'cam-who');
  await ev("window.__pin.place='tavern';window.__pin.x=5.5;window.__pin.z=5.5"); await wait(2000); ok('떠나면 나에게 돌아온다', !(await away()) && Math.abs((await look()).x - c.x) < 0.6);
  await ev("window.__pin=null"); await ev(`Object.assign(${me},{place:'tavern',x:9.5,z:6.5,steps:[]})`); await wait(800); for (let i = 0; i < 14; i++) await press('멀리 보기'); await wait(600); await shot(at + 'cam-inn');
  for (let i = 0; i < 14; i++) await press('가까이 보기'); await wait(1500); await shot(at + 'cam-inn-near');
  console.log(JSON.stringify(await ev("(()=>{const r=[...document.querySelectorAll('.eye button')].map(b=>b.getBoundingClientRect());return r.map(b=>[b.width,b.height])})()")));
};
