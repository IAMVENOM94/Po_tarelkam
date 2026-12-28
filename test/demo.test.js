import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {JSDOM} from 'jsdom'
import {build} from '../backend/server.js'

const read = file => readFileSync('frontend/'+file,'utf8')
async function client(app, query=''){
 const {window}=new JSDOM(read('index.html'),{url:'http://localhost/'+query,runScripts:'outside-only'})
 window.HTMLElement.prototype.scrollIntoView=()=>{}
 window.scrollTo=()=>{}
 window.fetch=async (url,options={})=>{
   const r=await app.inject({url,method:options.method||'GET',headers:options.headers,payload:options.body})
   return {ok:r.statusCode===200,status:r.statusCode,json:()=>r.json()}
 }
 const code=read('sync.js').replace('export ','')+read('app.js').replace(/^import .*$/m,'').replace(/sync\(\)\nsetInterval\(sync,3000\)/,'')
 return window.eval('(async()=>{'+code+`
 return {run:(a,v)=>mutate(()=>act(a,v)),sync,group:selectedGroup,remaining,own,
  pages(){let n=0;for(role in pages)for(tab in pages[role]){render();assertPage();n++}return n}}
 function assertPage(){if(!app.innerHTML)throw Error('Empty page')}
 })()`)
}
test('All demo sections render',async t=>{
 const app=build()
 t.after(()=>app.close())
 const c=await client(app)
 assert.equal(c.pages(),22)
 for(const url of ['/','/app.js','/sync.js','/layout.css','/brand.css','/dish-0.jpg'])
   assert.equal((await app.inject(url)).statusCode,200)
})
test('Group, concurrent writes, cancellation and database restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'plates-'))
 const file=join(dir,'test.sqlite')
 let app=build(file)
 t.after(async()=>{await app.close();rmSync(dir,{recursive:true})})
 const first=await client(app)
 const stale=await client(app)
 await first.run('start-group')
 await stale.run('plus',12)
 assert.equal((await app.inject('/api/demo')).json().revision,1)
 const second=await client(app,'?company=mayak&vendor=home&day=1&group=1001&employee='+encodeURIComponent('Антон Егоров'))
 assert.equal(second.group().id,1001)
 await first.run('plus',12)
 await first.run('order')
 assert.equal(first.remaining(),323)
 await second.sync()
 assert.equal(second.remaining(),400)
 await second.run('plus',12)
 await second.run('order')
 assert.equal(second.own().groupId,1001)
 await first.sync()
 await first.run('cancel')
 assert.equal(first.remaining(),400)
 await app.close()
 app=build(file)
 const restored=await client(app,'?employee='+encodeURIComponent('Антон Егоров'))
 assert.equal(restored.own().price,77)
})
test('Reject cross-origin requests and malformed snapshots',async t=>{
 const app=build()
 t.after(()=>app.close())
 assert.equal((await app.inject({url:'/api/demo',headers:{origin:'https://example.org'}})).statusCode,403)
 assert.equal((await app.inject({url:'/api/demo',method:'PUT',payload:{revision:0,state:{}}})).statusCode,400)
})
