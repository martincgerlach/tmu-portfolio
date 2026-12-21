import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const output='.private/screens'
const demo=spawn(process.execPath,['scripts/site.mjs','--serve','--demo'],{
  env:{...process.env,PORT:'4214'},stdio:['ignore','pipe','inherit']
})
const browser=await chromium.launch({channel:'chrome'})
const address='http://127.0.0.1:4214/'
const pages=['index','ugebog','projekter','om','story-sporvogn','story-afgang','story-skilt']
const checks=[]
try {
  await mkdir(output,{recursive:true})
  await Promise.race([once(demo.stdout,'data'),once(demo,'exit').then(()=>{throw Error('Demo unavailable')})])
  for (const width of [320,390,768,1440,375,392,759,760,959,960,1280,1920]){
    const height=width===375?667:width<760?852:960
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<760,reducedMotion:'reduce'})
    page.setDefaultTimeout(5000)
    const capture=[320,390,392,768,1440].includes(width)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const fits=async name=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+name)
    await page.goto(pathToFileURL('dist/index.html').href)
    await fits('build')
    assert.equal(await page.locator('.stamp img').evaluate(el=>el.naturalWidth),640)
    for (const name of pages){
      await page.goto(address+name+'.html')
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('main img')].map(img=>{img.loading='eager';return img.decode()}))})
      await fits(name)
      const metrics=await page.evaluate(()=>{
        const rect=sel=>{
          const el=[...document.querySelectorAll(sel)].find(n=>n.getClientRects().length)
          if(!el)return null
          const {x,y,width,height}=el.getBoundingClientRect()
          return [x,y,width,height].map(Math.round)
        }
        const names=['.topbar','.route','h1','.lead','.cta','.photo-grid','#journal','.row','footer','.project-link h2','.project-action','.project-image']
        const bad=[...document.querySelectorAll('main img')].filter(n=>!n.naturalWidth || !n.width || !n.height)
        const sizes=performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'))
        const title=getComputedStyle(document.querySelector('h1'))
        return {type:[title.fontFamily,title.fontSize,title.lineHeight],rects:Object.fromEntries(names.map(s=>[s,rect(s)]).filter(p=>p[1])),bad:bad.length,
          weight:sizes.reduce((a,b)=>a+b.encodedBodySize,0),fonts:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)}
      })
      checks.push({width,name,...metrics})
      assert.equal(metrics.bad,0)
      if(name==='index'){
        assert.equal(new Set(metrics.fonts).size,3)
        assert.ok(metrics.fonts.includes('Caveat'))
        assert.ok(metrics.rects['.route'][3]<=22,'Ruten skal stå på én linje')
        assert.equal(await page.getByRole('link',{name:'Læs det nyeste rejsebrev',exact:true}).count(),1)
      }
      if(name!=='index'){
        assert.ok(!metrics.fonts.includes('Caveat'))
      }
      if(name==='projekter'){
        const title=metrics.rects['.project-link h2']
        const action=metrics.rects['.project-action']
        const image=metrics.rects['.project-image']
        if(width<760){
          assert.ok(title[1]<action[1] && action[1]+action[3]<=image[1],'Titel og handling før billede')
          if(width===375||width===390||width===392) assert.ok(action[1]+action[3]<=height,'Hele handlingen på første skærm')
        }
        if(width>=960)assert.ok(image[0]+image[2]<=title[0],'Foto til venstre på desktop')
      }
      if(capture)await page.screenshot({path:output+'/'+width+'-'+name+'.png',fullPage:true})
      if(name==='index')console.log(width,JSON.stringify(metrics.rects))
    }
    await page.goto(address)
    await page.evaluate(()=>document.activeElement.blur())
    const nav=page.getByRole('navigation',{name:'Hovedmenu'})
    assert.deepEqual(await nav.getByRole('link').allTextContents(),['Ugebog','Projekter','Om opholdet'])
    for(const a of await nav.getByRole('link').all()){
      const box=await a.boundingBox()
      assert.ok(box && box.height>=44 && box.y+box.height<120)
    }
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    assert.ok(await nav.getByText('Ugebog').evaluate(n=>n.matches(':focus-visible')))
    if(capture)await page.screenshot({path:output+'/'+width+'-fokus.png'})
    await page.keyboard.press('Tab')
    const projects=nav.getByRole('link',{name:'Projekter'})
    assert.ok(await projects.evaluate(n=>n===document.activeElement))
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.locator('.project-link').waitFor()
    assert.equal(await projects.getAttribute('aria-current'),'page')
    const openProject=page.locator('.project-action')
    assert.match(await openProject.textContent(),/Se projekt/)
    if(width<760)await openProject.tap()
    else await openProject.click()
    await page.getByRole('heading',{name:'Mit bidrag'}).waitFor()
    await page.getByRole('link',{name:'← Projekter'}).click()
    await page.locator('.project-link:target').waitFor()
    await page.locator('.project-image').click()
    await page.locator('.related a').click()
    await page.locator('.letter h1').waitFor()
    await page.locator('.brand').first().click()
    await page.locator('.cta').click()
    await page.getByRole('heading',{name:'Sne i sporene'}).waitFor()
    await page.getByRole('link',{name:'← Forsiden'}).click()
    await page.locator('#journal .row:target').waitFor()
    await page.getByText('Hele ugebogen').click()
    await page.locator('.archive').waitFor()
    assert.equal(await page.locator('.archive .row').count(),3)
    const row=page.locator('#indlaeg-skilt')
    assert.match(await row.innerText(),/PROJEKT/i)
    if(width<760)await row.tap()
    else await row.click()
    await page.locator('.case').waitFor()
    await page.reload()
    await page.getByRole('link',{name:'← Ugebog'}).click()
    await page.locator('#indlaeg-skilt:target').waitFor()
    assert.ok(await row.evaluate(n=>n.getBoundingClientRect().top>=document.querySelector('.masthead').getBoundingClientRect().bottom))
    await page.getByText('Læs fra begyndelsen').click()
    await page.locator('.step a').filter({hasText:'Kan skiltet'}).click()
    await page.getByRole('heading',{name:'Mit bidrag'}).waitFor()
    await page.locator('.step a').filter({hasText:'Sne i sporene'}).click()
    await page.locator('.letter').waitFor()
    await page.locator('.brand').first().click()
    assert.equal(await page.locator('#journal .row').count(),2)
    assert.equal((await page.request.get(address+'.private/drive.json')).status(),404)
    assert.deepEqual(errors,[])
    await page.close()
  }
  const plain=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:680}})
  await plain.goto(address)
  assert.equal(await plain.getByRole('button',{name:'Menu'}).count(),0)
  await plain.getByRole('link',{name:'Ugebog',exact:true}).click()
  assert.equal(await plain.locator('.archive .row').count(),3)
  await plain.close()
  await writeFile(output+'/metrics.json',JSON.stringify({date:new Date(),version:browser.version(),address,checks},null,2))
} finally {demo.kill();await browser.close()}
