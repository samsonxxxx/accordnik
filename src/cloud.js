import {validate} from './validate.js'
import {fileStore,levels} from '../p1/sync.js'
import {parseBook} from './music.ts'

export const marker='accordnik-library-v43-pilot'
const name='Accordnik-library-v43.json'
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

export function checked(data) {
  if(data?.library!==marker || data.schemaVersion!==1 || !Number.isSafeInteger(data.revision) ||
     data.revision<43 || data.songs?.length!==32 || data.groups?.length!==2)
    throw Error('Ожидалась копия v43 с 32 песнями и двумя подборками.')
  validate(data)
  return data
}
export function catalogBook(data) {
  const rows=data.songs.map(({id,level,star,tags,verified})=>({id,level,star,tags,verified}))
  const songs=data.songs.map(s=>parseBook(['{title: '+s.title+'}','{artist: '+s.artist+'}','{key: '+s.key+'}',s.text].join('\n'))[0])
  songs[0].lines.unshift({kind:'directive',raw:'{accordnik: '+JSON.stringify({rows,groups:data.groups})+'}'})
  return songs
}
export function editStatus(record,id,level) {
  if(!levels.includes(level)||!record.data.songs.some(s=>s.id===id)) throw Error('Проверьте песню и статус.')
  const songs=record.data.songs.map(s=>s.id===id?{...s,level}:s)
  return {...record,data:{...record.data,songs}}
}
export function pending(record) {return !!record && !same(record.data,record.base)}
function confirmed(remote) {
  return {id:remote.id,base:remote.data,data:remote.data}
}
export async function exchange(store,record,seed,acceptRemote) {
  let remote=await store.read()
  if(!remote && !record && seed) {
    await store.create(checked(seed))
    remote=await store.read()
    if(!remote||!same(remote.data,seed)) throw Error('Не удалось подтвердить создание точной копии. Повторите вход.')
  }
  if(!remote || (record && record.id!==remote.id))
    throw Error('Файл библиотеки не найден. Проверьте аккаунт Google.')
  checked(remote.data)
  if(!record || !pending(record)) return confirmed(remote)
  const next=checked({...record.data,revision:record.base.revision+1})
  if(same(next,remote.data)) return confirmed(remote)
  if(!same(remote.data,record.base)){
    if(acceptRemote()) return confirmed(remote)
    throw Error('Обмен отменён. Изменения остались на устройстве.')
  }
  await store.write(remote.id,next)
  const result=await store.read()
  if(result?.id!==remote.id||!same(result.data,next))
    throw Error('Диск не подтвердил запись. Повторите синхронизацию.')
  return confirmed(result)
}

export function driveLibrary(token,request=fetch) {
  return fileStore(token,{name,marker,validate:checked,initial:()=>{throw Error('Нужна копия v43.')}},request)
}

// Compare the last visible state and replace it in a single IndexedDB transaction.
/** @param {object} [previous] @param {object|null} [next] */
export function cache(previous,next) {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open(marker,1)
    open.onupgradeneeded=()=>open.result.createObjectStore('books')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('books',next===undefined?'readonly':'readwrite')
      const books=tx.objectStore('books'),get=books.get('owner')
      tx.oncomplete=()=>{db.close();resolve(next===undefined?get.result:next)}
      tx.onabort=()=>{db.close();reject(tx.error||Error('Другая вкладка изменила библиотеку. Обновите страницу.'))}
      get.onsuccess=()=>{
        if(next===undefined)return
        if(!same(previous,get.result)) return tx.abort()
        if(next===null)books.delete('owner')
        else books.put(next,'owner')
      }
    }
  })
}
