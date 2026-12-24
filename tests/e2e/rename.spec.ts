// Renames a device of the shared demo server, so it runs in Chromium only (playwright.config.ts)
import { expect, test } from '@playwright/test'

test('the device gets a name of its own on its page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Fensterkontakt Bad' }).click()
  await page.getByRole('button', { name: 'Name und Raum ändern' }).click()
  const field = page.getByRole('textbox', { name: 'Eigener Name für Fensterkontakt Bad' })
  await field.fill('Fenster Badezimmer')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fenster Badezimmer' })).toBeVisible()
  // empty gives the name from the network back
  await page.getByRole('button', { name: 'Name und Raum ändern' }).click()
  await field.fill('')
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fensterkontakt Bad' })).toBeVisible()
})

test('a room is set on the page of the device and filters the list', async ({ page }) => {
  // a device no other test changes: they run side by side on one demo
  await page.goto('/')
  await page.getByRole('link', { name: 'Luftsensor Gästezimmer' }).click()
  const edit = page.getByRole('button', { name: 'Name und Raum ändern' })
  const save = page.getByRole('button', { name: 'Speichern', exact: true })
  const room = page.getByRole('combobox', { name: 'Raum von Luftsensor Gästezimmer' })
  await edit.click()
  await room.fill('Oben')
  await save.click()
  await expect(page.getByText('Oben', { exact: true })).toBeVisible()
  await page.goto('/')
  await page.getByLabel('Nach Raum filtern').selectOption('Oben')
  await expect(page.getByTestId('device-row')).toHaveCount(1)
  await expect(page.getByTestId('device-row')).toContainText('Luftsensor Gästezimmer')
  // the other tests share this demo
  await page.getByRole('link', { name: 'Luftsensor Gästezimmer' }).click()
  await edit.click()
  await room.fill('Gästezimmer')
  await save.click()
  await expect(page.getByText('Oben', { exact: true })).toHaveCount(0)
})
