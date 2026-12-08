import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
const directory=resolve(process.env.DATA_DIR||'data');
mkdirSync(join(directory,'logos'),{recursive:true});
const sqlite=new DatabaseSync(join(directory,'skyhawk.sqlite'));
sqlite.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY,hash TEXT NOT NULL,salt TEXT NOT NULL,role TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,username TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings(id TEXT PRIMARY KEY,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY,count INTEGER NOT NULL,until INTEGER NOT NULL);`);
class Statement {
  values:(string|number|null)[]=[];
  constructor(readonly sql:string){}
  bind(...args:unknown[]){this.values=args as (string|number|null)[];return this;}
  async first<T=Record<string,unknown>>(){return (sqlite.prepare(this.sql).get(...this.values) as T)||null;}
  async all(){return {results:sqlite.prepare(this.sql).all(...this.values)};}
  run(){const result=sqlite.prepare(this.sql).run(...this.values);return {meta:{changes:Number(result.changes)}};}
}
export const env={
  DB:{prepare:(sql:string)=>new Statement(sql),async batch(statements:Statement[]){sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(s.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}},
  BUCKET:{async put(key:string,bytes:Uint8Array,_options:unknown){writeFileSync(join(directory,'logos',key),bytes);},async get(key:string){const file=join(directory,'logos',key);if(!existsSync(file))return null;return {body:readFileSync(file),httpMetadata:{contentType:key.endsWith('.png')?'image/png':key.endsWith('.webp')?'image/webp':'image/jpeg'}};}}
};
