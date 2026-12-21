import {execFileSync} from 'node:child_process'
import {writeFileSync,mkdirSync} from 'node:fs'
// Do not echo Supabase startup output. It includes a DB password.
const result=execFileSync('npx',['--yes','supabase@3.7.0','start','--runtime','native','-x',
  'rest,auth,realtime,storage,functions,studio,mail,analytics,pooler'],
  {encoding:'utf8',stdio:['ignore','pipe','inherit'],env:{...process.env,SUPABASE_EXPERIMENTAL_STACK_ENABLED:'1'}})
const data=result.trim().split('\n').filter(l=>l.startsWith('{')).map(l=>JSON.parse(l)).find(d=>d.env?.DB_URL)
if(!data || new URL(data.env.DB_URL).hostname!=='127.0.0.1') throw Error('Lokal database blev ikke fundet.')
mkdirSync('.private',{recursive:true,mode:0o700})
writeFileSync('.private/local.env','TMU_DATABASE_URL='+data.env.DB_URL+'\n',{mode:0o600})
console.log('Lokal TMU-database klar')
