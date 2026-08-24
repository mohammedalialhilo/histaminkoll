import { expect, test } from '@playwright/test'
import { Buffer } from 'node:buffer'

test('startsidan visar det manuella huvudflödet utan horisontell scroll', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle(/HistaminKoll/)
  await expect(page.getByRole('heading', { level: 1, name: 'HistaminKoll' })).toBeVisible()
  await expect(page.locator('.brand__logo img')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Kontrollera en ingredienslista' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /Skriv ingredienser/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /Skanna ingredienslista/i })).toBeVisible()

  const undersizedButtons = await page.locator('button:visible').evaluateAll((buttons) =>
    buttons
      .filter((button) => button.getBoundingClientRect().height < 44)
      .map((button) => ({
        height: Math.round(button.getBoundingClientRect().height),
        text: button.textContent?.trim() ?? '',
      })),
  )
  expect(undersizedButtons).toEqual([])

  const overflowingElements = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth
    return Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => element.getBoundingClientRect().right > viewportWidth + 1)
      .map((element) => ({
        className: element.className,
        right: Math.round(element.getBoundingClientRect().right),
        tagName: element.tagName,
        width: Math.round(element.getBoundingClientRect().width),
      }))
      .slice(0, 10)
  })
  expect(overflowingElements).toEqual([])
})

test('analyserar på begäran och visar delresultat utan horisontell scroll', async ({ page }) => {
  await page.goto('/')

  const input = page.getByRole('textbox', {
    name: 'Ingrediensförteckning',
    exact: true,
  })
  await input.fill('Ingredienser: broccoli, tomat, helt okänd testingrediens')
  await expect(
    page.getByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
  ).toHaveCount(0)

  await page.getByRole('button', { name: 'Analysera ingredienser' }).click()

  await expect(
    page.getByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
  ).toBeVisible()
  await expect(
    page.getByText('1 ingrediens kunde inte matchas tillförlitligt.'),
  ).toBeVisible()
  await expect(page.getByRole('heading', { level: 4, name: 'tomat' })).toBeVisible()
  await expect(
    page.getByRole('heading', { level: 4, name: 'helt okänd testingrediens' }),
  ).toBeVisible()

  const overflowingElements = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth
    return Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => element.getBoundingClientRect().right > viewportWidth + 1)
      .map((element) => ({
        className: element.className,
        right: Math.round(element.getBoundingClientRect().right),
        tagName: element.tagName,
        width: Math.round(element.getBoundingClientRect().width),
      }))
      .slice(0, 10)
  })
  expect(overflowingElements).toEqual([])
})

test('navigerar till den tillgängliga informationen om indexet', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Så fungerar det' }).click()

  await expect(page.getByRole('heading', { name: 'Så fungerar indexet' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Indexnivåer' })).toBeVisible()
  await expect(
    page.getByRole('contentinfo').getByText('Dataversion: 2024-08-29'),
  ).toBeVisible()
  await expect(page.getByText('Okända ingredienser gör analysen ofullständig.')).toBeVisible()
})

test('skipplänken och huvudflödet kan användas med tangentbord', async ({ page }) => {
  await page.goto('/')

  await page.keyboard.press('Tab')
  const skipLink = page.getByRole('link', { name: 'Hoppa till huvudinnehållet' })
  await expect(skipLink).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()

  await page
    .getByRole('textbox', { name: 'Ingrediensförteckning', exact: true })
    .focus()
  await page.keyboard.type('broccoli')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Analysera ingredienser' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
  ).toBeVisible()
})

test('skanningsvyn ryms och visar lokal integritetsinformation', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Skanna ingredienslista/i }).click()

  await expect(page.getByLabel('Välj bild')).toBeAttached()
  await expect(page.getByLabel('Ta foto')).toBeAttached()
  await expect(
    page.getByText('Bilden behandlas lokalt i din webbläsare.'),
  ).toBeVisible()

  const overflowingElements = await page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth
    return Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((element) => element.getBoundingClientRect().right > viewportWidth + 1)
      .map((element) => ({
        className: element.className,
        right: Math.round(element.getBoundingClientRect().right),
        tagName: element.tagName,
        width: Math.round(element.getBoundingClientRect().width),
      }))
      .slice(0, 10)
  })
  expect(overflowingElements).toEqual([])
})

test('kör verklig lokal OCR från produktionsbyggets worker och WASM @desktop', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const externalRequests: string[] = []
  const localOcrRequests: string[] = []
  const browserErrors: string[] = []
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /content security policy|blocked by|refused to|violat/iu.test(message.text())
    ) {
      browserErrors.push(message.text())
    }
  })
  page.on('pageerror', (error) => browserErrors.push(error.message))
  page.on('requestfailed', (request) => {
    browserErrors.push(
      `${request.url()}: ${request.failure()?.errorText ?? 'okänt nätverksfel'}`,
    )
  })
  page.on('request', (request) => {
    const url = request.url()
    if (url.startsWith('http') && new URL(url).origin !== 'http://127.0.0.1:4175') {
      externalRequests.push(url)
    }
    if (url.includes('/ocr-assets/')) localOcrRequests.push(url)
  })

  await page.goto('/')
  await page.getByRole('button', { name: /Skanna ingredienslista/i }).click()

  const scriptsBeforeOcr = await page.evaluate(
    () =>
      performance
        .getEntriesByType('resource')
        .filter((entry) => entry.name.includes('/assets/') && entry.name.endsWith('.js'))
        .length,
  )
  expect(localOcrRequests).toEqual([])

  const imageDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1400
    canvas.height = 420
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas saknas i testwebbläsaren.')

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#111111'
    context.font = '700 68px Arial, sans-serif'
    context.fillText('INGREDIENSER:', 60, 105)
    context.font = '56px Arial, sans-serif'
    context.fillText('broccoli, tomat,', 60, 210)
    context.fillText('citronsyra E330', 60, 315)
    return canvas.toDataURL('image/png')
  })

  await page.getByLabel('Välj bild').setInputFiles({
    name: 'ingredienser.png',
    mimeType: 'image/png',
    buffer: Buffer.from(imageDataUrl.split(',')[1] ?? '', 'base64'),
  })
  await expect(page.getByAltText('Förhandsvisning av vald ingrediensbild')).toBeVisible()
  expect(localOcrRequests).toEqual([])

  await page.getByRole('button', { name: 'Läs text från bilden' }).click()

  const ocrText = page.getByLabel('Avläst ingredienstext')
  const ocrFailure = page.getByText('Textigenkänningen misslyckades')
  const outcome = await Promise.race([
    ocrText.waitFor({ state: 'visible', timeout: 90_000 }).then(() => 'success' as const),
    ocrFailure.waitFor({ state: 'visible', timeout: 90_000 }).then(() => 'error' as const),
  ])
  if (outcome === 'error') {
    throw new Error(
      `OCR-fel. Lokala OCR-anrop: ${localOcrRequests.join(' | ') || 'inga'}. Webbläsarfel: ${browserErrors.join(' | ') || 'inga registrerade'}`,
    )
  }
  await expect(ocrText).toHaveValue(/broccoli/i)
  await expect(
    page.getByText('OCR kan läsa fel. Kontrollera texten innan analys.'),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
  ).toHaveCount(0)

  const scriptsAfterOcr = await page.evaluate(
    () =>
      performance
        .getEntriesByType('resource')
        .filter((entry) => entry.name.includes('/assets/') && entry.name.endsWith('.js'))
        .length,
  )
  expect(scriptsAfterOcr).toBeGreaterThan(scriptsBeforeOcr)
  expect(localOcrRequests.some((url) => url.endsWith('/worker.min.js'))).toBe(true)
  expect(localOcrRequests.some((url) => url.includes('/core/tesseract-core-'))).toBe(true)
  expect(localOcrRequests.some((url) => url.endsWith('/lang/swe.traineddata.gz'))).toBe(
    true,
  )
  expect(externalRequests).toEqual([])
  expect(browserErrors).toEqual([])

  const persistentStorage = await page.evaluate(async () => ({
    cacheNames: 'caches' in window ? await caches.keys() : [],
    cookies: document.cookie,
    indexedDatabases:
      typeof indexedDB.databases === 'function'
        ? (await indexedDB.databases()).map(({ name }) => name ?? '')
        : [],
    localStorageItems: localStorage.length,
    sessionStorageItems: sessionStorage.length,
  }))
  expect(persistentStorage).toEqual({
    cacheNames: [],
    cookies: '',
    indexedDatabases: [],
    localStorageItems: 0,
    sessionStorageItems: 0,
  })
})
