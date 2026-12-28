import './preload.js';
import {newCareer,applyCareerAction} from './game-rules.mjs';

const url=Deno.env.get('SUPABASE_URL')?.replace(/\/$/,'');
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...cors}});
async function api(path:string,body:unknown,key:string,authorization:string){
  const response=await fetch(url+path,{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:authorization},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok)throw new Error(data.message||data.error||'Falha no banco.');
  return data;
}
Deno.serve(async request=>{
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return json({error:'Método não permitido.'},405);
  if(!url||!serviceKey)return json({error:'Serviço indisponível.'},503);
  const authorization=request.headers.get('Authorization')||'';
  if(!/^Bearer\s+\S+$/.test(authorization))return json({error:'Entre na conta.'},401);
  try{
    const identity=await fetch(url+'/auth/v1/user',{headers:{apikey:serviceKey,Authorization:authorization}});
    if(!identity.ok)return json({error:'Sessão inválida.'},401);
    const user=await identity.json();
    if(!user.id||user.is_anonymous)return json({error:'Conta permanente necessária.'},403);
    const body=await request.json();
    if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Pedido inválido.'},400);
    const admin=body.action==='snapshot'||body.action==='adminAdjust'
      ?await api('/rest/v1/rpc/patio_admin_access_v1',{p_user_id:user.id},serviceKey,'Bearer '+serviceKey)
      :false;
    const initial=await api('/rest/v1/rpc/patio_career_bootstrap_v2',{
      p_user_id:user.id,p_state:newCareer()
    },serviceKey,'Bearer '+serviceKey);
    if(body.action==='snapshot')return json({...initial,adminAvailable:admin===true});
    if(body.action==='adminAdjust'&&admin!==true)return json({error:'Acesso de administrador necessário.'},403);
    if(typeof body.action!=='string'||typeof body.actionId!=='string'||typeof body.revision!=='number')
      return json({error:'Pedido inválido.'},400);
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.actionId))
      return json({error:'Identificador de ação inválido.'},400);
    if(body.revision!==initial.revision){
      try{
        const repeated=await api('/rest/v1/rpc/patio_career_commit_v2',{
          p_user_id:user.id,p_revision:body.revision,p_action_id:body.actionId,p_state:initial.state
        },serviceKey,'Bearer '+serviceKey);
        return json(repeated);
      }catch{return json({error:'Atualize a carreira antes de continuar.',current:initial},409);}
    }
    const next=applyCareerAction(initial.state,body.action,body.payload||{},{admin:admin===true});
    const committed=await api('/rest/v1/rpc/patio_career_commit_v2',{
      p_user_id:user.id,p_revision:body.revision,p_action_id:body.actionId,p_state:next
    },serviceKey,'Bearer '+serviceKey);
    return json(committed);
  }catch(error){
    return json({error:error instanceof Error?error.message:'Operação não concluída.'},400);
  }
});
