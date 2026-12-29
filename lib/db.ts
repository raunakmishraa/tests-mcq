import {Pool,PoolClient} from 'pg';
let pool:Pool|undefined;
export function db(){if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is not configured');return pool??=new Pool({connectionString:process.env.DATABASE_URL,max:10});}
export async function tx<T>(fn:(c:PoolClient)=>Promise<T>){const c=await db().connect();try{await c.query('BEGIN');const v=await fn(c);await c.query('COMMIT');return v;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
