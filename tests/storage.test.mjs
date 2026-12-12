import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {library} from '../storage.mjs'
const open=()=>mkdtempSync(join(tmpdir(),'accordnik-test-'))
const song={id:1,title:'Маяк',artist:'Берег',key:'C',text:'лу[G]на',star:true,tags:['Рок'],level:'Умею'}
const fixture={revision:0,songs:[song],groups:[{name:'Вечер',ids:[1]}]}
test('Создание, правка, перезапуск, удаление и восстановление',()=>{
  const dir=open(),db=library(dir)
  assert.equal(db.read().revision,0)
  const first=db.save(fixture)
  const html=readFileSync(join(dir,'v1','Песенник.html'),'utf8')
  assert.match(html,/Берег — Маяк/)
  assert.match(html,/>луна</)
  assert.match(html,/>G</)
  assert.match(readFileSync(join(dir,'v1','songs','1.cho'),'utf8'),/лу\[G\]на/)
  const second=db.save({...first,songs:[{...song,text:'[Eb]Ночь'}]})
  assert.deepEqual(library(dir).read(),second)
  db.save({revision:2,songs:[],groups:[]})
  assert.deepEqual(library(dir).save({revision:3,restore:1}),{...first,revision:4})
  assert.deepEqual(db.history(),[4,3,2,1])
})
test('Защита от старой версии и разорванных ссылок',()=>{
  const db=library(open())
  db.save(fixture)
  assert.throws(()=>db.save(fixture),/другом окне/)
  assert.throws(()=>db.save({...fixture,revision:1,songs:[]}))
  assert.equal(db.read().revision,1)
})

test('Последние пять состояний, восстановление и защита соседних файлов',()=>{
  const dir=open(),db=library(dir)
  let data=fixture
  for(let i=1;i<=8;i++)data=db.save({...data,songs:[{...song,title:'Песня '+i}]})
  assert.deepEqual(db.history(),[8,7,6,5,4])
  assert.throws(()=>db.read(3))
  assert.equal(db.save({revision:8,restore:4}).songs[0].title,'Песня 4')
  assert.deepEqual(db.history(),[9,8,7,6,5])
  assert.equal(db.read(8).songs[0].title,'Песня 8')
})
