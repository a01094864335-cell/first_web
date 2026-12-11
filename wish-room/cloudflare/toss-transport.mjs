// Only this mini-app's service and QR-test origins may call the API cross-origin.
export const tossOrigins=new Set([
  'https://wish-room.apps.tossmini.com',
  'https://wish-room.private-apps.tossmini.com'
]);
export async function tokenHash(token){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export function withCors(response,origin){
  if(!tossOrigins.has(origin)) return response;
  const headers=new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin',origin);
  headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers','Content-Type, Authorization');
  headers.set('Access-Control-Max-Age','600');
  headers.append('Vary','Origin');
  return new Response(response.body,{status:response.status,headers});
}
