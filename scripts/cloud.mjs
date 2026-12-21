import {existsSync} from 'node:fs'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {catalog,config} from './database.mjs'
import sharp from 'sharp'
import {readPublished} from '../src/feed.mjs'

const project='https://roouaolwqegedrhivndu.supabase.co'
export function publicConfig() {
  if(existsSync('.private/cloud.env')) process.loadEnvFile('.private/cloud.env')
  const {TMU_SUPABASE_URL:url,TMU_PUBLISHABLE_KEY:key}=process.env
  if(url!==project || !key?.startsWith('sb_publishable_'))
    throw Error('Kontrollér TMU-projektets URL og publicerbare nøgle i .private/cloud.env')
  return {project,key}
}
async function call(name,request) {
  const {key}=publicConfig()
  return request(project+'/rest/v1/rpc/'+name,{
    headers:{apikey:key},redirect:'error',signal:AbortSignal.timeout(15000)
  })
}
export async function published(request=fetch){
  const rows=await readPublished(publicConfig(),request)
  console.log('TMU Canada · '+rows.length+' godkendte indlæg')
  return rows
}

// A human-reviewed SQL transaction for the signed-in, project-specific dashboard.
// Protect against a stale local copy withdrawing posts or targeting the wrong folder set.
export function releaseSQL(weeks,rows,existing,media=new Map()) {
  const quote=data=>"'"+JSON.stringify(data).replaceAll("'","''")+"'::jsonb"
  const photos=[...new Set(rows.map(e=>e.photo).filter(Boolean))]
  const insert=photos.map(id=>{
    if(!/^[a-f0-9]{64}$/.test(id)) throw Error('Ugyldig billedreference')
    if(existing.some(e=>e.photo===id)) return ''
    const data=media.get(id)
    if(!data) throw Error('Mangler godkendt foto')
    return `insert into tmu_private.web_photos(photo,full_image,thumbnail)
values ('${id}',decode('${data.full.toString('base64')}','base64'),decode('${data.thumb.toString('base64')}','base64'))
on conflict (photo) do nothing;`
  }).join('\n')
  return `begin;
set local standard_conforming_strings=on;
select pg_advisory_xact_lock(270019);
do $check$
begin
  if (select jsonb_agg(folder_id order by week) from tmu_private.weeks)
      is distinct from ${quote(weeks.map(w=>w.id))}
    then raise exception 'Wrong project or folder mapping'; end if;
end $check$;
-- Abort on concurrent edits. Never write drafts.
select 1 / (coalesce((select jsonb_agg(to_jsonb(p) order by p.slug) from public.tmu_published() p),'[]'::jsonb)
  = (select coalesce(jsonb_agg(x order by x->>'slug'),'[]'::jsonb) from jsonb_array_elements(${quote(existing)}) x))::int;
${insert}
select public.tmu_save(${quote(rows.map(e=>({...e,approved:true})))});
update tmu_private.entries e set feed_position=s.ord
from jsonb_array_elements_text(${quote(rows.map(e=>e.slug))}) with ordinality as s(slug,ord)
where e.approved and e.slug=s.slug;
-- Roll back rather than publishing a broken photo reference.
select 1 / (not exists (select 1 from tmu_private.entries e
  where e.approved and e.photo is not null and not exists
    (select 1 from tmu_private.web_photos p where p.photo=e.photo)))::int;
commit;`
}

async function prepareRelease(){
  const {weeks}=await config()
  const rows=await catalog()
  const existing=await published()
  const media=new Map()
  for(const {photo,week} of rows) if(photo){
    const source=JSON.parse(await readFile('.private/photos/'+photo+'.json','utf8'))
    if(source.week!==week) throw Error('Det valgte billede hører til en anden uge.')
    const data=await readFile('.private/photos/'+photo+'.webp')
    if(createHash('sha256').update(data).digest('hex')!==photo) throw Error('Billedet skal gennemgås igen')
    media.set(photo,{full:data,thumb:await sharp(data).resize(320,228,{fit:'cover'}).webp({quality:82}).toBuffer()})
  }
  const removed=existing.filter(e=>!rows.some(r=>r.slug===e.slug)).map(e=>e.slug)
  if(removed.length && !process.argv.includes('--allow-withdrawal'))
    throw Error('Følgende indlæg vil blive afpubliceret. Kontrollér dem først. '+removed.join(', '))
  if(!existing.length && !rows.length) throw Error('Ingen godkendte indlæg at overføre.')
  await writeFile('.private/release.sql',releaseSQL(weeks,rows,existing,media),{mode:0o600})
  console.log('Klar til gennemgang i .private/release.sql. Intet sendt. Antal indlæg:',rows.length)
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.includes('--prepare')) await prepareRelease()
  else {
    await published()
    const probe=await call('tmu_photo?photo_id='+'0'.repeat(64)+'&small=true',fetch)
    if(!probe.ok || (await probe.json())!==null) throw Error('Kontrollér offentlig billedvisning. HTTP '+probe.status)
    console.log('tmu_photo · ukendt billede returnerer ingen data')
    for(const name of ['tmu_folders','tmu_catalog']){
      const res=await call(name,fetch)
      if(![401,403].includes(res.status) || (await res.json()).code!=='42501')
        throw Error('Uventet rettighed for '+name)
      console.log(name+' · adgang afvist som forventet')
    }
  }
}
