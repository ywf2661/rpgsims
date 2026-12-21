// 그날의 던전 층: 1층, 2층, 깊은 층 셋(변종), 다음 날 바뀐 1층. 넘기는 값은 그림 이름 앞에 붙는다
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  const put = (place) => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];Object.assign(m,{place:'${place}',x:1.5,z:6.5,food:100,sleep:100});__w.orders=[];__w.fight=null;__w.calm=999;__w.foes.forEach(f=>f.mad=false)})()`);
  await ev(`__w.t=1440+600;__w.day=2;__w.lv=3;__w.dawn=1`);
  await put('cave1'); await wait(1500); await press('−'); await press('−'); await wait(600); await shot(at + 'cave1');
  console.log(await ev("JSON.stringify(__w.foes.filter(f=>f.place==='cave1').map(f=>f.kind))"));
  await put('cave2'); await wait(1500); await shot(at + 'cave2');
  await ev(`__w.deep.open=5`);
  for (const c of ['cave3', 'cave4', 'cave5']) { await put(c); await ev(`(()=>{const m=__w.people.find(p=>p.id==='me');const f=__w.foes.filter(q=>q.place==='${c}');const b=f.at(-1);Object.assign(m,{x:b.x-4,z:b.z})})()`); await wait(1500); await shot(at + c); }
  await ev(`__w.dawn=2`); await put('cave1'); await wait(1500); await shot(at + 'next');
};
