import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {publicBook} from '../prepare-public.mjs'
import {publisher,changes} from '../publication.mjs'
const song={id:1,artist:'Тест',title:'Маяк',level:'Умею',tags:[],star:false,text:'[G]Песня',source:'https://example.org'}
const data={songs:[song],groups:[],revision:1}
const before=publicBook(data)
test('Публикация исключает источник и описывает изменение избранного',()=>{
 assert.ok(!before.includes('example.org'))
 assert.deepEqual(changes(before,publicBook({...data,songs:[{...song,star:true}]})),['Тест — Маяк · добавлена в избранное'])
 assert.deepEqual(changes(before.trimEnd(),before),[])
})
test('Предпросмотр ничего не пишет, устаревший отклоняется, отправляется только подтверждённый сборник',async()=>{
 const target=join(mkdtempSync(join(tmpdir(),'accordnik-preview-')),'book.txt')
 writeFileSync(target,before)
 const current=structuredClone(data)
 current.songs[0].tags=['Рок']
 let head='old',pushes=[]
 const command=async (...args)=>{
   switch(args[0]){
     case 'rev-parse':return args[1]==='HEAD'?head:'old'
     case 'remote':return 'https://github.com/samsonxxxx/accordnik.git'
     case 'branch':return 'main'
     case 'show':return args[1].startsWith('new:')?readFileSync(target,'utf8').trimEnd():before.trimEnd()
     case 'commit':assert.equal(args.at(-1),'docs/songbook.txt');head='new';return ''
     case 'diff':return args[1]==='--cached'?'':'docs/songbook.txt'
     case 'fetch':return ''
     case 'push':pushes.push(args);return ''
     default:throw Error('Неожиданная команда')
   }
 }
 const api=publisher({read:()=>current},command,target)
 const preview=await api.preview()
 assert.equal(readFileSync(target,'utf8'),before)
 current.songs[0].level='Хочу'
 await assert.rejects(api.publish(preview.token),/изменились/)
 assert.equal(pushes.length,0)
 assert.equal(readFileSync(target,'utf8'),before)
 await api.publish((await api.preview()).token)
 assert.deepEqual(pushes,[['push','origin','new:refs/heads/main']])
 assert.equal(readFileSync(target,'utf8'),publicBook(current))
})
import {bookHash,siteStatus} from '../publication.mjs'
test('Проверка опубликованного сборника отличает обновление, прежний файл и недоступность сайта',async()=>{
 const hash=bookHash(before)
 assert.equal(await siteStatus(hash,async()=>new Response(before.replaceAll('\n','\r\n'))),'live')
 assert.equal(await siteStatus(hash,async()=>new Response(before+'[Am]')),'different')
 assert.equal(await siteStatus(hash,async()=>new Response('ERROR',{status:404})),'unknown')
 assert.equal(await siteStatus(hash,async()=>{throw Error()}),'unknown')
})
