import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {library} from '../storage.mjs'
import {publicBook} from '../prepare-public.mjs'
import {parseBook} from '../src/music.ts'
import {catalogData} from '../src/catalog.ts'
import {reviewLabel} from '../src/review.js'
import {changes} from '../publication.mjs'
test('Заголовки, комментарии и аккорды не считаются словами',()=>{
 assert.equal(reviewLabel('{title: Название}\n{comment: Припев}\n# подпись\n[Am] [Dm7] [E]',true),'Без текста')
 assert.equal(reviewLabel('Только слова',true),'Без аккордов')
 assert.equal(reviewLabel('лу[G]на'),'Проверить')
})
test('ОК сохраняется для тегов, передаётся в каталог и сбрасывается при правке',()=>{
 const db=library(mkdtempSync(join(tmpdir(),'review-')))
 const song={id:1,title:'Тест',artist:'',level:'Умею',key:'',text:'лу[G]на',tags:[],star:false}
 const save=(revision,s)=>db.save({songs:[s],groups:[],revision})
 const original=save(0,song)
 const ok=save(1,{...song,verified:true})
 assert.equal(catalogData(parseBook(publicBook(ok))).rows[0].review,'ОК')
 assert.match(changes(publicBook(original),publicBook(ok))[0],/проверка/)
 assert.equal(save(2,{...ok.songs[0],tags:['рок']}).songs[0].verified,true)
 assert.ok(!save(3,{...ok.songs[0],text:'лу[C]на'}).songs[0].verified)
 assert.ok(!save(4,{...ok.songs[0],text:'[C]'}).songs[0].verified)
})
