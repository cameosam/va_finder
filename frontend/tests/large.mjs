import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1250, height: 800 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(5000)
  const url = process.env.BASE_URL || 'http://127.0.0.1:5184'
  await p.goto(url)
  await p.evaluate(() => {
    const items = Array.from({ length: 600 }, (_, i) => ({
      name: 'Show ' + i,
      id: 1000 + i,
      image: '',
      aliases: ['日本語' + i],
      pop: 600 - i,
    }))
    localStorage.setItem(
      'va:library',
      JSON.stringify({ username: 'mock', items, updated: Date.now() }),
    )
    localStorage.setItem('va:only', 'true')
  })
  await p.reload()
  await p.getByText('Showing 24 of 600').waitFor()
  for (let n = 48; n <= 144; n += 24) {
    await p.getByText('Load more').click()
    await p.getByText('Showing ' + n + ' of 600').waitFor()
  }
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await p.getByText('Show 143', { exact: true }).waitFor()
  assert((await p.locator('article').count()) < 100)
  await p.getByText('Show 143', { exact: true }).click()
  await p.getByText('Back', { exact: true }).click()
  await p.getByText('Showing 144 of 600').waitFor()
  await p.waitForTimeout(500)
  console.log('restored scroll', await p.evaluate(() => scrollY))
  assert(await p.evaluate(() => scrollY > 2000))
  await p.locator('.search input').fill('日本語599')
  await p.getByText('Show 599', { exact: true }).waitFor()
  assert.equal(await p.locator('.load').count(), 0)
  await p.getByText('All anime', { exact: true }).click()
  await p.locator('.scope-note').waitFor({ state: 'hidden' })
  await p.getByText('My completed anime', { exact: true }).click()
  await p.getByText('Show 599', { exact: true }).waitFor()
  await p.getByText('mock', { exact: true }).click()
  await p.getByText('Disconnect').click()
  await p.keyboard.press('Escape')
  await p.getByText('MyAnimeList', { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    '600 entries, virtualization, restoration, filtering and disconnect passed',
  )
} finally {
  await b.close()
}
