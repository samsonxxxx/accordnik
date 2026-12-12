import {createInterface} from 'node:readline/promises'
import {publisher} from './publication.mjs'
import {library,root} from './storage.mjs'
try{
  const api=publisher(library(root))
  const preview=await api.preview()
  if(!preview.changes.length)console.log('Изменений в песнях нет.')
  else{
    console.log(preview.changes.join('\n'))
    console.log('Песни, статусы, избранное, теги и подборки станут общедоступными на GitHub.')
    const rl=createInterface({input:process.stdin,output:process.stdout})
    let answer
    try{answer=await rl.question('Для публикации введи YES и нажми Enter. Для отмены нажми Enter. ')}finally{rl.close()}
    if(answer.trim()!=='YES')console.log('Публикация отменена.')
    else{await api.publish(preview.token);console.log('Отправлено в GitHub. Дождись обновления сайта.')}
  }
}catch(e){console.error('Публикация не выполнена.',e.message);process.exitCode=1}
