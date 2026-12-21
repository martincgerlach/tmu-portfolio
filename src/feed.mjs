// Shared by the build and the live site. The API never accepts editorial writes here.
export const enrolledCourses={
  'CRI 300':'Digital Design Studio',
  'CRI 500':'Project Management',
  'CMN 448':'Intro to Visual Communication',
  'EID 100':'Digital Skills and Innovation'
}
// Older project records can still reference codes from the provisional list.
export const courses={
  ...enrolledCourses,
  'CSE 100':'Wicked Problems and Creative Intervention',
  'GCM 810':'Creativity, Clients and Design'
}
export const photoId=id=>typeof id==='string' && /^[a-f0-9]{64}$/.test(id)
const text=value=>typeof value==='string' && value.trim().length>0
const fields=['slug','week','title','body','course','contribution','outcome','photo','alt']

async function readRPC({project,key},name,request){
  const res=await request(project+'/rest/v1/rpc/'+name,{
    headers:{apikey:key},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)
  })
  if(!res.ok) throw Error('Supabase kunne ikke levere godkendt indhold. HTTP '+res.status)
  return res.json()
}

export async function readPublished(config,request=fetch){
  const rows=await readRPC(config,'tmu_published',request)
  if(!Array.isArray(rows) || rows.length>=1000) throw Error('Kontrollér API-svaret og grænsen for antal rækker.')
  const slugs=new Set()
  for (const e of rows) {
    if(!e || typeof e.slug!=='string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug) || slugs.has(e.slug) ||
      !Number.isInteger(e.week) || e.week<0 || e.week>18 || !text(e.title) || !text(e.body) ||
      (e.course!=null && (!text(e.course)||!Object.hasOwn(courses,e.course)||!text(e.contribution)||!text(e.outcome))) ||
      (e.photo!==null && (!photoId(e.photo)||!text(e.alt))) || Object.keys(e).some(k=>!fields.includes(k)))
      throw Error('Uventet indhold fra TMU.')
    slugs.add(e.slug)
  }
  // Keep the editorial order returned by the RPC for same-week entries.
  return rows.sort((a,b)=>b.week-a.week)
}

export async function readPhoto(config,id,small,request=fetch){
  if(!photoId(id)) throw Error('Ugyldig billedreference')
  const data=await readRPC(config,'tmu_photo?photo_id='+id+'&small='+(small?'true':'false'),request)
  if(typeof data!=='string'||!/^UklGR[A-Za-z0-9+/]+=*$/.test(data)) throw Error('Billedet er ikke tilgængeligt.')
  return 'data:image/webp;base64,'+data
}
