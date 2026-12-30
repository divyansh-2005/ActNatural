import { chromium } from 'playwright-core'
import {createGameServer} from '../server.js'
import assert from 'node:assert/strict'
const server=createGameServer()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const errors=[]
async function player(){
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(16000)
 await page.addInitScript(()=>{
   // Count non-silent speech buffers played by the receiving audio graph.
   window.played=0
   const play=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.context.state==='running'&&this.buffer?.sampleRate===16000&&this.buffer.getChannelData(0).some(v=>Math.abs(v)>.001))window.played++
     return play.apply(this,args)
   }
 })
 await page.goto(url)
 page.act=a=>page.locator('[data-act="'+a+'"]:visible').last().tap()
 await page.act('friends')
 return page
}
try{
 const a=await player(),b=await player()
 await a.act('host');await a.act('confirm')
 const code=await a.locator('[data-act=copy] h2').innerText()
 await b.act('join');await b.fill('#code',code);await b.act('confirm')
 for(const p of [a,b]){
   await p.act('mic')
   await p.waitForFunction(()=>document.querySelector('[data-act=mic]')?.textContent.includes('Leave voice'))
 }
 for(const p of [a,b])await p.waitForFunction(()=>window.played>=2)
 console.log('Both clients received non-silent mic buffers in the lobby')
 await a.act('start')
 for(const p of [a,b]){
   await p.waitForSelector('#liveMic')
   await p.evaluate(()=>window.played=0)
 }
 for(const p of [a,b])await p.waitForFunction(()=>window.played>=2)
 console.log('Both clients received non-silent mic buffers during play')
 await b.locator('#liveMic').tap()
 await b.waitForSelector('#liveMic[aria-pressed=false]')
 await a.waitForTimeout(600)
 const count=await a.evaluate(()=>window.played)
 await a.waitForTimeout(1200)
 assert.equal(await a.evaluate(()=>window.played),count)
 console.log('Muting stopped delivery')
 await b.locator('#liveMic').tap()
 await b.waitForSelector('#liveMic')
 assert.match(await b.locator('#liveMic').innerText(),/Mic on/i)
 await a.waitForFunction(n=>window.played>n+1,count)
 assert.deepEqual(errors,[])
 console.log('Unmuting restored the indicator and audio')
 await b.act('askLeave')
 await b.act('leave')
 await a.waitForSelector('#departure')
 assert.match(await a.locator('#departure').innerText(),/Office Chair left the room/)
 console.log('Leaving displayed the player name')
}finally{
 console.log(errors)
 await browser.close();server.disconnectAll();server.close()
}
