import {execFile} from 'node:child_process'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {library,root,limit} from './storage.mjs'
import {publisher,bookHash,siteStatus} from './publication.mjs'

const port=Number(process.env.PORT||4180)
const host='127.0.0.1:'+port
const db=library(root)
const publication=publisher(db)
const types={js:'text/javascript',css:'text/css',html:'text/html'}
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  const end=(code,text)=>{res.statusCode=code;res.end(text)}
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host)return end(403)
  const path=req.url.split('?')[0]
  try{
    if(path==='/api/publication'){
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return end(403)
      let body=''
      for await(const chunk of req){body+=chunk;if(body.length>512)return end(400)}
      const {action,token}=JSON.parse(body)
      res.setHeader('Content-Type','application/json; charset=utf-8')
      try{
        if(action==='preview'){
          const {book,...info}=await publication.preview()
          return end(200,JSON.stringify({...info,hash:bookHash(book)}))
        }
        if(action==='status'&&/^[a-f0-9]{64}$/.test(token))
          return end(200,JSON.stringify({state:await siteStatus(token)}))
        if(action==='publish'&&/^[a-f0-9]{64}$/.test(token)&&!process.env.ACCORDNIK_DATA)
          return end(200,JSON.stringify(await publication.publish(token)))
        return end(400)
      }catch(e){
        return end(409,JSON.stringify({error:e.cmd||e.code?'Не удалось выполнить операцию Git. Проверьте подключение и доступ к GitHub. Повторите просмотр.':e.message}))
      }
    }
    if(path==='/api/library'){
      res.setHeader('Content-Type','application/json; charset=utf-8')
      let data
      if(req.method==='GET')data=db.read()
      else if(req.method==='POST'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'){
        let body=''
        req.setEncoding('utf8')
        for await(const part of req){body+=part;if(body.length>8_000_000)return end(413,'Превышен размер библиотеки')}
        data=db.save(JSON.parse(body))
      }else return end(403)
      return end(200,JSON.stringify({...data,root,history:db.history().slice(0,limit)}))
    }
    const file=path==='/review.js'?'src/review.js':path==='/'?'library.html':path==='/play'?'dist/index.html':
      /^\/assets\/[\w.-]+\.(js|css)$/.test(path)?'dist'+path:null
    if(!file||req.method!=='GET')return end(404)
    res.setHeader('Content-Type',types[file.split('.').pop()]+'; charset=utf-8')
    end(200,readFileSync(new URL(file,import.meta.url)))
  }catch(e){end(400,e.code?'Ошибка доступа к файлам библиотеки':e.message)}
})
const open=()=>execFile('explorer.exe',['http://'+host+'/'])
server.on('error',async error=>{
  if(error.code==='EADDRINUSE'&&process.argv.includes('--open')){
    try{
      const response=await fetch('http://'+host+'/api/library',{signal:AbortSignal.timeout(1500)})
      if((await response.json()).root===root){open();return}
    }catch{}
  }
  console.error(error.message)
  process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{
  console.log('Accordnik | node.exe | PID',process.pid,'\nhttp://'+host,root)
  if(process.argv.includes('--open'))open()
})
