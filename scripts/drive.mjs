import { mkdir, writeFile, readFile, stat } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { config, json } from './database.mjs'

const types=['image/jpeg','image/webp','image/png']
const limit=25*1024*1024
export const hash = data => createHash('sha256').update(data).digest('hex')
// Codex supplies metadata from Drive for a single selected download.
export async function selectedPhoto(cfg,number,meta,data){
  const folder=cfg.weeks.find(w=>w.week===number)
  if(!folder || !/^[\w-]+$/.test(meta.id??'') || meta.trashed!==false ||
    meta.parents?.length!==1 || meta.parents[0]!==folder.id || !types.includes(meta.mimeType) ||
    Number(meta.size)!==data.length || meta.sha256Checksum!==hash(data))
    throw Error('Kontrollér billedets ugemappe og originale fil i Drive.')
  return prepare(data)
}

async function saveDraft(number,id,data){
  const photo=hash(data)
  await mkdir('.private/photos',{recursive:true})
  await writeFile('.private/photos/'+photo+'.webp',data)
  await writeFile('.private/photos/'+photo+'.json',JSON.stringify({week:number,id}))
  console.log('Privat kladde · se billedet og angiv photo i entries.json efter gennemgang',photo)
}
export async function prepare(data) {
  if(data.length>limit) throw Error('Billedet er for stort')
  const im=sharp(data,{limitInputPixels:55e6})
  if(!['jpeg','webp','png'].includes((await im.metadata()).format)) throw Error('Ukendt billedtype')
  return im.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:84}).toBuffer()
}
async function request(path,params){
  const token=process.env.GOOGLE_DRIVE_TOKEN
  if(!token) throw Error('Sæt GOOGLE_DRIVE_TOKEN lokalt for at hente billeder fra Google Drive.')
  const res=await fetch('https://www.googleapis.com/drive/v3/files'+path+'?'+new URLSearchParams(params),{
    headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)
  })
  if(!res.ok) throw Error('Drive '+res.status+' · kontrollér login og adgang')
  if(params.alt!=='media') return res.json()
  let size=0
  const chunks=[]
  for await (const chunk of res.body) {
    size+=chunk.length
    if(size>limit) throw Error('Billedet er for stort')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
export async function listWeek({root,weeks},number,api=request) {
  const w=weeks.find(w=>w.week===number)
  if(!w) throw Error('Vælg en uge fra 00 til 18')
  const folder=await api('/'+w.id,{fields:'id,name,parents,mimeType,trashed'})
  if(folder.trashed!==false || folder.mimeType!=='application/vnd.google-apps.folder' ||
      folder.name!==w.name || folder.id!==w.id || !folder.parents?.includes(root))
    throw Error('Mappen har ændret sig. Kontrollér placering og navn.')
  const images=[]
  let pageToken
  do {
    const page=await api('',{
      q:`'${w.id}' in parents and trashed=false and (${types.map(t=>"mimeType='"+t+"'").join(' or ')})`,
      fields:'nextPageToken,incompleteSearch,files(id,name,mimeType,parents,trashed,size)',
      ...(pageToken?{pageToken}:{})
    })
    if(page.incompleteSearch) throw Error('Drive returnerede et ufuldstændigt resultat')
    images.push(...page.files.filter(f=>f.trashed===false && f.parents?.includes(w.id) &&
      types.includes(f.mimeType) && f.size>0 && f.size<=limit && /^[\w-]+$/.test(f.id)))
    pageToken=page.nextPageToken
  } while(pageToken)
  return images
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [, ,week,id]=process.argv
  const cfg=await config()
  if(!week) {
    console.table(cfg.weeks.map(w=>({uge:w.week,mappe:w.name})))
  } else if(week==='--selected'){
    const meta=await json('.private/selection.json')
    const path='.private/selected-image'
    if((await stat(path)).size>limit) throw Error('Billedet er for stort')
    const data=await selectedPhoto(cfg,Number(id),meta,await readFile(path))
    await saveDraft(Number(id),meta.id,data)
  } else {
    const images=await listWeek(cfg,Number(week))
    if(!id) console.table(images.map(({id,name})=>({id,name})))
    else {
      if(!images.some(f=>f.id===id)) throw Error('Vælg et billede fra den angivne uge')
      const data=await prepare(await request('/'+id,{alt:'media'}))
      await saveDraft(Number(week),id,data)
    }
  }
}
