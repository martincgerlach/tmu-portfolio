import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFile, mkdir} from 'node:fs/promises'
import sharp from 'sharp'

// Real dist assets, no live database writes or requests. Late winter uses EST in Toronto.
const browser=await chromium.launch({channel:'chrome'})
const photo='b'.repeat(64)
await mkdir('.private/screens',{recursive:true})
const photos = new Map()
for (const [id,name] of [[photo,'sporvogn'],['c'.repeat(64),'skitser'],['d'.repeat(64),'skyline']]) {
  const thumbnail=await sharp('src/assets/photos/'+name+'.webp').resize(320,228).webp().toBuffer()
  photos.set(id,thumbnail.toString('base64'))
}
const letter=(slug,week,title)=>({slug,week,title,body:'Eksempel',photo,alt:'Toronto',course:null})
const base=[letter('sne',3,'Sne i sporene'),{...letter('skilt',3,'Kan skiltet læses på afstand?'),photo:'c'.repeat(64),course:'CRI 300',contribution:'To forslag',outcome:'Større nummer'}]
try{
  for(const width of [320,390,392,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(5000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.clock.install({time:new Date('2027-01-25T04:59:30Z')})
    let live=base,failed=false,reads=0
    await page.route('**/*',async r=>{
      const u=new URL(r.request().url())
      if(u.origin==='http://localhost:5072'){
        const file=u.pathname.slice(1)
        if(!/^(assets\/(fonts|photos)\/)?[a-z0-9-]+\.[a-z0-9]+$/.test(file))return r.abort()
        const type={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp'}[file.split('.').pop()]
        if(!type)return r.abort()
        return r.fulfill({body:await readFile('dist/'+file),contentType:type})
      }
      const headers={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,cache-control,pragma'}
      if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204})
      if(u.pathname.endsWith('/tmu_published')){
        reads++
        return r.fulfill({headers,json:live,status:failed?503:200})
      }
      if(u.pathname.endsWith('/tmu_photo'))return r.fulfill({headers,json:photos.get(u.searchParams.get('photo_id'))})
      return r.abort()
    })
    await page.goto('http://localhost:5072/index.html')
    const rows=page.locator('#journal .row')
    await rows.nth(1).waitFor()
    assert.deepEqual(await rows.locator('strong').allTextContents(),base.map(e=>e.title))
    const cta=page.locator('.cta')
    async function checkAction(label,slug){
      await page.getByRole('link',{name:label,exact:true}).waitFor()
      const target=slug?'indlaeg.html?slug='+slug+'&fra=forside':'om.html'
      assert.equal(await cta.getAttribute('href'),target)
      if(slug)assert.equal(await rows.first().getAttribute('href'),target)
      else assert.equal(await rows.count(),0)
    }
    await checkAction('Læs det nyeste rejsebrev','sne')
    // Test a change of publication order while the same tab stays open.
    await cta.focus()
    for(const [entries,label,slug] of [
      [[base[1],base[0]],'Se det nyeste projekt','skilt'],
      [[], 'Om mit semester',null],
      [base,'Læs det nyeste rejsebrev','sne']
    ]){
      live=entries
      await page.evaluate(()=>window.dispatchEvent(new Event('online')))
      await checkAction(label,slug)
      assert.ok(await cta.evaluate(a=>a===document.activeElement),'Knapfokus efter skift af indlæg')
    }
    async function captureWeek(week){
      if(width!==1440)return
      await rows.first().scrollIntoViewIfNeeded()
      await page.waitForFunction(()=>[...document.querySelectorAll('#journal img')].every(i=>i.naturalWidth===320))
      await page.locator('#journal').screenshot({path:'.private/screens/week-'+week+'.png'})
    }
    await captureWeek(3)
    live=[{...letter('uge-fire',4,'En ny uge i Toronto'),photo:'d'.repeat(64)},...base]
    await page.clock.fastForward(61000)
    await page.locator('#journal .row[href*="uge-fire"]').waitFor()
    assert.deepEqual(await rows.locator('strong').allTextContents(),[live[0].title,base[0].title])
    await checkAction('Læs det nyeste rejsebrev','uge-fire')
    await rows.first().scrollIntoViewIfNeeded()
    await page.waitForFunction(()=>document.querySelector('#journal img')?.naturalWidth===320)
    await captureWeek(4)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    await rows.first().click()
    await page.getByRole('heading',{name:live[0].title}).waitFor()
    await page.getByText('← Forsiden').click()
    await page.locator('#indlaeg-uge-fire:focus').waitFor()
    assert.ok(page.url().endsWith('index.html#indlaeg-uge-fire'))
    assert.ok(await page.locator('#indlaeg-uge-fire').evaluate(n=>n.getBoundingClientRect().top>=document.querySelector('.masthead').offsetHeight))
    await page.locator('.site-nav a[href="ugebog.html"]').click()
    await page.locator('#indlaeg-skilt').click()
    await page.locator('.case').waitFor()
    await page.reload()
    await page.getByText('← Ugebog').click()
    await page.locator('#indlaeg-skilt:focus').waitFor()
    assert.ok(page.url().endsWith('ugebog.html#indlaeg-skilt'))
    assert.ok(await page.locator('#indlaeg-skilt').evaluate(n=>n.getBoundingClientRect().top>=document.querySelector('.masthead').offsetHeight))
    await page.locator('.archive .row').nth(2).waitFor()
    assert.equal(await page.locator('.archive .row').count(),3)
    const before=reads
    failed=true
    const unavailable=page.waitForResponse(r=>r.status()===503 && r.url().endsWith('/tmu_published'))
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    await unavailable
    await page.getByRole('button',{name:'Prøv igen'}).waitFor()
    assert.equal(await page.locator('.archive .row').count(),3)
    if(width===1440)await page.locator('#notice').screenshot({path:'.private/screens/retry.png'})
    failed=false
    await page.getByRole('button',{name:'Prøv igen'}).click()
    await page.locator('#notice').waitFor({state:'hidden'})
    assert.ok(reads>before)
    assert.equal(await page.locator('.archive .row').count(),3)
    const longTitle='Kan man læse et stoppestedsskilt fra den anden side af gaden i myldretiden?'
    const longWord='Informationsarkitektur'.repeat(4)
    live=[{...base[1],course:'CMN 448',title:longTitle},{...base[0],title:longWord}]
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    await page.getByText(longTitle,{exact:true}).waitFor()
    async function checkWidth(){
      await page.evaluate(()=>document.fonts.ready)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Titel ved '+width+' px')
    }
    await checkWidth()
    await page.locator('.site-nav a[href="projekter.html"]').click()
    await page.getByRole('heading',{name:longTitle}).waitFor()
    await checkWidth()
    await page.locator('.project-action').click()
    await page.getByRole('heading',{name:longTitle}).waitFor()
    await checkWidth()
    if(width!==392)await page.screenshot({path:'.private/screens/'+width+'-long-title.png',fullPage:true})
    await page.locator('.related a').click()
    await page.getByRole('heading',{name:longWord}).waitFor()
    await checkWidth()
    assert.deepEqual(errors,[])
    console.log('Uge 03 → 04 · '+width+' px · OK')
    await page.close()
  }
}finally{await browser.close()}
