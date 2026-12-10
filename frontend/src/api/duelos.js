import { apiFetch } from './http.js';
export async function duelRequest(path='',body,signal) {
  let response;
  try { response=await apiFetch(`/api/duelos${path}`,{signal,credentials:'same-origin',method:body===undefined?'GET':'POST',
    headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}); }
  catch(error){if(error.name==='AbortError')throw error;throw new Error('No se puede conectar. Tu borrador se conserva; vuelve a intentarlo.');}
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Object.assign(new Error(data.message||'No se puede acceder a la sala.'),{status:response.status});
  return data;
}
