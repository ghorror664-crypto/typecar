/* Browser smoke tests for the TypeRace auth flow. Supabase responses are mocked. */
const { chromium } = require('C:/Users/User/type-race/node_modules/playwright')
const assert = require('node:assert/strict')
const os = require('node:os')
const path = require('node:path')

const BASE = 'http://localhost:4173'
const USER_ID = '11111111-1111-1111-1111-111111111111'
const SUPABASE_HOST = 'flzuulfzhjndpgvazczo.supabase.co'

function fakeJwt(sub, email) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const expires = Math.floor(Date.now() / 1000) + 3600
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ aud: 'authenticated', exp: expires, sub, email, role: 'authenticated' })}.mock`
}

function makeSession(metadata = {}, email = 'racer@example.com') {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600
  const user = {
    id: USER_ID,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: metadata,
    created_at: new Date().toISOString(),
  }
  return {
    access_token: fakeJwt(USER_ID, email),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: 'mock-refresh-token',
    user,
  }
}

function cors() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'access-control-expose-headers': '*',
    'content-type': 'application/json',
  }
}

async function json(route, status, body) {
  await route.fulfill({ status, headers: cors(), body: JSON.stringify(body) })
}

function installMock(page, state) {
  return page.route(`https://${SUPABASE_HOST}/**`, async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    const method = route.request().method()
    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors(), body: '' })
      return
    }
    state.requests.push(`${method} ${path}${url.search}`)

    if (path === '/auth/v1/settings') {
      await json(route, 200, {
        external: { email: true, google: true, anonymous_users: true },
        disable_signup: false,
        mailer_autoconfirm: false,
      })
      return
    }
    if (path === '/auth/v1/otp') {
      state.otpRequests += 1
      await json(route, 200, {})
      return
    }
    if (path === '/auth/v1/verify') {
      if (state.verifyError) {
        state.verifyError = null
        await json(route, 400, { msg: state.verifyErrorMsg, error_code: 'otp_invalid' })
        return
      }
      state.profile ??= {
        id: USER_ID,
        username: null,
        display_name: state.email.split('@')[0],
      }
      state.session = makeSession({}, state.email)
      await json(route, 200, state.session)
      return
    }
    if (path === '/auth/v1/token') {
      state.session = makeSession({ username: 'veteran' }, state.email)
      await json(route, 200, state.session)
      return
    }
    if (path === '/auth/v1/user') {
      if (method === 'PUT') {
        const body = route.request().postDataJSON()
        if (state.session) state.session.user.user_metadata = { ...state.session.user.user_metadata, ...body.data }
        await json(route, 200, state.session?.user ?? makeSession().user)
        return
      }
      await json(route, state.session ? 200 : 401, state.session?.user ?? { message: 'not authenticated' })
      return
    }
    if (path === '/auth/v1/logout') {
      state.session = null
      await json(route, 200, {})
      return
    }
    if (path === '/auth/v1/authorize') {
      await json(route, 400, { msg: 'Unsupported provider: provider is not enabled', error_code: 'validation_failed' })
      return
    }
    if (path === '/rest/v1/rpc/username_available') {
      const body = route.request().postDataJSON()
      state.lastUsernameChecked = body.p_username
      await json(route, 200, !state.usernameTaken)
      return
    }
    if (path === '/rest/v1/rpc/complete_registration') {
      state.completeRegistrationCalls += 1
      const body = route.request().postDataJSON()
      if (state.usernameTaken) {
        await json(route, 200, false)
        return
      }
      state.profile = { ...state.profile, username: body.p_username }
      await json(route, 200, true)
      return
    }
    if (path === '/rest/v1/profiles') {
      if (method === 'GET') {
        const queriedId = url.searchParams.get('id')?.replace(/^eq\./, '')
        if (state.profile && queriedId === state.profile.id) {
          const cols = url.searchParams.get('select') || '*'
          const row = cols.includes('game_data') ? { ...state.profile, game_data: {} } : state.profile
          await json(route, 200, [row])
        } else {
          await json(route, 200, [])
        }
        return
      }
      if (method === 'POST') {
        state.profileWrites += 1
        const body = route.request().postDataJSON()
        const row = Array.isArray(body) ? body[0] : body
        state.profile = { ...row, game_data: {} }
        await json(route, 201, [])
        return
      }
      if (method === 'PATCH') {
        const body = route.request().postDataJSON()
        state.profile = { ...(state.profile ?? { id: USER_ID }), ...body }
        await json(route, 200, [state.profile])
        return
      }
    }
    await json(route, 404, { message: `unmocked ${method} ${path}` })
  })
}

function newState() {
  return {
    email: 'racer@example.com',
    session: null,
    profile: null,
    requests: [],
    otpRequests: 0,
    profileWrites: 0,
    completeRegistrationCalls: 0,
    usernameTaken: false,
    verifyError: false,
    verifyErrorMsg: 'Invalid OTP',
    lastUsernameChecked: '',
  }
}

const results = []
function check(name, fn) {
  return Promise.resolve().then(fn).then(() => {
    results.push(`PASS  ${name}`)
    console.log(`PASS  ${name}`)
  }).catch((error) => {
    results.push(`FAIL  ${name}: ${error.message}`)
    console.log(`FAIL  ${name}: ${error.message}`)
  })
}

async function fillOtp(page, code) {
  const boxes = page.locator('.auth-otp-box')
  for (let index = 0; index < code.length; index += 1) {
    await boxes.nth(index).fill(code[index])
  }
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })

  // TEST 1 + 5 + 9 + 12: backend-managed registration and persisted session.
  await check('TEST 1/5/9: OTP registration -> complete_registration -> race without client profile writes', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const page = await context.newPage()
    const state = newState()
    await installMock(page, state)
    const consoleErrors = []
    page.on('pageerror', (error) => consoleErrors.push(error.message))
    await page.goto(`${BASE}/register`)
    await page.getByRole('heading', { name: 'Create your TypeRace account' }).waitFor()
    await page.getByLabel('Email address').fill(state.email)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByRole('heading', { name: 'Verify your email' }).waitFor()
    assert.match(await page.locator('.auth-card > .muted').innerText(), /racer@example\.com/)
    assert.equal(await page.locator('.auth-otp-box').count(), 6)
    assert.equal(state.otpRequests, 1)
    await fillOtp(page, '123456')
    await page.getByRole('button', { name: 'Verify email' }).click()
    await page.getByRole('heading', { name: 'Choose your username' }).waitFor()
    await page.getByPlaceholder('speed_demon').fill('Speed_Demon')
    await page.getByText('Available', { exact: true }).waitFor()
    assert.equal(state.lastUsernameChecked, 'speed_demon')
    assert.equal(await page.getByRole('button', { name: 'Continue', exact: true }).isDisabled(), false)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByText('You’re on the grid').waitFor()
    await page.waitForURL('**/race')
    assert.equal(state.profileWrites, 0, `expected no client profile writes, got ${state.profileWrites}`)
    assert.equal(state.completeRegistrationCalls, 1, 'complete_registration should be called once')
    assert.equal(state.profile.username, 'speed_demon')
    const storageKeys = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('auth-token')))
    assert.ok(storageKeys.length > 0, 'session was not persisted')
    global.authStorageKey = storageKeys[0]
    global.mockSession = state.session
    await page.reload()
    await page.waitForURL('**/race')
    assert.equal(await page.locator('.account-menu-trigger').count(), 1)
    assert.deepEqual(consoleErrors, [])
    await context.close()
  })

  // TEST 2: wrong OTP shows a friendly error and stays on verification.
  await check('TEST 2: wrong OTP stays on verification with a clear error', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.verifyError = true
    state.verifyErrorMsg = 'Invalid OTP token'
    await installMock(page, state)
    await page.goto(`${BASE}/register`)
    await page.getByLabel('Email address').fill(state.email)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByRole('heading', { name: 'Verify your email' }).waitFor()
    await fillOtp(page, '000000')
    await page.getByRole('button', { name: 'Verify email' }).click()
    await page.getByText(/incorrect/).first().waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Verify your email' }).count(), 1)
    assert.equal(await page.getByRole('button', { name: 'Resend in 60s' }).isDisabled(), true)
    await context.close()
  })

  await check('TEST 2B: pending email is restored after closing and reopening registration', async () => {
    const context = await browser.newContext()
    const firstPage = await context.newPage()
    const state = newState()
    await installMock(firstPage, state)
    await firstPage.goto(`${BASE}/register`)
    await firstPage.getByLabel('Email address').fill(state.email)
    await firstPage.getByRole('button', { name: 'Continue', exact: true }).click()
    await firstPage.getByRole('heading', { name: 'Verify your email' }).waitFor()
    await firstPage.close()

    const reopenedPage = await context.newPage()
    await installMock(reopenedPage, state)
    await reopenedPage.goto(`${BASE}/register`)
    await reopenedPage.getByRole('heading', { name: 'Verify your email' }).waitFor()
    assert.match(await reopenedPage.locator('.auth-card > .muted').innerText(), /racer@example\.com/)
    await context.close()
  })

  // TEST 3: expired OTP -> resend works.
  await check('TEST 3: expired OTP error and resend', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.verifyError = true
    state.verifyErrorMsg = 'Token has expired'
    await installMock(page, state)
    await page.clock.install()
    await page.goto(`${BASE}/register`)
    await page.getByLabel('Email address').fill(state.email)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByRole('heading', { name: 'Verify your email' }).waitFor()
    await fillOtp(page, '111111')
    await page.getByRole('button', { name: 'Verify email' }).click()
    await page.getByText(/expired/).first().waitFor()
    for (let index = 0; index < 40; index += 1) {
      const text = await page.locator('.auth-inline-actions button').last().innerText()
      if (text === 'Resend code') break
      await page.clock.runFor(5_000)
    }
    const resend = page.getByRole('button', { name: 'Resend code' })
    await resend.waitFor()
    await resend.click()
    assert.equal(state.otpRequests, 2)
    await context.close()
  })

  // TEST 4: taken username blocks Continue.
  await check('TEST 4: taken username cannot continue', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.usernameTaken = true
    await installMock(page, state)
    await page.goto(`${BASE}/register`)
    await page.getByLabel('Email address').fill(state.email)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await fillOtp(page, '123456')
    await page.getByRole('button', { name: 'Verify email' }).click()
    await page.getByRole('heading', { name: 'Choose your username' }).waitFor()
    await page.getByPlaceholder('speed_demon').fill('taken_name')
    await page.getByText('Already taken').waitFor()
    assert.equal(await page.getByRole('button', { name: 'Continue', exact: true }).isDisabled(), true)
    await context.close()
  })

  // TEST 6: existing password user logs in and reaches /race.
  await check('TEST 6: existing user password login -> race', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.profile = { id: USER_ID, username: 'veteran', display_name: 'veteran' }
    state.email = 'veteran@example.com'
    await installMock(page, state)
    await page.goto(`${BASE}/login`)
    await page.getByLabel('Email', { exact: true }).fill(state.email)
    await page.getByLabel('Password', { exact: true }).fill('correct-horse')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL('**/race')
    await page.waitForFunction(() => document.querySelector('.account-menu-trigger')?.textContent?.includes('veteran'))
    assert.match(await page.locator('.account-menu-trigger').innerText(), /veteran/)
    assert.equal(state.profileWrites, 0, 'existing profile must not be rewritten')
    await context.close()
  })

  // TEST 7 + 8: callback routing for new and returning Google users.
  await check('TEST 7: OAuth callback with missing profile -> username setup', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.email = 'newgoogle@example.com'
    state.profile = { id: USER_ID, username: null, display_name: 'New Google Racer' }
    await installMock(page, state)
    await page.addInitScript(({ key, session }) => {
      localStorage.setItem(key, JSON.stringify(session))
    }, { key: global.authStorageKey, session: makeSession({ full_name: 'New Google Racer' }, state.email) })
    await page.goto(`${BASE}/auth/callback`)
    await page.getByRole('heading', { name: 'Choose your username' }).waitFor()
    await context.close()
  })

  await check('TEST 8: OAuth callback with existing profile -> race', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.email = 'oldgoogle@example.com'
    state.profile = { id: USER_ID, username: 'gold_racer', display_name: 'Gold Racer' }
    await installMock(page, state)
    await page.addInitScript(({ key, session }) => {
      localStorage.setItem(key, JSON.stringify(session))
    }, { key: global.authStorageKey, session: makeSession({ full_name: 'Gold Racer' }, state.email) })
    await page.goto(`${BASE}/auth/callback`)
    await page.waitForURL('**/race')
    await context.close()
  })

  // TEST 10: logout locks protected routes.
  await check('TEST 10: logout makes protected routes inaccessible', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.profile = { id: USER_ID, username: 'veteran', display_name: 'veteran' }
    await installMock(page, state)
    await page.goto(`${BASE}/login`)
    await page.getByLabel('Email', { exact: true }).fill(state.email)
    await page.getByLabel('Password', { exact: true }).fill('correct-horse')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL('**/race')
    await page.getByRole('button', { name: 'Open account menu' }).click()
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.getByRole('dialog', { name: 'Sign out?' }).waitFor()
    await page.getByRole('button', { name: 'Yes, sign out' }).click()
    await page.waitForURL('**/login')
    await page.goto(`${BASE}/profile`)
    await page.waitForURL('**/login')
    await context.close()
  })

  // TEST 11: mobile layout does not overflow horizontally.
  await check('TEST 11: mobile registration layout has no horizontal overflow', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })
    const page = await context.newPage()
    const state = newState()
    await installMock(page, state)
    await page.goto(`${BASE}/register`)
    await page.getByRole('heading', { name: 'Create your TypeRace account' }).waitFor()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(overflow <= 1, `horizontal overflow: ${overflow}px`)
    await page.screenshot({ path: path.join(os.tmpdir(), 'typerace-smoke-mobile-register.png'), fullPage: true })
    await page.getByLabel('Email address').fill(state.email)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.getByRole('heading', { name: 'Verify your email' }).waitFor()
    const otpOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.ok(otpOverflow <= 1, `OTP step horizontal overflow: ${otpOverflow}px`)
    await page.screenshot({ path: path.join(os.tmpdir(), 'typerace-smoke-mobile-otp.png'), fullPage: true })
    await context.close()
  })

  // TEST 12: guest-route redirect loops are absent.
  await check('TEST 12: authenticated user is not redirected back to login', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.profile = { id: USER_ID, username: 'veteran', display_name: 'veteran' }
    await installMock(page, state)
    await page.addInitScript(({ key, session }) => {
      localStorage.setItem(key, JSON.stringify(session))
    }, { key: global.authStorageKey, session: makeSession({ username: 'veteran' }, state.email) })
    await page.goto(`${BASE}/login`)
    await page.waitForURL('**/race')
    await page.goto(`${BASE}/register`)
    await page.waitForURL('**/race')
    await context.close()
  })

  // OTP paste distribution and backspace navigation.
  await check('OTP paste distributes six digits and backspace clears', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    await installMock(page, state)
    await page.goto(`${BASE}/register`)
    await page.getByLabel('Email address').fill(state.email)
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    const boxes = page.locator('.auth-otp-box')
    await boxes.first().waitFor()
    await boxes.first().evaluate((element) => {
      const clipboard = new DataTransfer()
      clipboard.setData('text', '987654')
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }))
    })
    for (let index = 0; index < 6; index += 1) {
      assert.equal(await boxes.nth(index).inputValue(), '987654'[index])
    }
    await boxes.nth(5).press('Backspace')
    assert.equal(await boxes.nth(5).inputValue(), '', 'backspace should clear the current box')
    await boxes.nth(5).press('Backspace')
    assert.equal(await boxes.nth(4).inputValue(), '', 'second backspace should clear the previous box')
    await context.close()
  })

  // OAuth cancellation is a readable message, not a redirect loop.
  await check('Google OAuth cancellation shows a readable message', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    await installMock(page, state)
    await page.goto(`${BASE}/auth/callback?error=access_denied&error_description=User%20cancelled`)
    await page.getByRole('heading', { name: 'Sign-in not completed' }).waitFor()
    assert.match(await page.locator('.auth-error').innerText(), /cancelled/i)
    await context.close()
  })

  // Passwordless login for OTP-created accounts.
  await check('Email-code login signs an existing account in', async () => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const state = newState()
    state.profile = { id: USER_ID, username: 'veteran', display_name: 'veteran' }
    await installMock(page, state)
    await page.goto(`${BASE}/login`)
    await page.getByRole('button', { name: /Sign in with an email code/i }).click()
    await page.getByLabel('Email', { exact: true }).fill(state.email)
    await page.getByRole('button', { name: 'Send code' }).click()
    await page.getByText(/6-digit code is on its way/).waitFor()
    const boxes = page.locator('.auth-otp-box')
    for (let index = 0; index < 6; index += 1) await boxes.nth(index).fill('654321')
    await page.getByRole('button', { name: 'Verify and sign in' }).click()
    await page.waitForURL('**/race')
    assert.equal(state.otpRequests, 1)
    await context.close()
  })

  await browser.close()
  console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} checks passed`)
  if (results.some((r) => r.startsWith('FAIL'))) process.exitCode = 1
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
