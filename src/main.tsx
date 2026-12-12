import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {parseBook,meta,transpose,type Line} from './music.ts'
import {Shapes,ChordButton} from './Diagrams.tsx'
import './style.css'
import {Share} from './Share.tsx'

const demo=parseBook(`{title: Лунный город}
{artist: Тихий двор}
{key: Am}
{comment: Куплет}
[Am]Снова над [F]городом [C]светит лу[G]на
[Am]Тёплые [F]окна не [C]спят до ут[G]ра
[Dm7]Последний трам[E7]вай уво[Am]зит июль
[F]Я на ходу [E7]тебе подпо[Am]ю

{comment: Припев}
[F]Пока го[G]рят фона[C/G]ри
[Dm7]Ты мне е[E7]щё подпо[Am]й`)

function Row({line,n}:{line:Line,n:number}){
  if(line.kind==='directive'){
    const section=/^\s*\{(?:comment|c|start_of_chorus|start_of_verse)(?::\s*(.*?))?\}/i.exec(line.raw)
    return section?<h2>{section[1] || (/chorus/i.test(line.raw)?'Припев':'Куплет')}</h2>:null
  }
  const byPos=new Map<number,string[]>()
  for(const {at,chord} of line.marks){
    const labels=byPos.get(at)??[]
    labels.push(transpose(chord,n))
    byPos.set(at,labels)
  }
  const words=[...line.text.matchAll(/\S+|\s+/g)]
  if(!words.length&&!line.marks.length)return <div style={{height:8}}/>
  return <div className={line.text.trim()?"row lyrics":"row instrumental"}>{words.map(({0:word,index:start})=>{
    const cuts=[start,...line.marks.map(m=>m.at).filter(at=>at>start&&at<start+word.length)]
    return <span className="word" key={start}>{[...new Set(cuts)].map((at,i,arr)=>
      <span className={word.trim()?'chunk':'chunk pause'} key={at}><b>{byPos.get(at)?.map((name,i)=><ChordButton key={name+i} name={name}/>)}</b>{line.text.slice(at,arr[i+1]??start+word.length)}</span>
    )}</span>
  })}<span className="chunk pause"><b>{byPos.get(line.text.length)?.map((name,i)=><ChordButton key={name+i} name={name}/>)}</b></span></div>
}

const installed=!!document.querySelector('link[rel=manifest]')
const cacheKey='accordnik.web.book.v1'
function saved(){
  if(installed)try{
    const songs=parseBook(localStorage.getItem(cacheKey)||'')
    if(songs.length)return songs
  }catch{}
  return demo
}
function App(){
  const [book,setBook]=useState(saved),[index,setIndex]=useState(0),[n,shift]=useState(0)
  const [size,zoom]=useState(23),[error,warn]=useState(''),[filename,source]=useState(book===demo?'Демопесня':'Моя библиотека')
  const [offline,setOffline]=useState(false)
  const [filter,search]=useState('')
  const [catalog,show]=useState(installed)
  const [manual,setManual]=useState(installed&&book!==demo)
  const [pending,setPending]=useState(installed&&!manual)
  useEffect(()=>{
    if(!installed||manual)return
    let active=true
    fetch('./songbook.txt',{cache:'no-store'}).then(async response=>{
      const raw=await response.text()
      if(!response.ok||!raw.startsWith('{title:'))throw Error()
      if(active){setBook(parseBook(raw));source('Библиотека сайта')}
    }).catch(()=>{if(active)warn('Библиотека сайта недоступна. Открыта демопесня.')})
      .finally(()=>{if(active)setPending(false)})
    return ()=>{active=false}
  },[manual])
  useEffect(()=>{
    if(installed&&'serviceWorker' in navigator){
      navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
        .then(()=>setOffline(true)).catch(()=>warn('Без сети приложение может не открыться'))
    }
  },[])
  const local=location.pathname==='/play'
  const phone=location.port==='4182'
  const [loading,loadingState]=useState(local)
  useEffect(()=>{
    if(!local)return
    fetch('/api/library').then(r=>{if(!r.ok)throw Error();return r.json()}).then(({songs}:{songs:{id:number,title:string,artist:string,key:string,text:string}[]})=>{
      const id=Number(new URLSearchParams(location.search).get('id'))
      setBook(songs.map(s=>parseBook(['{title: '+s.title+'}','{artist: '+s.artist+'}','{key: '+s.key+'}',s.text].join('\n'))[0]))
      setIndex(Math.max(0,songs.findIndex(s=>s.id===id)));source('Моя библиотека')
    }).catch(()=>{setBook([]);warn('Не удалось загрузить библиотеку')}).finally(()=>loadingState(false))
  },[local])
  if(loading||pending)return <main>Загрузка…</main>
  if(!book.length)return <main><article><h1>{error||'Библиотека пока пуста'}</h1><a href="/">Перейти в библиотеку</a></article></main>
  const song=book[index],key=meta(song,'key')
  return <main>
    <header>{local&&!phone?<a href="/">← Библиотека</a>:<strong>♫　Аккордник</strong>}<button onClick={()=>document.getElementById('open')?.click()}>{installed?'Загрузить песни':'Открыть .cho'}</button></header>
    <input id="open" type="file" hidden accept=".cho,.chopro,.chordpro,.txt" onChange={async e=>{
      const file=e.target.files?.[0]; e.target.value=''
      if(!file)return
      try{
        const raw=await file.text()
        const songs=parseBook(raw)
        if(!songs.length)throw Error()
        warn('')
        if(installed){
          if(book!==demo&&!confirm('Заменить копию на телефоне? В новом файле песен: '+songs.length))return
          try{localStorage.setItem(cacheKey,raw)}catch{warn('Не удалось запомнить файл. Он доступен до перезагрузки.')}
          setManual(true);search('');show(true)
        }
        setBook(songs);setIndex(0);shift(0);source(file.name)
      }catch{warn('Не удалось прочитать песню. Проверьте содержимое файла.')}
    }}/>
    {error&&<p role="alert">{error}</p>}
    {installed&&<div className="connection">{!catalog&&<button onClick={()=>show(true)}>← Все песни</button>} <small>{offline?'Приложение загружено для работы офлайн':'Подготовка офлайн-режима…'}</small></div>}
    {catalog?<article>
      <small>{filename} · {book.length}</small>
      <h1>Мои песни</h1>
      {book===demo?<p>Загрузите файл сборника .txt или .cho с компьютера. Песни останутся в этом браузере. Для установки добавьте сайт на главный экран и откройте его с иконки перед загрузкой.</p>:
        <input className="find" type="search" placeholder="Название, исполнитель или слова" value={filter} onChange={e=>search(e.target.value)}/>}
      {book.map((item,i)=>{
        const title=meta(item,'title')||'Песня '+(i+1), artist=meta(item,'artist')
        const hay=[title,artist,...item.lines.map(l=>l.kind==='lyrics'?l.text:'')].join(' ')
        return hay.toLowerCase().includes(filter.trim().toLowerCase())?
          <button className="entry" key={i} onClick={()=>{setIndex(i);shift(0);show(false);window.scrollTo(0,0)}}>{title}<small>{artist}</small></button>:null
      })}
      {manual&&<button onClick={()=>{if(confirm('Удалить импортированную копию и открыть песни сайта?')){localStorage.removeItem(cacheKey);location.reload()}}}>Вернуться к библиотеке сайта</button>}
    </article>:<article>
      <small>{filename} · {index+1} / {book.length}</small>
      {!installed&&book.length>1&&<select aria-label="Песня" value={index} onChange={e=>{setIndex(+e.target.value);shift(0)}}>
        {book.map((s,i)=><option key={i} value={i}>{[meta(s,'artist'),meta(s,'title')].filter(Boolean).join(' — ')||'Песня '+(i+1)}</option>)}</select>}
      <h1>{meta(song,'title')||filename}</h1><div>{meta(song,'artist')}</div>
      <nav><button aria-label="На полтона ниже" disabled={n<=-11} onClick={()=>shift(n-1)}>−</button>
      <button title="Вернуть исходную тональность" onClick={()=>shift(0)}>{transpose(key,n)} {n>0?'+':''}{n||(!key?'0':'')}</button>
      <button aria-label="На полтона выше" disabled={n>=11} onClick={()=>shift(n+1)}>+</button>
      <button style={{marginLeft:'auto'}} disabled={size<=15} onClick={()=>zoom(size-2)}>А−</button>
      <button disabled={size>=35} onClick={()=>zoom(size+2)}>А+</button></nav>
      <Share key={index+':'+n+filename} song={song} n={n}/>
      <Shapes song={song} n={n}/>
      <section style={{fontSize:size}}>{song.lines.map((line,i)=><Row key={i} line={line} n={n}/>)}</section>
    </article>}
    {installed?<footer>Личная копия · без отправки песен на сервер</footer>:<footer>Файл читается на устройстве. После перезагрузки снова откроется {local?'библиотека':'демопесня'}.</footer>}
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
