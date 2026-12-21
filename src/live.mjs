import {readPublished,readPhoto} from './feed.mjs'
import {viewFor} from './render.mjs'

const config=document.querySelector('script[data-project]').dataset
const main=document.querySelector('#indhold')
const notice=document.querySelector('#notice')
const file=location.pathname.split('/').pop()||'index.html'
const view=file==='indlaeg.html'?'story-'+new URLSearchParams(location.search).get('slug')+'.html':file
const toronto=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'})
let lastDay,lastResult,loading=false,lastAttempt=0

// Do not download all archive photos just to show two recent entries.
const photos=new IntersectionObserver(changes=>{
  for(const {target:img,isIntersecting} of changes){
    if(!isIntersecting)continue
    photos.unobserve(img)
    readPhoto(config,img.dataset.photo,img.classList.contains('thumb'))
      .then(src=>{img.src=src})
      .catch(()=>{if(!img.classList.contains('thumb'))img.replaceWith(document.createTextNode(img.alt))})
  }
},{rootMargin:'220px'})

async function refresh(){
  if(loading || document.hidden)return
  loading=true
  lastAttempt=Date.now()
  try{
    const rows=await readPublished(config)
    notice.hidden=true
    notice.replaceChildren()
    const result=JSON.stringify(rows)
    lastDay=toronto.format(new Date())
    if(result===lastResult)return
    const {title,body,active}=viewFor(rows,view,true)
    const focused=main.querySelector('a:focus')
    photos.disconnect()
    main.innerHTML=body
    if(focused) {
      // The latest entry and its row share a URL, but the main link changes destination.
      const link=focused.matches('.cta') ? main.querySelector('.cta')
        : [...main.querySelectorAll('a')].find(a=>a.id===focused.id && a.href===focused.href)
      ;(link||main).focus({preventScroll:true})
    }
    for (const link of document.querySelectorAll('.site-nav a')) {
      if(link.getAttribute('href')===active)link.setAttribute('aria-current','page')
      else link.removeAttribute('aria-current')
    }
    document.title=title+' · Martin Gerlach'
    main.querySelectorAll('img[data-photo]').forEach(img=>photos.observe(img))
    document.dispatchEvent(new CustomEvent('tmu:render', {detail:{initial:lastResult===undefined}}))
    lastResult=result
  }catch{
    // Keep an already rendered view on temporary network errors.
    const msg=main.querySelector('[role=status]')
    if(msg)msg.textContent='Indlægget kunne ikke hentes.'
    const retry=document.createElement('button')
    retry.textContent='Prøv igen'
    retry.addEventListener('click',refresh)
    notice.replaceChildren('Ugebogen kunne ikke opdateres. ',retry)
    notice.hidden=false
  }finally{loading=false}
}

// Also catch an entry released later in the day while the page stays open.
refresh()
addEventListener('pageshow',e=>{if(e.persisted)refresh()})
document.addEventListener('visibilitychange',refresh)
addEventListener('online',refresh)
setInterval(()=>{
  if(lastDay!==toronto.format(new Date()) || Date.now()-lastAttempt>=15*60_000)refresh()
},60_000)

