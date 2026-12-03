/* Evolution Studio - painel do desenvolvedor. Sem chaves aqui: uploads passam pelo Worker Cloudflare (CFG.API) com ADMIN_TOKEN digitado no painel. Mantenha o painel em endereço privado. */
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IC={win:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z"/></svg>',
 lin:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c-2.2 0-3.5 1.9-3.5 4.3 0 1.2-.5 2.2-1.3 3.4C6 11.5 5 13.5 5 15.5c0 1.3.4 2.3 1.1 3-.5.6-1.6.9-2.1 1.5-.4.5.2 1 1 1.1 1.5.2 2.5.5 3.5.5.9 0 1.6-.4 2.5-.4s1.6.4 2.5.4c1 0 2-.3 3.5-.5.8-.1 1.4-.6 1-1.1-.5-.6-1.6-.9-2.1-1.5.7-.7 1.1-1.7 1.1-3 0-2-1-4-2.2-5.8-.8-1.2-1.3-2.2-1.3-3.4C15.5 3.9 14.2 2 12 2z"/></svg>'};
const API=()=>(CFG.API||localStorage.evo_api||'').replace(/\/$/,''),tok=()=>localStorage.evo_tok||'',R2ok=()=>!!API()&&!!tok();
async function askTok(){if(!API()){const u=prompt('URL do Worker Cloudflare (ex.: https://evolution-api.SEU-USUARIO.workers.dev):');if(!u||!/^https:\/\//.test(u.trim()))return false;localStorage.evo_api=u.trim()}const t=prompt('Token de administrador (ADMIN_TOKEN do Worker Cloudflare):');if(!t||!t.trim())return false;localStorage.evo_tok=t.trim();return true}
/* ---- upload via Worker Cloudflare -> R2 ---- */
function r2put(k,body,type,onp){return new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('PUT',API()+'/upload/'+k);
  x.setRequestHeader('Authorization','Bearer '+tok());x.setRequestHeader('Content-Type',type);
  x.upload.onprogress=e=>onp&&e.lengthComputable&&onp(Math.round(e.loaded/e.total*100));
  x.onload=()=>{if(x.status===401){localStorage.removeItem('evo_tok');return no(new Error('Token inválido. Clique em Token e tente de novo.'))}
    if(x.status>=300)return no(new Error('Cloudflare recusou o envio ('+x.status+'). Arquivos acima de 100 MB: use link externo.'));
    try{ok(JSON.parse(x.responseText).url)}catch(e){no(new Error('Resposta inválida do Worker.'))}};
  x.onerror=()=>no(new Error('Falha de rede/CORS ao falar com o Worker Cloudflare.'));x.send(body)})}
const dataUrl=(f,mx=1000)=>new Promise((res,rej)=>{const i=new Image();i.onerror=()=>rej(new Error('Imagem inválida.'));i.onload=()=>{const s=Math.min(1,mx/i.width),c=document.createElement('canvas');c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',.82))};i.src=URL.createObjectURL(f)});
async function up(f,kind,onp,mx){
  if(API()){
    if(!tok()&&!(await askTok()))throw new Error('Token necessário para enviar ao Cloudflare.');
    let b=f,t=f.type||'application/octet-stream';
    if(kind==='img'){const du=await dataUrl(f,mx);b=await (await fetch(du)).blob();t='image/jpeg'}
    const ext=kind==='img'?'.jpg':((f.name.match(/\.[^.]+$/)||[''])[0]).replace(/[^\w.]/g,''),base=f.name.replace(/\.[^.]+$/,'').replace(/[^\w\-]+/g,'_')||'arquivo';
    const k=(kind==='img'?'img/':'files/')+Date.now()+'-'+base+ext;
    try{return await r2put(k,b,t,onp)}catch(e){if(kind==='img'&&!/Token/.test(e.message)){st('Cloudflare indisponível: imagem salva no catálogo');return dataUrl(f,mx)}throw e}
  }
  if(kind==='img')return dataUrl(f,mx);
  throw new Error('Clique em Token (topo) e informe a URL do Worker Cloudflare para enviar arquivos, ou cole o link de download.');
}
async function check(){
  const el=$('#conn');if(!el)return;
  const t=async(u,o)=>{try{return (await fetch(u,o)).ok}catch(e){return false}},H={headers:{Authorization:'Bearer '+tok()}};
  const fb=await t(CFG.DB+'/catalog.json?shallow=true'),wk=API()?await t(API()+'/health'):null,au=API()&&tok()?await t(API()+'/auth',H):null,bk=wk?await t(API()+'/catalog'):null;
  const row=(n,ok,m)=>`<div class="cn ${ok===null?'na':ok?'ok':'bad'}"><i></i><b>${n}</b><small>${m}</small></div>`;
  if(!$('#conn'))return;
  $('#conn').innerHTML=row('Firebase (contas e catálogo)',fb,fb?'Online':'Sem acesso. Revise as regras do Realtime Database.')
   +row('Cloudflare Worker',wk,wk===null?'Clique em Token e informe a URL do Worker':wk?'Online':'Não respondeu. Confira a URL e o deploy.')
   +row('Token de administrador',au,au===null?'Clique em Token (topo)':au?'Válido':'Inválido. Clique em Token.')
   +row('Backup do catálogo (R2)',bk,bk===null?'Depende do Worker':bk?'Leitura OK':'Falhou');
}
/* ---- estado ---- */
let cat={games:[],events:[]},view='dash',cur=null,editing=false,dirty=false,busy=0,hold=0;
const toast=(t,bad)=>{const e=document.createElement('div');e.className='toast';e.textContent=t;if(bad)e.style.background='#ef4444',e.style.color='#fff';document.body.append(e);setTimeout(()=>e.remove(),4500)};
const st=t=>$('#st').textContent=t;
async function load(first){
  if(editing||Date.now()<hold||(dirty&&!first))return;
  try{const j=await fetch(CFG.DB+'/catalog.json?t='+Date.now()).then(r=>r.json())||{};
    cat={games:j.games||[],events:j.events||[]};st('Atualizado '+new Date().toLocaleTimeString());render()}catch(e){st('Falha ao atualizar')}
}
const T={dash:'Painel',games:'Jogos',events:'Eventos'};
function render(){
  $$('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===view));$('#ttl').textContent=T[view];
  $('#v').innerHTML=editing?editor():view==='dash'?dash():listView();if(view==='dash'&&!editing)check();
}
const dash=()=>`<div class="stats"><div class="stat"><b>${cat.games.length}</b>Jogos</div><div class="stat"><b>${cat.events.length}</b>Eventos</div><div class="stat"><b>${cat.games.reduce((n,g)=>n+(g.chapters||[]).length,0)}</b>Capítulos</div><div class="stat"><b>${cat.games.reduce((n,g)=>n+(g.shots||[]).length,0)}</b>Capturas</div></div>
 <div class="sec"><h3>Conexões</h3><div id="conn" class="conn"><small class="mut">Verificando…</small></div><div class="row"><button class="btn sm" id="rck">Verificar novamente</button></div></div>
 <div class="sec" style="margin-top:16px"><h3>Como funciona</h3><small class="mut">Ao salvar, o catálogo vai para o Firebase (loja) e uma cópia de segurança para o Cloudflare R2. Imagens e arquivos de jogo sobem ao R2 pelo Worker. Jogo sem arquivo aparece como "Em breve" na loja.</small></div>`;
function listView(){
  const k=view,l=cat[k];
  return `<div class="row" style="margin-bottom:20px"><button class="btn pri" id="new">+ Novo ${k==='games'?'jogo':'evento'}</button></div>${l.length?`<div class="grid">${l.map((x,i)=>`<div class="card">${x.banner?`<img class="cb" src="${esc(x.banner)}" alt="">`:'<div class="cb ph"></div>'}<div style="padding:14px"><b>${esc(x.name||x.title)}</b><br><small>${esc(x.style||x.date||'')}</small><div class="row" style="margin-top:12px"><button class="btn sm" data-e="${i}">Editar</button><button class="btn sm" data-d="${i}">Excluir</button></div></div></div>`).join('')}</div>`:'<div class="empty">Nada cadastrado ainda.</div>'}`;
}
const upf=(k,kind,label,v='',icon='')=>`<div class="upf" data-k="${k}" data-kind="${kind}"><div class="pv">${kind==='img'&&v?`<img src="${esc(v)}" alt="">`:icon||'＋'}</div><div class="ui"><b>${label}</b><small class="fn mut">${v?esc(v.split('/').pop().slice(0,60)):'Nenhum arquivo'}</small><div class="bar"><i></i></div>${kind==='file'?`<input class="field lnk" placeholder="ou cole o link de download" value="${esc(v)}">`:''}</div><label class="btn sm">Escolher<input type="file" hidden accept="${kind==='img'?'image/*':'*'}"></label><input type="hidden" data-v value="${esc(v)}"></div>`;
const fld=(k,l,v,t,c='')=>`<label class="${c}">${l}${t==='ta'?`<textarea class="field" data-f="${k}">${esc(v)}</textarea>`:t==='sel'?`<select class="field" data-f="${k}">${['L','10','12','14','16','18'].map(r=>`<option ${r==v?'selected':''}>${r}</option>`).join('')}</select>`:`<input class="field" data-f="${k}" value="${esc(v)}">`}</label>`;
const th=u=>`<div class="th"><img src="${esc(u)}" data-u alt=""><button type="button" data-rs>×</button></div>`;
const chap=(c={})=>`<div class="ch"><input class="field" data-c="title" placeholder="Título do capítulo" value="${esc(c.title)}"><input class="field" data-c="desc" placeholder="Descrição" value="${esc(c.desc)}">${upf('win','file','Windows',c.win,IC.win)}${upf('linux','file','Linux',c.linux,IC.lin)}<button class="btn sm" type="button" data-rc>Remover capítulo</button></div>`;
function editor(){
  const G=view==='games',x=cur===null?{}:cat[view][cur];
  if(!G)return `<form id="frm"><div class="sec"><div class="fgrid">${fld('title','Título',x.title||'')}${fld('date','Data',x.date||'')}${fld('text','Texto',x.text||'','ta','span2')}</div>${upf('banner','img','Banner do evento',x.banner)}</div><div class="row"><button class="btn blue" type="submit">Salvar</button><button class="btn" type="button" id="back">Cancelar</button></div></form>`;
  return `<form id="frm"><div class="sec"><h3>Imagens</h3>${upf('icon','img','Ícone do jogo',x.icon)}${upf('banner','img','Banner',x.banner)}</div>
  <div class="sec"><h3>Informações</h3><div class="fgrid">${fld('name','Nome',x.name||'')}${fld('version','Versão',x.version||'1.0.0')}${fld('rating','Classificação indicativa',x.rating||'L','sel')}${fld('style','Estilo (ex.: Aventura)',x.style||'')}${fld('tags','Tags (vírgula)',(x.tags||[]).join(', '),'','span2')}${fld('desc','Descrição',x.desc||'','ta','span2')}</div></div>
  <div class="sec"><h3>Capturas de tela</h3><div class="thumbs" id="shots">${(x.shots||[]).map(th).join('')}</div><label class="btn sm" style="width:max-content">Adicionar imagens<input type="file" id="shotin" accept="image/*" multiple hidden></label></div>
  <div class="sec"><h3>Arquivos do jogo</h3>${upf('win','file','Windows',x.win,IC.win)}${upf('linux','file','Linux',x.linux,IC.lin)}</div>
  <div class="sec"><h3>Capítulos</h3><div id="chs" style="display:grid;gap:12px">${(x.chapters||[]).map(chap).join('')}</div><button class="btn sm" type="button" id="addc" style="width:max-content">+ Adicionar capítulo</button></div>
  <div class="row"><button class="btn blue" type="submit">Salvar jogo</button><button class="btn" type="button" id="back">Cancelar</button></div></form>`;
}
const vals=(root,ex)=>{const o={};$$('.upf',root).filter(u=>!ex||!u.closest('.ch')).forEach(u=>o[u.dataset.k]=$('[data-v]',u).value);return o};
async function save(){
  if(busy)return alert('Aguarde o envio dos arquivos terminar antes de salvar.');
  const f=$('#frm'),o={...vals(f,1)};$$('[data-f]',f).forEach(i=>o[i.dataset.f]=i.value.trim());
  const old=cur===null?{}:cat[view][cur];
  if(view==='games'){if(!o.name)return alert('Informe o nome');const bad=['win','linux'].find(k=>o[k]&&!/^https?:\/\//i.test(o[k]));if(bad)return alert('O link de '+(bad==='win'?'Windows':'Linux')+' precisa começar com http:// ou https://');if((o.chapters=$$('#chs .ch',f).map(c=>vals(c))).some(c=>Object.values(c).some(v=>v&&!/^https?:\/\//i.test(v))))return alert('Há link de capítulo inválido (use http:// ou https://).');o.tags=(o.tags||'').split(',').map(s=>s.trim()).filter(Boolean);o.shots=$$('[data-u]',f).map(i=>i.getAttribute('src'));
    o.chapters=$$('#chs .ch',f).map(c=>{const r=vals(c);$$('[data-c]',c).forEach(i=>r[i.dataset.c]=i.value.trim());return r});
    o.id=old.id||o.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+Date.now().toString(36);o.added=old.added||Date.now()}
  else if(!o.title)return alert('Informe o título');
  cur===null?cat[view].push(o):cat[view][cur]=o;editing=false;dirty=true;render();await publish();
}
const V=$('#v');
V.addEventListener('click',e=>{const t=e.target;
  if(t.id==='new'){cur=null;editing=true;render()}
  if(t.dataset.e!==undefined){cur=+t.dataset.e;editing=true;render()}
  if(t.dataset.d!==undefined&&confirm('Excluir?')){cat[view].splice(+t.dataset.d,1);dirty=true;render();publish()}
  if(t.id==='back'){editing=false;render()}
  if(t.id==='rck')check();
  if(t.id==='addc')$('#chs').insertAdjacentHTML('beforeend',chap());
  if(t.dataset.rc!==undefined)t.closest('.ch').remove();
  if(t.dataset.rs!==undefined)t.closest('.th').remove();
});
V.addEventListener('input',e=>{if(!e.target.classList.contains('lnk'))return;const u=e.target.closest('.upf'),v=e.target.value.trim();$('[data-v]',u).value=v;$('.fn',u).textContent=v?v.split('/').pop().slice(0,60):'Nenhum arquivo'});
V.addEventListener('submit',e=>{e.preventDefault();save()});
V.addEventListener('change',async e=>{
  const fl=[...(e.target.files||[])];if(!fl.length)return;
  try{
    busy++;
    if(e.target.id==='shotin'){for(const f of fl){st('Enviando '+f.name+'...');$('#shots').insertAdjacentHTML('beforeend',th(await up(f,'img',null,900)))}st('Capturas enviadas');return}
    const u=e.target.closest('.upf'),bar=$('.bar i',u);st('Enviando '+fl[0].name+'...');
    const url=await up(fl[0],u.dataset.kind,p=>bar.style.width=p+'%',u.dataset.k==='icon'?256:1000);const lk=$('.lnk',u);if(lk)lk.value=url;bar.style.width='100%';
    $('[data-v]',u).value=url;$('.fn',u).textContent=fl[0].name;if(u.dataset.kind==='img')$('.pv',u).innerHTML=`<img src="${url}" alt="">`;st('Envio concluído');
  }catch(x){alert(x.message);st('Erro no envio')}finally{busy=Math.max(0,busy-1)}
});
$$('nav a').forEach(a=>a.onclick=e=>{e.preventDefault();view=a.dataset.v;editing=false;render()});
async function publish(){
  const body=JSON.stringify({...cat,updated:Date.now()});
  try{localStorage.evo_catalog=body}catch(e){}
  try{st('Publicando...');
    const r=await fetch(CFG.DB+'/catalog.json',{method:'PUT',headers:{'Content-Type':'application/json'},body});
    if(!r.ok)throw new Error('Firebase recusou ('+r.status+'). Nas regras do Realtime Database permita leitura/escrita.');
    let bk='';
    if(API()&&tok()){try{const b=await fetch(API()+'/catalog',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok()},body});bk=b.ok?' Backup no Cloudflare ✓':' (backup Cloudflare falhou)'}catch(e){bk=' (backup Cloudflare falhou)'}}
    dirty=false;hold=Date.now()+5000;st('Publicado '+new Date().toLocaleTimeString());toast('Publicado na loja!'+bk)}
  catch(x){st('Erro ao publicar');toast('Erro ao publicar: '+x.message,1)}
}
$('#pub').onclick=publish;
$('#dlj').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(cat,null,1)],{type:'application/json'}));a.download='games.json';a.click()};
let tm;const timer=()=>{clearInterval(tm);if($('#auto').checked)tm=setInterval(()=>load(),CFG.REFRESH)};$('#auto').onchange=timer;
$('#tk').onclick=async()=>{if(await askTok()){toast('Token salvo');check()}};
addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}});
load(true);timer();