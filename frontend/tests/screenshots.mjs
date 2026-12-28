import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 884 } })
  const base = process.env.BASE_URL || 'http://127.0.0.1:3000'
  async function capture(name) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.allSettled(
        [...document.images]
          .filter((img) => img.getBoundingClientRect().top < innerHeight)
          .map((img) => img.decode()),
      )
    })
    await page.screenshot({
      path: fileURLToPath(
        new URL('../../media/' + name + '.png', import.meta.url),
      ),
    })
  }
  await page.goto(base)
  await page.locator('article').first().waitFor()
  await capture('main_page')
  await page.locator('.mal').click()
  await page.getByRole('dialog').waitFor()
  await capture('mal_username')
  await page.keyboard.press('Escape')
  await page.locator('.search input').fill('Attack on Titan')
  await page.keyboard.press('Enter')
  await page.locator('h2').filter({ hasText: 'Attack on Titan' }).waitFor()
  await page.locator('a[href="/anime/16498"]').first().click()
  await page.locator('article').filter({ hasText: 'Levi' }).first().waitFor()
  await capture('characters')
  await page
    .locator('article')
    .filter({ hasText: 'Levi' })
    .first()
    .locator('a')
    .click()
  await page.getByRole('heading', { name: 'Hiroshi Kamiya' }).waitFor()
  await page.locator('article').first().waitFor()
  await capture('voice_actor_roles')
  console.log('Captured live app screens from', base)
} finally {
  await browser.close()
}
