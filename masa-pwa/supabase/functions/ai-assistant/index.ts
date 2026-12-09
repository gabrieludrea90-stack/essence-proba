import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
serve(async(req)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 try{
  const authorization=req.headers.get('Authorization');
  if(!authorization) return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:{...cors,'Content-Type':'application/json'}});
  const supabase=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}}});
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user) return new Response(JSON.stringify({error:'Unauthorized'}),{status:401,headers:{...cors,'Content-Type':'application/json'}});
  const {message,inventory=[],recipes=[],plans=[]}=await req.json();
  if(typeof message!=='string'||!message.trim()) throw new Error('Mesajul este gol.');
  const key=Deno.env.get('OPENAI_API_KEY');
  if(!key) throw new Error('Lipsește secretul OPENAI_API_KEY.');
  const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model:Deno.env.get('OPENAI_MODEL')||'gpt-4.1-mini',input:[
   {role:'system',content:[{type:'input_text',text:'Ești Masa, asistent practic pentru organizarea meselor unei familii. Răspunde în română, concis. Folosește doar contextul furnizat, nu inventa stocuri sau cantități. Nu pretinde că ai modificat datele.'}]},
   {role:'user',content:[{type:'input_text',text:`Context: ${JSON.stringify({inventory,recipes,plans})}\nSolicitare: ${message}`}]}
  ]})});
  const payload=await response.json();
  if(!response.ok) throw new Error(payload.error?.message||'Eroare la furnizorul AI.');
  const answer=payload.output?.flatMap((x:any)=>x.content||[]).filter((x:any)=>x.type==='output_text').map((x:any)=>x.text).join('\n')||'Nu am putut formula un răspuns.';
  return new Response(JSON.stringify({answer}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){return new Response(JSON.stringify({error:error.message||'Eroare internă'}),{status:400,headers:{...cors,'Content-Type':'application/json'}})}
});