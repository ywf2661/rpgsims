// 계절: 계절마다 마을, 넓게 본 마을, 초원, 밭, 그리고 계절 첫날 일지와 겨울 밭 메뉴. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, tap, key, wait, arg }) => {
  const at = arg[0] ?? '';
  const put = (place, x, z) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.gold=200;__w.greet=99;__w.ev.next=1e9;__w.foes=[];setInterval(()=>{__w.idle=0;__w.ask=null;__w.plea=null;for(const p of __w.people)p.food=p.sleep=100},50)`);
  for (const [name, day] of [['spring', 1], ['summer', 8], ['fall', 15], ['winter', 22]]) {
    await ev(`__w.t=${day - 1}*1440+11*60-1;__w.day=${day - 1 || 1}`); // 그 계절 첫날 11시 바로 앞: 날이 넘어가며 첫날 일지를 적는다
    await put('village', 20.5, 12.5); await wait(2500); await shot(`${at}season-${name}-village`);
    for (let i = 0; i < 3; i++) await press('멀리 보기');
    await wait(1500); await shot(`${at}season-${name}-far`);
    for (let i = 0; i < 3; i++) await press('가까이 보기');
    await put('meadow', 8.5, 10.5); await wait(2500); await shot(`${at}season-${name}-meadow`);
    await put('farm', 8.5, 8.5); await wait(2500); await shot(`${at}season-${name}-farm`);
  }
  // 겨울 밭 메뉴
  const find = (cond) => ev(`(()=>{const c=document.querySelector('#view').getBoundingClientRect();const v=__v,w=__w;for(let y=c.top+80;y<c.bottom-60;y+=9)for(let x=c.left+20;x<c.right-20;x+=9){const h=v.hit(w,x,y);if(document.elementFromPoint(x,y)?.id==='view'&&(${cond}))return [x,y]}return null})()`);
  const t = await find("h.f===w.furn.filter(f=>f.kind==='plot')[0].id&&!h.p");
  if (t) { await tap(...t); await wait(400); console.log('winter menu', await ev("document.querySelector('.menu')?.innerText||''")); await shot(`${at}season-winter-menu`); await key('Escape'); }
  await press('일지'); await wait(500); await shot(`${at}season-log`);
  console.log(await ev("JSON.stringify(__w.log.filter(l=>l.text.endsWith('이 왔다.')||l.text.endsWith('가 왔다.')).map(l=>[l.day,l.text]))"));
  console.log(await ev("document.querySelector('.top')?.innerText||document.body.innerText.slice(0,80)"));
};
