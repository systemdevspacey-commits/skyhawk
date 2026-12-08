import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {GET,POST,DELETE} from '../app/api/[...path]/route';
const port=Number(process.env.PORT||8787),host=process.env.HOST||'127.0.0.1';
const publicRoot=resolve('dist/client');
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff2':'font/woff2','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'};
createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');
  try{
    const base=process.env.PUBLIC_ORIGIN||`http://${req.headers.host||'localhost:'+port}`;
    const url=new URL(req.url||'/',base);
    if(url.pathname.startsWith('/api/')){
      const chunks:Buffer[]=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>2200000){res.writeHead(413,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Arquivo ou solicitação excede o limite de 2 MB.'}));return;}chunks.push(chunk);}
      const headers=new Headers();for(const [key,value]of Object.entries(req.headers)){if(value)headers.set(key,Array.isArray(value)?value.join(','):value);}
      headers.delete('oai-authenticated-user-id');headers.delete('x-local-setup');
      const address=req.socket.remoteAddress||'';
      const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
      if(local && !process.env.PUBLIC_ORIGIN)headers.set('x-local-setup','true');
      headers.set('cf-connecting-ip',address);
      // A reverse proxy must set PUBLIC_ORIGIN to its exact HTTPS origin.
      const body=req.method==='GET'||req.method==='HEAD'?undefined:Buffer.concat(chunks);
      const request=new Request(url,{method:req.method,headers,body});
      const fn=req.method==='GET'?GET:req.method==='POST'?POST:req.method==='DELETE'?DELETE:null;
      const response=fn?await fn(request):Response.json({error:'Método não permitido.'},{status:405});
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
    const decoded=decodeURIComponent(url.pathname);let file=resolve(publicRoot,'.'+decoded);
    if(file!==publicRoot&&!file.startsWith(publicRoot+sep)){res.writeHead(403);res.end();return;}
    try{if((await stat(file)).isDirectory())file=resolve(file,'index.html');}catch{if(extname(file)){res.writeHead(404);res.end();return;}file=resolve(publicRoot,'index.html');}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':extname(file)==='.html'?'no-cache':'public, max-age=3600'});res.end(req.method==='HEAD'?undefined:data);
  }catch{if(!res.headersSent)res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Não foi possível processar a solicitação.'}));}
}).listen(port,host,()=>console.log(`SKYHAWK disponível em http://${host}:${port}`));
