'use strict';
const $=id=>document.getElementById(id), page=$('page');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',
gear:'M9 4l1-2h4l1 2 2 1 2-.3 2 3.5-1.3 1.7v4.2l1.3 1.7-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.3-1.7V10L3 8.2l2-3.5L7 5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
arrow:'M4 12h16m-6-6 6 6-6 6',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19L19 5',
lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',upload:'M4 15v5h16v-5M12 16V3M7 8l5-5 5 5',
download:'M4 15v5h16v-5M12 3v13M7 11l5 5 5-5',
check:'M5 12l4 4L19 6',target:'M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M12 12l8-8m-3 0h3v3',
brief:'M3 7h18v13H3zM8 7V4h8v3M3 11q9 5 18 0M12 12v3',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
spark:'M10 3q0 8 8 9-8 1-8 9-1-8-8-9 8-1 8-9M19 2v6m-3-3h6',
edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',up:'M6 18L18 6M7 6h11v11'};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
let expiry;
function refreshExpiry(){clearTimeout(expiry);expiry=setTimeout(()=>location.reload(),1800*1000)}
let meta,s,busy=false,timer,draft='',observer;
function notify(text,sticky=false){
 clearTimeout(timer);const el=$('message');const modal=document.querySelector('dialog[open]');
 (modal||document.body).append(el);el.textContent=text;el.hidden=!text;
 if(!sticky)timer=setTimeout(()=>el.hidden=true,5500);
}
async function api(path,data){
 if(meta?.hosted && ['clear','answer','task','restart'].includes(path)){
   refreshExpiry();
   return updatePractice(s,path,data);
 }
 const pdf=data instanceof File;
 const res=await fetch((location.protocol==='https:'?'/api/index?op=':'/api/')+path,data===undefined?{}:{method:'POST',headers:{'X-Studio':'1','Content-Type':pdf?'application/pdf':'application/json'},body:pdf?data:JSON.stringify(data)});
 const json=await res.json();if(res.ok)refreshExpiry();if(res.status===401){location.reload();throw Error('Session expired.')}if(!res.ok)throw Error(json.detail||'Request failed.');return json;
}
async function run(fn,label='Working…'){
 if(busy)return;busy=true;document.body.setAttribute('aria-busy','true');notify(label,true);
 try{await fn();notify('')}catch(e){notify(e.message)}finally{busy=false;document.body.removeAttribute('aria-busy')}
}
function options(id,names,value){
 const el=$(id);el.replaceChildren(...names.map(n=>new Option(n,n)));if(names.includes(value))el.value=value;
}
function rolePreview(){
 const manual=$('field').value==='Custom title';
 $('custom').hidden=!manual;$('role').hidden=manual;$('custom').required=$('jd').required=manual;
 $('jdlabel').textContent=manual?'Job description (required)':'Job description (optional)';
 $('preset').textContent=manual?'Include supported skills in your job description.':(meta.roles[$('role').value]||[]).join('  ·  ');
}
function filter(value){
 options('role',[...(meta.groups[$('field').value]||Object.keys(meta.roles))].sort(),value);rolePreview();
}
$('field').onchange=()=>filter($('role').value);$('role').onchange=rolePreview;
function profile(role){
 const f=$('form');f.reset();$('filename').textContent='Upload a searchable PDF · 4 MB max';
 if(meta.hosted)$('jd').placeholder='Use fictional or redacted data. Recognized skills replace the preset.';
 options('field',['All roles',...Object.keys(meta.groups).sort(),'Custom title'],'All roles');
 filter(role||s?.role||'Data Analyst');
 if(draft&&role)$('cv').value=draft;
 else if(s?.demo&&role)$('cv').value=meta.sample;
 if(s&&!Object.hasOwn(meta.roles,s.role)&&(!role||role===s.role)){$('field').value='Custom title';$('custom').value=s.role;rolePreview()}
 $('profile').showModal();$('profile').scrollTop=0;
}
$('file').onchange=()=>{const file=$('file').files[0];if(!file)return;$('filename').textContent='Upload a searchable PDF · 4 MB max';$('file').value='';
 run(async()=>{if(file.size>4000000)throw Error('Choose a PDF under 4 MB.');
 const result=await api('pdf',file);$('cv').value=result.text;$('filename').textContent=file.name;},'Reading PDF…')};
$('form').onsubmit=e=>{e.preventDefault();run(async()=>{
 const cv=$('cv').value.trim(),jd=$('jd').value.trim(),role=($('custom').hidden?$('role'):$('custom')).value.trim();
 if(cv.length<20)throw Error('Enter at least 20 characters of experience.');
 s=await api('analyze',{cv,role,jd});draft=cv;$('profile').close();$('form').reset();go('overview');
},'Comparing your experience with the role…')};
function go(route){location.hash=route;render();window.scrollTo(0,0)}
const btn=(act,label,k='arrow',cls='')=>'<button class="'+cls+'" data-act="'+act+'">'+label+(k?icon(k):'')+'</button>';
function ring(n){
 let ticks='';
 for(let i=0;i<100;i++){
 const a=i*Math.PI/50,x=Math.sin(a),y=-Math.cos(a);
 ticks+='<line x1="'+(110+89*x)+'" y1="'+(110+89*y)+'" x2="'+(110+102*x)+'" y2="'+(110+102*y)+'" stroke="'+(i<n?'url(#gold)':'#393a3b')+'"/>';
 }
 return '<div class="ring"><svg viewBox="0 0 220 220" aria-hidden="true"><defs><linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="180" y2="200"><stop stop-color="#fff1bf"/><stop offset=".6" stop-color="#f4ca79"/><stop offset="1" stop-color="#c78b3c"/></linearGradient></defs>'+ticks+'<circle cx="110" cy="110" r="80" stroke="#36332d" stroke-width="1"/></svg><div><strong>'+n+'<small>%</small></strong><span>Skill match</span></div></div>';
}
function chips(items,met){
 return items.map(x=>'<span class="chip '+(met?'met':'gap')+'">'+(met?icon('check'):'<i></i>')+esc(x)+'</span>').join('')||'<span class="muted">'+(met?'No matches yet':'All requirements matched')+'</span>'
}
function match(){
 const ok=s.requirements.filter(x=>!s.missing_evidence.includes(x));
 return '<section class="card match"><div class="row"><div class="eyebrow">'+icon('target')+'Target role</div>'+btn('edit','Change','edit','quiet')+'</div><h2>'+esc(s.role)+'</h2><div class="score">'+ring(s.coverage)+'<div class="breakdown"><h4>Matched skills <span>'+ok.length+'</span></h4><div class="chips">'+chips(ok,true)+'</div><h4>Skills to develop <span>'+s.missing_evidence.length+'</span></h4><div class="chips">'+chips(s.missing_evidence,false)+'</div></div></div></section>';
}
function wave(){
 const cv=$('wave');if(!cv)return;
 observer=new ResizeObserver(()=>{
 const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 cv.width=w*2;cv.height=h*2;const c=cv.getContext('2d');c.scale(2,2);
 for(let j=0;j<52;j++){
 const t=j/51;c.beginPath();
 for(let x=-1;x<=w+2;x+=2){
 const z=x/w, y=h*(.57+.31*t-.27*Math.sin(6.4*z-2.9*t+2.5)-.09*Math.sin(11*z+2*t-1.5)-.12*z);
 c.lineTo(x,y);
 }
 c.strokeStyle='rgba(241,189,99,'+(.16+.58*Math.pow(1-t,2))+')';c.lineWidth=.8;c.stroke()
 }
 });observer.observe(cv)
}
function interviewCard(){
 const n=s.interview.length;
 return '<section class="card mock"><canvas id="wave" aria-hidden="true"></canvas><div class="eyebrow">'+icon('mic')+'Interview prep</div><h2>Mock interview</h2><p>Practice questions tailored to your<br>target role and skill gaps.</p><div class="meta">'+icon('clock')+s.count+' question'+(s.count===1?'':'s')+'<b>·</b>Text responses</div>'+btn('interview',!s.question?'Review interview':n?'Continue interview':'Start interview','arrow','gold')+'</section>';
}
function plan(full){
 const total=s.roadmap.length,done=s.roadmap.filter(t=>s.done.includes(t)).length;
 return '<section class="card plan"><div class="row"><h3>'+icon('map')+'Learning roadmap</h3><small>'+done+' / '+total+' complete</small></div><progress max="'+total+'" value="'+done+'"></progress>'+
 s.roadmap.slice(0,full?5:3).map((t,i)=>{const [skill,task]=t.split(' - '),completed=s.done.includes(t);
 return '<button class="task '+(completed?'finished':'')+'" data-act="task" data-index="'+i+'" aria-pressed="'+completed+'"><span class="box">'+(completed?icon('check'):'')+'</span><span><strong>'+esc(skill)+'</strong><span>'+esc(task)+'</span></span></button>'}).join('')+
 (!full?btn('roadmap','View roadmap','arrow','link'):'')+'</section>';
}
function related(){
 return '<section class="card related"><h3>'+icon('brief')+'Related roles</h3>'+s.related.map((r,i)=>'<button class="job" data-act="job" data-index="'+i+'"><span>'+esc(r.role)+'</span><b>'+r.match+'%</b>'+icon('up')+'</button>').join('')+(!s.related.length?'<p>Add more skills to see related roles.</p>':'<small>Based on skills found in your CV</small>')+'</section>';
}
function tip(){
 return '<section class="card tip"><h3>'+icon('spark')+'CV feedback</h3><p>'+esc(s.cv_tip)+'</p><h4>Skills found in your CV</h4><div class="chips">'+chips(s.current,true)+'</div></section>'
}
function interview(){
 return '<section class="card session"><div class="eyebrow">'+icon('mic')+esc(s.role)+'</div>'+
 (s.question?'<h4>Question '+(s.interview.length+1)+' of '+s.count+' · '+esc(s.topic)+'</h4><h2>'+esc(s.question)+'</h2><form id="reply"><textarea required aria-label="Your answer" id="answer" rows="7" maxlength="2500" placeholder="Explain your approach and give an example…"></textarea><div class="row"><small>'+(s.mode==='Practice only'?'Self-check against the rubric':'Qwen feedback')+'</small><button class="gold">Submit answer '+icon('arrow')+'</button></div></form>':'<h2>Interview complete</h2><p>'+(s.average===null?'Review your answers against the criteria.':'Average of graded answers · '+s.average+'/100')+'</p>'+btn('restart','Practice again','arrow','gold'))+'</section><section class="card review"><h3>'+icon('check')+'Answer review</h3>'+
 (!s.interview.length?'<p>After each answer, check the feedback here. Topics that need more work move up your roadmap.</p>':'')+
 [...s.interview].reverse().map(a=>'<article><h4>'+esc(a.skill)+' · '+(a.score===null?'Self-check':a.score+'/100')+'</h4><p>'+esc(a.feedback)+'</p>'+(a.review.length?'<b>Review</b><ul>'+a.review.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+'<details><summary>Your answer</summary><p>'+esc(a.question)+'</p><p>'+esc(a.answer)+'</p></details></article>').join('')+'</section>'
}
function render(){
 if(!meta)return;
 observer?.disconnect();
 const route=['interview','roadmap'].includes(location.hash.slice(1))?location.hash.slice(1):'overview';
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+route));
 const titles={overview:'Career overview',roadmap:'Learning roadmap',interview:'Mock interview'};
 page.innerHTML='<div class="heading row"><div><h1>'+titles[route]+'</h1><p>'+(s?.demo?'Sample profile · ':s?esc(s.role)+' · ':'')+(s?.mode==='Practice only'?'Practice mode':s?'Qwen analysis':'Start by adding a CV and target role.')+'</p></div><div class="actions">'+(s?btn('export','Export','download','outline'):'')+btn('new','New analysis','plus','gold')+'</div></div>'+
 (s?.warnings.length?'<p class="warning">'+s.warnings.map(esc).join(' · ')+'</p>':'')+
 (s?'<div class="grid">'+(route==='overview'?match()+interviewCard()+plan(false)+related():route==='roadmap'?plan(true)+tip():interview())+'</div>':'<section class="card empty"><h2>Choose from 131 career paths</h2><p>Upload your CV to see your skill match, build a roadmap and practice interview questions.</p>'+btn('new','Add your CV','upload','gold')+'</section>');
 wave();
 if($('reply'))$('reply').onsubmit=e=>{e.preventDefault();const answer=$('answer').value.trim();if(!answer)return notify('Write an answer first.');run(async()=>{s=await api('answer',{answer,version:s.version});render()},'Reviewing your answer…')};
}
function panel(kind){
 const clear=kind==='clear';
 $('panelBody').innerHTML='<div class="row"><h2>'+(clear?'Clear this session?':'Session settings')+'</h2>'+btn('close','Close',null,'quiet')+'</div>'+
 (clear?'<p>This removes your analysis, answers and progress from this session.</p>'+btn('confirm','Clear session',null,'gold'):
 '<h4>'+(meta.model?esc(meta.model):'Practice mode')+'</h4><p>'+(meta.model?'Qwen runs on the local GPU. The sample profile uses practice mode. Start a new analysis for AI feedback.':'Uses catalog keywords and self-check rubrics. To enable AI grading, launch the Qwen version with the GPU setup described in the README.')+'</p><p>Skill match is the share of listed requirements mentioned in the CV. Missing evidence does not establish a lack of ability. Job descriptions use recognized terms, including optional mentions.</p><p>Analysis inputs are processed by the server. Hosted practice keeps results in this tab until reload or 30 minutes of inactivity. Exports include answers.</p>'+btn('clear','Clear session',null,'outline'));
 $('panel').showModal()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el||busy||!meta)return;
 const a=el.dataset.act,i=Number(el.dataset.index);
 if(a==='close')el.closest('dialog').close();
 if(a==='settings'||a==='info'||a==='clear')panel(a);
 if(a==='new'||a==='edit'||a==='job')profile(a==='job'?s.related[i].role:a==='edit'?s.role:null);
 if(a==='sample'){$('cv').value=meta.sample;$('file').value='';$('filename').textContent='Upload a searchable PDF · 4 MB max'}
 if(a==='interview'||a==='roadmap')go(a);
 if(a==='task'||a==='restart')run(async()=>{s=await api(a,{version:s.version,...(a==='task'?{name:s.roadmap[i]}:{})});render()});
 if(a==='confirm')run(async()=>{s=await api('clear',{});draft='';$('form').reset();$('panel').close();go('overview')});
 if(a==='export'){
 const {version,cards,basePlan,...report}=s;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='Aurum-report.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
});
window.addEventListener('hashchange',render);
run(async()=>{meta=await api('session');s=meta.state;delete meta.state;$('catalog').textContent=meta.skills.sort().join(' · ');$('engine').textContent=meta.model?'Qwen ready':meta.hosted?'Practice mode':'Local mode';render()},'Opening workspace…');

