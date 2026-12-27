import {drive,validate,save,synchronize} from './sync.js'
import {localLibrary} from './local.js'
const el=id=>document.getElementById(id)
let store,base,cloud
const dirty=()=>base && el('level').value!==base.data.songs[0].level
function display(result) {
  base=result
  el('panel').hidden=false
  el('level').value=result.data.songs[0].level
  el('version').textContent='На устройстве · версия '+result.data.revision
  el('mode').textContent=!result.sync?'Сохранено на устройстве':
    result.sync.data.songs[0].level!==el('level').value?'Есть изменения для отправки':
      'Последняя сверка · Drive v'+result.sync.data.revision
}
function run(action) {
  return async ()=>{
    const controls=document.querySelectorAll('button,input,select')
    controls.forEach(c=>c.disabled=true)
    el('message').textContent='Подождите…'
    try {
      el('message').textContent=await action()
    } catch(e) {
      el('message').textContent=e instanceof TypeError || e.name==='TimeoutError'
        ? 'Нет подтверждения. Проверьте сеть и загрузите версию повторно.' : e.message
    } finally { controls.forEach(c=>c.disabled=false) }
  }
}
el('export').onclick=run(()=>{
  if(dirty()) return 'Сначала сохраните изменение статуса.'
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(base.data,null,2)],{type:'application/json'}))
  link.download='Accordnik-P1-v'+base.data.revision+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  return 'Подготовлен файл версии '+base.data.revision
})
el('file').onchange=run(async ()=>{
  const file=el('file').files[0]
  el('file').value=''
  if(!file || !store.restore) return 'Отменено'
  if(file.size>16384) throw Error('Нужен небольшой JSON одной тестовой песни.')
  let data
  try { data=validate(JSON.parse(await file.text())) }
  catch { throw Error('Ожидается тестовый JSON P1. Данные не изменены.') }
  if(base && !confirm('Заменить местный статус на «'+data.songs[0].level+'»? Несохранённый выбор будет сброшен.')) return 'Отменено'
  display(await store.restore(base,data))
  return 'Импортировано на это устройство.'
})

async function persist() {
  if(dirty()) display(await save(store,base,el('level').value))
}
el('save').onclick=run(async ()=>{
  await persist()
  return 'Сохранено на этом устройстве.'
})
el('level').onchange=()=>el('message').textContent=dirty()?'Нажмите «Сохранить» или «Синхронизировать».':''
window.onbeforeunload=e=>{if(dirty()){e.preventDefault();e.returnValue=true}}
function choose(action,other,level) {
  if(action==='create') return confirm('Создать один тестовый файл Accordnik-P1-test.json на Google Диске с текущим статусом?')
  return confirm('На Диске «'+other+'», здесь «'+level+'». Принять статус с Диска? При отмене обе версии останутся без изменений.')
}
async function exchange() {
  await persist()
  const result=await synchronize(store,base,cloud,choose)
  if(!result) return 'Синхронизация отменена. Локальные данные сохранены.'
  display(result)
  return 'Синхронизировано · '+new Date().toLocaleTimeString()
}
el('sync').onclick=run(async ()=>{
  if(cloud) return exchange()
  await persist()
  el('cloud').open=true
  el('login').scrollIntoView({block:'nearest'})
  return 'Статус сохранён на устройстве. Для обмена войдите через Google.'
})
el('exit').onclick=()=>{
  cloud=null
  el('exit').hidden=true
  el('message').textContent='Сеанс завершён. Данные остались на устройстве.'
}
let ready=false
const script=document.createElement('script')
script.src='https://accounts.google.com/gsi/client'
script.onerror=()=>script.remove()
script.onload=()=>ready=true
el('cloud').ontoggle=()=>{if(el('cloud').open && !script.isConnected) document.head.append(script)}
el('login').onclick=run(async ()=>{
  const client_id='913022699730-5u3kr4ol10kdhonh5d02b315aclhngfc.apps.googleusercontent.com'
  if(!ready) throw Error('Сервис входа Google пока недоступен.')
  const token=await new Promise((resolve,reject)=>{
    const fail=()=>reject(Error('Вход не завершён. Проверьте настройки OAuth и разрешение всплывающих окон.'))
    google.accounts.oauth2.initTokenClient({client_id,scope:'https://www.googleapis.com/auth/drive.file',
      include_granted_scopes:false,error_callback:fail,
      callback:r=>r.access_token?resolve(r.access_token):fail()
    }).requestAccessToken()
  })
  cloud=drive(token)
  el('exit').hidden=false
  return exchange()
})
await run(async ()=>{
  store=await localLibrary()
  display(await store.create())
  return ''
})()
