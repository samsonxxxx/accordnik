export const levels = ['Хочу','Учу','Умею']
const name = 'Accordnik-P1-test.json'
const marker = 'accordnik-status-p1'
export function book(revision=1, level=levels[0]) {
  if (!Number.isSafeInteger(revision) || revision<1 || !levels.includes(level))
    throw Error('Некорректная версия или статус')
  return {test:marker,revision,songs:[{id:1,title:'Тест синхронизации',level}]}
}
function validate(data) {
  const expected = book(data.revision,data.songs?.[0]?.level)
  if (JSON.stringify(expected)!==JSON.stringify(data))
    throw Error('Структура отличается от тестовой. Запись заблокирована.')
  return data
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
export function demo(storage) {
  return {
    read() {
      const data = storage.getItem(marker)
      return data ? {id:marker,data:validate(JSON.parse(data))} : null
    },
    create() { if (!this.read()) storage.setItem(marker,JSON.stringify(book())) },
    write(id,data) { storage.setItem(marker,JSON.stringify(validate(data))) }
  }
}
export function drive(token, request=fetch) {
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
        throw Error('Нужен личный тестовый файл без общего доступа.')
      const data=validate(await api(url+'/'+encodeURIComponent(f.id)+'?alt=media'))
      return {id:f.id,data}
    },
    async create() {
      if(await this.read()) return
      const meta={name,mimeType:'application/json',appProperties:{test:marker}}
      const boundary='accordnik_p1'
      const parts=[meta,book()].map(x=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(x)+'\r\n')
      await api(upload+'?uploadType=multipart','POST',parts.join('')+'--'+boundary+'--\r\n','multipart/related; boundary='+boundary)
    },
    async write(id,data) {
      await api(upload+'/'+encodeURIComponent(id)+'?uploadType=media','PATCH',JSON.stringify(validate(data)),'application/json')
    }
  }
}
