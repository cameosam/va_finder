import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 640 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(5500)
  const url = process.env.BASE_URL || 'http://127.0.0.1:5184'
  const tap = (t) => page.getByText(t, { exact: true }).first().tap()
  const sizes = [
    [320, 640, 2],
    [360, 740, 2],
    [390, 844, 2],
    [430, 932, 2],
    [568, 320, 3],
    [768, 1024, 4],
    [844, 390, 4],
  ]
  async function checkLayout() {
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      columns: getComputedStyle(
        document.querySelector('.gridbox'),
      ).gridTemplateColumns.split(' ').length,
      offscreen: [
        ...document.querySelectorAll(
          'header button,.tabs button,.scope button,.sort,.profile,.search,.modal,article',
        ),
      ]
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return box.left < -1 || box.right > innerWidth + 1
        })
        .map((el) => el.className),
      small: [
        ...document.querySelectorAll(
          'header button,.tabs button,.scope button,.go,.sort,.modal button,.back',
        ),
      ]
        .filter((el) => el.offsetHeight < 44)
        .map((el) => el.className),
    }))
    assert.equal(layout.overflow, 0)
    assert.deepEqual(layout.offscreen, [])
    assert.deepEqual(layout.small, [])
    return layout.columns
  }
  await page.goto(url)
  await page.locator('.load').waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height, cols] of sizes) {
    await page.setViewportSize({ width, height })
    assert.equal(await checkLayout(), cols)
    await tap('MyAnimeList')
    await page.getByRole('dialog').waitFor()
    await checkLayout()
    await page.getByLabel('Close').tap()
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  await page.setViewportSize({ width: 360, height: 740 })
  await tap('Load more')
  await page.getByText('Showing 26 of 26').waitFor()
  assert(
    await page.evaluate(
      () =>
        scrollY > 300 &&
        document.querySelector('header').getBoundingClientRect().top === 0,
    ),
  )
  await page.getByLabel('Light mode').tap()
  await page.locator('html.light').waitFor()
  await page.evaluate(() => scrollTo(0, 0))
  await page.locator('.search input').fill('進撃の巨人')
  await page.getByLabel('Submit search').tap()
  await page.getByText('Showing 2 of 2').waitFor()
  await tap('Attack on Titan')
  await page.getByText('Eren Yeager', { exact: true }).first().waitFor()
  await checkLayout()
  await tap('Eren Yeager')
  await page.getByRole('heading', { name: 'Yuki Kaji' }).waitFor()
  await tap('2 appearances')
  await checkLayout()
  await page.setViewportSize({ width: 320, height: 640 })
  await page.evaluate(() => {
    localStorage.setItem(
      'va:library',
      JSON.stringify({
        username: 'long_user_name_1234567890',
        items: [],
        updated: Date.now(),
      }),
    )
    localStorage.setItem('va:recent', JSON.stringify(['a'.repeat(140)]))
  })
  await page.goto(url)
  await page.locator('.load').waitFor()
  await page.locator('.search input').tap()
  await page.locator('.recents').waitFor()
  await checkLayout()
  await page.locator('.mal').tap()
  await page.getByRole('dialog').waitFor()
  await checkLayout()
  await tap('Disconnect')
  await page.getByPlaceholder('MyAnimeList username').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Touch navigation, layout, account and sticky bar passed at seven viewport sizes',
  )
} finally {
  await browser.close()
}
