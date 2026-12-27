import test from 'node:test'
import assert from 'node:assert/strict'
import {marker,exchange,catalogBook,editStatus,pending} from '../src/cloud.js'
import {catalogData} from '../src/catalog.ts'

function setup(){
  const songs=Array.from({length:32},(_,id)=>({id,title:'Запись '+id,artist:'Артист',key:'Am',text:'[Am] тест',level:'Учу',tags:['тег'],star:id===1,verified:true,source:'источник'}))
  const seed={library:marker,revision:43,schemaVersion:1,songs,groups:[{name:'А',ids:[3,1]},{name:'Б',ids:[2]}]}
  let data
  const store={
    read:async()=>data&&{id:'file',data:structuredClone(data)},
    create:async value=>{data=structuredClone(value)},
    write:async(id,value)=>{assert.equal(id,'file');data=structuredClone(value)}
  }
  return {store,seed}
}
test('Drive · два устройства меняют только выбранные статусы, каталог сохраняет порядок',async()=>{
  const {store,seed}=setup()
  const pc=await exchange(store,null,seed)
  const phone=await exchange(store,null)
  const changed=editStatus(phone,3,'Умею')
  assert.ok(pending(changed))
  const synced=await exchange(store,changed)
  assert.ok(!pending(synced))
  const loaded=await exchange(store,pc)
  await exchange(store,editStatus(loaded,7,'Хочу'))
  const back=await exchange(store,synced)
  seed.songs[3].level='Умею'
  seed.songs[7].level='Хочу'
  assert.deepEqual(back.data,{...seed,revision:45})
  const catalog=catalogData(catalogBook(back.data))
  assert.deepEqual(catalog.groups,seed.groups)
  assert.equal(catalog.rows[1].star,true)
  assert.equal(catalog.rows[7].level,'Хочу')
})
test('Drive · конфликт и неподтверждённая запись не теряют изменения',async()=>{
  const {store,seed}=setup()
  const pc=await exchange(store,null,seed)
  const phone=editStatus(pc,0,'Хочу')
  await exchange(store,editStatus(pc,1,'Умею'))
  await assert.rejects(exchange(store,phone,null,()=>false),/отменён/)
  assert.ok(pending(phone))
  const updated=await exchange(store,phone,null,()=>true)
  assert.equal(updated.data.songs[1].level,'Умею')
  store.write=async()=>{}
  await assert.rejects(exchange(store,editStatus(updated,0,'Хочу')),/не подтвердил/)
})
test('Drive · неверная библиотека не перезаписывается',async()=>{
  const {store,seed}=setup()
  await assert.rejects(exchange(store,null),/не найден/)
  await store.create({...seed,songs:seed.songs.slice(1)})
  await assert.rejects(exchange(store,null),/32 песнями/)
})
