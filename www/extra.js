const menu=document.createElement('div'),page=document.createElement('div');menu.id='menu';page.id='page';menu.hidden=page.hidden=true;document.body.append(menu,page);
let clock;
const closePage=()=>{clearInterval(clock);page.hidden=true};
function open(title,html){menu.hidden=true;page.hidden=false;page.innerHTML=`<button id="bk">Back</button><h2>${esc(title)}</h2>${html}`;$('#bk').onclick=closePage}
const card=h=>`<div class="item">${h}</div>`,opts=a=>a.map((v,i)=>`<option value="${i}">${esc(v)}</option>`).join('');
const pct=x=>{const m=x.result.match(/: (-?[\d.]+)\/(\d+)/);return Math.round(m[1]/m[2]*100)};
const mine=()=>items.filter(x=>x.result&&!x.test);
const today=()=>new Date().toLocaleDateString('en-CA').split('-').reverse().join('/');
function grade(a,k,exam){const [p,m]=EXAMS[exam],wrong=[],blank=[];let r=0;
  k.forEach((v,i)=>!a[i]?blank.push(i+1):a[i]==v?r++:wrong.push(`${i+1} (${a[i]=='M'?'two marked':a[i]}, correct ${v})`));
  const score=r*p-wrong.length*m;return{score,wrong,blank,result:`${exam}: ${score}/${k.length*p}. Right ${r}, wrong ${wrong.length}, blank ${blank.length}`}}
const needKey=()=>keys.length?false:(tell('First save an answer key in Check OMR.'),true);

function analysis(){const list=mine(),ch={},why={};
  list.forEach(x=>Object.values(x.tags||{}).forEach(t=>{if(t.ch)ch[t.ch]=(ch[t.ch]||0)+1;if(t.why)why[t.why]=(why[t.why]||0)+1}));
  const goal=get('goal',80),avg=list.length?Math.round(list.reduce((s,x)=>s+pct(x),0)/list.length):0;
  const bars=(o)=>{const e=Object.entries(o).sort((a,b)=>b[1]-a[1]),max=e[0]?.[1];return e.map(([n,v])=>`${esc(n)}: ${v}<div class="bar" style="width:${v/max*100}%"></div>`).join('')||'Tag your mistakes to see this.'};
  open('My analysis',card(`Average ${avg}%, target ${goal}%${list.length?`, ${Math.max(goal-avg,0)}% to go`:''}<label>Change target %<input id="goal" type="number" value="${goal}"></label>`)+
    card('<b>Weak chapters</b><br>'+bars(ch))+card('<b>Why answers went wrong</b><br>'+bars(why))+
    list.map(x=>card(`<b>${pct(x)}%</b> ${esc(x.title)} <small>${x.date}</small><div class="bar" style="width:${Math.max(pct(x),1)}%"></div>`)).join(''));
  $('#goal').onchange=e=>{put('goal',+e.target.value);analysis()}}

function tagList(){const list=mine().filter(x=>x.wrong?.length);
  open('Tag mistakes',list.map((x,i)=>`<button data-i="${i}">${esc(x.title)} (${x.date})</button>`).join('')||card('No mistakes saved yet.'));
  page.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const x=list[b.dataset.i],W=['','Concept','Hurry','Guess'];x.tags??={};
    open(x.title,x.wrong.map(w=>{const q=parseInt(w),t=x.tags[q]||{};return card(`Q${esc(w)}<input data-q="${q}" placeholder="Chapter" value="${esc(t.ch||'')}"><select data-w="${q}">${W.map(v=>`<option value="${v}" ${v==t.why?'selected':''}>${v||'Reason'}</option>`).join('')}</select>`)}).join('')+'<button class="p" id="sv">Save tags</button>');
    $('#sv').onclick=()=>{page.querySelectorAll('[data-q]').forEach(i=>x.tags[i.dataset.q]={ch:i.value.trim(),why:page.querySelector(`[data-w="${i.dataset.q}"]`).value});persist();analysis()}})}

function practice(){if(needKey())return;
  open('Practice with timer',`<label>Answer key<select id="pk">${opts(keys.map(k=>k.name))}</select></label><label>Exam<select id="pe">${opts(Object.keys(EXAMS))}</select></label><label>Minutes<input id="pm" type="number" value="30"></label><button class="p" id="go">Start</button>`);
  $('#go').onclick=()=>{const k=keys[$('#pk').value],exam=Object.keys(EXAMS)[$('#pe').value];let end=Date.now()+(+$('#pm').value||30)*6e4;
    open(k.name,'<h3 id="time"></h3>'+k.answers.map((_,i)=>card(`Q${i+1} `+[...'ABCD'].map(o=>`<label class="c"><input type="radio" name="q${i}" value="${o}">${o}</label>`).join(''))).join('')+'<button class="p" id="fin">Submit</button>');
    const finish=()=>{clearInterval(clock);const g=grade(k.answers.map((_,i)=>page.querySelector(`[name=q${i}]:checked`)?.value||''),k.answers,exam);
      items.unshift({title:k.name+' (practice)',sub:'Other',uri:`p_${Date.now()}.jpg`,img:'',date:today(),result:g.result,wrong:g.wrong,blank:g.blank});persist();show();
      closePage();tell(g.result)};
    $('#fin').onclick=finish;
    clock=setInterval(()=>{const s=Math.max(0,Math.round((end-Date.now())/1000));$('#time').textContent=`Time left ${s/60|0}:${String(s%60).padStart(2,'0')}`;if(!s)finish()},500)}}

async function batch(){if(needKey())return;menu.hidden=true;
  if(!await modal(`<h3>Batch check</h3><input id="bt" placeholder="Test name"><select id="bk2">${opts(keys.map(k=>k.name))}</select><select id="be">${opts(Object.keys(EXAMS))}</select>`,['Start']))return;
  const test=$('#bt').value.trim()||'Class test '+today(),k=keys[$('#bk2').value].answers,exam=Object.keys(EXAMS)[$('#be').value];
  while(await modal(`<h3>${esc(test)}</h3><input id="rn" placeholder="Roll number"><input id="sn" placeholder="Student name">`,['Scan sheet'])){
    const roll=$('#rn').value.trim(),name=$('#sn').value.trim()||'Student';
    const c=await photo();if(!c)continue;const a=await readSheet(c,k.length);if(!a)continue;
    if(!await modal('<h3>Check what was read</h3>'+a.map((v,i)=>`<label class="row">${i+1}<select data-i="${i}">${['','A','B','C','D','M'].map(o=>`<option value="${o}" ${o==v?'selected':''}>${o||'Blank'}</option>`).join('')}</select></label>`).join(''),['Save result']))continue;
    d.querySelectorAll('[data-i]').forEach(s=>a[s.dataset.i]=s.value);
    const g=grade(a,k,exam);
    try{items.unshift({title:`${test} - ${name}`,test,name,roll,sub:'Other',uri:await save(c,`${test} ${roll} ${name}`),img:thumb(c),date:today(),result:g.result,score:g.score,wrong:g.wrong,blank:g.blank});await persist();await tell(`${name}: ${g.result}`)}
    catch(e){await tell('Could not save. Check the folder.')}}
  report()}

function report(){const tests=[...new Set(items.filter(x=>x.test).map(x=>x.test))];
  open('Class report',tests.map((t,i)=>`<button data-i="${i}">${esc(t)}</button>`).join('')||card('No class tests yet. Use Batch check.'));
  page.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const t=tests[b.dataset.i],l=items.filter(x=>x.test==t).sort((a,b)=>b.score-a.score),n={};
    l.forEach(x=>x.wrong.forEach(w=>n[parseInt(w)]=(n[parseInt(w)]||0)+1));
    const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0],rank=x=>l.findIndex(y=>y.score==x.score)+1;
    open(t,card(`Students ${l.length}, average ${(l.reduce((s,x)=>s+x.score,0)/l.length).toFixed(2)}<br>${top?`Most wrong: Q${top[0]} (${top[1]} students)`:'No wrong answers'}`)+
      l.map(x=>card(`<b>Rank ${rank(x)}</b> ${esc(x.name)}, roll ${esc(x.roll)}<br>${esc(x.result)}`)).join('')+'<button class="p" id="csv">Export to Excel (CSV)</button>');
    $('#csv').onclick=async()=>{const cell=v=>`"${String(v).replace(/^([=+@]|-(?!\d))/,"'$1").replace(/"/g,'""')}"`;
      const csv='\ufeff'+[['Rank','Roll','Name','Marks','Result'],...l.map(x=>[rank(x),x.roll,x.name,x.score,x.result])].map(r=>r.map(cell).join(',')).join('\r\n');
      try{const r=await F.save({tree:folder.uri,type:'text/csv',name:t.replace(/[^\p{L}\p{N} _-]/gu,'')+'.csv',data:btoa(String.fromCharCode(...new TextEncoder().encode(csv)))});
        await F.share({text:t,uri:r.uri,type:'text/csv'})}catch(e){tell('Export failed.')}}})}

async function marking(){menu.hidden=true;
  if(!await modal('<h3>Own marking</h3><label>Marks for right<input id="mp" type="number" step="0.25" value="1"></label><label>Marks cut for wrong<input id="mm" type="number" step="0.25" value="0"></label>',['Save']))return;
  const v=[Math.abs(+$('#mp').value)||1,Math.abs(+$('#mm').value)];EXAMS.Custom=v;put('custom',v);tell('Custom is now in the exam list.')}
if(get('custom',null))EXAMS.Custom=get('custom');

const M={Student:[['My analysis',analysis],['Tag mistakes',tagList],['Practice with timer',practice]],Teacher:[['Batch check',batch],['Class report',report],['Own marking',marking]]};
menu.innerHTML='<nav></nav>';
for(const [h,l] of Object.entries(M)){const t=document.createElement('button');t.textContent=h;t.className='p';const box=document.createElement('div');box.hidden=true;t.onclick=()=>box.hidden=!box.hidden;
  l.forEach(([n,f])=>{const b=document.createElement('button');b.textContent=n;b.onclick=f;box.append(b)});menu.firstChild.append(t,box)}
menu.onclick=e=>{if(e.target==menu)menu.hidden=true};
$('#mb').onclick=()=>menu.hidden=false;
let sx,sy,left;
addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;left=main.scrollLeft<9},{passive:true});
addEventListener('touchend',e=>{const x=e.changedTouches[0].clientX-sx,y=Math.abs(e.changedTouches[0].clientY-sy);
  if(d.open||!page.hidden||y>60)return;if(x>80&&(left||sx<50))menu.hidden=false;if(x<-60)menu.hidden=true},{passive:true});
