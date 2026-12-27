import test from 'node:test'
import assert from 'node:assert/strict'
import {drive,book,save,validate,synchronize} from '../p1/sync.js'

test('P1 · перенос JSON допускает другой порядок полей, но только тестовую песню',()=>{
  const original=book(5,'Учу')
  const {test,songs,revision}=original
  assert.deepEqual(validate({songs,revision,test}),original)
  for(const data of [null,{}, {...original,revision:0},{...original,groups:[]},
    {...original,songs:[{...songs[0],level:'Другое'}]}, {...original,songs:[]}]){
    assert.throws(()=>validate(data))
  }
})

function fakeDrive(){
  const state={files:[],writes:0}
  state.request=async (url,{method,headers,body})=>{
    assert.equal(headers.Authorization,'Bearer dummy')
    const path=new URL(url)
    assert.equal(path.hostname,'www.googleapis.com')
    if(method==='POST'){
      const parts=body.split('--accordnik_p1').slice(1,3).map(p=>JSON.parse(p.split('\r\n\r\n')[1]))
      state.files.push({...parts[0],id:'one',ownedByMe:true,shared:false})
      state.data=parts[1]
      return Response.json({id:'one'})
    }
    if(method==='PATCH'){
      assert.equal(path.pathname,'/upload/drive/v3/files/one')
      ++state.writes
      if(!state.ignore) state.data=JSON.parse(body)
      return Response.json({id:'one'})
    }
    if(path.searchParams.has('q')){
      assert.match(path.searchParams.get('q'),/appProperties/)
      return Response.json({files:state.files})
    }
    assert.equal(path.searchParams.get('alt'),'media')
    return Response.json(state.data)
  }
  return state
}
test('P1 · один файл Drive, обмен в обе стороны и конфликт версий',async()=>{
  const s=fakeDrive(),pc=drive('dummy',s.request),phone=drive('dummy',s.request)
  await pc.create()
  await phone.create()
  assert.equal(s.files.length,1)
  const stale=await pc.read()
  await save(phone,await phone.read(),'Учу')
  assert.deepEqual((await pc.read()).data,book(2,'Учу'))
  await assert.rejects(save(pc,stale,'Умею'),/изменились/)
  await save(pc,await pc.read(),'Умею')
  assert.deepEqual((await phone.read()).data,book(3,'Умею'))
  assert.equal(s.writes,2)
})
test('P1 · отказ при общем доступе, чужом формате и дублях',async()=>{
  const s=fakeDrive(),pc=drive('dummy',s.request)
  await pc.create()
  const base=await pc.read()
  s.files[0].shared=true
  await assert.rejects(save(pc,base,'Учу'),/личный/)
  s.files[0].shared=false
  s.data.songs.push({id:2})
  await assert.rejects(save(pc,base,'Учу'),/Структура/)
  s.files.push(s.files[0])
  await assert.rejects(save(pc,base,'Учу'),/дубли/)
  assert.equal(s.writes,0)
})
test('P1 · запись проверяется чтением, ошибки входа и сети видны',async()=>{
  const s=fakeDrive(),pc=drive('dummy',s.request)
  await pc.create()
  s.ignore=true
  await assert.rejects(save(pc,await pc.read(),'Учу'),/не подтверждена/)
  await assert.rejects(drive('dummy',async()=>new Response(null,{status:401})).read(),/Войдите/)
  await assert.rejects(drive('dummy',async()=>{throw TypeError('offline')}).read(),/offline/)
})

test('P1 · привязка к одному файлу, загрузка, отправка и смена аккаунта',async()=>{
  const state=fakeDrive(),cloud=drive('dummy',state.request)
  let base={id:'local',data:book(2,'Учу')}
  const local={read:()=>base,acknowledge:(_,sync)=>{base={...base,data:sync.data,sync}}}
  const exchange=()=>synchronize(local,base,cloud,action=>action==='create')
  await exchange()
  assert.equal(state.data.songs[0].level,'Учу')
  await save(cloud,await cloud.read(),'Умею')
  await exchange()
  assert.equal(base.data.songs[0].level,'Умею')
  base.data=book(4,'Хочу')
  await exchange()
  assert.equal(state.data.songs[0].level,'Хочу')
  base.data=book(5,'Учу')
  await save(cloud,await cloud.read(),'Умею')
  assert.equal(await exchange(),null)
  assert.equal(base.data.songs[0].level,'Учу')
  assert.equal(state.data.songs[0].level,'Умею')
  state.files=[]
  await assert.rejects(exchange(),/аккаунт/)
  assert.equal(state.files.length,0)
})
