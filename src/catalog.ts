import {reviewLabel} from './review.js'
import {meta,renderLine,type Song} from './music.ts'
type Row={id:number,level:string,tags:string[],star:boolean,verified?:boolean}
type Group={name:string,ids:number[]}
export function catalogData(book:Song[]){
  let rows:Row[]=book.map((_,id)=>({id,level:'',tags:[],star:false})),groups:Group[]=[]
  for(const l of book[0]?.lines||[]){
    if(l.kind!=='directive'||!l.raw.startsWith('{accordnik: '))continue
    try{
      const data=JSON.parse(l.raw.slice(12,-1))
      const strings=(a:unknown)=>Array.isArray(a)&&a.every(x=>typeof x==='string')
      if(Array.isArray(data.rows)&&data.rows.length===book.length&&data.rows.every((r:Row)=>
        Number.isSafeInteger(r.id)&&typeof r.level==='string'&&strings(r.tags)&&typeof r.star==='boolean')&&
        Array.isArray(data.groups)&&data.groups.every((g:Group)=>typeof g.name==='string'&&Array.isArray(g.ids)&&g.ids.every(Number.isSafeInteger))){
        rows=data.rows;groups=data.groups
      }
    }catch{}
    break
  }
  return {groups,rows:rows.map((r,i)=>{
    const s=book[i],title=meta(s,'title')||'Песня '+(i+1),artist=meta(s,'artist')
    const hay=[title,artist,r.level,...r.tags.map(t=>'#'+t),...s.lines.map(l=>l.kind==='lyrics'?l.text:'')].join(' ').toLowerCase()
    const review=reviewLabel(s.lines.map(l=>renderLine(l)).join('\n'),r.verified===true)
    return {...r,i,title,artist,hay,review,token:JSON.stringify([r.id,title,artist])}
  })}
}
export function selectRows(data:ReturnType<typeof catalogData>,q:string,level:string,stars:boolean,group:number,tags:Map<string,number>){
  const order=data.groups[group]?.ids
  const items=order?order.flatMap(id=>data.rows.filter(r=>r.id===id)):data.rows
  return items.filter(r=>(!level||level===r.level)&&(!stars||r.star)&&r.hay.includes(q.trim().toLowerCase())&&
    [...tags].every(([tag,value])=>r.tags.includes(tag)===(value===1)))
}
