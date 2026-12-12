import {mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {readable} from './src/sheets.ts'

const check=(condition)=>{if(!condition) throw Error('Некорректная структура библиотеки')}
const str=v=>typeof v==='string'
export function validate({songs,groups}){
  check(Array.isArray(songs)&&Array.isArray(groups))
  const ids=new Set()
  for(const s of songs){
    check(Number.isSafeInteger(s.id)&&s.id>=0&&!ids.has(s.id))
    ids.add(s.id)
    check([s.title,s.artist,s.key,s.text].every(str)&&s.title.trim()&&s.text.trim())
    check(!/[\r\n]/.test(s.title+s.artist+s.key)&&!/^\s*\{new_song\}\s*$/im.test(s.text))
    check(['Умею','Хочу','Учу'].includes(s.level)&&typeof s.star==='boolean')
    check(Array.isArray(s.tags)&&s.tags.every(str))
  }
  for(const g of groups){
    check(str(g.name)&&g.name.trim()&&Array.isArray(g.ids))
    check(new Set(g.ids).size===g.ids.length&&g.ids.every(id=>ids.has(id)))
  }
}

export function library(root){
  mkdirSync(root,{recursive:true})
  const history=()=>readdirSync(root).filter(n=>/^v[1-9]\d*$/.test(n)).map(n=>Number(n.slice(1))).sort((a,b)=>b-a)
  const read=(revision=history()[0]??0)=>{
    if(revision===0)return {revision,songs:[],groups:[]}
    check(Number.isSafeInteger(revision)&&revision>0)
    const folder=join(root,'v'+revision)
    const data=JSON.parse(readFileSync(join(folder,'library.json'),'utf8'))
    check(data.revision===revision&&data.schemaVersion===1)
    const songs=data.songs.map(({header,...s})=>{
      check(Number.isSafeInteger(s.id)&&s.id>=0)
      const raw=readFileSync(join(folder,'songs',s.id+'.cho'),'utf8')
      check(raw.startsWith(header))
      return {...s,text:raw.slice(header.length)}
    })
    const result={revision,songs,groups:data.groups}
    validate(result)
    return result
  }
  function save(input){
    const current=history()[0]??0
    if(current!==input.revision)throw Error('Библиотека изменилась в другом окне. Скачайте свои изменения и обновите страницу.')
    const data=input.restore===undefined?input:read(input.restore)
    if(input.restore!==undefined)check(input.restore>0)
    validate(data)
    const revision=current+1, tmp=join(root,'.pending-'+randomUUID())
    mkdirSync(join(tmp,'songs'),{recursive:true})
    const songs=data.songs.map(({text,...s})=>{
      const header=['title','artist','key'].filter(k=>s[k]).map(k=>'{'+k+': '+s[k]+'}').join('\n')+'\n\n'
      writeFileSync(join(tmp,'songs',s.id+'.cho'),header+text,{flush:true})
      return {...s,header}
    })
    const manifest={schemaVersion:1,revision,date:new Date(),songs,groups:data.groups}
    writeFileSync(join(tmp,'Песенник.html'),readable(data.songs),{flush:true})
    writeFileSync(join(tmp,'library.json'),JSON.stringify(manifest,null,2),{flush:true})
    renameSync(tmp,join(root,'v'+revision))
    return read(revision)
  }
  return {read,save,history}
}
