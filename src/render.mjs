import {courses} from './feed.mjs'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>String(n).padStart(2,'0')
const file=e=>'story-'+e.slug+'.html'
const leaf=`<svg viewBox="0 0 56 56" width="36" height="36" aria-hidden="true"><path fill="#bd3725" d="M28 0 22 12 16 9 19 26 10 16 9 22 0 20 4 31 1 33 16 43 14 48 27 46 26 56 30 56 29 46 42 48 40 43 55 33 52 31 56 20 47 22 46 16 37 26 40 9 34 12Z"/></svg>`

const navPages = [
  ['index.html', 'Forside'], ['ugebog.html', 'Ugebog'],
  ['projekter.html', 'Projekter'], ['om.html', 'Om opholdet']
]
const altText = {
  skyline: 'Torontos skyline med CN Tower ved solnedgang',
  sporvogn: 'En rød sporvogn i en snedækket gade i Toronto',
  metro: 'Et metrotog holder ved perronen',
  ahorn: 'Røde ahornblade med sne på',
  skitser: 'En åben skitsebog ved siden af en kop på et arbejdsbord'
}

function header(active) {
  const links = navPages.slice(1).map(([href, name]) =>
    `<a href="${href}"${active === href ? ' aria-current="page"' : ''}>${name}</a>`
  ).join('')
  return `<a class="skip" href="#indhold">Gå til indhold</a>
    <header class="masthead">
      <div class="wrap topbar">
        <a class="brand" href="index.html" aria-label="Martin Gerlach · Forside"${active === 'index.html' ? ' aria-current="page"' : ''}>${leaf} Martin Gerlach</a>
        <nav class="site-nav" aria-label="Hovedmenu">${links}</nav>
      </div>
    </header>`
}

function page({title,body,active},demo,config) {
  const api = config ? `connect-src ${config.project};` : ''
  const live = config ? `<script type="module" src="live.mjs" data-project="${esc(config.project)}" data-key="${esc(config.key)}"></script>` : ''
  return `<!doctype html>
<html lang="da">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; font-src 'self'; style-src 'self'; script-src 'self'; ${api} base-uri 'none'; form-action 'none'">
  <title>${demo?'Demo · ':''}${esc(title)} · Martin Gerlach</title>
  ${demo?'<meta name="robots" content="noindex">':''}
  <link rel="icon" href="toronto.svg">
  <link rel="preload" href="assets/fonts/instrument.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="style.css">
  <script defer src="menu.js"></script>${live}
</head>
<body id="top">
  ${header(active)}
  <main class="wrap" id="indhold" tabindex="-1">${body}</main>
  <div class="wrap" id="notice" role="status" hidden></div>
  <footer class="wrap">
    <span class="code"><span class="wide">Martin Gerlach   /   </span>Toronto   /   2027</span>
    <span class="credits">${demo?'<span class="code">Demo · Fiktive indlæg</span>':'<a class="code" href="assets/photos/credits.txt">Fotokilder ↗</a>'}</span>
    ${active==='ugebog.html'?'<a class="archive-home" href="index.html">Forside ↗</a>':''}
    <a class="to-top" href="#top">Til toppen ↑</a>
  </footer>
</body></html>`
}

function printPhoto(key, lazy=false) {
  return `<span class="print ${key}"><img src="assets/photos/${key}.webp" alt="${altText[key]}" ${lazy?'loading="lazy"':''}></span>`
}

function gallery(images, caption, note, hero=false) {
  return `<figure class="photos">
    <div class="photo-grid ${images.length===2?'pair':''}">${images.map(key=>printPhoto(key)).join('')}</div>
    <figcaption>
      <span class="code">${caption}</span>
      <span class="note">${hero? 'på vej <span class="wide">gennem</span><span class="narrow">i</span> byen' : esc(note)}</span>
    </figcaption>
  </figure>`
}

function homePage(entries, url, row) {
  const latest = entries[0]
  const destination = latest ? url(latest,'forside') : 'om.html'
  const label = !latest ? 'Om mit semester'
    : latest.course ? 'Se det nyeste projekt' : 'Læs det nyeste rejsebrev'
  const teaser = entries.slice(0,2).map(e=>row(e)).join('')
  return `<section class="hero">
    <div class="intro">
      <p class="route code">København <span></span> Toronto <b>/</b> 2027</p>
      <div class="display">
        <h1>Postkort <em>fra Toronto</em></h1>
        <span class="stamp" aria-hidden="true"><img src="toronto.svg" width="640" height="660" alt=""><b>Canada</b><i>27</i></span>
      </div>
      <p class="lead wide">Et semester på Toronto Metropolitan University. Her deler jeg mine designprojekter og små historier fra hverdagen i Canada.</p>
      <p class="lead narrow">Jeg læser på Toronto Metropolitan University. Her deler jeg designprojekter og små historier fra byen.</p>
      <a class="cta" href="${destination}">${label} <span aria-hidden="true">↗</span></a>
    </div>
    ${gallery(['skyline','sporvogn','metro'],'01–03   /   Toronto<span class="wide">, Ontario</span>','',true)}
  </section>
  <section id="journal">
    <div class="heading"><h2>Fra ugebogen</h2><a href="ugebog.html">Hele ugebogen ↗</a></div>
    ${teaser || '<p class="empty">Det første rejsebrev kommer, når jeg tager fra København til Toronto i januar.</p>'}
  </section>`
}

function aboutPage() {
  return `<section class="about">
    <div>
      <p class="code red">København   →   Toronto</p>
      <h1>Om opholdet</h1>
      <p>Jeg hedder Martin Gerlach og læser multimediedesign i København. I foråret 2027 tager jeg på udveksling på Toronto Metropolitan University.</p>
      <p>I ugebogen samler jeg de små historier fra hverdagen. Under Projekter viser jeg, hvordan en idé bliver til et design.</p>
    </div>
    <figure class="postcard">
      <img src="toronto.svg" width="640" height="660" alt="Illustration af Torontos skyline med CN Tower og en rød sol over søen">
      <figcaption>${leaf} Toronto, Ontario <span class="code">2027</span></figcaption>
    </figure>
  </section>
  <section class="courses columns" id="fag" tabindex="-1">
    <h2>Mine planlagte fag</h2>
    <dl>${Object.entries(courses).map(([code,name])=>`<div><dt class="code red">${code}</dt><dd lang="en">${name}</dd></div>`).join('')}</dl>
  </section>
  <p class="crosslink"><a href="ugebog.html">Gå til ugebogen ↗</a></p>`
}

function excerpt(value) {
  const first = value.trim().split('\n')[0]
  return esc(first.length > 118 ? first.slice(0,115).replace(/\s+\S*$/,'') + '…' : first)
}

function headline(e) {
  if (!e.accent) return esc(e.title)
  return esc(e.title.slice(0,-e.accent.length)) + `<em>${esc(e.accent)}</em>`
}

function signProof(numberFirst) {
  return `<div class="sign">
    <span>Toronto   /   Campus</span>
    ${numberFirst ? '<div><b>27</b> Til campus</div>' : '<div>Til campus<small>Linje 27</small></div>'}
    <i aria-hidden="true">↗</i>
  </div>`
}

function projectsPage(entries, url, image) {
  const projects = entries.filter(e=>e.course)
  const list = projects.map(e=>{
    const related = entries.find(entry=>entry.week===e.week && !entry.course)
    return `<article class="project">
      <a class="project-link" id="indlaeg-${e.slug}" href="${url(e,'projekter')}">
        <div class="project-copy">
          <p class="code red">Uge ${num(e.week)}   /   ${esc(e.course)}</p>
          <h2>${headline(e)}</h2>
          <span class="project-action">Se projekt <span aria-hidden="true">↗</span></span>
          <p>${excerpt(e.intro||e.contribution)}</p>
        </div>
        <div class="project-image">${image(e,false)}
          ${e.signStudy?`<div class="proof" aria-hidden="true">${signProof(true)}</div>`:''}
        </div>
      </a>
      ${related?`<p class="crosslink"><a href="${url(related)}">Læs rejsebrevet fra samme uge ↗</a></p>`:''}
    </article>`
  }).join('')
  return `<div class="page-heading"><p class="code red">TMU    /    Designprojekter</p><h1>Projekter</h1>
      ${list?'<p class="nameplate">Her er mine designprojekter fra TMU. Se, hvad jeg selv har lavet, og hvordan jeg greb opgaven an.</p>':''}</div>
    ${list||'<p class="empty">Her vil jeg vise min proces fra første skitse til færdigt design. Det første projekt kommer i løbet af semesteret.</p><p class="crosslink"><a href="om.html#fag">Se mine planlagte fag ↗</a></p>'}`
}

function articleBody(e, image, demo) {
  const project = Boolean(e.course)
  const back = project ? 'projekter.html' : 'ugebog.html'
  const top = `<div class="back">
      <a data-return="${e.slug}" href="${back}#indlaeg-${e.slug}">← ${project?'Projekter':'Ugebog'}</a>
      ${demo?'<span class="code red"><span class="wide">Fiktivt </span>eksempel<span class="wide">   /   Toronto 2027</span></span>':''}
    </div>
    <p class="code red">Uge ${num(e.week)}   /   ${project?'Projekt · '+esc(e.course)+'<span class="wide">   /   '+esc(courses[e.course])+'</span>':'Rejsebrev'}</p>`
  const paragraphs = e.body.split(/\n\s*\n/).map(p=>`<p>${esc(p)}</p>`).join('')
  if (project) {
    return `<article class="case">${top}
      <h1>${headline(e)}</h1>
      <div class="summary">
        <section><h2>Mit bidrag</h2><p>${esc(e.contribution)}</p></section>
        <section><h2>Resultat</h2><p>${esc(e.outcome)}</p></section>
      </div>
      ${e.signStudy?`<div class="compare">
        <figure><figcaption class="code">01   /   Destination først</figcaption>${signProof(false)}</figure>
        <figure><figcaption class="code">02   /   Linjenummer først</figcaption>${signProof(true)}</figure>
      </div>`:e.photo?image(e,false):''}
      <section class="columns prose"><h2>Processen</h2><div>${paragraphs}</div></section>
    </article>`
  }
  return `<article class="letter">${top}
    <div class="letter-title">
      <h1>${headline(e)}</h1>
      ${e.intro?`<p>${esc(e.intro)}</p>`:''}
    </div>
    ${e.gallery?gallery(e.gallery,esc(e.place),e.note):e.photo?image(e,false):''}
    <div class="prose ${e.heading?'columns':'plain'}">${e.heading?`<h2>${esc(e.heading)}</h2>`:''}<div>${paragraphs}</div></div>
  </article>`
}

// The same templates serve static pages and subsequent Supabase updates.
export function viewFor(entries,view,live=false,demo=false) {
  const url = (e,from) => {
    const target = live ? 'indlaeg.html?slug='+encodeURIComponent(e.slug) : file(e)
    return from ? target+(live?'&amp;':'?')+'fra='+from : target
  }
  function image(e,small) {
    const example = demo && (small && e.thumb || e.gallery?.[0])
    let src = 'toronto.svg'
    if (example) src = 'assets/photos/'+example+'.webp'
    else if (e.photo && !live) src = e.photo+'.webp'
    const ref = live && e.photo ? ' data-photo="'+e.photo+'"' : ''
    const alt = small ? '' : esc(e.alt||altText[example]||'Illustration af Toronto')
    return `<img ${small?'class="thumb" loading="lazy" width="119" height="85"':'class="story-image"'} src="${src}"${ref} alt="${alt}">`
  }
  function row(e,extended=false) {
    const from = extended ? 'ugebog' : view==='index.html' ? 'forside' : null
    const id = from ? ` id="indlaeg-${e.slug}"` : ''
    return `<a class="row${extended?' extended':''}"${id} href="${url(e,from)}">
      <span class="code week">Uge ${num(e.week)}</span>
      ${image(e,true)}
      <strong>${esc(e.title)}</strong>
      <small class="code">${e.course?'Projekt<span class="subject"> '+esc(e.course)+'</span>':'Rejsebrev'}</small>
      <b aria-hidden="true">↗</b>
      ${extended?`<span class="teaser">${excerpt(e.teaser||e.body)}</span>`:''}
    </a>`
  }
  if (view==='index.html')return {title:'Postkort fra Toronto',body:homePage(entries,url,row),active:view}
  if (view==='om.html')return {title:'Om opholdet',body:aboutPage(),active:view}
  if (view==='projekter.html')return {title:'Projekter',body:projectsPage(entries,url,image),active:view}
  if (view==='ugebog.html') {
    const first = entries.at(-1)
    return {title:'Ugebog',active:view,body:`<section class="archive">
      <div class="page-heading">
        <div><p class="code red">Toronto    /    Jan–maj 2027</p><h1>Ugebog</h1>
          ${first?'<p class="nameplate">Rejsebreve og designprojekter fra Toronto, nyeste først.</p>':''}</div>
        ${first?`<a href="${url(first)}">Læs fra begyndelsen ↗</a>`:''}
      </div>
      ${entries.map(e=>row(e,true)).join('') || '<p class="empty">Første rejsebrev kommer i januar. Imens kan du <a href="om.html">læse om opholdet</a>.</p>'}
    </section>`}
  }
  const i = entries.findIndex(item=>file(item)===view)
  const e = entries[i]
  if (!e) return {title:'Ugebog',active:'ugebog.html',body:'<article class="unavailable"><h1>Indlægget er ikke tilgængeligt</h1><a href="ugebog.html">← Ugebog</a></article>'}
  const related = entries.filter(x=>x.week===e.week && x.slug!==e.slug)
  const story = articleBody(e,image,demo)
  const extras = related.length ? `<section class="related"><h2>Fra samme uge</h2>${related.map(x=>row(x)).join('')}</section>` : ''
  const step = (entry, direction) => {
    const href = entry ? url(entry) : 'ugebog.html'
    return `<a href="${href}"><span class="direction">${entry?direction:'Til ugebogen'}</span>
      <span class="destination">${entry?esc(entry.title):'Alle indlæg'}</span></a>`
  }
  const steps = entries.length>1 ? `<nav class="step" aria-label="Indlæg">
    ${step(entries[i+1],'← Forrige')}${step(entries[i-1],'Næste →')}
  </nav>` : ''
  return {title:e.title,body:story+extras+steps,active:e.course?'projekter.html':'ugebog.html'}
}

export function render(entries,demo=false,config=null) {
  const pages = new Map()
  for (const name of [...navPages.map(([file])=>file),...entries.map(file)]) {
    const liveConfig = name==='om.html' ? null : config
    pages.set(name,page(viewFor(entries,name,false,demo),demo,liveConfig))
  }
  if (config) pages.set('indlaeg.html',page({
    title:'Ugebog',active:'ugebog.html',
    body:'<article class="unavailable"><p role="status">Henter indlæg …</p><a href="ugebog.html">← Ugebog</a></article>'
  },false,config))
  return pages
}
