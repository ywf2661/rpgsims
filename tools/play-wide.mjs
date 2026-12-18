// 넓어지는 마을: 처음 숲, 오솔길, 나무 베는 날, 걷어 낸 아침(그루터기), 사흘 뒤, 앞쪽. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const put = (x, z) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'village',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  const far = async () => { for (let i = 0; i < 3; i++) await press('멀리 보기'); };
  const pick = async (k) => { await ev(`__w.town.stage++;__w.town.due=__w.day;__w.ask='build'`); await until("!!document.querySelector('.menu.ask')", 20000); await press(k); await wait(500); };
  // 다음 날 h시
  const next = (h) => ev(`__w.t=(__w.day)*1440+${h}*60`);
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=1;__w.gold=200;__w.greet=1;__w.ev.next=1e8;__w.foes=[];setInterval(()=>{__w.idle=0;if(__w.ask&&__w.ask!=='build')__w.ask=null;__w.plea=null;for(const p of __w.people)p.food=p.sleep=100},50)`);
  await put(22.5, 12.5); await wait(2500); await shot(at + 'wide-start');
  await put(34.5, 10.5); await wait(2500); await shot(at + 'wide-trail');
  await far(); await put(20.5, 14.5); await wait(2500); await shot(at + 'wide-start-far');
  await press('가까이 보기'); await press('가까이 보기'); await press('가까이 보기');
  await put(10.5, 9.5); await pick('빵집');
  await put(25.5, 9.5); await wait(16000); await shot(at + 'wide-chop');
  console.log(await ev("JSON.stringify(__w.people.filter(p=>p.anim==='use').map(p=>[p.id,Math.floor(p.x),Math.floor(p.z)]))"));
  await next(7); await until("__w.log.some(l=>l.text.includes('동쪽 숲을'))", 20000); await put(32.5, 11.5); await wait(3000); await shot(at + 'wide-east');
  await far(); await wait(1500); await shot(at + 'wide-east-far');
  await ev('__w.t+=4*1440'); await wait(2500); await shot(at + 'wide-east-later');
  await press('가까이 보기'); await press('가까이 보기'); await press('가까이 보기');
  await next(10); await put(10.5, 9.5); await pick('대장간');
  await put(16.5, 19.5); await wait(16000); await shot(at + 'wide-chop2');
  await next(7); await until("__w.log.some(l=>l.text.includes('앞쪽 숲을'))", 20000); await put(18.5, 25.5); await wait(3000); await shot(at + 'wide-front');
  await far(); await put(20.5, 22.5); await wait(2500); await shot(at + 'wide-front-far');
  console.log(await ev("JSON.stringify(__w.log.slice(0,10).map(l=>l.text))"));
};
