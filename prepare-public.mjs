import {library} from './storage.mjs'
import {join} from 'node:path'
import {writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
const root=process.env.ACCORDNIK_DATA||join(process.env.LOCALAPPDATA||homedir(),'Accordnik','Library')
const {songs}=library(root).read()
if(!songs.length)throw Error('Пустая библиотека')
const book=songs.map(s=>{
  const lines=s.text.split(/\r?\n/).filter(line=>!/^\s*#/.test(line))
  if(lines.some(line=>/https?:|@|^\s*\{(?!(comment|c|start_of_verse|start_of_chorus|end_of_verse|end_of_chorus)[:}])/i.test(line)))
    throw Error('Проверьте данные перед публикацией: '+s.title)
  return ['title','artist','key'].filter(k=>s[k]).map(k=>'{'+k+': '+s[k]+'}').concat('',lines).join('\n').trim()
}).join('\n\n{new_song}\n\n')
writeFileSync('docs/songbook.txt',book+'\n')
console.log('Подготовлено для открытого сайта:',songs.length)
