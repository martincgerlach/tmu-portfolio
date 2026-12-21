import test from 'node:test'
import assert from 'node:assert/strict'
import {scratch} from '../scripts/database.mjs'
import {releaseSQL} from '../scripts/cloud.mjs'
import {hash} from '../scripts/drive.mjs'
import {readPublished, readPhoto} from '../src/feed.mjs'
import {viewFor} from '../src/render.mjs'
import sharp from 'sharp'

const item=(slug,week)=>({slug,title:slug,week,course:null,contribution:null,outcome:null,body:'Rejsebrev',alt:null,photo:null})
test('newest two, correct links, older archive, empty weeks and no duplicates',async()=>{
  const rows=[item('old',1),item('ny',4),item('z',3),item('a',3)]
  const get=async rows=>readPublished({},async()=>Response.json(rows))
  const output=await get(rows)
  assert.deepEqual(output.map(e=>e.slug),['ny','z','a','old'])
  const home=n=>viewFor(output.slice(0,n),'index.html',true).body
  for(const n of [0,1,2,4])assert.equal((home(n).match(/class="row"/g)||[]).length,Math.min(n,2))
  assert.match(home(4),/class="cta" href="indlaeg.html\?slug=ny&amp;fra=forside"/)
  assert.match(home(4),/Uge 04.*>ny<.*Uge 03.*>z</s)
  assert.doesNotMatch(home(4),/slug=old|slug=a/)
  assert.match(viewFor(output,'ugebog.html',true).body,/slug=old/)
  assert.match(viewFor(output,'story-ny.html',true).body,/Uge 04/)
  await assert.rejects(get([{...rows[0],approved:false}]))
  await assert.rejects(get([{...rows[0],course:'<script>'}]))
  await assert.rejects(get([rows[0],rows[0]]))
})
test('approved WebP and thumbnail follow publication order and withdrawal in one transaction',async t=>{
  const db=await scratch()
  t.after(()=>db.close())
  const w=[{id:'one'},{id:'two'}]
  await db.exec("insert into tmu_private.weeks values (0,'one'), (1,'two')")
  const full=await sharp({create:{width:450,height:300,channels:3,background:'orange'}}).webp().toBuffer()
  const thumb=await sharp(full).resize(320,228).webp().toBuffer()
  const id=hash(full)
  const media=new Map([[id,{full,thumb}]])
  const entries=[{...item('zzz',1),photo:id,alt:'Toronto'},item('aaa',1),item('afgang',0)]
  const read=async()=> (await db.query('select * from public.tmu_published()')).rows
  const get=async small=>(await db.query('select public.tmu_photo($1,$2) as data',[id,small])).rows[0].data
  await db.exec(releaseSQL(w,entries,[],media))
  await db.exec('set role anon')
  assert.deepEqual(await read(),entries)
  for(const small of [true,false]){
    const src=await readPhoto({},id,small,async()=>Response.json(await get(small)))
    assert.equal(src,'data:image/webp;base64,'+(small?thumb:full).toString('base64'))
  }
  await assert.rejects(db.exec('delete from tmu_private.web_photos'))
  await db.exec('reset role')
  await db.exec(releaseSQL(w,entries.slice(1),entries))
  await db.exec('set role anon')
  assert.equal(await get(true),null)
  assert.equal(await get(false),null)
  assert.equal((await db.query('select * from tmu_private.web_photos')).rows.length,0)
  assert.deepEqual(await read(),entries.slice(1))
})
