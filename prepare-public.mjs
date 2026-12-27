import {library,root} from './storage.mjs'
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export function publicBook({songs,groups}){
if(!songs.length)throw Error('Пустая библиотека')
const catalog=JSON.stringify({
  rows:songs.map(({id,level,tags,star,verified})=>({id,level,tags,star,...(verified?{verified:true}:{})})),
  groups:groups.map(({name,ids})=>({name,ids}))
})
if(/https?:|@/i.test(catalog))throw Error('Проверьте названия тегов и подборок перед публикацией')
const book=songs.map((s,i)=>{
  const lines=s.text.split(/\r?\n/).filter(line=>!/^\s*#/.test(line))
  if(lines.some(line=>/https?:|@|^\s*\{(?!(comment|c|start_of_verse|start_of_chorus|end_of_verse|end_of_chorus)[:}])/i.test(line)))
    throw Error('Проверьте данные перед публикацией: '+s.title)
  const header=['title','artist','key'].filter(k=>s[k]).map(k=>'{'+k+': '+s[k]+'}')
  if(!i)header.push('{accordnik: '+catalog+'}')
  return header.concat('',lines).join('\n').trim()
}).join('\n\n{new_song}\n\n')
if(/https?:|@/i.test(book))throw Error('Проверьте ссылки в названиях песен и исполнителей')
return book+'\n'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const {songs,groups}=library(root).read()
writeFileSync('docs/songbook.txt',publicBook({songs,groups}))
console.log('Подготовлено для открытого сайта:',songs.length)

}
