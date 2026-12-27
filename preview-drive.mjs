// Local bootstrap only. Never put the source snapshot into docs.
import {createServer} from 'node:http'
import {library,projectRoot} from './storage.mjs'
import {checked,marker} from './src/cloud.js'
const seed=checked({library:marker,schemaVersion:1,...library(projectRoot).read(43)})
const origin='http://127.0.0.1:4191'
const server=createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:4193'||req.headers.origin!==origin||req.method!=='GET'||req.url!=='/v43'){
    res.writeHead(403);res.end();return
  }
  res.writeHead(200,{'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store','Content-Type':'application/json'})
  res.end(JSON.stringify(seed))
  server.close()
})
server.listen(4193,'127.0.0.1',()=>console.log('Ready for a single v43 import from '+origin))
setTimeout(()=>server.close(),900000).unref()
