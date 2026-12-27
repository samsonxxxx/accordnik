export const levels = ['Хочу','Учу','Умею']
const name = 'Accordnik-P1-test.json'
const marker = 'accordnik-status-p1'
export function book(revision=1, level=levels[0]) {
  if (!Number.isSafeInteger(revision) || revision<1 || !levels.includes(level))
    throw Error('Некорректная версия или статус')
  return {test:marker,revision,songs:[{id:1,title:'Тест синхронизации',level}]}
}
export function validate(data) {
  const song=data?.songs?.[0]
  if(data?.test!==marker || Object.keys(data).length!==3 || !Number.isSafeInteger(data.revision) ||
     !Array.isArray(data.songs) || data.songs.length!==1 || song?.id!==1 ||
     song.title!=='Тест синхронизации' || Object.keys(song).length!==3 || !levels.includes(song.level))
    throw Error('Структура отличается от тестовой. Запись заблокирована.')
  return book(data.revision,song.level)
}
export async function save(store, base, level) {
  const current = await store.read()
  if (!current || current.id!==base.id || JSON.stringify(current.data)!==JSON.stringify(base.data))
    throw Error('Данные изменились. Ваш выбор сохранён на экране. Загрузите свежую версию.')
  const next = book(current.data.revision+1,level)
  await store.write(current.id,next)
  const check = await store.read()
  if (check?.id!==current.id || JSON.stringify(check.data)!==JSON.stringify(next))
    throw Error('Запись не подтверждена. Загрузите данные повторно.')
  return check
}
export async function synchronize(local,base,cloud,choose) {
  const previous=base.sync
  const current=await local.read()
  if(JSON.stringify(current)!==JSON.stringify(base))
    throw Error('Изменения в другой вкладке. Обновите страницу.')
  let remote=await cloud.read()
  if(previous && previous.id!==remote?.id)
    throw Error('Связанный файл не найден. Проверьте аккаунт Google.')
  if(!remote) {
    if(!choose('create')) return null
    await cloud.create(base.data)
    remote=await cloud.read()
    if(!remote) throw Error('Файл ещё не виден на Диске. Повторите синхронизацию позже.')
  }
  const level=base.data.songs[0].level
  const other=remote.data.songs[0].level
  if(level!==other) {
    const changedHere=previous?level!==previous.data.songs[0].level:base.data.revision>1
    const changedThere=!previous || JSON.stringify(previous.data)!==JSON.stringify(remote.data)
    if(changedHere && changedThere) {
      if(!choose('pull',other,level)) return null
    } else if(changedHere) {
      remote=await save(cloud,remote,level)
    }
  }
  return local.acknowledge(base,remote)
}
export function drive(token, request=fetch) {
  return fileStore(token, {name,marker,validate,initial:book}, request)
}

export function fileStore(token, {name,marker,validate,initial}, request=fetch) {
  const url = 'https://www.googleapis.com/drive/v3/files'
  const upload = 'https://www.googleapis.com/upload/drive/v3/files'
  async function api(path,method='GET',body,type) {
    const headers={Authorization:'Bearer '+token}
    if(type) headers['Content-Type']=type
    const r=await request(path,{headers,method,body,cache:'no-store',signal:AbortSignal.timeout(15000)})
    if(r.status===401) throw Error('Войдите в Google повторно.')
    if(!r.ok) throw Error('Drive вернул ошибку '+r.status+'. Проверьте доступ и загрузите данные повторно.')
    return r.json()
  }
  return {
    async read() {
      const q="trashed=false and appProperties has { key='test' and value='"+marker+"' }"
      const list=await api(url+'?'+new URLSearchParams({q,spaces:'drive',fields:'nextPageToken,incompleteSearch,files(id,name,shared,mimeType,ownedByMe)'}))
      if(list.nextPageToken || list.incompleteSearch || list.files.length>1)
        throw Error('Поиск неполный или есть дубли. Запись заблокирована.')
      const f=list.files[0]
      if(!f) return null
      if(f.name!==name || f.shared!==false || !f.ownedByMe || f.mimeType!=='application/json')
        throw Error('Нужен личный файл библиотеки без общего доступа.')
      const data=validate(await api(url+'/'+encodeURIComponent(f.id)+'?alt=media'))
      return {id:f.id,data}
    },
    async create(data=initial()) {
      if(await this.read()) return
      const meta={name,mimeType:'application/json',appProperties:{test:marker}}
      const boundary='accordnik_p1'
      const parts=[meta,validate(data)].map(x=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(x)+'\r\n')
      await api(upload+'?uploadType=multipart','POST',parts.join('')+'--'+boundary+'--\r\n','multipart/related; boundary='+boundary)
    },
    async write(id,data) {
      await api(upload+'/'+encodeURIComponent(id)+'?uploadType=media','PATCH',JSON.stringify(validate(data)),'application/json')
    }
  }
}
