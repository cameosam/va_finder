import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } })
  p.setDefaultTimeout(6000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 220))
  })
  const url = process.env.BASE_URL || 'http://127.0.0.1:5184'
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const count = async (n) => {
    await p.waitForFunction(
      (n) => document.querySelectorAll('article').length === n,
      n,
    )
  }
  await p.goto(url)
  await count(24)
  await click('Load more')
  await count(26)
  assert.equal(await p.locator('.load').count(), 0)
  await click('My completed anime')
  await p.locator('.modal').waitFor()
  await p.getByRole('button', { name: 'Close' }).click()
  await p.getByRole('dialog').waitFor({ state: 'hidden' })
  for (const term of ['Shingeki no Kyojin', '進撃の巨人', 'Attack on Titan']) {
    const search = p.locator('.search input')
    await search.click()
    await search.fill('')
    await search.fill(term)
    assert.equal(await search.inputValue(), term)
    await p.keyboard.press('Enter')
    await p.locator('h2').filter({ hasText: term }).waitFor()
    await count(2)
  }
  await click('Attack on Titan Season 2')
  await p.getByRole('heading', { name: 'Attack on Titan Season 2' }).waitFor()
  await click('Back')
  await click('Attack on Titan')
  await click('Eren Yeager')
  await click('2 appearances')
  await p.waitForTimeout(950)
  await p.screenshot({ path: '/tmp/va-actor.png' })
  await click('Include anime')
  await count(5)
  await p.locator('input').first().fill('Haikyu')
  await count(1)
  assert.equal(await p.locator('.load').count(), 0)
  await p.goBack()
  await click('Levi Ackerman')
  await p.locator('h1').filter({ hasText: 'Hiroshi Kamiya' }).waitFor()
  await click('VA Finder')
  await count(24)
  await click('Characters')
  await click('Eren Yeager')
  await click('Yuki Kaji')
  await p.locator('h1').filter({ hasText: 'Yuki Kaji' }).waitFor()
  await click('VA Finder')
  await click('Voice actors')
  await count(3)
  await click('MyAnimeList')
  await p.locator('.modal input').fill('example')
  await click('Connect')
  await p.getByText(/Set MAL_CLIENT_ID/).waitFor()
  await p.getByRole('button', { name: 'Close' }).click()
  await p.getByRole('dialog').waitFor({ state: 'hidden' })
  await p.getByLabel('Light mode').click()
  await p.setViewportSize({ width: 375, height: 800 })
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
  console.log(errors)
  assert.equal(errors.length, 0)
  console.log('Browser flow passed')
} finally {
  await b.close()
}
