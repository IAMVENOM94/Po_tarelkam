import { build } from './server.js'
const server = build('demo.sqlite')
console.log(await server.listen({host:'127.0.0.1',port:Number(process.env.PORT || 3000)}))
