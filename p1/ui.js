import {drive,demo,save} from './sync.js'
const el=id=>document.getElementById(id)
let store,base
const dirty=()=>base && el('level').value!==base.data.songs[0].level
function display(result) {
  base=result
  el('song').hidden=!result
  el('create').hidden=!!result
  if(result) {
    el('version').textContent='Версия '+result.data.revision
    el('level').value=result.data.songs[0].level
  }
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
async function load() {
  const result=await store.read()
  display(result)
  return result?'Загружено · '+new Date().toLocaleTimeString():'Файл не найден. Создайте его один раз на первом устройстве.'
}
function connect(source,label) {
  display(null)
  store=source
  el('mode').textContent=label
  el('panel').hidden=false
  return load()
}
const discard=()=>!dirty() || confirm('Отменить несохранённый выбор?')
el('local').onclick=run(()=>discard()?connect(demo(localStorage),'Демо · только вкладки этого браузера'):'Отменено')
el('load').onclick=run(()=>discard()?load():'Отменено')
el('create').onclick=run(async ()=>{await store.create();return load()})
el('save').onclick=run(async ()=>{
  if(!dirty()) return 'Статус не изменён. Для обновления нажмите «Загрузить свежую версию».'
  display(await save(store,base,el('level').value))
  return 'Запись подтверждена · '+new Date().toLocaleTimeString()
})
el('exit').onclick=()=>{if(discard()) location.reload()}
el('level').onchange=()=>el('message').textContent=dirty()?'Есть несохранённый выбор.':''
window.onbeforeunload=e=>{if(dirty()){e.preventDefault();e.returnValue=true}}
let ready=false
const script=document.createElement('script')
script.src='https://accounts.google.com/gsi/client'
script.onload=()=>ready=true
document.head.append(script)
el('login').onclick=run(async ()=>{
  const client_id=el('client').value.trim()
  if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(client_id)) throw Error('Укажите публичный Client ID веб-приложения.')
  if(!ready) throw Error('Сервис входа Google пока недоступен.')
  const token=await new Promise((resolve,reject)=>{
    const fail=()=>reject(Error('Вход не завершён. Проверьте настройки OAuth и разрешение всплывающих окон.'))
    google.accounts.oauth2.initTokenClient({client_id,scope:'https://www.googleapis.com/auth/drive.file',
      include_granted_scopes:false,error_callback:fail,
      callback:r=>r.access_token?resolve(r.access_token):fail()
    }).requestAccessToken()
  })
  const pending=dirty(), previous=base
  const next=drive(token)
  if(pending) {
    const current=await next.read()
    if(current?.id===previous.id) {
      store=next
      return 'Вход выполнен. Ваш выбор сохранён на экране.'
    }
    if(!discard()) return 'Переключение отменено.'
  }
  return connect(next,'Google Drive · личный тестовый файл')
})
