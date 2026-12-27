import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {publicBook} from './prepare-public.mjs'
import {parseBook,meta} from './src/music.ts'
import {catalogData} from './src/catalog.ts'

const cwd=fileURLToPath(new URL('.',import.meta.url))
const path='docs/songbook.txt'
const file=new URL(path,import.meta.url)
const run=promisify(execFile)
async function git(...args){
  const {stdout}=await run('git',args,{cwd,windowsHide:true,timeout:45000,maxBuffer:16000000,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}})
  return stdout.replaceAll('\r\n','\n').trimEnd()
}

function summary(raw){
  const book=parseBook(raw)
  const {rows,groups}=catalogData(book)
  return {groups,rows:rows.map((r,i)=>({...r,key:meta(book[i],'key'),lines:book[i].lines.filter(l=>l.kind!=='directive'||!l.raw.startsWith('{accordnik: '))}))}
}
export function changes(before,after){
  const a=summary(before),b=summary(after),list=[]
  for(const row of b.rows){
    const old=a.rows.find(r=>r.id===row.id)
    const name=[row.artist,row.title].filter(Boolean).join(' — ')
    if(!old){list.push('Добавлена · '+name);continue}
    const fields=[]
    for(const [k,label] of Object.entries({title:'название',artist:'исполнитель',key:'тональность',lines:'текст или аккорды',level:'статус',review:'проверка',tags:'теги',star:row.star?'добавлена в избранное':'убрана из избранного'}))
      if(JSON.stringify(old[k])!==JSON.stringify(row[k]))fields.push(label)
    if(fields.length)list.push(name+' · '+fields.join(', '))
  }
  for(const old of a.rows)if(!b.rows.some(r=>r.id===old.id))list.push('Удалена · '+old.artist+' — '+old.title)
  if(JSON.stringify(a.groups)!==JSON.stringify(b.groups))list.push('Изменены подборки или порядок песен в них')
  if(!list.length&&before.trimEnd()!==after.trimEnd())list.push('Изменён порядок песен или формат файла')
  return list
}

export const bookHash=text=>createHash('sha256').update(text.replaceAll('\r\n','\n').trimEnd()).digest('hex')
export async function siteStatus(expected,request=fetch){
  try{
    const r=await request('https://samsonxxxx.github.io/accordnik/songbook.txt?verify='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(7000)})
    if(!r.ok)return 'unknown'
    const raw=await r.text()
    if(!raw.startsWith('{title:'))return 'unknown'
    return bookHash(raw)===expected?'live':'different'
  }catch{return 'unknown'}
}

export function publisher(db,command=git,target=file){
  let running=false
  async function preview(){
    const data=db.read(),book=publicBook(data)
    const base=await command('rev-parse','origin/main')
    const before=await command('show',base+':'+path)
    const token=createHash('sha256').update(base+book).digest('hex')
    return {token,base,revision:data.revision,count:data.songs.length,book,changes:changes(before,book)}
  }
  async function publish(token){
    if(running)throw Error('Публикация уже идёт')
    running=true
    try{
      const check=(ok,message)=>{if(!ok)throw Error(message)}
      check(await command('branch','--show-current')==='main','Проверьте ветку main')
      for(const opt of [[],['--push']]){
        check(/^https:\/\/github\.com\/samsonxxxx\/accordnik(\.git)?$/i.test(await command('remote','get-url',...opt,'--all','origin')),'Проверьте адрес GitHub')
      }
      await command('fetch','origin','main')
      const p=await preview()
      check(p.token===token&&p.changes.length,'Данные изменились. Откройте просмотр заново.')
      check(!await command('diff','--cached','--name-only'),'В Git уже подготовлены другие изменения')
      const head=await command('rev-parse','HEAD')
      const existing=readFileSync(target)
      const clean=existing.toString().replaceAll('\r\n','\n').trimEnd()
      if(head===p.base){
        check(clean===await command('show','HEAD:'+path)||clean===p.book.trimEnd(),'В файле сайта есть отдельные правки')
        writeFileSync(target,p.book)
        try{await command('commit','--only','-m','Update published songbook','--',path)}
        catch(e){if(readFileSync(target,'utf8')===p.book)writeFileSync(target,existing);throw e}
      }else{
        check(await command('rev-parse','HEAD^')===p.base&&await command('diff','--name-only',p.base,head)===path,'Ветка содержит другие изменения. Проверьте Git.')
      }
      const commit=await command('rev-parse','HEAD')
      check(await command('show',commit+':'+path)===p.book.trimEnd()&&await command('diff','--name-only',p.base,commit)===path,'Состав изменений отличается от предпросмотра')
      await command('push','origin',commit+':refs/heads/main')
      return {commit,hash:bookHash(p.book)}
    }finally{running=false}
  }
  return {preview,publish}
}
