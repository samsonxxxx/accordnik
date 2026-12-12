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
// Older Russian songbooks sometimes put the alteration after the interval.
export function diagramName(label:string){
  return label.replace(/m7-5$/,'m7b5').replace(/\+7\/5-$/,'maj7b5')
    .replace(/\+7$/,'maj7').replace(/sus9$/,'add9')
}

export function shapes(label:string):Shape[]{
  label=diagramName(label)
  const match=/^([A-GH][b#♭♯]?)(dim7|dim|aug|9|m9|m7b5|maj7b5|6|add9|m7|m|7|maj7|sus2|sus4)?(?:\/([A-GH][b#♭♯]?))?$/.exec(label)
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
    if(!quality&&(pitch(match[3])-root+24)%12===4){
      const shift=(root+10)%12
      add('2x023x 2x013x',shift,shift?'2x134x':undefined)
    }
    if(!quality&&(pitch(match[3])-root+24)%12===7){
      if(root===0)add('332010 432010')
      add('00222x 11333x',(root-9+12)%12,(root===9?'00123x':'11333x'))
    }
    return result
  }
  for(const pair of extras[roots[root]+quality]||[])add(pair)
  // Transpose closed shapes from their reference root, keeping the lowest playable position.
  function move(from:number,pair:string){
    const offset=(root-from+12)%12
    add(pair,offset)
  }
  if(quality==='m7b5'){
    move(6,'2x221x 2x341x')
    move(11,'x2323x x1324x')
  }
  if(quality==='maj7b5'){
    const shift=(root-5+12)%12
    add('xx3200 xx2100',shift,shift?'xx4311':undefined)
    move(6,'2x331x 2x341x')
  }
  if(quality==='6'){
    if(root===7)add('320000 320000')
    move(7,'3x243x 2x143x')
    move(0,'x32213 x32214')
  }
  if(quality==='add9'){
    if(root===0)add('x32033 x21034')
    const shift=(root+12)%12
    add('x3203x x2103x',shift,shift?'x3214x':undefined)
  }
  if(quality==='maj7'&&root===5)add('xx3210 xx3210')
  if(quality==='maj7'&&root===0)add('x32000 x32000')
  const shift=(root+10)%12
  if(quality==='dim')add('xx0131 xx0131',shift,shift?'xx1242':undefined)
  if(quality==='dim7')add('xx0101 xx0102',shift,shift?'xx1213':undefined)
  if(quality==='aug')add('xx0332 xx0231',shift,shift?'xx1342':undefined)
  if(quality==='9')move(0,'x32333 x21333')
  if(quality==='m9')move(0,'x3133x x2134x')
  forms[quality]?.forEach((form,i)=>{
    const offset=(root-[4,9,2][i]+12)%12
    add(form,offset,offset?barred[quality][i]:undefined)
  })
  return result.sort((a,b)=>a.base-b.base||a.frets.filter(f=>f<0).length-b.frets.filter(f=>f<0).length||Math.max(...a.frets)-Math.max(...b.frets))
}
