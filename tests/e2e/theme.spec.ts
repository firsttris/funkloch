import { expect, test } from '@playwright/test'
import packageJson from '../../package.json' with { type: 'json' }

test.describe('header', () => {
  test('shows the version of Funkloch', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('banner')).toContainText(`v${packageJson.version}`)
  })

  test('on a phone the pages are a tab bar at the bottom', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Hauptnavigation' })
    const box = await nav.boundingBox()
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(844, 0)
    expect((await page.getByRole('banner').boundingBox())?.height).toBeLessThan(70)
    await nav.getByRole('link', { name: 'Heatmap' }).click()
    await expect(page).toHaveURL(/heatmap/)
    // The end of the page can be scrolled clear of the bar
    await expect(page.getByRole('heading', { level: 1, name: 'Heatmap' })).toBeVisible()
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      const main = await page.getByRole('main').boundingBox()
      expect((main?.y ?? 0) + (main?.height ?? 0)).toBeLessThanOrEqual((box?.y ?? 0) + 1)
    }).toPass()
  })

  test('the theme follows the system until it is chosen, and stays chosen', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    const html = page.locator('html')
    await expect(html).toHaveAttribute('data-theme', 'light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(html).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: 'Darstellung: wie das System' }).click()
    await expect(html).toHaveAttribute('data-theme', 'light')
    await page.getByRole('button', { name: 'Darstellung: hell' }).click()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await page.reload()
    await expect(html).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('button', { name: 'Darstellung: dunkel' })).toBeVisible()
    await page.getByRole('button', { name: 'Darstellung: dunkel' }).click()
    await expect(html).toHaveAttribute('data-theme', 'light')
  })
})
