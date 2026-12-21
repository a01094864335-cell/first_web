import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {build} from 'esbuild';
const root=resolve('dist'),port=Number(process.env.PORT||4173);
const preview=process.argv.includes('--mock');
if(preview) await build({stdin:{contents:(await readFile('platform.mjs','utf8')).replace("'https://wish-room.com'","'http://127.0.0.1:"+port+"'"),resolveDir:process.cwd()},alias:{'@apps-in-toss/web-framework':resolve('preview-sdk.mjs')},bundle:true,format:'iife',outfile:'.preview/platform.js'});
http.createServer(async(req,res)=>{
  try{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(preview&&pathname.startsWith('/api/')){
      const headers=new Headers({'Origin':'https://wish-room.private-apps.tossmini.com'});
      if(req.headers.authorization)headers.set('Authorization',req.headers.authorization);
      if(req.headers['content-type'])headers.set('Content-Type',req.headers['content-type']);
      const parts=[];for await(const chunk of req)parts.push(chunk);
      const abort=new AbortController();res.on('close',()=>abort.abort());
      const response=await fetch('http://127.0.0.1:8787'+req.url,{method:req.method,headers,body:parts.length?Buffer.concat(parts):undefined,signal:abort.signal});
      res.writeHead(response.status,{'Content-Type':response.headers.get('Content-Type')||'application/json'});
      for await(const chunk of response.body)res.write(chunk);
      res.end();return;
    }
    if(preview&&pathname==='/toss-platform.js'){res.setHeader('Content-Type','text/javascript');res.end(await readFile('.preview/platform.js'));return;}
    const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+'/')){res.writeHead(403);res.end();return;}
    const content=await readFile(file);
    res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.gif':'image/gif','.webp':'image/webp','.mp4':'video/mp4'})[extname(file)]||'application/octet-stream');
    res.end(content);
  }catch{
    if(res.destroyed||res.writableEnded)return;
    if(res.headersSent){res.destroy();return;}
    res.writeHead(req.url.startsWith('/api/')?502:404);res.end('Preview unavailable');
  }
}).listen(port,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:'+port));
