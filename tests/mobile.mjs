// Real touch input delivered through Chrome DevTools. This checks Chrome at
// phone sizes, including rotation and simultaneous fingers, not iOS WebKit.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium, devices } from 'playwright-core'
import { createGameServer } from '../server.js'

const server = createGameServer()
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = process.argv[2] || 'http://127.0.0.1:' + server.address().port + '/'
const failures = []
let browser

// Track the white player marker drawn on the minimap, independent of game
// internals. Movement changes its centroid, swiping changes the arrow's shape.
function marker() {
  const c = document.querySelector('#radar')
  const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let sum = 0, count = 0
  const shape = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245 && data[i + 3] > 200) {
      sum += (i / 4) % c.width
      count++
      shape.push(i)
    }
  }
  return { x: sum / count, shape }
}

function checkHud() {
  const controls = ['.mission', '.timer', '#radar', '#stick', '#freeze', '#power', '#pause', '#recenter', '#status']
  const rects = controls.map(s => document.querySelector(s).getBoundingClientRect())
  for (const [i, a] of rects.entries()) {
    if (!a.width || !a.height || a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1)
      throw Error(controls[i] + ' missing or clipped')
    for (let j = 0; j < i; j++) {
      const b = rects[j]
      const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      if (Math.min(dx, dy) > 3)
        throw Error(controls[i] + ' overlaps ' + controls[j] + ' by ' + dx + 'x' + dy)
    }
  }
}

async function testPhone(name, w, h) {
  const ctx = await browser.newContext({
    userAgent: devices[name].userAgent, viewport: { width: w, height: h },
    isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  })
  try {
    const page = await ctx.newPage()
    const cdp = await ctx.newCDPSession(page)
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const tap = action => page.locator('[data-act="' + action + '"]:visible').last().tap()
    const center = async (selector, id) => page.locator(selector).evaluate((el, id) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      const point = { id, x: x + width / 2, y: y + height / 2 }
      if (width < 1 || height < 1 || x < -1 || y < -1 || x + width > innerWidth + 1 ||
        y + height > innerHeight + 1 || !el.contains(document.elementFromPoint(point.x, point.y))) {
        throw Error(el.id + ' clipped or covered at ' + JSON.stringify({ x, y, width, height }))
      }
      return point
    }, id)
    page.on('pageerror', error => failures.push(name + ' • ' + error.message))
    page.setDefaultTimeout(15000)
    await page.addInitScript(() => {
      localStorage.setItem('act-natural-v1', JSON.stringify({ quality: 'low', audio: false }))
    })
    await page.goto(url)
    await page.waitForSelector('.home')
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [[w, h], [h, w]]) {
      const label = name + ' ' + width + '×' + height
      console.log('Checking', label)
      await page.setViewportSize({ width, height })
      await page.waitForFunction(w => innerWidth === w, width)
      await center('[data-act=solo]', 0)
      await center('[data-act=friends]', 0)
      await tap('how')
      await tap('dismiss')
      await tap('friends')
      if (!url.startsWith('file:')) {
        await tap('join')
        await page.locator('#name').tap()
        await page.locator('#name').fill('Phone')
        await tap('back')
      }
      await tap('back')
      await tap('solo')
      await tap('type-chair')
      // Locator.tap auto-scrolls. First verify a real touch drag can reveal
      // the off-screen confirmation button on short landscape displays.
      if (await page.locator('[data-act=confirm]').evaluate(el => el.getBoundingClientRect().bottom > innerHeight)) {
        const drag = { id: 1, x: width / 2, y: height * .82 }
        const top = await page.locator('[data-act=confirm]').evaluate(el => el.getBoundingClientRect().top)
        await touch('touchStart', drag)
        for (let k = 1; k <= 5; k++) await touch('touchMove', { ...drag, y: drag.y - k * height * .105 })
        await touch('touchEnd')
        await page.waitForFunction(top => document.querySelector('[data-act=confirm]').getBoundingClientRect().top < top - 10, top)
      }
      await tap('level-easy')
      await tap('confirm')
      if(height>width){
        if(await page.evaluate(()=>innerHeight>innerWidth)){
          await page.waitForSelector('#rotate:visible')
          await page.setViewportSize({width:height,height:width})
        }
        await page.waitForSelector('#rotate',{state:'hidden'})
      }
      await page.waitForSelector('#stick')
      await page.waitForSelector('#ability')
      if (width > height) {
        // Mid-round rotation must block gameplay and pause the solo clock.
        await page.setViewportSize({ width: height, height: width })
        await page.waitForSelector('#rotate:visible')
        await center('#rotate [data-act=rotate]', 7)
        const remaining = await page.locator('#time').textContent()
        await page.waitForTimeout(1150)
        assert.equal(await page.locator('#time').textContent(), remaining, label + ' ran in portrait')
        await page.setViewportSize({ width, height })
        await page.waitForSelector('#rotate', { state: 'hidden' })
      }
      const stick = await center('#stick', 1)
      const freeze = await center('#freeze', 2)
      const power = await center('#power', 3)
      const camera = await center('#world', 4)
      await center('#pause', 5)
      const start = await page.evaluate(marker)
      assert.ok(Number.isFinite(start.x), 'Missing white player marker')
      const right = { ...stick, x: stick.x + 36 }
      await touch('touchStart', stick)
      await touch('touchMove', { ...stick, x: stick.x + 4 })
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
      assert.deepEqual((await page.evaluate(marker)).shape, start.shape, label + ' drifted in the dead zone')
      await touch('touchMove', right)
      const deadline = Date.now() + 5000
      while ((await page.evaluate(marker)).x < start.x + 4) {
        assert.ok(Date.now() < deadline, label + ' joystick did not move the character')
        await page.waitForTimeout(40)
      }
      await touch('touchStart', right, freeze)
      await page.waitForSelector('#freeze.active')
      await page.evaluate(checkHud)
      const stopped = await page.evaluate(marker)
      await touch('touchStart', right, freeze, power)
      await page.waitForFunction(() => document.querySelector('#ability').textContent !== 'Turbo Wheels')
      assert.deepEqual((await page.evaluate(marker)).shape, stopped.shape, 'Character slipped while frozen')
      await touch('touchStart', right, freeze, power, camera)
      await touch('touchMove', right, freeze, power, { ...camera, x: camera.x + 105 })
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
      assert.notDeepEqual((await page.evaluate(marker)).shape, stopped.shape, 'Swipe did not turn camera')
      const degrees = await page.locator('#recenter svg').evaluate(el =>
        Math.abs(parseFloat(el.style.transform.slice(7))) * 180 / Math.PI)
      assert.ok(degrees > 18 && degrees < 30, label + ' expected a gentle turn from 105 px, got ' + degrees)
      assert.ok(await page.locator('#freeze.active').count(), 'Lost freeze during simultaneous swipe')
      await touch('touchEnd')
      await page.waitForSelector('#freeze.active', { state: 'detached' })
      await center('#recenter', 6)
      await page.locator('#recenter').tap()
      await page.waitForFunction(() => document.querySelector('#recenter svg').style.transform === 'rotate(0rad)', null, {timeout:4000})
      assert.ok(JSON.stringify((await page.evaluate(marker)).shape)===JSON.stringify(stopped.shape), label+' recenter failed')
      await tap('pause')
      await tap('leave')
      await page.waitForSelector('.home')
      console.log('Passed', label)
    }
  } finally {
    await ctx.close()
  }
}

try {
  browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'],
  })
  for (const result of await Promise.allSettled([testPhone('Pixel 5', 360, 740), testPhone('iPhone 13', 390, 844),
    testPhone('iPhone SE', 320, 568)])) {
    if (result.status === 'rejected') failures.push(result.reason.stack)
  }
  assert.equal(failures.length, 0, failures.join('\n'))
} finally {
  await browser?.close()
  server.disconnectAll()
  server.close()
}
