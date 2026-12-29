import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const js=await build({entryPoints:['public/main.js'],bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'})
const css=read('public/style.css').replace(/url\(\.\/(\w+\.woff2)\)/g,(_,font)=>'url(data:font/woff2;base64,'+readFileSync('public/'+font).toString('base64')+')')
const licenses=['node_modules/three/LICENSE','public/lilita-LICENSE.txt','public/nunito-LICENSE.txt'].map(read).join('\n').replaceAll('--','- -')
const html=read('public/index.html')
  .replace(/<script type="importmap">.*?<\/script>/,'')
  .replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>')
  .replace(/<script type="module".*?<\/script>/,()=>'<script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
mkdirSync('dist',{recursive:true})
const output=html+'\n<!--\n'+licenses+'\n-->'
writeFileSync('dist/Act Natural.html',output)
writeFileSync('dist/index.html',output)
console.log('Offline solo game ready in dist/Act Natural.html')
