import Fastify from 'fastify'
import serve from '@fastify/static'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

export function build(file = ':memory:') {
  const app = Fastify({bodyLimit: 2_000_000})
  const db = new DatabaseSync(file)
  db.exec(`CREATE TABLE IF NOT EXISTS demo (
    id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, snapshot TEXT
  );
  INSERT OR IGNORE INTO demo VALUES (1,0,NULL);`)
  const read = db.prepare('SELECT revision,snapshot FROM demo WHERE id=1')
  const write = db.prepare('UPDATE demo SET revision=revision+1,snapshot=? WHERE id=1 AND revision=?')
  app.addHook('onClose', async () => db.close())
  app.addHook('onRequest', async (req, res) => {
    if (!['localhost','127.0.0.1'].includes(req.hostname) ||
        (req.headers.origin && req.headers.origin !== 'http://' + req.host))
      return res.code(403).send()
    res.header('Cache-Control','no-store')
  })
  app.get('/api/demo', async req => {
    const {revision,snapshot} = read.get()
    return req.query.since === String(revision) ? {revision} : {revision,state:JSON.parse(snapshot)}
  })
  app.put('/api/demo', {schema:{body:{
    type:'object', required:['revision','state'], properties:{
      revision:{type:'integer',minimum:0},
      state:{type:'object', required:['orders','stores','companies','groups','locations','employeeCarts','cards','companyBatches','claims'],
        properties:{orders:{type:'array'}, claims:{type:'array'}, stores:{type:'object',required:['home','green','smena']},companies:{type:'object',required:['mayak','vector']}}}
    }
  }}}, async (req,res) => {
    const {revision,state} = req.body
    if (!write.run(JSON.stringify(state),revision).changes)
      return res.code(409).send({error:'revision_conflict'})
    return {revision: revision+1}
  })
  app.register(serve,{root:fileURLToPath(new URL('../frontend/',import.meta.url))})
  return app
}
