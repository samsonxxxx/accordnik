import {meta,parseBook,transpose,type Song} from './music.ts'
import {chordNames,shapes} from './shapes.ts'

const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const ink='#302a23',red='#a33c20'
function label(x:number,y:number,s:string,size=16,color=ink,bold=false){
  return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+(bold?700:400)+'">'+esc(s)+'</text>'
}
function diagram(name:string,x:number,y:number){
  const shape=shapes(name)[0]
  let body=label(x,y,name,14,red,true)
  if(!shape)return body+label(x,y+25,'нет схемы',12)
  const {frets,base,fingers}=shape
  for(let j=0;j<=4;j++)body+='<path stroke="#aaa" d="M'+(x+12+j*17)+' '+(y+12)+'v55"/>'
  frets.forEach((f,i)=>{
    const h=y+67-i*11
    body+='<path stroke="#aaa" d="M'+(x+12)+' '+h+'h68"/>'
    if(f>0)body+='<circle cx="'+(x+20+(f-base)*17)+'" cy="'+h+'" r="4.6" fill="'+red+'"/>'
    body+=label(x+85,h+4,f<0?'×':fingers[i],11)
  })
  return body+label(x+12,y+82,base+' лад',11)
}
export function sheets(song:Song,n=0,withShapes=true){
  const pages:string[]=[]
  const title=meta(song,'title')||'Песня'
  const subtitle=[meta(song,'artist'),transpose(meta(song,'key'),n)].filter(Boolean).join(' · ')
  let body='',y=0
  function start(){
    body='';y=30
    for(const part of title.match(/.{1,29}/gu)||[]){body+=label(16,y,part,20,ink,true);y+=24}
    for(const part of subtitle.match(/.{1,42}/gu)||[]){body+=label(16,y,part,14,red);y+=19}
    y+=10
  }
  function end(){
    body+=label(334,699,String(pages.length+1),12)
    pages.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 710" width="360" height="710" font-family="monospace" xml:space="preserve"><rect width="360" height="710" fill="white"/>'+body+'</svg>')
    start()
  }
  start()
  const names=withShapes?chordNames(song,n):[]
  for(let i=0;i<names.length;i+=3){
    if(y+105>680)end()
    names.slice(i,i+3).forEach((name,j)=>body+=diagram(name,20+j*110,y+12))
    y+=110
  }
  for(const line of song.lines){
    if(line.kind==='directive'){
      const m=/^\s*\{(comment|c|start_of_verse|start_of_chorus)(?::\s*(.*?))?\}/i.exec(line.raw)
      if(m)for(const part of (m[2]||(/chorus/i.test(m[1])?'Припев':'Куплет')).match(/.{1,35}/gu)||[]){
        if(y+65>680)end()
        body+=label(16,y+15,part,15,red,true);y+=23
      }
      continue
    }
    let lyrics='',chords=''
    function flush(){
      if(y+(chords?43:24)>680)end()
      if(chords){body+=label(16,y+14,chords,16,red,true);y+=19}
      if(lyrics.trim()){body+=label(16,y+15,lyrics);y+=20}
      y+=4
      lyrics='';chords=''
    }
    if(!line.text.trim()&&!line.marks.length){y+=9;continue}
    const marks=new Map<number,string[]>()
    for(const m of line.marks)marks.set(m.at,[...(marks.get(m.at)||[]),transpose(m.chord,n)])
    for(let i=0;i<=line.text.length;i++){
      const char=line.text[i]||''
      if(i===0||/\s/.test(line.text[i-1])){
        const word=line.text.slice(i).match(/^\S+/)?.[0]||''
        if(lyrics.length+word.length>33&&lyrics)flush()
      }
      for(const chord of marks.get(i)||[]){
        let pos=Math.max(lyrics.length,chords.length?chords.length+1:0)
        if(pos+chord.length>33){flush();pos=0}
        lyrics=lyrics.padEnd(pos)
        chords=chords.padEnd(pos)+chord
      }
      if(lyrics.length>=33)flush()
      lyrics+=char
    }
    flush()
  }
  end()
  return pages
}

export function readable(songs:{title:string,artist:string,key:string,text:string}[]){
  const entries=songs.map((s,i)=>{
    const [song]=parseBook('{title: '+s.title+'}\n{artist: '+s.artist+'}\n{key: '+s.key+'}\n'+s.text)
    return {link:'<li><a href="#s'+i+'">'+esc(s.artist+' — '+s.title)+'</a></li>',
      body:'<article id="s'+i+'">'+sheets(song).join('')+'<a href="#top">К оглавлению</a></article>'}
  })
  return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Мой песенник</title><style>body{font:18px/1.7 system-ui;max-width:480px;margin:auto}a{color:#99361f}svg{width:100%;height:auto;display:block}@media print{article a{display:none}svg{break-before:page;max-height:95vh}}</style><h1 id="top">Мой песенник</h1><ol>'+entries.map(e=>e.link).join('')+'</ol>'+entries.map(e=>e.body).join('')+'</html>'
}
