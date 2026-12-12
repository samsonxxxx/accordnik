import {useState,useMemo} from 'react'
import {meta,type Song} from './music.ts'
import {sheets} from './sheets.ts'

async function png(svg:string,name:string){
  const image=new Image()
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=2130
  canvas.getContext('2d')!.drawImage(image,0,0,1080,2130)
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject()))
  return new File([blob],name,{type:'image/png'})
}
export function Share({song,n}:{song:Song,n:number}){
  const [open,show]=useState(false),[diagrams,toggle]=useState(true)
  const [files,set]=useState<File[]>([]),[message,status]=useState('')
  const pages=useMemo(()=>open?sheets(song,n,diagrams):[],[open,song,n,diagrams])
  const name=[meta(song,'artist'),meta(song,'title')].filter(Boolean).join(' — ').replace(/[\\/:*?"<>|]/g,'_')||'Песня'
  async function prepare(){
    try{
      status('Подготовка…')
      const result=[]
      for(const page of pages)result.push(await png(page,name+' '+(result.length+1)+'.png'))
      set(result);status('')
    }catch{status('Ошибка создания PNG. Попробуйте печать.')}
  }
  return <div className="share">
    <button onClick={()=>show(!open)}>{open?'Закрыть предпросмотр':'Поделиться · PNG / PDF'}</button>
    {open&&<><div className="tools">
      <label><input type="checkbox" checked={diagrams} disabled={message==='Подготовка…'} onChange={()=>{toggle(!diagrams);set([])}}/> Аппликатуры</label>
      <button onClick={()=>window.print()}>Печать / сохранить PDF</button>
      {!files.length?<button disabled={message==='Подготовка…'} onClick={prepare}>Создать PNG · {pages.length} стр.</button>:<>
      {navigator.canShare?.({files})&&<button onClick={()=>navigator.share({files,title:name}).catch(e=>{if(e.name!=='AbortError')status('Скачайте страницы по отдельности')})}>Отправить PNG</button>}
      {files.map((file,i)=><button key={i} onClick={()=>{
        const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      }}>Скачать PNG {i+1}</button>)}</>}
      {message}</div>
      <div className="proof" dangerouslySetInnerHTML={{__html:pages.join('')}}/></>}
  </div>
}
