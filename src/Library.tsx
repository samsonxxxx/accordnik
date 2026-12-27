import {useState,useMemo,useEffect} from 'react'
import {catalogData,selectRows} from './catalog.ts'
import {meta,type Song} from './music.ts'

function read(key:string){
  try{return localStorage.getItem('accordnik.'+key)||''}catch{return ''}
}
function save(key:string,value:string){
  try{localStorage.setItem('accordnik.'+key,value)}catch{}
}

export function useLibrary(book:Song[],index:number,choose:(i:number)=>void,editor?:{busy:boolean,change:(id:number,level:string)=>void}){
  const [q,search]=useState(''),[level,select]=useState(''),[stars,only]=useState(false)
  const [group,pick]=useState(-1),[tags,mark]=useState(new Map<string,number>())
  const [personal,change]=useState<Record<string,boolean>>(()=>{
    try{return JSON.parse(read('stars'))||{}}catch{return {}}
  })
  const base=useMemo(()=>catalogData(book),[book])
  const rows=base.rows.map(r=>({...r,star:editor?r.star:personal[r.token]??r.star}))
  const groups=base.groups,allTags=[...new Set(rows.flatMap(r=>r.tags))]
  const [review,setReview]=useState('')
  const visible=selectRows({rows,groups},q,level,stars,group,tags).filter(r=>!review||r.review===review)
  function reset(){setReview('');search('');select('');only(false);pick(-1);mark(new Map())}
  function cycle(t:string){
    const next=new Map(tags),v=tags.get(t)
    if(v===-1)next.delete(t)
    else next.set(t,v===1?-1:1)
    mark(next)
  }
  function star(r:typeof rows[number]){
    if(editor)return <><select className="statusEdit" aria-label={'Статус · '+r.title} disabled={editor.busy}
      value={r.level} onChange={e=>editor.change(r.id,e.target.value)}>
      {['Хочу','Учу','Умею'].map(l=><option key={l}>{l}</option>)}
    </select><span className="star" aria-label={r.star?'В избранном':'Вне избранного'}>{r.star?'★':'☆'}</span></>
    return <button className="star" aria-pressed={r.star} aria-label={'Избранное · '+r.title} onClick={()=>{
      const next={...personal,[r.token]:!r.star}
      change(next);save('stars',JSON.stringify(next))
    }}>{r.star?'★':'☆'}</button>
  }
  const summary=(r:typeof rows[number])=>[editor?null:r.level,r.review,...r.tags.map(t=>'#'+t)].filter(Boolean).join(' · ')
  const current=rows[index],at=visible.findIndex(r=>r.i===index)
  const queue=group>=0&&at>=0?visible:null
  const entry=current&&<div className="info">
    {star(current)}<small>{summary(current)}</small>
    {queue&&<div className="pager">
      <button disabled={!at} aria-label="Предыдущая песня" onClick={()=>choose(queue[at-1].i)}>←</button>
      <small>{groups[group].name} · {at+1}/{queue.length}</small>
      <button disabled={at===queue.length-1} aria-label="Следующая песня" onClick={()=>choose(queue[at+1].i)}>→</button>
    </div>}
  </div>
  const list=<>
    <input className="find" type="search" aria-label="Поиск" placeholder="Песня, исполнитель, слова, тег" value={q} onChange={e=>search(e.target.value)}/>
    <div className="chips">
      {['','Умею','Учу','Хочу'].map(l=><button key={l} aria-pressed={l===level} onClick={()=>select(level===l?'':l)}>{l||'Все'} {rows.filter(r=>!l||r.level===l).length}</button>)}
      <button aria-label="Только избранное" aria-pressed={stars} onClick={()=>only(!stars)}>★ {rows.filter(r=>r.star).length}</button>
    </div>
    <select aria-label="Проверка" value={review} onChange={e=>setReview(e.target.value)}>
      <option value="">Проверка · все</option>
      {['ОК','Проверить','Без текста','Без аккордов'].map(v=><option key={v} value={v}>{v} · {rows.filter(r=>r.review===v).length}</option>)}
    </select>
    <details open={!!(tags.size||group>=0)||undefined}>
      <summary>Подборки и теги</summary>
      {groups.length?<select value={group} aria-label="Подборка" onChange={e=>{reset();pick(+e.target.value)}}>
        <option value={-1}>Весь каталог</option>{groups.map((g,i)=><option key={i} value={i}>{g.name} · {g.ids.length}</option>)}
      </select>:<small>Подборок пока нет. Создай их в разделе «Организация» на ПК.</small>}
      {allTags.length?<><div className="chips">{allTags.map(t=><button key={t} className={tags.get(t)===-1?'exclude':''} aria-pressed={tags.has(t)} onClick={()=>cycle(t)}>{tags.get(t)===-1?'− ':tags.has(t)?'+ ':'#'}{t}</button>)}</div>
      <small>Нажми один раз, чтобы включить тег, дважды — исключить, трижды — сбросить.</small></>:<small>Теги можно добавить в редакторе песни на ПК.</small>}
    </details>
    {(q||review||level||stars||group>=0||tags.size>0)&&<div className="info"><small>Найдено {visible.length} из {rows.length}</small><button onClick={reset}>Сбросить</button></div>}
    {!visible.length&&<p>Нет песен с такими условиями.</p>}
    {visible.map(r=><div key={r.i} className="track">
      <button className="entry" onClick={()=>choose(r.i)}>{r.title}<small>{[r.artist,meta(book[r.i],'key')].filter(Boolean).join(' · ')}</small>
      <small className="summary">{summary(r)}</small></button>{star(r)}
    </div>)}
  </>
  return {entry,list,reset}
}

export function useAppearance(){
  const [theme,set]=useState(()=>Number(read('theme'))||0)
  const [size,zoom]=useState(()=>Math.min(35,Math.max(15,Number(read('size'))||15)))
  useEffect(()=>{document.body.dataset.theme=String(theme);save('theme',String(theme))},[theme])
  useEffect(()=>save('size',String(size)),[size])
  const appearance=<><h2>Оформление</h2><div className="chips">
    {['Бумага','Сцена','Индекс'].map((name,i)=><button key={i} aria-pressed={theme===i} onClick={()=>set(i)}>{name}</button>)}
  </div><label>Размер текста · {size} px<input aria-label="Размер текста" type="range" min="15" max="35" step="2" value={size} onChange={e=>zoom(+e.target.value)}/></label></>
  return {appearance,size,zoom}
}

export function Scroll({paused}:{paused:boolean}){
  const [on,start]=useState(false),[speed,rate]=useState(1)
  useEffect(()=>{
    if(!on)return
    const stop=()=>start(false)
    if(paused){stop();return}
    const timer=setInterval(()=>{
      if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-1)stop()
      else window.scrollBy(0,speed)
    },65)
    document.addEventListener('visibilitychange',stop)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',stop)}
  },[on,speed,paused])
  return <><button aria-label="Автопрокрутка" aria-pressed={on} onClick={()=>{
    if(!on&&scrollY+innerHeight>=document.documentElement.scrollHeight-1)document.querySelector('section')?.scrollIntoView()
    start(!on)
  }}>{on?'Ⅱ':'▶'}</button><button aria-label="Скорость" onClick={()=>rate(speed%3+1)}>{speed}×</button></>
}
