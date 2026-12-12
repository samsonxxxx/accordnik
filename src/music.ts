export type Line = { kind: 'directive', raw: string } | {
  kind: 'lyrics', text: string, marks: {at:number, chord:string}[]
}
export type Song = { lines: Line[] }

const pitches: Record<string, number> = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}
const sharp = 'C C# D D# E F F# G G# A A# B'.split(' ')
const flat = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ')

export function transpose(chord:string, steps:number):string {
  if (!Number.isSafeInteger(steps)) throw Error('Требуется целое число полутонов')
  if (!(steps%12)) return chord
  const match = /^([A-GH][#b♯♭]?)([^/\s]*?(?:\/5-)?)(?:\/([A-GH][#b♯♭]?))?$/.exec(chord)
  if (!match) return chord
  const [,root,quality,bass] = match
  function shift(note:string){
    const delta = /[♭b]/.test(note) ? -1 : /[♯#]/.test(note) ? 1 : 0
    return (delta<0 ? flat : sharp)[(pitches[note[0]==='H'?'B':note[0]]+delta+steps%12+24)%12]
  }
  return shift(root)+quality+(bass ? '/'+shift(bass) : '')
}

export function parseLine(raw:string):Line {
  if (/^\s*\{.*\}\s*$/.test(raw) || raw.startsWith('#')) return {kind:'directive',raw}
  let text=''
  const marks=[]
  let start=0
  for (const m of raw.matchAll(/\[([^\[\]]+)\]/g)){
    text+=raw.slice(start,m.index)
    marks.push({at:text.length,chord:m[1]})
    start=m.index+m[0].length
  }
  return {kind:'lyrics',text:text+raw.slice(start),marks}
}

export function parseBook(input:string):Song[] {
  const blocks=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split(/^[ \t]*\{new_song\}[ \t]*$/mi)
  return blocks.filter(b=>b.trim()).map(block=>({
    lines:block.replace(/^\n+|\n+$/g,'').split('\n').map(parseLine)
  }))
}

export function renderLine(line:Line,steps=0){
  if(line.kind==='directive') return line.raw
  let out='',start=0
  for(const mark of line.marks){
    out+=line.text.slice(start,mark.at)+'['+transpose(mark.chord,steps)+']'
    start=mark.at
  }
  return out+line.text.slice(start)
}

export function exportBook(book:Song[]){
  return book.map(song=>song.lines.map(line=>renderLine(line)).join('\n')).join('\n\n{new_song}\n\n')
}

export function meta(song:Song,key:'title'|'artist'|'key'){
  for(const line of song.lines){
    if(line.kind!=='directive')continue
    const m=/^\s*\{(title|t|artist|key):\s*(.*?)\}\s*$/i.exec(line.raw)
    if(m && (m[1].toLowerCase()===key || (key==='title' && m[1].toLowerCase()==='t'))) return m[2]
  }
  return ''
}

// Every chord belongs to its line, so deleting a line also removes its chords.
export function removeLine(song:Song,index:number):Song{
  return {lines:song.lines.filter((_,i)=>i!==index)}
}
export function replaceSong(book:Song[],index:number,song:Song){
  if(!book[index]) throw Error('Песня не найдена')
  return book.with(index,song)
}
