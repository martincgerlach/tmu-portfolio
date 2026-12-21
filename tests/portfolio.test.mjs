import test from 'node:test'
import assert from 'node:assert/strict'
import {scratch,sync} from '../scripts/database.mjs'
import {render} from '../src/render.mjs'
import {listWeek,prepare} from '../scripts/drive.mjs'
import sharp from 'sharp'

test('DB isolates drafts, enforces project fields and revocation, supports repeat sync', async t=>{
  const db=await scratch()
  t.after(()=>db.close())
  const weeks=Array.from({length:19},(_,week)=>({week,id:'private-id-'+week}))
  const publish=entries=>db.transaction(tx=>sync(async(q,p)=>(await tx.query(q,p)).rows,weeks,entries))
  const e={slug:'start',week:0,title:'<script>',body:'text',approved:true}
  const entries=[e,{...e,slug:'draft',title:'Hidden',approved:'true'}]
  await publish(entries)
  const rows=await publish(entries)
  assert.equal(rows.length,1)
  const html=[...render(rows).values()].join('')
  assert.doesNotMatch(html,/Hidden|private-id|<script>/)
  assert.match(html,/&lt;script&gt;/)
  await assert.rejects(publish([{...e,course:'CRI 300'}]))
  await assert.rejects(publish([{...e,photo:'a'.repeat(64)}]))
  await assert.rejects(publish([{...e,week:19}]))
  assert.equal((await db.query('select * from tmu_private.weeks')).rows.length,19)
  assert.equal((await publish([])).length,0)
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role)
    await assert.rejects(db.query('select * from tmu_private.weeks'),/permission denied/)
    await db.exec('reset role')
  }
})
test('Drive rejects moved weeks, wrong parents, shortcuts and documents, follows pagination',async()=>{
  const cfg={root:'base',weeks:[{name:'Week 01',week:1,id:'valid'}]}
  const folder={...cfg.weeks[0],trashed:false,parents:['base'],mimeType:'application/vnd.google-apps.folder'}
  const img={id:'img',size:10,mimeType:'image/jpeg',parents:['valid'],trashed:false}
  const api=async(path,p)=>{
    if(path) return folder
    assert.match(p.q,/'valid' in parents/)
    return p.pageToken?{files:[img]}:{nextPageToken:'next',files:[
      {...img,mimeType:'application/pdf'},{...img,parents:['base']},{...img,trashed:true},
      {...img,mimeType:'application/vnd.google-apps.shortcut'}]}
  }
  assert.deepEqual(await listWeek(cfg,1,api),[img])
  await assert.rejects(listWeek(cfg,0,api))
  await assert.rejects(listWeek(cfg,1,async()=>({...folder,parents:['elsewhere']})))
})
test('photo output omits EXIF and limits resolution',async()=>{
  const src=await sharp({create:{width:2000,height:200,channels:3,background:'red'}}).withMetadata().jpeg().toBuffer()
  const info=await sharp(await prepare(src)).metadata()
  assert.equal(info.exif,undefined)
  assert.equal(info.format,'webp')
  assert.equal(info.width,1920)
})
test('same-week stories link both ways, no empty weeks',()=>{
  const pages=render(['one','two'].map(slug=>({week:6,slug,title:slug,body:'OK'})))
  assert.match(pages.get('story-one.html'),/story-two.html/)
  assert.match(pages.get('story-two.html'),/story-one.html/)
  assert.doesNotMatch(pages.get('index.html'),/Uge 05/)
})

test('public API sees approved posts only, denies reads of folders, writes and private RPCs',async t=>{
  const db=await scratch()
  t.after(()=>db.close())
  await db.exec("insert into tmu_private.weeks values (0,'hidden')")
  const story={slug:'zero',week:0,title:'Start',body:'Text',approved:true}
  await db.query('select public.tmu_save($1)',[JSON.stringify([story,{...story,slug:'one',approved:false}])])
  await db.exec('set role anon')
  const rows=(await db.query('select * from public.tmu_published()')).rows
  assert.deepEqual(rows.map(r=>r.slug),['zero'])
  assert(!('approved' in rows[0]))
  assert.equal((await db.query('select * from tmu_private.entries')).rows.length,1)
  for(const sql of ['select * from tmu_private.weeks','select * from public.tmu_folders()',
    'select * from public.tmu_catalog()', "select public.tmu_save('[]')",
    'update tmu_private.entries set approved=true']) await assert.rejects(db.exec(sql),/permission denied/)
})

import {releaseSQL,published} from '../scripts/cloud.mjs'

test('reviewed releases match the correct folders and stop on stale data',async t=>{
  const db=await scratch()
  t.after(()=>db.close())
  await db.exec("insert into tmu_private.weeks values (0,'folder')")
  const w=[{id:'folder'}]
  const story={slug:'start',week:0,title:"Martin's test",body:"'; --",course:null,contribution:null,outcome:null,photo:null,alt:null}
  const sql=releaseSQL(w,[story],[])
  await db.exec(sql)
  const get=async()=> (await db.query('select * from public.tmu_published()')).rows
  assert.deepEqual(await get(),[story])
  await assert.rejects(db.exec(sql),/division by zero/)
  await db.exec('rollback')
  await assert.rejects(db.exec(releaseSQL([{id:'wrong'}],[],[story])),/Wrong project/)
  await db.exec('rollback')
  await db.exec(releaseSQL(w,[],[story]))
  assert.deepEqual(await get(),[])
})

test('no build from unexpected API response or failed request',async()=>{
  process.env.TMU_SUPABASE_URL='https://roouaolwqegedrhivndu.supabase.co'
  process.env.TMU_PUBLISHABLE_KEY='sb_publishable_test'
  await assert.rejects(published(async()=>new Response('',{status:500})),/HTTP 500/)
  const e={slug:'safe',title:'Title',body:'Text',week:0,photo:null}
  assert.deepEqual(await published(async()=>Response.json([e])),[e])
  for(const field of [{slug:'../x'},{folder_id:'hidden'},{approved:false},{photo:'../x'}])
    await assert.rejects(published(async()=>Response.json([{...e,...field}])),/Uventet/)
})

import {selectedPhoto,hash} from '../scripts/drive.mjs'
test('Codex import checks folder, type, content and identity of selected bytes',async()=>{
  const cfg={weeks:[{id:'one',week:1},{id:'two',week:2}]}
  const img=await sharp({create:{width:8,height:8,channels:3,background:'blue'}}).png().toBuffer()
  const file={id:'img',size:img.length,mimeType:'image/png',parents:['one'],trashed:false,sha256Checksum:hash(img)}
  const data=await selectedPhoto(cfg,1,file,img)
  assert.equal((await sharp(data).metadata()).format,'webp')
  await assert.rejects(selectedPhoto(cfg,2,file,img))
  await assert.rejects(selectedPhoto(cfg,1,{...file,trashed:true},img))
  await assert.rejects(selectedPhoto(cfg,1,file,Buffer.alloc(img.length)))
})
