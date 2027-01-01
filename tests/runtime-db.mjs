import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import pg from 'pg';

// Intentionally CI-only; never run against the connected Supabase instance.
const url=new URL(process.env.RUNTIME_SMOKE_DATABASE_URL??'');
if(process.env.CI!=='true'||!['127.0.0.1','localhost'].includes(url.hostname)||url.pathname!=='/tests_mcq_runtime_smoke')throw Error('Disposable local CI database is required');
const owner=new pg.Client({connectionString:url.href});
await owner.connect();
try{
 await owner.query("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN");
 const paths=(await readdir(new URL('../supabase/migrations/',import.meta.url))).filter(p=>p.endsWith('.sql')).sort();
 for(const path of paths){await owner.query(await readFile(new URL('../supabase/migrations/'+path,import.meta.url),'utf8'));}
 const password=randomBytes(24).toString('hex');
 await owner.query("ALTER ROLE tests_mcq_app PASSWORD '"+password+"'");
 const runtimeUrl=new URL(url);runtimeUrl.username='tests_mcq_app';runtimeUrl.password=password;
 const runtime=new pg.Client({connectionString:runtimeUrl.href});await runtime.connect();
 try {
  const {rows:[r]}=await runtime.query("SELECT current_user AS role,rolsuper,rolbypassrls,rolcreaterole FROM pg_roles WHERE rolname=current_user");
  assert.deepEqual(r,{role:'tests_mcq_app',rolsuper:false,rolbypassrls:false,rolcreaterole:false});
  const {rows:[catalog]}=await runtime.query("SELECT count(*)::int count FROM course_catalog");
  assert.ok(catalog.count>=8);
  const {rows:[user]}=await runtime.query("INSERT INTO users(email,name,role) VALUES($1,$2,$3) RETURNING id",['runtime@example.test','Runtime smoke','editor']);
  const {rows:[audit]}=await runtime.query("INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,$2,$3) RETURNING id",[user.id,'runtime_smoke',user.id]);
  assert.ok(audit.id);
  const {rows:[profile]}=await runtime.query("UPDATE users SET image_url=$1 WHERE id=$2 RETURNING image_url",['https://images.example.com/avatar.png',user.id]);
  assert.equal(profile.image_url,'https://images.example.com/avatar.png');
 } finally {await runtime.end();}
 const {rows}=await owner.query("SELECT c.relname,c.relrowsecurity,pg_get_userbyid(c.relowner) AS owner,has_table_privilege('anon',c.oid,'SELECT') AS anon,has_table_privilege('authenticated',c.oid,'SELECT') AS authenticated FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'");
 assert.ok(rows.length>=19);
 for(const r of rows){assert.ok(r.relrowsecurity,r.relname+' must enable RLS');assert.notEqual(r.owner,'tests_mcq_app');assert.equal(r.anon,false);assert.equal(r.authenticated,false);}
 console.log('Restricted runtime login, schema/catalog, audited write, profile column and denied client table access passed.');
} finally{await owner.end();}
