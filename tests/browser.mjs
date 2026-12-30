import { chromium } from 'playwright-core'
import {createGameServer} from '../server.js'
import {mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const server=createGameServer()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
const errors=[]
mkdirSync('checks',{recursive:true})
async function start(n,target=url){
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  p.setDefaultTimeout(15000)
  await p.goto(target)
  await p.waitForSelector('.home')
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForTimeout(600)
  return p
}
const shot=(p,name)=>p.screenshot({path:'checks/'+name+'.jpg',quality:90,timeout:30000})
const act=(p,a)=>p.locator('[data-act="'+a+'"]:visible').last().click({timeout:20000})
try{
  const p=await start('p',process.argv[2]||url)
  await shot(p,'home')
  await act(p,'solo')
  await shot(p,'picker')
  await act(p,'level-easy');await act(p,'confirm')
  await p.waitForSelector('#ability')
  await p.waitForTimeout(600);await shot(p,'playing')
  await p.keyboard.down('w');await p.waitForTimeout(700);await p.keyboard.up('w')
  await p.keyboard.down('Space');await p.waitForFunction(()=>document.querySelector('#phrase')?.textContent==='Disguised')
  await p.keyboard.up('Space');await p.keyboard.press('e')
  await p.waitForFunction(()=>document.querySelector('#ability').textContent!=='Turbo Wheels')
  await p.keyboard.press('Escape');await p.waitForSelector('#overlay .panel')
  await act(p,'how');await shot(p,'help');await act(p,'dismiss')
  await act(p,'leave')
  console.log('Solo controls and pause passed')
  if(!process.argv[2] || process.argv[2].startsWith('https://')){
    const q=await start('q',process.argv[2]||url)
    await act(p,'friends');await act(p,'host');await act(p,'confirm')
    const code=await p.locator('[data-act=copy] h2').innerText()
    await act(q,'friends');await act(q,'join');await q.fill('#code',code);await act(q,'confirm')
    await p.waitForSelector('[data-act=start]:enabled')
    await shot(p,'room')
    await act(p,'start')
    for(const page of [p,q])await page.waitForSelector('#ability')
    await q.keyboard.down('d');await q.waitForTimeout(550);await q.keyboard.up('d')
    await shot(q,'coop')
    console.log('Room and two clients passed')
  }
  assert.deepEqual(errors,[])
} finally {
  console.log(errors)
  await browser.close();server.disconnectAll();server.close()
}
