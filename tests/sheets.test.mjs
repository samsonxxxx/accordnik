import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parseBook} from '../src/music.ts'
import {sheets,readable} from '../src/sheets.ts'

test('Печатные страницы сохраняют текст песен при переносе',()=>{
  for(const song of parseBook(readFileSync('docs/songbook.txt','utf8'))){
    const pages=sheets(song,0,false)
    const words=pages.join('').matchAll(/<text [^>]+font-size="16" fill="#302a23"[^>]*>(.*?)<\/text>/g)
    const raw=song.lines.filter(l=>l.kind==='lyrics').map(l=>l.text).join('')
    const printed=Array.from(words,m=>m[1]).join('').replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
    assert.equal(printed.replace(/\s/g,''),raw.replace(/\s/g,''))
  }
})
test('Тональность на странице и экранирование HTML',()=>{
  assert.match(sheets(parseBook('[Am]слово')[0],2)[0],/>Bm</)
  const html=readable([{title:'<script>',artist:'A&B',text:'[C]<img>',key:'C'}])
  assert.doesNotMatch(html,/<script>|<img>/)
  assert.match(html,/A&amp;B/)
})
