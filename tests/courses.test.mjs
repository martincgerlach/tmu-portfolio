import test from 'node:test'
import assert from 'node:assert/strict'
import {scratch,sync} from '../scripts/database.mjs'
import {readPublished} from '../src/feed.mjs'

test('new and earlier courses survive sync, rejected changes leave the feed intact',async t=>{
  const db=await scratch()
  t.after(()=>db.close())
  const save=entries=>db.transaction(tx=>sync(async(q,p)=>(await tx.query(q,p)).rows,[{week:1,id:'sample'}],entries))
  const codes=['CRI 300','CSE 100','EID 100','GCM 810','CRI 500','CMN 448',null]
  const entries=codes.map((course,i)=>({
    slug:'sample-'+i,week:1,title:'Example',body:'Text',course,approved:true,
    contribution:course?'Sketch':null,outcome:course?'Poster':null
  }))
  await save(entries.slice(0,4))
  await save(entries)
  await save(entries)
  await assert.rejects(save([{...entries[0],course:'CRI 999'}]),{code:'23514',constraint:'entries_course_check'})
  await assert.rejects(save([{...entries[4],contribution:' '}]),{code:'23514'})
  await assert.rejects(save([{...entries[5],outcome:null}]),{code:'23514'})
  await db.exec('set role anon')
  const rows=(await db.query('select * from public.tmu_published() order by slug')).rows
  const feed=await readPublished({},async()=>({ok:true,json:async()=>rows}))
  assert.deepEqual(feed.map(e=>e.course),codes)
})
