import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
const port=18787,base=`http://127.0.0.1:${port}`;
let server,directory,adminCookie,viewerCookie;
const password='Test-only-password-982!';
async function call(path,{body,cookie,method='POST',origin=base}={}){
 const response=await fetch(`${base}/api/${path}`,{method:body===undefined?'GET':method,headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
 return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
before(async()=>{directory=await mkdtemp(join(tmpdir(),'skyhawk-test-'));server=spawn(process.execPath,['dist/server.mjs'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATA_DIR:directory,PUBLIC_ORIGIN:''},stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(new Error(`Server exited ${code}`)));});});
after(async()=>{if(server){server.kill();await once(server,'exit');}if(directory)await rm(directory,{recursive:true,force:true});});
test('authentication, authorization, stream settings, uploads and session revocation',async()=>{
 let r=await call('bootstrap');assert.equal(r.body.needsSetup,true);assert.equal(r.body.user,null);
 r=await call('settings',{body:{}});assert.equal(r.status,401);
 r=await call('setup',{body:{username:'admin',password}});assert.equal(r.status,200);adminCookie=r.cookie;
 r=await call('setup',{body:{username:'other',password}});assert.equal(r.status,409);
 r=await call('login',{body:{username:'admin',password:'incorrect'}});assert.equal(r.status,401);
 r=await call('bootstrap',{cookie:adminCookie});assert.equal(r.body.user.role,'admin');let settings=r.body.settings;
 r=await call('settings',{cookie:adminCookie,origin:'https://evil.example',body:settings});assert.equal(r.status,403);
 r=await call('settings',{cookie:adminCookie,body:{...settings,streamUrl:'javascript:alert(1)',enabled:true}});assert.equal(r.status,400);
 for(const [mode,url]of [['iframe','https://customer-demo.cloudflarestream.com/abcdef/iframe'],['hls','https://customer-demo.cloudflarestream.com/abcdef/manifest/video.m3u8'],['dash','https://cdn.example.com/live.mpd'],['mp4','https://cdn.example.com/video.mp4'],['whep','https://customer-demo.cloudflarestream.com/live/whep']]){
  r=await call('settings',{cookie:adminCookie,body:{...settings,mode,streamUrl:url,enabled:true}});assert.equal(r.status,200);assert.equal(r.body.settings.mode,mode);settings=r.body.settings;
 }
 r=await call('settings',{cookie:adminCookie,body:{...settings,mode:'iframe',streamUrl:'https://cloudflarestream.com.evil.example/video/iframe'}});assert.equal(r.status,400);
 r=await call('users',{cookie:adminCookie,body:{username:'operator',password,role:'viewer'}});assert.equal(r.status,200);
 r=await call('login',{body:{username:'operator',password}});assert.equal(r.status,200);viewerCookie=r.cookie;
 r=await call('settings',{cookie:viewerCookie,body:settings});assert.equal(r.status,403);
 r=await call('users',{cookie:viewerCookie});assert.equal(r.status,403);
 r=await call('bootstrap',{cookie:viewerCookie});assert.equal(r.body.settings.streamUrl,settings.streamUrl);
 const file=new FormData();file.set('slot','loginLogo');file.set('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jucsAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'logo.png');
 let response=await fetch(`${base}/api/upload`,{method:'POST',headers:{cookie:adminCookie,Origin:base},body:file});assert.equal(response.status,200);const uploaded=await response.json();
 response=await fetch(base+uploaded.settings.loginLogo);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');
 const invalid=new FormData();invalid.set('slot','loginLogo');invalid.set('file',new Blob(['<svg onload="alert(1)"></svg>'],{type:'image/png'}),'bad.png');
 response=await fetch(`${base}/api/upload`,{method:'POST',headers:{cookie:adminCookie,Origin:base},body:invalid});assert.equal(response.status,400);
 r=await call('users',{cookie:adminCookie,body:{username:'admin'},method:'DELETE'});assert.equal(r.status,400);
 r=await call('users',{cookie:adminCookie,body:{username:'operator'},method:'DELETE'});assert.equal(r.status,200);
 r=await call('bootstrap',{cookie:viewerCookie});assert.equal(r.body.user,null);
 r=await call('password',{cookie:adminCookie,body:{current:password,password:password+'new'}});assert.equal(r.status,200);
 r=await call('bootstrap',{cookie:adminCookie});assert.equal(r.body.user,null);
 r=await call('login',{body:{username:'admin',password:password+'new'}});assert.equal(r.status,200);
 r=await call('logout',{cookie:r.cookie,body:{}});assert.equal(r.status,200);
 for(let i=0;i<5;i++)await call('login',{body:{username:'missing',password:'wrong'}});
 r=await call('login',{body:{username:'missing',password:'wrong'}});assert.equal(r.status,429);
});
