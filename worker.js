/* Evolution API - Cloudflare Worker + R2
   Rotas: GET /health | GET /auth | GET/PUT /catalog | PUT /upload/img|files/<nome> | GET /f/<chave> */
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,PUT,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Max-Age':'86400'};
const KEY=/^(img|files)\/[\w.\-]{1,160}$/;
export default{async fetch(req,env){
  const u=new URL(req.url),p=u.pathname,J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'Content-Type':'application/json'}});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:CORS});
  const authed=()=>!!env.ADMIN_TOKEN&&req.headers.get('Authorization')==='Bearer '+env.ADMIN_TOKEN;
  try{
    if(p==='/health')return J({ok:true,r2:!!env.BUCKET,time:Date.now()});
    if(p==='/auth')return authed()?J({ok:true}):J({error:'unauthorized'},401);
    if(p==='/catalog'){
      if(req.method==='GET'){const o=await env.BUCKET.get('catalog.json');return new Response(o?o.body:'{}',{headers:{...CORS,'Content-Type':'application/json','Cache-Control':'no-store'}})}
      if(req.method==='PUT'){if(!authed())return J({error:'unauthorized'},401);const t=await req.text();try{JSON.parse(t)}catch(e){return J({error:'json inválido'},400)}
        await env.BUCKET.put('catalog.json',t,{httpMetadata:{contentType:'application/json'}});return J({ok:true})}
    }
    if(p.startsWith('/upload/')&&req.method==='PUT'){
      if(!authed())return J({error:'unauthorized'},401);
      const k=decodeURIComponent(p.slice(8));if(!KEY.test(k))return J({error:'nome inválido'},400);
      await env.BUCKET.put(k,req.body,{httpMetadata:{contentType:req.headers.get('Content-Type')||'application/octet-stream'}});
      return J({ok:true,url:u.origin+'/f/'+k});
    }
    if(p.startsWith('/f/')&&req.method==='GET'){
      const k=decodeURIComponent(p.slice(3));if(!KEY.test(k))return J({error:'não encontrado'},404);
      const o=await env.BUCKET.get(k);if(!o)return J({error:'não encontrado'},404);
      const h=new Headers(CORS);o.writeHttpMetadata(h);h.set('etag',o.httpEtag);h.set('Cache-Control','public, max-age=86400');
      if(k.startsWith('files/'))h.set('Content-Disposition','attachment; filename="'+k.split('/').pop().replace(/^\d+-/,'')+'"');
      return new Response(o.body,{headers:h});
    }
    return J({error:'rota inexistente'},404);
  }catch(e){return J({error:String(e.message||e)},500)}
}};
