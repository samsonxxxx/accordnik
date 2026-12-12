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
