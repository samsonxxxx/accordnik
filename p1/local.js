import {book,validate} from './sync.js'

const id='accordnik-status-p1'
export async function localLibrary() {
  const db=await new Promise((resolve,reject)=>{
    const open=indexedDB.open(id,1)
    open.onupgradeneeded=()=>open.result.createObjectStore('books')
    open.onsuccess=()=>resolve(open.result)
    open.onerror=()=>reject(open.error)
  })
  // Compare and write inside one transaction, even when two tabs are open.
  function access(change,sync) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('books',change?'readwrite':'readonly')
      const books=tx.objectStore('books')
      const anchor=books.get('lastSync')
      const request=books.get(id)
      let result
      request.onsuccess=()=>{
        try {
          const data=request.result && validate(request.result)
          const previous=anchor.result
          const next=change?.(data,previous)
          if(next) books.put(validate(next),id)
          if(sync) books.put(sync,'lastSync')
          result=(next||data)?{id,data:next||data,sync:sync||previous}:null
        } catch(error) { tx.abort();reject(error) }
      }
      tx.oncomplete=()=>resolve(result)
      tx.onabort=()=>reject(tx.error||Error('Запись отменена'))
    })
  }
  function replace(expected,next) {
    return access(current=>{
      if((current?.revision??0)!==expected)
        throw Error('Данные изменились в другой вкладке. Загрузите свежую версию.')
      return next
    })
  }
  return {
    read:()=>access(),
    create:()=>access(current=>current?null:book()),
    acknowledge:(base,remote)=>access((current,previous)=>{
      if(current?.revision!==base.data.revision || JSON.stringify(previous)!==JSON.stringify(base.sync))
        throw Error('Другая вкладка изменила данные. Обновите страницу и повторите синхронизацию.')
      const level=remote.data.songs[0].level
      return level===current.songs[0].level?current:book(current.revision+1,level)
    },remote),
    write:(_,next)=>replace(next.revision-1,next),
    restore:(base,data)=>replace(base?.data.revision??0,
      book(base?base.data.revision+1:data.revision,validate(data).songs[0].level))
  }
}
