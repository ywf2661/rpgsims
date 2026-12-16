// 대본: 괴물이 치고, 맞고, 쓰러지는 모습을 가까이서 잇달아 찍는다. 인자: 괴물 번호(0 슬라임, 2 박쥐, 5 대왕)
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const n = +(arg[0] ?? 0);
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`(()=>{const m=__w.people.find(p=>p.id==='me');const f=__w.foes[${n}];m.place='meadow';m.x=f.x-1;m.z=f.z+1;__w.t=600;__w.hp=9999;})()`);
  await until('!!__w.fight', 20000);
  for (let i = 0; i < 8; i++) { await wait(350); await shot(`b${n}-${i}`); }
  await ev(`(()=>{const f=__w.foes.find(f=>f.id===${n});if(f)f.hp=1})()`);
  for (let i = 0; i < 8; i++) { await wait(250); await shot(`d${n}-${i}`); }
};
