import {test} from 'node:test'
import assert from 'node:assert/strict'
import {transpose,parseBook,exportBook,meta,removeLine,replaceSong,renderLine} from '../src/music.ts'
for(const [input,n,expected] of [
 ['Eb',2,'F'],['C/G',2,'D/A'],['F#m7/C#',-2,'Em7/B'],['Bb',-2,'Ab'],
 ['Am',2,'Bm'],['Db',0,'Db'],['C',-1,'B'],['E♭',2,'F'],['N.C.',1,'N.C.']
]) test(input+' '+n,()=>assert.equal(transpose(input,n),expected))

const [one,two]=parseBook('{title: Первая}\n[Am]Свет\n{new_song}\n{title: Вторая}\nлу[G]на')
test('Сборник и названия',()=>{
  const book=parseBook(exportBook([one,two]))
  assert.deepEqual(book,[one,two])
  assert.deepEqual(book.map(s=>meta(s,'title')),['Первая','Вторая'])
})
test('Замена импортированной песни',()=>{
  const before=[one]
  assert.deepEqual(replaceSong(before,0,two),[two])
  assert.deepEqual(before,[one])
})
test('Удаление строки не переносит аккорд',()=>{
  const [s]=parseBook('[Am]Первая\n[G]Вторая')
  assert.equal(exportBook([removeLine(s,0)]),'[G]Вторая')
})
test('Без аккордов',()=>assert.equal(renderLine(parseBook('Только слова')[0].lines[0],3),'Только слова'))
test('Привязка к слогу и сохранение оригинала',()=>{
  assert.equal(renderLine(two.lines[1],2),'лу[A]на')
  assert.equal(renderLine(two.lines[1]),'лу[G]на')
})
test('Директивы, вступление, BOM и переносы Windows',()=>{
  const text='{custom: текст}\n[Dm7][G]\n\n[Am]Слова'
  assert.equal(exportBook(parseBook('\uFEFF'+text.replaceAll('\n','\r\n'))),text)
})
test('Альтерация квинты сохраняется при переносе',()=>{
  assert.equal(transpose('F+7/5-',2),'G+7/5-')
})
