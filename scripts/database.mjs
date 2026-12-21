import { existsSync } from 'node:fs'
import { readFile as read, readdir as files } from 'node:fs/promises'
import postgres from 'postgres'
import { PGlite } from '@electric-sql/pglite'
import { pathToFileURL } from 'node:url'

export const json = async file => JSON.parse(await read(file, 'utf8'))
export const config = async () => {
  const {root, weeks} = await json('.private/drive.json')
  const valid = id => typeof id === 'string' && /^[a-zA-Z0-9_-]+$/.test(id)
  if (!valid(root) || weeks.length !== 19 || new Set(weeks.map(w=>w.id)).size !== 19 ||
    weeks.some(({week,id,name},i) => week !== i || id === root || !valid(id) ||
      name !== (i ? 'Week '+String(i).padStart(2,'0') : 'Week 00 - Journey to Toronto')))
    throw Error('Kontrollér de 19 ugemapper i .private/drive.json')
  return {root, weeks}
}

export async function scratch() {
  const db = new PGlite()
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;')
  for (const name of (await files('supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())
    await db.exec(await read('supabase/migrations/'+name,'utf8'))
  return db
}

// One source of editorial approval. Missing entries lose approval on the next sync.
export async function sync(query, weeks, entries) {
  if (!Array.isArray(entries) || new Set(entries.map(e=>e.slug)).size !== entries.length)
    throw Error('Hvert indlæg skal have en unik adresse.')
  for (const {week,id} of weeks)
    await query('insert into tmu_private.weeks values ($1,$2) on conflict(week) do update set folder_id=excluded.folder_id',[week,id])
  await query('update tmu_private.entries set approved=false where approved',[])
  for (const e of entries) {
    await query(`insert into tmu_private.entries
      (slug,week,title,body,course,contribution,outcome,photo,alt,approved)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      on conflict (slug) do update set week=excluded.week,title=excluded.title,
      body=excluded.body,course=excluded.course,contribution=excluded.contribution,
      outcome=excluded.outcome,photo=excluded.photo,alt=excluded.alt,approved=excluded.approved`,
      [e.slug,e.week,e.title,e.body,e.course,e.contribution,e.outcome,e.photo,e.alt,e.approved===true].map(v=>v??null))
  }
  const rows=await query(`select slug,week,title,body,course,contribution,outcome,photo,alt
    from tmu_private.entries where approved order by week desc, slug`,[])
  const sequence=new Map(entries.map((e,i)=>[e.slug,i]))
  return rows.sort((a,b)=>b.week-a.week || sequence.get(b.slug)-sequence.get(a.slug))
}

export async function catalog() {
  const {weeks}=await config()
  const entries=await json('.private/entries.json')
  if (existsSync('.private/local.env')) process.loadEnvFile('.private/local.env')
  const url=process.env.TMU_DATABASE_URL
  if (!url) {
    console.log('Offline · midlertidig PostgreSQL (PGlite)')
    const db=await scratch()
    try { return await db.transaction(tx=>sync(async (q,p)=>(await tx.query(q,p)).rows,weeks,entries)) }
    finally { await db.close() }
  }
  const u=new URL(url)
  if (u.hostname!=='127.0.0.1' || !u.port || !['postgresql:','postgres:'].includes(u.protocol) || u.search)
    throw Error('Kun lokal TMU-database er tilladt.')
  const sql=postgres(url,{max:1,connect_timeout:4})
  try {
    return await sql.begin(async tx=>{
      await tx`select pg_advisory_xact_lock(270019)`
      const result=await sync((q,p)=>tx.unsafe(q,p),weeks,entries)
      const [check]=await tx`select count(*) as n,has_table_privilege('anon','tmu_private.weeks','select') as exposed,
        has_schema_privilege('authenticated','tmu_private','usage') as signed_in from tmu_private.weeks`
      if(Number(check.n)!==19 || check.exposed || check.signed_in) throw Error('Kontrollér adgang og uger.')
      console.log('Supabase lokalt · 19 uger · ingen klientadgang')
      return result
    })
  } finally { await sql.end() }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log((await catalog()).length,'godkendte indlæg')
