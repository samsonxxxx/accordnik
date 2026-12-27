import {useEffect,useState} from 'react'
import {cache,checked,driveLibrary,editStatus,exchange,pending} from './cloud.js'

type Library={revision:number,songs:{id:number,level:string}[]}
type RecordState={id:string,base:Library,data:Library}
type Client={requestAccessToken:()=>void}
type GoogleWindow=Window & {google?:{accounts:{oauth2:{initTokenClient:(options:object)=>Client}}}}
const client_id='913022699730-5u3kr4ol10kdhonh5d02b315aclhngfc.apps.googleusercontent.com'
let session:ReturnType<typeof driveLibrary>|undefined
let expires=0
function login(){
  return new Promise<ReturnType<typeof driveLibrary>>((resolve,reject)=>{
    const oauth=(window as GoogleWindow).google?.accounts.oauth2
    if(!oauth)throw Error('Вход Google недоступен. Проверьте сеть и повторите попытку.')
    const fail=()=>reject(Error('Вход отменён или окно Google заблокировано.'))
    oauth.initTokenClient({client_id,scope:'https://www.googleapis.com/auth/drive.file',
      include_granted_scopes:false,error_callback:fail,
      callback:(r:{access_token?:string,expires_in:number})=>{
        if(!r.access_token)return fail()
        expires=Date.now()+(Number(r.expires_in)-60)*1000
        session=driveLibrary(r.access_token)
        resolve(session)
      }}).requestAccessToken()
  })
}
export function useDrive(enabled:boolean){
  const [record,set]=useState<RecordState>()
  const [loading,start]=useState(enabled)
  const [busy,lock]=useState(false),[message,tell]=useState('')
  const [ready,loaded]=useState(false)
  const firstPC=location.origin==='http://127.0.0.1:4191'
  useEffect(()=>{
    if(!enabled)return
    cache().then(value=>{
      if(value){checked(value.data);checked(value.base);set(value)}
    }).catch(()=>tell('Копия на устройстве недоступна.')).finally(()=>start(false))
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.onload=()=>loaded(true)
    script.onerror=()=>tell('Нет связи с Google. Для входа обновите страницу при наличии сети.')
    document.head.append(script)
    return ()=>script.remove()
  },[enabled])
  async function run(action:()=>Promise<void>){
    if(busy)return
    lock(true);tell('')
    try{await action()}catch(e){
      if(e instanceof Error && /повторно|401/.test(e.message))session=undefined
      tell(e instanceof TypeError?'Проверьте сеть. Синхронизация не подтверждена.':String(e instanceof Error?e.message:e))
    }finally{lock(false)}
  }
  function sync(){
    return run(async()=>{
      const store=session&&expires>Date.now()?session:await login()
      let seed
      if(firstPC&&!record&&!await store.read()){
        if(!confirm('Создать на Google Диске Accordnik-library-v43.json из 32 песен и двух подборок?'))return
        const response=await fetch('http://127.0.0.1:4193/v43',{cache:'no-store'})
        if(!response.ok)throw Error('Локальная копия v43 недоступна.')
        seed=checked(await response.json())
      }
      const next=await exchange(store,record,seed,()=>confirm('На Диске есть изменения. Заменить свои несинхронизированные правки версией с Диска? Отмена сохранит их на устройстве.'))
      await cache(record,next)
      set(next)
      tell('Синхронизировано · '+new Date().toLocaleTimeString())
    })
  }
  function change(id:number,level:string){
    if(!record)return
    return run(async()=>{
      const next=editStatus(record,id,level)
      await cache(record,next)
      set(next)
    })
  }
  const controls=<div className="drive">
    <button disabled={busy||!ready} onClick={sync}>{busy?'Подождите…':record?'Синхронизировать':'Открыть с Google Диска'}</button>
    <small role="status">{pending(record)?'Есть изменения на устройстве. ':''}{message||(!busy&&record?'Google Диск · версия '+record.base.revision:'')}</small>
  </div>
  const leave=record&&<button disabled={busy} onClick={()=>run(async()=>{
    if(!confirm(pending(record)?'Есть неотправленные правки. Удалить их с устройства и вернуться к гостевому просмотру?':'Убрать локальную копию и вернуться к гостевому просмотру? Файл на Диске сохранится.'))return
    await cache(record,null)
    location.reload()
  })}>Вернуться к гостевому просмотру</button>
  return {record,loading,controls,leave,editor:record?{busy,change}:undefined}
}
