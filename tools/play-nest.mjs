// 새 사람의 집: 동쪽 땅을 연 마을에 브람이 오고, 사흘 뒤 짓기 시작 → 뼈대, 벽, 이사, 집 안. 넘기는 값: 그림 이름 앞
export default async ({ go, shot, ev, until, press, wait, arg }) => {
  const at = arg[0] ?? '';
  const put = (x, z, place = 'village') => ev(`(()=>{const m=__w.people.find(p=>p.id==='me');m.steps=[];m.on=null;m.seat=null;Object.assign(m,{place:'${place}',x:${x},z:${z},food:100,sleep:100,hidden:''});__w.orders=[];__w.busy=false;__w.idle=0})()`);
  const far = async () => { for (let i = 0; i < 3; i++) await press('멀리 보기'); };
  const near = async () => { for (let i = 0; i < 3; i++) await press('가까이 보기'); };
  await go(''); await until("!!document.querySelector('.make')");
  await press('무작위'); await press('모험 시작'); await until('!!window.__w');
  await ev(`__w.t=600;__w.day=1;__w.gold=200;__w.greet=1;__w.ev.next=1e8;__w.foes=[];setInterval(()=>{__w.idle=0;if(__w.ask&&__w.ask!=='build')__w.ask=null;__w.plea=null;for(const p of __w.people)p.food=p.sleep=100},50)`);
  // 동쪽 땅이 열리고 브람이 와 있다
  await ev(`(async()=>{const c=await import('/src/sim/comer.ts');const id='bram';c.come(__w,id);__w.told['welcome:'+id]=__w.day;__w.town.stage=1;__w.town.built.push({k:'bakery',at:__w.t-3*1440,open:true});})()`);
  await put(30.5, 9.5); await wait(2500); await shot(at + 'nest-sites');
  // 사흘 뒤 아침: 짓기 시작
  await ev(`__w.t=3*1440+9*60`); await until("!!__w.nest.bram", 20000); await wait(12000); await shot(at + 'nest-frame');
  await ev(`__w.t=__w.nest.bram.at+1440+30`); await wait(4000); await shot(at + 'nest-walls');
  await ev(`__w.t=__w.nest.bram.at+2*1440+1`); await until('__w.nest.bram.in', 20000); await put(29.5, 8.5); await wait(14000); await shot(at + 'nest-moved');
  await far(); await wait(1500); await shot(at + 'nest-far');
  await near();
  await put(5.5, 1.5, 'nest1'); await wait(2500); await shot(at + 'nest-inside');
  console.log(await ev("JSON.stringify(__w.log.slice(0,8).map(l=>l.text))"));
  console.log(await ev("JSON.stringify(__w.people.filter(p=>p.say).map(p=>[p.id,p.say]))"));
};
