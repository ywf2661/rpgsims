// 새 건물 뒤를 지나갈 때만 건물이 흐려지는지 본다. 빵집을 다 지어 두고 내가 광장 의자 곁, 빵집 바로 뒤, 앞에 선다
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=__w.day*1440-1440+660;__w.town.built=[{k:'bakery',at:0,open:true}];window.__at=[13.5,15.5];setInterval(()=>{__w.idle=0;__w.orders=[];for(const p of __w.people){if(p.id!=='me'){p.hidden='home';continue}Object.assign(p,{place:'village',x:__at[0],z:__at[1],dir:0.6,on:null,seat:null,anim:'idle',steps:[{k:'stay',anim:'idle',dur:999}]})}},50)`);
  for (const [name, x, z] of [['bench', 13.5, 15.5], ['back', 18.5, 17.5], ['front', 18, 21]]) {
    await ev(`window.__at=[${x},${z}]`); await wait(1500); await shot(at + name);
  }
};
