const F=Capacitor.registerPlugin('Folder'),$=s=>document.querySelector(s),d=$('#d');
const get=(k,v)=>JSON.parse(localStorage.getItem(k))??v,put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let sub='Other',keys=get('keys',[]),items=get('items',[]),folder=get('folder',null),key=[];
let day='';
// dates are kept as dd/mm/yyyy; older entries may lack leading zeros
const dmy=s=>s.split('/').map(v=>v.padStart(2,'0')).join('/');
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');

function modal(html,buttons){return new Promise(res=>{
  d.innerHTML=html;
  [...buttons,'Cancel'].forEach(t=>{const b=document.createElement('button');b.textContent=t;if(t!='Cancel')b.className='p';
    b.onclick=()=>{d.close();res(t=='Cancel'?null:t)};d.append(b)});
  d.oncancel=()=>res(null);d.showModal()})}
const tell=m=>modal(`<p>${esc(m)}</p>`,['OK']);

async function persist(){put('items',items);put('keys',keys);
  try{await F.writeBackup({tree:folder.uri,text:JSON.stringify({items,keys})})}catch(e){tell('Backup file could not be updated.')}}
// merge the folder's backup first, so it is never overwritten by an empty history
async function sync(){
  try{const r=await F.readBackup({tree:folder.uri});let n=0;
    const p=JSON.parse(r.text||'[]'),b=Array.isArray(p)?{items:p,keys:[]}:p;for(const k of b.keys||[])if(!keys.some(y=>y.name==k.name))keys.push(k);
    for(const x of b.items||[])if(!items.some(y=>y.uri==x.uri)){items.push(x);n++}
    const time=x=>+decodeURIComponent(x.uri).match(/_(\d+)\.jpg/)?.[1]||0;items.sort((p,q)=>time(q)-time(p));
    await persist();show();listKeys();return n}
  catch(e){tell('Backup could not be read. Choose the folder again.')}}
async function pickFolder(){try{folder=await F.pick()}catch(e){tell('Folder not selected');return}
  put('folder',folder);show();return sync()}

async function photo(){
  const how=await modal('<h3>Add photo</h3>',['Camera','Gallery']);if(!how)return;
  const file=await new Promise(res=>{const i=document.createElement('input');i.type='file';i.accept='image/*';
    if(how=='Camera')i.capture='environment';i.onchange=()=>res(i.files[0]);i.oncancel=()=>res();i.click()});
  if(!file)return;
  const img=await createImageBitmap(file),s=Math.min(1,1600/Math.max(img.width,img.height));
  const c=document.createElement('canvas');c.width=img.width*s;c.height=img.height*s;
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  if(blurry(c)){await tell('Photo is blurry. Please retake.');return photo()}
  return c}
function gray(c){const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data,g=new Float32Array(c.width*c.height);
  for(let i=0;i<g.length;i++)g[i]=.3*a[i*4]+.6*a[i*4+1]+.1*a[i*4+2];return g}
function blurry(c){const t=document.createElement('canvas');t.width=800;t.height=800*c.height/c.width;
  t.getContext('2d').drawImage(c,0,0,t.width,t.height);const g=gray(t),w=t.width;let s=0,q=0,n=0;
  for(let i=w+1;i<g.length-w-1;i++){const l=4*g[i]-g[i-1]-g[i+1]-g[i-w]-g[i+w];s+=l;q+=l*l;n++}
  return q/n-(s/n)**2<60}

async function save(c,title){
  if(!folder)await pickFolder();if(!folder)throw 0;
  const name=title.replace(/[^\p{L}\p{N} _-]/gu,'')+'_'+Date.now()+'.jpg';
  return (await F.save({tree:folder.uri,name,data:c.toDataURL('image/jpeg',.85).split(',')[1]})).uri}
function thumb(c){const t=document.createElement('canvas');t.width=240;t.height=240*c.height/c.width;
  t.getContext('2d').drawImage(c,0,0,t.width,t.height);return t.toDataURL('image/jpeg',.6)}
async function askTitle(){const ok=await modal('<h3>Paper title</h3><input id="ti" placeholder="Unit test chapter 3"><label>Subject<select id="su"><option>Physics</option><option>Chemistry</option><option>Maths</option><option>Biology</option><option>Other</option></select></label><label>Paper date<input id="dt" type="date" value="'+new Date().toLocaleDateString('en-CA')+'"></label>',['Next']);
  if(ok)sub=$('#su').value,day=$('#dt').value||new Date().toLocaleDateString('en-CA');
  return ok&&($('#ti').value.trim()||'Untitled')}

$('#add').onclick=async()=>{const title=await askTitle();if(!title)return;const c=await photo();if(!c)return;
  try{items.unshift({title,sub,uri:await save(c,title),img:thumb(c),date:day.split('-').reverse().join('/')});persist();show()}
  catch(e){tell('Could not save. Choose the folder again.')}};

function show(){
  $('#where').textContent=folder?'Saving to '+folder.name:'';
  const words=$('#find').value.toLowerCase().split(/\s+/).filter(Boolean),on=$('#cal').value.split('-').reverse().join('/'),L=$('#list');L.innerHTML=items.length?'':'<p class="item">No papers yet. Tap Add paper.</p>';
  const found=items.filter(x=>!x.test&&(!on||dmy(x.date)==on)&&(!$('#fsub').value||(x.sub||'Other')==$('#fsub').value)&&words.every(w=>(x.title+' '+dmy(x.date)+' '+x.date).toLowerCase().includes(w)));
  if(items.length)L.innerHTML=`<p>${found.length} papers</p>`;
  found.forEach(x=>{const e=document.createElement('div');e.className='item';
    e.innerHTML=`<b>${esc(x.title)}</b><div>${x.date} ${esc(x.result||'')}</div><img src="${x.img}"><div class="row"><button>Share</button><button>Delete</button>${x.result?'<button class="m">Mistakes</button><button class="pdf">Result PDF</button>':''}</div>`;
    const [s,r]=e.querySelectorAll('button');
    s.onclick=()=>F.share({text:x.title+' '+(x.result||''),uri:x.uri.startsWith('p_')?undefined:x.uri});
    r.onclick=async()=>{if(!await modal('<p>Delete this paper and its photo?</p>',['Delete']))return;
      try{await F.remove({uri:x.uri})}catch(_){}items=items.filter(y=>y!==x);persist();show()};
    if(x.result){e.querySelector('.m').onclick=()=>modal(`<h3>${esc(x.title)}</h3>`+mistakes(x),['OK']);
      e.querySelector('.pdf').onclick=()=>pdf(x)}
    L.append(e)});chart()}
const mistakes=x=>x.wrong?`<p><b>Wrong:</b> ${esc(x.wrong.join(', ')||'none')}</p><p><b>Blank:</b> ${x.blank.join(', ')||'none'}</p>`:'<p>Not saved for this older paper.</p>';
async function pdf(x){
  const text=[x.title,(x.sub||'Other')+'   '+x.date,x.result,'','Wrong:',...(x.wrong||[]),'','Blank: '+(x.blank||[]).join(', ')].join('\n').replace(/(.{70}[^,]*,)/g,'$1\n');
  try{const r=await F.pdf({tree:folder.uri,name:x.title.replace(/[^\p{L}\p{N} _-]/gu,'')+'_result.pdf',text});
    await F.share({text:x.title,uri:r.uri,type:'application/pdf'})}catch(e){tell('PDF could not be made.')}}
function chart(){
  const s=$('#psub').value,rows=items.filter(x=>x.result&&!x.test&&(!s||(x.sub||'Other')==s)).reverse();
  $('#chart').innerHTML=rows.map(x=>{const m=x.result.match(/: (-?[\d.]+)\/(\d+)/),p=Math.round(m[1]/m[2]*100);
    return `<div class="item"><b>${p}%</b> ${esc(x.title)}<br><small>${x.date}</small><div class="bar" style="width:${Math.max(p,1)}%"></div></div>`}).join('')||'<p class="item">No results yet. Check an OMR to see progress.</p>'}
function listKeys(){$('#keys').innerHTML='<option value="" hidden>Saved keys</option><option value="new">New</option>'+keys.map((k,i)=>`<option value="${i}">${esc(k.name)}</option>`).join('')}
$('#saveKey').onclick=async()=>{const total=+$('#count').value;
  if(key.slice(0,total).filter(Boolean).length<total)return tell('Fill all answers first.');
  if(!await modal('<h3>Key name</h3><input id="kn" placeholder="Sunday test Physics">',['Save']))return;
  const name=$('#kn').value.trim()||'Key '+(keys.length+1);keys=keys.filter(k=>k.name!=name);keys.push({name,answers:key.slice(0,total)});listKeys();persist()};
$('#keys').onchange=()=>{if($('#keys').value=='new'){key=[];$('#keys').value='';grid();return}const k=keys[$('#keys').value];if(!k)return;key=[...k.answers];$('#count').value=k.answers.length;grid()};

function grid(){const g=$('#grid');g.innerHTML='';
  for(let i=0;i<+$('#count').value;i++){const b=document.createElement('button');b.textContent=(i+1)+' '+(key[i]||'');if(key[i])b.className='f';
    b.onclick=()=>{d.innerHTML=`<h3>Question ${i+1}</h3>`+[...'ABCD'].map(o=>`<label class="o"><input type="radio" name="a" value="${o}" ${key[i]==o?'checked':''}>${o}</label>`).join('');
      d.oncancel=null;d.onchange=e=>{key[i]=e.target.value;d.onchange=null;d.close();grid()};d.showModal()};
    g.append(b)}}

$('#scanKey').onclick=async()=>{const c=await photo();if(!c)return;
  d.innerHTML='<p>Reading answer key…</p>';d.showModal();
  try{const base=new URL('vendor',location.href).href;
    const w=await Tesseract.createWorker('eng',1,{workerPath:base+'/worker.min.js',corePath:base,langPath:base,workerBlobURL:false});
    const {data}=await w.recognize(c);await w.terminate();
    let n=0;for(const m of data.text.matchAll(/(\d{1,3})\s*[.):\-=]?\s*[([]?\s*([A-D])\b/gi))if(+m[1]>=1&&+m[1]<=+$('#count').value){key[m[1]-1]=m[2].toUpperCase();n++}
    d.close();grid();tell(`Filled ${n} answers. Please verify them.`)}
  catch(e){d.close();tell('Could not read the key. Fill it by hand.')}};

// Read bubbles: the user taps the 4 corner bubbles of each column
async function readSheet(c,total){
  const per=await modal(`<h3>Questions in one column</h3><input id="per" type="number" value="${Math.min(total,25)}">`,['Next']);if(!per)return;
  const n=Math.max(1,+$('#per').value||total),ans=[],g=gray(c),W=c.width;
  for(let start=0;start<total;start+=n){
    const rows=Math.min(n,total-start),pts=[];
    const names=[`Q${start+1} bubble A`,`Q${start+1} bubble D`,`Q${start+rows} bubble D`,`Q${start+rows} bubble A`];
    if(rows==1)names.length=2;
    d.innerHTML='<b></b>';const v=document.createElement('canvas');v.width=W;v.height=c.height;const x=v.getContext('2d');x.drawImage(c,0,0);d.append(v);
    const label=()=>d.firstChild.textContent='Tap the centre of '+names[pts.length];label();d.oncancel=e=>e.preventDefault();d.showModal();
    await new Promise(done=>v.onclick=e=>{const b=v.getBoundingClientRect(),p=[(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*c.height/b.height];
      pts.push(p);x.fillStyle='#1d4ed8';x.beginPath();x.arc(...p,W/150,0,7);x.fill();
      pts.length==names.length?done():label()});
    d.close();
    const [a,b,cc=b,dd=a]=pts,mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
    const colGap=Math.hypot(b[0]-a[0],b[1]-a[1])/3,rowGap=rows>1?Math.hypot(dd[0]-a[0],dd[1]-a[1])/(rows-1):colGap;
    const R=Math.max(3,Math.min(colGap,rowGap)*.25)|0;
    for(let r=0;r<rows;r++){const t=rows>1?r/(rows-1):0,l=mix(a,dd,t),rt=mix(b,cc,t);
      const fill=[0,1,2,3].map(k=>{const [px,py]=mix(l,rt,k/3).map(Math.round),vals=[],around=[];
        for(let dy=-R*3;dy<=R*3;dy++)for(let dx=-R*3;dx<=R*3;dx++){const val=g[(py+dy)*W+px+dx];if(val===undefined)continue;
          around.push(val);if(dx*dx+dy*dy<=R*R)vals.push(val)}
        around.sort((m,n)=>m-n);const paper=around[around.length*.8|0];
        return vals.filter(v=>v<paper*.6).length/vals.length});
      const hit=[...'ABCD'].filter((_,k)=>fill[k]>.55);
      ans.push(hit.length>1?'M':hit[0]||'')}}
  return ans}

const EXAMS={'Unit test':[1,0],JEE:[4,1],GUJCET:[1,.25]};
$('#check').onclick=async()=>{
  const total=+$('#count').value,k=key.slice(0,total);
  if(k.filter(Boolean).length<total)return tell('Fill all '+total+' answers in the key first.');
  const exam=await modal('<h3>Which exam?</h3>',Object.keys(EXAMS));if(!exam)return;
  const title=await askTitle();if(!title)return;const c=await photo();if(!c)return;
  const a=await readSheet(c,total);if(!a)return;
  const ok=await modal('<h3>Check what was read</h3><p>M means two circles filled.</p>'+a.map((v,i)=>`<label class="row">${i+1}<select data-i="${i}">${['','A','B','C','D','M'].map(o=>`<option value="${o}" ${o==v?'selected':''}>${o||'Blank'}</option>`).join('')}</select></label>`).join(''),['Show result']);
  if(!ok)return;d.querySelectorAll('select').forEach(s=>a[s.dataset.i]=s.value);
  const [plus,minus]=EXAMS[exam],right=[],wrong=[],blank=[];
  a.forEach((v,i)=>!v?blank.push(i+1):v==k[i]?right.push(i+1):wrong.push(`${i+1} (${v=='M'?'two marked':v}, correct ${k[i]})`));
  const result=`${exam}: ${right.length*plus-wrong.length*minus}/${total*plus}. Right ${right.length}, wrong ${wrong.length}, blank ${blank.length}`;
  try{items.unshift({title,uri:await save(c,title),img:thumb(c),result,sub,wrong,blank,date:day.split('-').reverse().join('/')});persist();show()}
  catch(e){await tell('Photo could not be saved.')}
  modal(`<h3>${esc(result)}</h3><p><b>Wrong:</b> ${wrong.join(', ')||'none'}</p><p><b>Blank:</b> ${blank.join(', ')||'none'}</p><p><b>Right:</b> ${right.join(', ')||'none'}</p>`,['Done'])};

const main=$('main');[0,1,2].forEach(i=>$('#t'+i).onclick=()=>main.scrollTo({left:i*main.clientWidth,behavior:'smooth'}));
main.onscroll=()=>[0,1,2].forEach(i=>$('#t'+i).classList.toggle('on',i==Math.round(main.scrollLeft/main.clientWidth)));
$('#count').onchange=grid;$('#fsub').onchange=show;$('#psub').onchange=chart;listKeys();
const App=Capacitor.registerPlugin('App');
App.addListener?.('backButton',()=>{if(!d.open&&!menu.hidden)menu.hidden=true;else if(!d.open&&!page.hidden)closePage();else if(d.open){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close()}else if(main.scrollLeft>9)main.scrollTo({left:0});else App.exitApp()});
$('#find').oninput=$('#cal').onchange=show;$('#all').onclick=()=>{$('#cal').value='';show()};$('#folder').onclick=pickFolder;
$('#restore').onclick=async()=>{const n=await pickFolder();if(n!==undefined)tell(n?`Restored ${n} papers.`:'No new papers found in this folder.')};
grid();show();if(folder)sync();
if(!folder)modal('<h3>Choose a folder</h3><p>Your photos will be saved there.</p>',['Choose folder']).then(r=>r&&pickFolder());
