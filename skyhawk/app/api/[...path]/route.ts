import { env } from "../../../server/storage";
import { defaults, playbackSource, modes } from "../../../lib/stream";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200, headers: Record<string,string> = {}) => Response.json(data, {status, headers: {"Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", ...headers}});
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2,"0")).join("");
const digest = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))), n=>n.toString(16).padStart(2,"0")).join("");
async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", iterations:600000, salt:new TextEncoder().encode(salt)},key,256);
  return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,"0")).join("");
}
function equal(a:string,b:string) { let diff=a.length^b.length; for(let i=0;i<Math.max(a.length,b.length);i++) diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0); return diff===0; }
function cookie(req:Request,token:string,maxAge=28800) { return `skyhawk_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${new URL(req.url).protocol==="https:"?"; Secure":""}`; }
async function session(req:Request) {
  const token=req.headers.get("cookie")?.match(/(?:^|;\s*)skyhawk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!token) return null;
  return env.DB!.prepare("SELECT u.username,u.role FROM sessions s JOIN users u ON u.username=s.username WHERE s.token=? AND s.expires>?").bind(await digest(token),Date.now()).first<{username:string;role:string}>();
}
async function settings() {
  const row=await env.DB!.prepare("SELECT data FROM settings WHERE id='main'").first<{data:string}>();
  const saved={...defaults,...(row?JSON.parse(row.data):{})};
  saved.eagleLogo ||= defaults.eagleLogo;
  saved.loginLogo ||= defaults.loginLogo;
  return saved;
}
function validCredentials(b: Record<string,unknown>) { return typeof b.username==="string" && /^[a-zA-Z0-9._-]{3,40}$/.test(b.username) && typeof b.password==="string" && b.password.length>=12 && b.password.length<=128; }
async function handler(req:Request) {
  const path=new URL(req.url).pathname.replace(/^\/api\//,"");
  const db=env.DB;
  if(!db) return json({error:"Banco de dados indisponível."},503);
  if(req.method!=="GET") {
    const origin=req.headers.get("origin");
    if(!origin || origin!==new URL(req.url).origin) return json({error:"Origem da solicitação inválida."},403);
  }
  if(path.startsWith("logos/") && req.method==="GET") {
    const key=path.slice(6);
    if(!/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(key)) return json({error:"Arquivo inválido."},404);
    const object=await env.BUCKET?.get(key);
    if(!object) return json({error:"Arquivo não encontrado."},404);
    return new Response(object.body,{headers:{"Content-Type":object.httpMetadata?.contentType||"application/octet-stream","Cache-Control":"public, max-age=86400","X-Content-Type-Options":"nosniff"}});
  }
  const user=await session(req);
  if(path==="bootstrap" && req.method==="GET") {
    const exists=await db.prepare("SELECT username FROM users LIMIT 1").first();
    const s=await settings();
    return json({user,needsSetup:!exists,settings:user?s:{...defaults,title:s.title,subtitle:s.subtitle,eagleLogo:s.eagleLogo,loginLogo:s.loginLogo,footerLogo:s.footerLogo}});
  }
  if((path==="login" || path==="setup") && req.method==="POST") {
    const b=await req.json() as Record<string,unknown>;
    if(typeof b.username!=="string" || typeof b.password!=="string" || b.password.length>128 || b.username.length>40) return json({error:"Informe usuário e senha válidos."},400);
    const username=b.username.toLowerCase().trim();
    if(path==="setup") {
      if(req.headers.get("x-local-setup")!=="true") return json({error:"Crie o administrador acessando o sistema localmente no servidor antes de publicar."},403);
      if(!validCredentials({...b,username})) return json({error:"Use um usuário de 3 a 40 caracteres e uma senha com pelo menos 12 caracteres."},400);
      const salt=random(),hash=await passwordHash(b.password,salt);
      const created=await db.prepare("INSERT INTO users (username,hash,salt,role) SELECT ?,?,?,'admin' WHERE NOT EXISTS (SELECT 1 FROM users)").bind(username,hash,salt).run();
      if(!created.meta.changes) return json({error:"O administrador já foi configurado. Faça login."},409);
    } else {
      const key=await digest(username+"|"+(req.headers.get("cf-connecting-ip")||"local"));
      const attempt=await db.prepare("SELECT count,until FROM attempts WHERE key=?").bind(key).first<{count:number;until:number}>();
      if(attempt && attempt.until>Date.now() && attempt.count>=5) return json({error:"Muitas tentativas. Tente novamente em 15 minutos."},429);
      const found=await db.prepare("SELECT hash,salt FROM users WHERE username=?").bind(username).first<{hash:string;salt:string}>();
      const hash=await passwordHash(b.password,found?.salt||"skyhawk-invalid-login-salt");
      if(!found || !equal(hash,found.hash)) {
        await db.prepare("INSERT INTO attempts(key,count,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END, until=CASE WHEN until<? THEN excluded.until ELSE until END").bind(key,Date.now()+900000,Date.now(),Date.now()).run();
        return json({error:"Usuário ou senha incorretos."},401);
      }
      await db.prepare("DELETE FROM attempts WHERE key=?").bind(key).run();
    }
    const token=random();
    await db.batch([db.prepare("DELETE FROM sessions WHERE expires<?").bind(Date.now()),db.prepare("INSERT INTO sessions(token,username,expires) VALUES(?,?,?)").bind(await digest(token),username,Date.now()+28800000)]);
    return json({ok:true},200,{"Set-Cookie":cookie(req,token)});
  }
  if(!user) return json({error:"Sua sessão expirou. Entre novamente."},401);
  if(path==="logout" && req.method==="POST") {
    const token=req.headers.get("cookie")?.match(/skyhawk_session=([a-f0-9]{64})/)?.[1];
    if(token) await db.prepare("DELETE FROM sessions WHERE token=?").bind(await digest(token)).run();
    return json({ok:true},200,{"Set-Cookie":cookie(req,"",0)});
  }
  if(user.role!=="admin") return json({error:"Acesso exclusivo do administrador."},403);
  if(path==="settings" && req.method==="POST") {
    const b=await req.json() as Record<string,unknown>, current=await settings();
    for(const field of ["title","subtitle","channel","streamUrl"] as const) {
      if(typeof b[field]!=="string" || (b[field] as string).length>(field==="streamUrl"?4096:120)) return json({error:"Verifique os campos informados."},400);
      current[field]=(b[field] as string).trim();
    }
    if(!current.title || !current.channel) return json({error:"Preencha o título e o nome do canal."},400);
    if(!modes.some(m=>m.id===b.mode)) return json({error:"Selecione um modo de reprodução válido."},400);
    current.mode=b.mode;
    if(current.streamUrl) { try {playbackSource(current.streamUrl,current.mode);} catch(e) {return json({error:(e as Error).message},400);} }
    current.enabled=b.enabled===true;
    if(current.enabled && !current.streamUrl) return json({error:"Cadastre o link da Cloudflare antes de iniciar."},400);
    await db.prepare("INSERT INTO settings(id,data) VALUES('main',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data").bind(JSON.stringify(current)).run();
    return json({settings:current});
  }
  if(path==="upload" && req.method==="POST") {
    if(Number(req.headers.get("content-length")||0)>2200000) return json({error:"A imagem deve ter até 2 MB."},413);
    const form=await req.formData(), file=form.get("file"), slot=String(form.get("slot"));
    if(!["eagleLogo","loginLogo","internalLogo","footerLogo"].includes(slot) || !(file instanceof File)) return json({error:"Selecione uma imagem."},400);
    if(file.size>2097152) return json({error:"A imagem deve ter até 2 MB."},413);
    const bytes=new Uint8Array(await file.arrayBuffer());
    let type="",ext="";
    if(bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71) {type="image/png";ext="png";}
    if(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) {type="image/jpeg";ext="jpg";}
    if(new TextDecoder().decode(bytes.slice(0,4))==="RIFF" && new TextDecoder().decode(bytes.slice(8,12))==="WEBP") {type="image/webp";ext="webp";}
    if(!type) return json({error:"Use uma imagem PNG, JPG ou WebP válida."},400);
    if(!env.BUCKET) return json({error:"Armazenamento indisponível."},503);
    const key=random()+"."+ext;
    await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:type}});
    const s=await settings(); s[slot]="/api/logos/"+key;
    await db.prepare("INSERT INTO settings(id,data) VALUES('main',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data").bind(JSON.stringify(s)).run();
    return json({settings:s});
  }
  if(path==="users" && req.method==="GET") return json({users:(await db.prepare("SELECT username,role FROM users ORDER BY role,username").all()).results});
  if(path==="users" && req.method==="POST") {
    const b=await req.json() as Record<string,unknown>;
    if(!validCredentials(b) || !["admin","viewer"].includes(String(b.role))) return json({error:"Use usuário de 3 a 40 caracteres, senha de 12 a 128 e um perfil válido."},400);
    const salt=random(),hash=await passwordHash(String(b.password),salt);
    const result=await db.prepare("INSERT OR IGNORE INTO users(username,hash,salt,role) VALUES(?,?,?,?)").bind(String(b.username).toLowerCase(),hash,salt,b.role).run();
    return result.meta.changes?json({ok:true}):json({error:"Este usuário já existe."},409);
  }
  if(path==="users" && req.method==="DELETE") {
    const b=await req.json() as {username:string};
    if(b.username===user.username) return json({error:"Você não pode remover seu próprio acesso."},400);
    await db.batch([db.prepare("DELETE FROM sessions WHERE username=?").bind(b.username),db.prepare("DELETE FROM users WHERE username=?").bind(b.username)]);
    return json({ok:true});
  }
  if(path==="password" && req.method==="POST") {
    const b=await req.json() as {current:string;password:string};
    if(typeof b.current!=="string" || b.current.length>128 || typeof b.password!=="string" || b.password.length<12 || b.password.length>128) return json({error:"A nova senha deve ter de 12 a 128 caracteres."},400);
    const row=await db.prepare("SELECT hash,salt FROM users WHERE username=?").bind(user.username).first<{hash:string;salt:string}>();
    if(!row || !equal(await passwordHash(b.current,row.salt),row.hash)) return json({error:"A senha atual está incorreta."},400);
    const salt=random();
    await db.batch([db.prepare("UPDATE users SET hash=?,salt=? WHERE username=?").bind(await passwordHash(b.password,salt),salt,user.username),db.prepare("DELETE FROM sessions WHERE username=?").bind(user.username)]);
    return json({ok:true},200,{"Set-Cookie":cookie(req,"",0)});
  }
  return json({error:"Recurso não encontrado."},404);
}
async function safe(req:Request) { try {return await handler(req);} catch(e) { console.error("API failure", e instanceof Error?e.message:"unknown"); return json({error:"Não foi possível concluir a solicitação. Tente novamente."},500); } }
export {safe as GET,safe as POST,safe as DELETE};
