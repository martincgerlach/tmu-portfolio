import test from 'node:test'
import assert from 'node:assert/strict'
import {render, viewFor} from '../src/render.mjs'
import {demoEntries} from '../scripts/demo.mjs'

test('empty public site and populated, unindexed demo are separate',()=>{
  const site=render([],false,{project:'https://example.test',key:'public'})
  const demo=render(demoEntries,true)
  assert.equal(demo.size,7)
  for(const html of demo.values()){
    assert.match(html,/name="robots" content="noindex"/)
    assert.doesNotMatch(html,/data-project|live\.mjs/)
  }
  assert.doesNotMatch([...site.values()].join(''),/Sne i sporene|Fiktivt eksempel|skitser\.webp/)
  assert.match(site.get('index.html'),/href="om.html">Om mit semester/)
  assert.match(site.get('ugebog.html'),/Første rejsebrev/)
  assert.match(site.get('projekter.html'),/Se mine fag/)
  assert.match(site.get('indlaeg.html'),/Henter indlæg/)
})

test('home action and first row share the same target and post type, including same-week ties',()=>{
  const [letter,project]=demoEntries
  for(const live of [false,true]){
    const home=entries=>viewFor(entries,'index.html',live).body
    for(const entries of [[letter,project],[project,letter],[project],[letter]]){
      const {slug,course}=entries[0]
      const href=live?'indlaeg.html?slug='+slug+'&amp;fra=forside':'story-'+slug+'.html?fra=forside'
      const label=course?'Se det nyeste projekt':'Læs det nyeste rejsebrev'
      const html=home(entries)
      assert.ok(html.includes('class="cta" href="'+href+'">'+label))
      assert.equal(html.match(/class="row"[^>]+href="([^"]+)"/)[1],href)
    }
    assert.match(home([]),/class="cta" href="om.html">Om mit semester/)
  }
})

test('project list, related letter and direct links use the real content fields',()=>{
  const entries=[
    {week:8,slug:'test',title:'A & B',body:'Proces',course:'CRI 300',contribution:'<input>',outcome:'Et tryk',photo:null},
    {week:8,slug:'brev',title:'Rejsebrev',body:'Privat skitsebog'},
    {week:7,slug:'old',title:'Tidligere',body:'Sidste uge'}
  ]
  const page=name=>viewFor(entries,name+'.html',true).body
  assert.match(page('projekter'),/slug=test.*A &amp; B.*&lt;input&gt;.*slug=brev/s)
  assert.doesNotMatch(page('projekter'),/slug=old|Privat skitsebog|<input>|Linje 27/)
  assert.match(page('story-test'),/Mit bidrag.*&lt;input&gt;.*Resultat.*Et tryk.*Processen.*Proces/s)
  assert.match(page('story-mangler'),/ikke tilgængeligt/)
})

test('journal, home and project links preserve row context and use descriptive destinations',()=>{
  const project={week:4,slug:'skitse',title:'A & B',course:'CRI 300',contribution:'test',outcome:'test',body:'test'}
  const letter={week:2,slug:'start',title:'Toronto',body:'Rejsebrev'}
  for(const live of [false,true]){
    const page=name=>viewFor([project,letter],name+'.html',live).body
    for(const [name,from] of [['index','forside'],['ugebog','ugebog'],['projekter','projekter']]){
      assert.ok(page(name).includes('id="indlaeg-skitse" href="'+(live?'indlaeg.html?slug=skitse&amp;':'story-skitse.html?')+'fra='+from+'"'))
    }
    assert.match(page('ugebog'),/>Projekt<span class="subject"> CRI 300/)
    assert.match(page('story-start'),/Næste →.*A &amp; B/s)
    assert.match(page('story-skitse'),/← Forrige.*Toronto/s)
    assert.doesNotMatch(viewFor([letter],'story-start.html',live).body,/class="step"/)
  }
  assert.match(viewFor([],'projekter.html').body,/href="om.html#fag"/)
  assert.match(viewFor([],'om.html').body,/id="fag"/)
})

test('about lists only enrolled courses while existing projects keep their course names',()=>{
  const about=viewFor([], 'om.html').body
  const codes=[...about.matchAll(/<dt class="code red">([^<]+)<\/dt>/g)].map(match=>match[1])
  assert.deepEqual(codes,['CRI 300','CRI 500','CMN 448','EID 100'])
  for(const [course,name] of [['CRI 500','Project Management'],['CMN 448','Intro to Visual Communication'],
    ['CSE 100','Wicked Problems and Creative Intervention'],['GCM 810','Creativity, Clients and Design']]){
    for (const live of [false,true]){
      const project={...demoEntries[1],course}
      assert.ok(viewFor([project],'story-skilt.html',live).body.includes(name))
    }
  }
})
