import { expect, test } from '@playwright/test'
import { DEVICES, THREAD_DEVICES, WIFI_DEVICES } from './demo'

test.describe('device list', () => {
  test('shows every demo device, worst first', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Geräte' })).toBeVisible()
    const rows = page.getByTestId('device-row')
    await expect(rows).toHaveCount(DEVICES)
    await expect(rows.first()).toContainText('Türsensor Garage')
    await expect(rows.first()).toContainText('Offline')
    await expect(rows.nth(1)).toContainText('Schwach')
    // In the evening the terrace socket joins the weak devices (src/demo/devices.ts) and may come
    // before the cellar sensor; at any other time the cellar sensor is second
    const names = await rows.locator('td:nth-child(2)').allInnerTexts()
    const cellar = names.findIndex((n) => n.includes('Temperatursensor Keller'))
    expect([1, 2]).toContain(cellar)
  })

  test('shows the energy scan with both network channels', async ({ page }) => {
    await page.goto('/')
    const card = page.getByRole('region', { name: 'Störpegel 2,4 GHz' })
    await expect(card).toContainText('Zigbee · Kanal 15')
    await expect(card).toContainText('Thread · Kanal 25')
    await expect(card.getByRole('img')).toHaveAttribute('aria-label', /15: −?-?\d+ dBm/)
  })

  test('filters by protocol through the URL', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: `Thread (${THREAD_DEVICES})` }).click()
    await expect(page).toHaveURL(/protocol=thread/)
    await expect(page.getByTestId('device-row')).toHaveCount(THREAD_DEVICES)
    await page.getByRole('button', { name: `Alle (${DEVICES})` }).click()
    await expect(page.getByTestId('device-row')).toHaveCount(DEVICES)
  })

  test('Wi-Fi devices from Matter show their RSSI', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: `Wi-Fi (${WIFI_DEVICES})` }).click()
    await expect(page.getByTestId('device-row')).toHaveCount(WIFI_DEVICES)
    const plug = page.getByTestId('device-row').filter({ hasText: 'Steckdose Waschmaschine' })
    await expect(plug).toContainText(/−\d+ dBm/)
    await expect(plug).toContainText('Heimnetz · 22:33')
  })

  test('is searched and sorted through the URL', async ({ page }) => {
    await page.goto('/')
    const rows = page.getByTestId('device-row')
    await page.getByRole('searchbox', { name: 'Gerät suchen' }).fill('aqara keller')
    await expect(page).toHaveURL(/q=aqara/)
    await expect(rows.first()).toContainText('Keller')
    await expect(rows.filter({ hasText: 'Türsensor Garage' })).toHaveCount(0)
    await page.getByRole('searchbox', { name: 'Gerät suchen' }).fill('')
    await expect(rows).toHaveCount(DEVICES)

    await page.getByRole('button', { name: 'Batterie', exact: true }).click()
    await expect(page).toHaveURL(/sort=battery/)
    await expect(page.getByRole('columnheader', { name: 'Batterie' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    await expect(rows.first()).toContainText('Taster Bad')
    await expect(rows.first()).toContainText('12 %')
    await page.reload()
    await expect(rows.first()).toContainText('Taster Bad')
  })

  test('an ignored device is no problem any more and last in the list', async ({ page }) => {
    await page.goto('/')
    const row = page.getByTestId('device-row').filter({ hasText: 'Taster Bad' })
    await row.getByRole('link').click()
    const mode = page.getByLabel('Überwachung')
    const save = page.getByRole('button', { name: 'Regeln speichern' })
    await expect(async () => {
      await mode.selectOption('ignored')
      await expect(save).toBeEnabled({ timeout: 500 })
    }).toPass()
    await save.click()
    await expect(page.getByText('Ignoriert', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Geräte', exact: true }).first().click()
    await expect(page.getByTestId('device-row').last()).toContainText('Taster Bad')

    // The other tests share this demo
    await row.getByRole('link').click()
    await mode.selectOption('normal')
    await save.click()
    await expect(page.getByText('Ignoriert', { exact: true })).toHaveCount(0)
  })

  test('switches the sparkline range', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('radio', { name: '7 Tage' }).click()
    await expect(page).toHaveURL(/range=7d/)
    await expect(page.getByRole('columnheader', { name: 'Verlauf 7 Tage' })).toBeVisible()
  })

  test('switches to English', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Sprache wechseln' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Devices' })).toBeVisible()
    await page.getByRole('button', { name: 'Switch language' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Geräte' })).toBeVisible()
  })
})

test.describe('device detail', () => {
  test('opens from the list with chart, connections and events', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Temperatursensor Keller' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Temperatursensor Keller' }),
    ).toBeVisible()
    await expect(page.getByText('Schwach · Trend ↘ fallend')).toBeVisible()
    await expect(
      page.getByRole('img', { name: /LQI-Verlauf über 7 Tage/ }).locator('canvas'),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Steckdose Waschküche' })).toBeVisible()
    await expect(page.getByText('Wieder erreichbar').last()).toBeVisible()
  })

  test('a Thread router shows its transmit errors against the threshold', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'ESP32-C6 Thread Router · 52bb…4b82' }).click()
    await expect(page.getByText('Sendefehler 24 h')).toBeVisible()
    await expect(page.getByText(/von [\d.]+ Frames · Schwelle 5 %/)).toBeVisible()
    await expect(page.getByRole('img', { name: /Sendefehler pro Stunde/ })).toBeVisible()
    await expect(page.getByText('Viele Sendefehler')).toBeVisible()
  })

  test('a router says whether it does its job', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'ESP32-C6 Zigbee Router' }).click()
    const finding = page.getByTestId('router-finding')
    await expect(finding.getByRole('heading', { name: 'Arbeitet dieser Router?' })).toBeVisible()
    await expect(finding).toContainText('Kein Gerät nutzt diesen Router.')
    await expect(finding).toContainText(
      'Seine Nachbarn Steckdose Keller Flur und Steckdose Waschküche decken den Bereich schon ab.',
    )
    await expect(finding).toContainText('Sein Weg zum Koordinator ist schwach (LQI 64/15).')
    await expect(finding).toContainText(
      'An einer Stelle zwischen diesem Bereich und dem Koordinator',
    )
  })

  test('changes the range', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Steckdose Terrasse' }).click()
    await page.getByRole('radio', { name: '24 h' }).click()
    await expect(page).toHaveURL(/range=24h/)
    await expect(page.getByText('Jede Nachricht der letzten 24 h')).toBeVisible()
    await expect(page.getByRole('img', { name: /RSSI-Verlauf über 24 h/ })).toBeVisible()
  })

  test('an unknown device is a not-found page', async ({ page }) => {
    await page.goto('/devices/9999')
    await expect(page.getByRole('heading', { name: 'Gerät nicht gefunden' })).toBeVisible()
  })

  test('an unknown address is a page-not-found page', async ({ page }) => {
    await page.goto('/nowhere')
    await expect(page.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeVisible()
    await page.getByRole('link', { name: 'Alle Geräte' }).click()
    await expect(page.getByTestId('device-row')).toHaveCount(DEVICES)
  })
})

test('readyz answers when every network is connected', async ({ request }) => {
  expect((await request.get('/readyz')).status()).toBe(200)
})

test('healthz reports the demo adapters', async ({ request }) => {
  const response = await request.get('/healthz')
  expect(response.ok()).toBe(true)
  expect(await response.json()).toMatchObject({ ok: true, database: true })
})
