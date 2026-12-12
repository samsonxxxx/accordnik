import test from 'node:test'
import assert from 'node:assert/strict'
import {parseBook} from '../src/music.ts'
import {catalogData,selectRows} from '../src/catalog.ts'
const data={rows:[{id:4,level:'Умею',tags:['Рок'],star:true},{id:7,level:'Хочу',tags:['Рок','Поп'],star:false}],groups:[{name:'Вечер',ids:[7,4]}]}
const book=catalogData(parseBook('{title: Один}\n{accordnik: '+JSON.stringify(data)+'}\n[A]слово\n{new_song}\n{title: Два}\nтекст'))
test('Порядок подборки, статус, избранное и поиск',()=>{
  assert.deepEqual(selectRows(book,'','',false,0,new Map()).map(r=>r.i),[1,0])
  assert.deepEqual(selectRows(book,'СЛОВО','Умею',true,-1,new Map()).map(r=>r.i),[0])
  assert.equal(selectRows(book,'','Хочу',true,-1,new Map()).length,0)
})
test('Совместное включение и исключение тегов',()=>{
  assert.deepEqual(selectRows(book,'','',false,0,new Map([['Рок',1],['Поп',-1]])).map(r=>r.i),[0])
})
test('Обычный файл без данных каталога',()=>{
  assert.equal(catalogData(parseBook('[Am]Песня')).rows.length,1)
})
