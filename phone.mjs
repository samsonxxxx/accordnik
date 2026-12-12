import {execFile} from 'node:child_process'
import {createServer} from 'node:http'
import {randomInt,randomBytes} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'

const ip=process.argv.slice(2).find(arg=>!arg.startsWith('--'))||Object.values(networkInterfaces()).flat().find(a=>a.family==='IPv4'&&a.address.startsWith('192.168.'))?.address
if(!ip||!/^192\.168\.\d+\.\d+$/.test(ip))throw Error('Не найден адрес домашней сети 192.168.x.x')
const port=4182, pc='127.0.0.1', url='http://'+ip+':'+port
const code=String(randomInt(10000000,100000000))
const session=randomBytes(24).toString('hex')
const expiry=Date.now()+7200000
let tries=0
setInterval(()=>tries=0,60000)
setTimeout(()=>process.exit(0),7200000)
const page=content=>'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Аккордник</title><style>body{background:#f6f1e7;color:#322920;font:18px system-ui;padding:5vw;max-width:500px;margin:auto}input,button,strong{display:block;font:24px system-ui;padding:12px;border-radius:10px;border:0;margin:16px 0;width:100%;box-sizing:border-box}button{background:#963e26;color:white}strong{background:white;text-align:center;letter-spacing:4px;font-size:36px}</style><h1>♫ Аккордник</h1>'+content+'</html>'
function serve(address){
 const local=address===pc
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Type','text/html; charset=utf-8')
  const send=(status,data='')=>{res.statusCode=status;res.end(data)}
  if(req.headers.host!==address+':'+port)return send(403)
  if(local){
    if(req.method==='POST'&&req.url==='/stop'&&req.headers.origin==='http://'+pc+':'+port){
      send(200,page('Просмотр завершён'));setTimeout(()=>process.exit(0),300);return
    }
    if(req.method!=='GET'||req.url!=='/')return send(404)
    return send(200,page('<p>На телефоне в домашней сети откройте</p><p>'+url+'</p>Код входа<strong>'+code+'</strong>До '+new Date(expiry).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК. Только для доверенной сети Wi-Fi. <form method="post" action="/stop"><button>Завершить просмотр</button></form>'))
  }
  const login=msg=>page('<p>'+msg+'</p><form method="post" action="/login"><input name="pin" inputmode="numeric" autocomplete="off" pattern="[0-9]{8}" placeholder="Код с компьютера" required><button>Открыть песни</button></form>')
  if(req.method==='POST'&&req.url==='/login'){
    if(req.headers.origin!==url||++tries>10)return send(429,page('Повторите через минуту'))
    let body=''
    for await(const chunk of req){body+=chunk;if(body.length>100)return send(413)}
    if(new URLSearchParams(body).get('pin')!==code)return send(403,login('Проверьте код'))
    res.setHeader('Set-Cookie','accordnik='+session+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=7200')
    res.setHeader('Location','/play');return send(303)
  }
  if(req.method!=='GET')return send(405)
  if(!req.headers.cookie?.split('; ').includes('accordnik='+session))return req.url==='/'?send(200,login('Введите код с компьютера')):send(401,page('<a href="/">Войти</a>'))
  const path=req.url.split('?')[0]
  if(path==='/'){res.setHeader('Location','/play');return send(302)}
  try{
    if(path==='/api/library'){
      const r=await fetch('http://127.0.0.1:4180/api/library',{signal:AbortSignal.timeout(4000)})
      const {songs}=await r.json()
      res.setHeader('Content-Type','application/json; charset=utf-8')
      return send(200,JSON.stringify({songs:songs.map(({id,title,artist,key,text})=>({id,title,artist,key,text}))}))
    }
    if(path==='/play')return send(200,readFileSync(new URL('./dist/index.html',import.meta.url)))
    if(/^\/assets\/[\w.-]+\.(css|js)$/.test(path)){
      res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':'text/css')
      return send(200,readFileSync(new URL('./dist'+path,import.meta.url)))
    }
    send(404)
  }catch{send(503,page('Проверьте запуск Аккордника на компьютере'))}
 })
 server.listen(port,address,()=>{
   console.log('http://'+address+':'+port)
   if(local&&process.argv.includes('--open'))execFile('explorer.exe',['http://'+pc+':'+port+'/'])
 })
}
serve(pc)
serve(ip)
