import { createServer } from 'node:http'
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises'
import { extname } from 'node:path'
import { catalog } from './database.mjs'
import { published, publicConfig } from './cloud.mjs'
import { hash } from './drive.mjs'
import { render } from '../src/render.mjs'

import { demoEntries } from './demo.mjs'

const demo=process.argv.includes('--demo')
const serve=process.argv.includes('--serve')
const entries=demo ? demoEntries : serve && process.argv.includes('--local') ? await catalog() : await published()
const live=!demo && !(serve && process.argv.includes('--local'))
const site=render(entries,demo,live?publicConfig():null)
if(live)for(const name of ['feed.mjs','render.mjs','live.mjs'])site.set(name,await readFile('src/'+name))
for(const name of ['style.css','toronto.svg','grain.svg','menu.js']) site.set(name,await readFile('src/'+name))
for (const folder of ['assets/fonts','assets/photos']) {
  for (const name of await readdir('src/'+folder)){
    if (!/^[\w-]+\.(woff2|webp|txt)$/.test(name)) continue
    if (!demo && ['ahorn.webp','skitser.webp'].includes(name)) continue
    const path = folder+'/'+name
    site.set(path,await readFile('src/'+path))
  }
}

async function writeSite(directory) {
  await mkdir(directory+'/assets/photos',{recursive:true})
  await mkdir(directory+'/assets/fonts',{recursive:true})
  for(const [name,data] of site) await writeFile(directory+'/'+name,data)
}

for(const {photo} of entries) if(photo){
  const image=await readFile('.private/photos/'+photo+'.webp')
  if(hash(image)!==photo) throw Error('Billedet er ændret siden godkendelse')
  site.set(photo+'.webp',image)
}
if(demo && !serve) {
  await writeSite('.private/demo')
} else if(serve) {
  const types={'.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.mjs':'text/javascript','.js':'text/javascript','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
  const port=Number(process.env.PORT)||(demo?4174:4173)
  createServer((req,res)=>{
    const name=req.url.split('?')[0].slice(1)||'index.html'
    if(!site.has(name)) return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':types[extname(name)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end(site.get(name))
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
} else {
  await mkdir('dist',{recursive:true})
  const stale=(await readdir('dist')).filter(name=>name!=='assets' && !site.has(name))
  if(stale.some(name=>! /^(story-[a-z0-9-]+\.html|[a-f0-9]{64}\.webp)$/.test(name))) throw Error('Ukendte filer i dist. Kontrollér mappen.')
  for(const name of stale) await unlink('dist/'+name)
  await writeSite('dist')
  console.log('dist · '+entries.length+' udgivelser')
}

