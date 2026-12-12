import test from 'node:test'
import assert from 'node:assert/strict'
import {shapes,chordNames} from '../src/shapes.ts'
import {parseBook} from '../src/music.ts'

const tones={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],sus2:[0,2,7],sus4:[0,5,7],maj7:[0,4,7,11]}
const strings=[4,9,2,7,11,4]
for(const [quality,expected] of Object.entries(tones)){
 test('Ноты и пальцы на всех 12 тониках '+(quality||'мажор'),()=>{
 'C C# D Eb E F F# G Ab A Bb B'.split(' ').forEach((root,p)=>{
 const label=root+quality, list=shapes(label)
 assert.ok(list.length>=3)
 for(const {frets,fingers,base} of list){
 const notes=new Set()
 frets.forEach((f,i)=>{
 if(f<0)return
 if(f>0)assert.ok(f>=base&&f<=base+4)
 assert.equal(f===0,fingers[i]==='0')
 notes.add((strings[i]+f-p+12)%12)
 })
 assert.deepEqual(notes,new Set(expected),label+' '+frets)
 for(const finger of '1234'){
 const a=fingers.indexOf(finger),b=fingers.lastIndexOf(finger)
 if(b>a)assert.ok(frets.slice(a,b+1).every(f=>f>=frets[a])&&frets[a]===frets[b],label+' '+frets)
 }
 }
 })
 })
}
test('Схемы следуют за тональностью',()=>{
 const [s]=parseBook('[Am] [C/G] [Am]')
 assert.deepEqual(chordNames(s,2),['Bm','D/A'])
 assert.deepEqual(shapes('Hm'),shapes('Bm'))
 assert.equal(shapes('F#m')[0].frets.join(''),'244222')
 assert.deepEqual(shapes('N.C.'),[])
})
for(const [suffix,intervals] of Object.entries({
  dim:[0,3,6],dim7:[0,3,6,9],aug:[0,4,8],'9':[0,2,4,7,10],m9:[0,2,3,10],
  'm7-5':[0,3,6,10],'+7':[0,4,7,11],'+7/5-':[0,4,6,11],
  '6':[0,4,7,9],sus9:[0,2,4,7]
})){
 test('Дополнительные схемы '+suffix,()=>{
  'C C# D Eb E F F# G Ab A Bb B'.split(' ').forEach((root,i)=>{
    const variants=shapes(root+suffix)
    assert.ok(variants.length)
    for(const v of variants){
      const actual=v.frets.flatMap((f,j)=>f<0?[]:[(strings[j]+f-i+12)%12])
      assert.deepEqual(new Set(actual),new Set(intervals),root+suffix+' '+v.frets)
    }
  })
 })
}
test('D/F# и его транспозиции сохраняют терцию в басу',()=>{
 for(const [i,chord] of 'D/F# Eb/G E/G# F/A F#/A# G/B Ab/C A/C# Bb/D B/D# C/E Db/F'.split(' ').entries()){
   const [v]=shapes(chord)
   const notes=v.frets.flatMap((f,j)=>f<0?[]:[(strings[j]+f+24-2-i)%12])
   assert.equal(notes[0],4)
   assert.deepEqual(new Set(notes),new Set([0,4,7]))
 }
})
