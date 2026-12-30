import { chromium } from 'playwright-core'
import { createGameServer } from '../server.js'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const server=createGameServer()
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
mkdirSync('checks',{recursive:true})
try {
  const page=await browser.newPage({viewport:{width:665,height:611}})
  await page.goto(url)
  await page.waitForSelector('.home')
  await page.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[665,611],[768,720],[1024,768],[1280,720],[611,611],[390,844],[612,611],[665,611]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    const shot=await page.screenshot({path:'checks/menu-'+width+'x'+height+'.png'})
    // Check that the orange chair is visible to the right of the navigation,
    // or in the center band when the controls stack in portrait.
    const fraction=await page.evaluate(async data=>{
      const img=new Image()
      img.src='data:image/png;base64,'+data
      await img.decode()
      const c=document.createElement('canvas')
      c.width=img.width;c.height=img.height
      const ctx=c.getContext('2d')
      ctx.drawImage(img,0,0)
      const portrait=c.width<=c.height
      const p=ctx.getImageData(c.width*(portrait?.3:.5),c.height*(portrait?.34:.24),c.width*.4,c.height*(portrait?.23:.55)).data
      let warm=0
      for(let i=0;i<p.length;i+=4)if(p[i]>135&&p[i]>1.65*p[i+1]&&p[i]>2*p[i+2])warm++
      return warm*4/p.length
    },shot.toString('base64'))
    console.log(width,height,'chair pixels',fraction.toFixed(3))
    assert.ok(fraction>.035,'Showroom characters missing at '+width+'×'+height)
  }
}finally{await browser.close();server.close()}
