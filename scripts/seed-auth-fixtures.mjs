// Hosted disposable/testing project only. Uses the Auth admin API; no password is committed.
import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import pg from 'pg';
const env=process.env;
if(env.ALLOW_TEST_FIXTURES!=='true'||!env.SUPABASE_URL||!env.SUPABASE_SECRET_KEY||!env.DATABASE_URL)throw Error('Set ALLOW_TEST_FIXTURES=true, SUPABASE_URL, SUPABASE_SECRET_KEY and DATABASE_URL privately against the dedicated test project.');
const auth=createClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
const db=new pg.Pool({connectionString:env.DATABASE_URL,max:1});
const suffix=randomBytes(5).toString('hex');
const fixtures=['student','editor','reviewer','admin'].map(role=>({role,email:'mcq-test-'+role+'-'+suffix+'@example.com',password:randomBytes(22).toString('base64url')+'aA1!'}));
const output='.env.fixtures.local.json';
const created=[];
try{
 for(const f of fixtures){
  const {data,error}=await auth.auth.admin.createUser({email:f.email,password:f.password,email_confirm:true,user_metadata:{name:'MCQ Test '+f.role}});
  if(error||!data.user)throw Error('Auth fixture failed for '+f.role+': '+error?.message);
  created.push(data.user.id);
  await db.query('INSERT INTO public.users(auth_user_id,email,name,role,password_hash) VALUES($1,$2,$3,$4,NULL)',[data.user.id,f.email,'MCQ Test '+f.role,f.role]);
  f.id=data.user.id;
 }
 writeFileSync(output,JSON.stringify(fixtures,null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log('Created four confirmed test identities. Credentials written to the ignored private file '+output+'.');
}catch(e){
 // Clean up only rows from this invocation, never existing accounts.
 for(const id of created.reverse()){await db.query('DELETE FROM public.users WHERE auth_user_id=$1',[id]);await auth.auth.admin.deleteUser(id);}
 throw e;
}finally{await db.end();}
