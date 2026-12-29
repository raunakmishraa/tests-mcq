import pg from 'pg';
import {readFileSync} from 'node:fs';
import {randomBytes,scryptSync,createHash} from 'node:crypto';
import {blueprint} from '../lib/blueprint.ts';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
if(!process.env.DATABASE_URL)throw Error('Set DATABASE_URL');
const hash=p=>{const s=randomBytes(16).toString('hex');return s+':'+scryptSync(p,s,64).toString('hex')};
const accounts=[['ADMIN','admin'],['REVIEWER','reviewer']];
const localDemo=process.env.AUTH_MODE==='local-demo'&&process.env.DEMO_MODE==='true';
if(localDemo)for(const [prefix] of accounts)if(!process.env[prefix+'_EMAIL']||!process.env[prefix+'_PASSWORD']||process.env[prefix+'_PASSWORD'].length<12)throw Error('Set '+prefix+'_EMAIL and a password of at least 12 characters');
const c=await pool.connect();
try{
 await c.query('BEGIN');
 await c.query(readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
 await c.query('INSERT INTO blueprints(id,config) VALUES($1,$2) ON CONFLICT DO NOTHING',[blueprint.id,JSON.stringify(blueprint)]);
 if(localDemo)for(const [prefix,role] of accounts){await c.query('INSERT INTO users(email,name,password_hash,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING',[process.env[prefix+'_EMAIL'].toLowerCase(),role,hash(process.env[prefix+'_PASSWORD']),role]);}
 if(process.env.DEMO_MODE==='true'){
  const rows=JSON.parse(readFileSync(new URL('../db/demo.json',import.meta.url),'utf8'));
  for(const [topic,stem,options,correct,explanation] of rows)await c.query("INSERT INTO questions(blueprint_id,topic,stem,options,correct,explanation,source,license,difficulty,demo,status,fingerprint) VALUES($1,$2,$3,$4,$5,$6,'Original demo sample — not MEC','Original demo sample','easy',true,'published',$7) ON CONFLICT(fingerprint) DO NOTHING",[blueprint.id,topic,stem,JSON.stringify(options),correct,explanation,createHash('sha256').update(stem.trim().toLowerCase()).digest('hex')]);
 }
 await c.query('COMMIT');console.log('Database initialized. Demo items are not official or reviewed CEE content.');
}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();await pool.end();}
