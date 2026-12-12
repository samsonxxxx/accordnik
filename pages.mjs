import {build} from 'vite'
import {writeFileSync as write,readFileSync as read,copyFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'

const [bundle]=[await build({base:'./',publicDir:false,build:{write:false}})]
const outputs=bundle.output
const files=['icon-192.png','icon-512.png','manifest.webmanifest']
mkdirSync('docs/assets',{recursive:true})
for(const name of files)copyFileSync('web/'+name,'docs/'+name)
files.push('songbook.txt')
for(const entry of outputs){
  const name=entry.fileName
  if(!/^(index\.html|assets\/[\w-]+\.(js|css))$/.test(name))throw Error('Unexpected output '+name)
  let body=entry.type==='chunk'?entry.code:entry.source
  if(name==='index.html')body=String(body).replace('<title>', '<meta name="robots" content="noindex"><meta name="theme-color" content="#a33c20"><link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-192.png"><title>')
  write('docs/'+name,body)
  files.push(name)
}
write('docs/.nojekyll','')
const hash=createHash('sha256')
for(const name of files)hash.update(read('docs/'+name))
const worker=read('web/sw.js','utf8')
write('docs/sw.js','const files='+JSON.stringify(files)+',version="accordnik-'+hash.update(worker).digest('hex').slice(0,16)+'"\n'+worker)
