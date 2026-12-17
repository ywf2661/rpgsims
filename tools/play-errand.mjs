// 동료의 사정: 세라가 내 곁에 와서 오늘은 빠지고 싶다고 하는 창과, 붙잡은 뒤의 일지를 찍는다. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`(()=>{const w=__w;w.t=1440+600;w.day=2;w.party=['sera'];w.wish={sera:{k:'buy',n:0,day:2}};w.mates.sera={lv:1,xp:0,hp:40,hurt:0,errand:{day:2,k:'due'}};w.rel['me-sera']=30;for(const p of w.people){if(p.id==='me')Object.assign(p,{place:'village',x:12.5,z:10.5,steps:[{k:'stay',anim:'idle',dur:999}],on:null,seat:null,hidden:''});else if(p.id==='sera')Object.assign(p,{place:'village',x:16.5,z:10.5,steps:[],on:null,seat:null,hidden:'',food:100,sleep:100})}})()`);
  await until("__w.ask==='errand'", 60000); await wait(700);
  console.log(await ev("document.querySelector('.menu')?.innerText.replace(/\\n+/g,' | ')"));
  await shot(at + 'ask');
  await press('오늘은 같이 가자'); await wait(1500);
  console.log(await ev("JSON.stringify([__w.mates.sera.errand,__w.log[0].text])"));
  await shot(at + 'after');
};
