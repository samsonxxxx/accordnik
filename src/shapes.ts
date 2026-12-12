import type {Song} from './music.ts'
import {transpose} from './music.ts'

export function chordNames(song:Song,steps:number){
  return [...new Set(song.lines.flatMap(line=>line.kind==='lyrics'
    ? line.marks.map(m=>transpose(m.chord,steps)) : []))]
}

// Standard tuning, low E to high e. Each pair is frets and left-hand fingers.
const forms:Record<string,string[]>={
  '':['022100 023100','x02220 x01230','xx0232 xx0132'],
  m:['022000 023000','x02210 x02310','xx0231 xx0231'],
  '7':['020100 020100','x02020 x01020','xx0212 xx0213'],
  m7:['020000 020000','x02010 x02010','xx0211 xx0211'],
  sus2:['024400 013400','x02200 x01200','xx0230 xx0120'],
  sus4:['022200 012300','x02230 x01230','xx0233 xx0123'],
  maj7:['021100 031200','x02120 x02130','xx0222 xx0111'],
}
const barred:Record<string,string[]>={
  '':['134211','x12341','xx1243'],
  m:['134111','x13421','xx1342'],
  '7':['131211','x13141','xx1324'],
  m7:['131111','x13121','xx1322'],
  sus2:['124411','x13411','xx1341'],
  sus4:['123411','x12341','xx1234'],
  maj7:['143211','x13241','xx1234']
}
const extras:Record<string,string[]>={
  C:['x32010 x32010'],G:['320003 320004','320033 210034'],
  F:['xx3211 xx3211'],Fm:['xx3111 xx3111'],Em7:['022030 012030'],
  Dm7:['xx0211 xx0311'],Am7:['x02013 x02013'],Am:['x02210 x03420']
}
export type Shape={frets:number[],fingers:string,base:number}
const roots='C C# D D# E F F# G G# A A# B'.split(' ')
export function shapes(label:string):Shape[]{
  const match=/^([A-GH][b#♭♯]?)(m7|m|7|maj7|sus2|sus4)?(?:\/([A-GH][b#♭♯]?))?$/.exec(label)
  if(!match)return []
  const pitch=(s:string)=>roots.indexOf(s[0]==='H'?'B':s[0])+(/[b♭]/.test(s)?-1:/[#♯]/.test(s)?1:0)
  const root=(pitch(match[1])+12)%12, quality=match[2]||''
  const result:Shape[]=[]
  function add(pair:string,offset=0,fingering?:string){
    const [code,original]=pair.split(' ')
    const frets=[...code].map(v=>v==='x'?-1:Number(v)+offset)
    if(result.some(s=>s.frets.join()===frets.join()))return
    const base=Math.max(...frets)<=4?1:Math.min(...frets.filter(f=>f>0))
    result.push({frets,fingers:fingering||original,base})
  }
  if(match[3]&&(pitch(match[3])-root+24)%12!==0){
    if(!quality&&(pitch(match[3])-root+24)%12===7){
      if(root===0)add('332010 432010')
      add('00222x 11333x',(root-9+12)%12,(root===9?'00123x':'11333x'))
    }
    return result
  }
  for(const pair of extras[roots[root]+quality]||[])add(pair)
  forms[quality].forEach((form,i)=>{
    const offset=(root-[4,9,2][i]+12)%12
    add(form,offset,offset?barred[quality][i]:undefined)
  })
  return result.sort((a,b)=>a.base-b.base||a.frets.filter(f=>f<0).length-b.frets.filter(f=>f<0).length||Math.max(...a.frets)-Math.max(...b.frets))
}
