import {useId,useLayoutEffect,useRef,useState} from 'react'
import {diagramName,chordNames,shapes,type Shape} from './shapes.ts'
import type {Song} from './music.ts'

function Diagram({shape}:{shape:Shape}){
  const {base,frets,fingers}=shape
  const count=Math.max(4,Math.max(...frets)-base+1)
  const step=92/count
  const x=(f:number)=>21.5+(f-base+.5)*step
  const y=(i:number)=>96-i*16
  const bars=[1,2,3,4].map(n=>[...fingers].flatMap((f,i)=>+f===n?[i]:[])).filter(a=>a.length>1)
  const alt=frets.map(f=>f<0?'×':f).join(' ')
  return <svg viewBox="0 0 142 126" role="img" aria-label={'Лады от шестой струны к первой: '+alt}>
    {Array.from({length:count+1},(_,i)=>i).map(i=><path key={i} d={'M'+(21.5+i*step)+' 16v80'} stroke={i===0&&base===1?'#403a32':'#c9c4ba'} strokeWidth={i===0&&base===1?3:1}/>)}
    {frets.map((f,i)=><g key={i}>
      <text x="9" y={y(i)+4} fill="#746a60">{'EADGBe'[i]}</text>
      <path d={'M22 '+y(i)+'h92'} stroke="#c9c4ba"/>
      {f>0&&<circle cx={x(f)} cy={y(i)} r="6.4"/>}
      <text x="128" y={y(i)+4} fill="#302a23">{f<0?'×':fingers[i]}</text>
    </g>)}
    {bars.map(([a,...rest])=><line key={a} x1={x(frets[a])} x2={x(frets[a])} y1={y(a)} y2={y(rest.at(-1)!)} stroke="currentColor" strokeWidth="12.8" strokeLinecap="round"/>)}
    <text x="47" y="117" fill="#756c60">{base} лад</text>
  </svg>
}

function Card({name}:{name:string}){
  const variants=shapes(name)
  const [pos,set]=useState(0)
  return <div className="shape">
    <strong>{name}</strong>
    {diagramName(name)!==name&&<small>как {diagramName(name)}</small>}
    {variants.length?<><Diagram shape={variants[pos]}/>
    <div className="switch">
      <button aria-label={'Предыдущая аппликатура '+name} disabled={variants.length<2} onClick={()=>set((pos+variants.length-1)%variants.length)}>‹</button>
      <small>{pos+1} / {variants.length}</small>
      <button aria-label={'Следующая аппликатура '+name} disabled={variants.length<2} onClick={()=>set((pos+1)%variants.length)}>›</button>
    </div></>:<small>Схемы пока нет</small>}
  </div>
}
export function Shapes({song,n}:{song:Song,n:number}){
  const names=chordNames(song,n)
  const [open,set]=useState(false)
  if(!names.length)return null
  return <aside>
    <button className="fold" aria-expanded={open} onClick={()=>set(!open)}>
      <span>Аппликатуры · {names.length}</span><small>{open?'Скрыть −':'Показать +'}</small>
    </button>
    {open&&<><div className="shapes">{names.map(name=><Card key={name} name={name}/>)}</div>
    <small>0 — открытая струна · × — не играть · 1–4 — пальцы · полоса — баррэ</small></>}
  </aside>
}

export function ChordButton({name}:{name:string}){
  const id=useId()
  const anchor=useRef<HTMLButtonElement>(null)
  const popup=useRef<HTMLSpanElement>(null)
  const [open,setOpen]=useState(false)
  useLayoutEffect(()=>{
    const box=popup.current,button=anchor.current
    if(!open||!box||!button)return
    const place=()=>{
      const r=button.getBoundingClientRect()
      const {offsetWidth:w,offsetHeight:h}=box
      const top=r.top>=h+10?r.top-h-8:r.bottom+8
      box.style.left=Math.max(8,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))+'px'
      box.style.top=Math.max(8,Math.min(innerHeight-h-8,top))+'px'
      box.style.visibility='visible'
    }
    const close=()=>box.hidePopover()
    place()
    window.addEventListener('resize',place)
    window.addEventListener('scroll',close)
    return ()=>{
      box.style.visibility='hidden'
      window.removeEventListener('resize',place)
      window.removeEventListener('scroll',close)
    }
  },[open])
  return <>
    <button className="chord" ref={anchor} popoverTarget={id} aria-label={'Аппликатура '+name} aria-haspopup="dialog">{name}</button>
    <span id={id} ref={popup} popover="auto" role="dialog" aria-label={'Аккорд '+name}
      className="popup" onToggle={e=>setOpen(e.currentTarget.matches(':popover-open'))}>
      {open&&<>
        <button className="dismiss" popoverTarget={id} popoverTargetAction="hide" aria-label="Закрыть">×</button>
        <Card name={name}/>
      </>}
    </span>
  </>
}
