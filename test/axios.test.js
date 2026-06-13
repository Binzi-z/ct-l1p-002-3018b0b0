jest.setTimeout(60000)

const { Nuxt, Builder } = require('nuxt-edge')
const axios = require('axios')

const config = require('./fixture/nuxt.config')

let nuxt, addTemplate

const url = path => `http://localhost:3000${path}`

const setupNuxt = async (config) => {
  nuxt = new Nuxt(config)

  // Spy addTemplate
  addTemplate = nuxt.moduleContainer.addTemplate = jest.fn(
    nuxt.moduleContainer.addTemplate
  )

  const build = new Builder(nuxt)

  await build.validatePages()
  await build.generateRoutesAndFiles()
  await nuxt.listen(3000)
}

const testSuite = () => {
  test('baseURL', () => {
    expect(addTemplate).toBeDefined()
    const call = addTemplate.mock.calls.find(args => args[0].src.includes('plugin.js'))
    const options = call[0].options
    const proto = options.https ? 'https' : 'http'
    expect(options.baseURL.toString()).toBe(`${proto}://localhost:3000/api`)
    expect(options.browserBaseURL.toString()).toBe('/api')
  })

  test('asyncData', async () => {
    const html = (await axios.get(url('/asyncData'))).data
    expect(html).toContain('foo/bar')
  })

  test('mounted', async () => {
    const window = await nuxt.renderAndGetWindow(url('/mounted'))
    window.onNuxtReady(() => {
      const html = window.document.body.innerHTML
      expect(html).toContain('foo/bar')
    })
  })

  test('init', async () => {
    const window = await nuxt.renderAndGetWindow(url('/mounted'))
    window.onNuxtReady(() => {
      const $axios = window.$nuxt.$axios
      expect($axios.defaults.xsrfHeaderName).toBe('X-CSRF-TOKEN')
    })
  })

  test('createCopy', async () => {
    const window = await nuxt.renderAndGetWindow(url('/mounted'))
    window.onNuxtReady(() => {
      const $axios = window.$nuxt.$axios
      const newInstance = $axios.create()
      expect(newInstance.defaults.xsrfHeaderName).toBe('X-CSRF-TOKEN')
    })
  })

  test('ssr', async () => {
    const makeReq = login => axios
      .get(url('/ssr' + (login ? '?login' : '')))
      .then(r => r.data)
      .then(h => /session-[0-9]+/.exec(h))
      .then(m => (m && m[0] ? m[0] : null))

    const a = await makeReq()
    const b = await makeReq(true)
    const c = await makeReq()
    const d = await makeReq(true)

    expect(a).toBeNull()
    expect(b).not.toBeNull()
    expect(c).toBeNull() // Important!
    expect(d).not.toBeNull()
    expect(b).not.toBe(d)
  })

  test('ssr no brotli', async () => {
    const makeReq = login => axios
      .get(url('/ssr' + (login ? '?login' : '')))
      .then(r => r.data)
      .then(h => /encoding-\$(.*)\$/.exec(h))
      .then(m => (m && m[1] ? m[1] : null))

    const result = await makeReq()

    expect(result).toBe('gzip, deflate')
  })

  test('ssr concurrent requests with different headers', async () => {
    const html = (await axios.get(url('/concurrent'))).data
    const sessionA = /id="session-a">([^<]*)</.exec(html)
    const sessionB = /id="session-b">([^<]*)</.exec(html)

    expect(sessionA[1]).toBe('userA')
    expect(sessionB[1]).toBe('userB')
  })

  test('ssr concurrent cross-request header isolation', async () => {
    // Fire two SSR requests concurrently that each set different headers
    const makeReq = login => axios
      .get(url('/ssr' + (login ? '?login' : '')))
      .then(r => r.data)
      .then(h => /session-([0-9]+)/.exec(h))
      .then(m => (m && m[1] ? m[1] : null))

    const [a, b, c, d] = await Promise.all([
      makeReq(),
      makeReq(true),
      makeReq(),
      makeReq(true)
    ])

    expect(a).toBeNull()
    expect(b).not.toBeNull()
    expect(c).toBeNull() // Must not leak from concurrent request b
    expect(d).not.toBeNull()
    expect(b).not.toBe(d)
  })

  test('cancel then retry', async () => {
    const html = (await axios.get(url('/cancelRetry'))).data
    const cancelled = /id="cancelled">([^<]*)</.exec(html)
    const retrySession = /id="retry-session">([^<]*)</.exec(html)

    expect(cancelled[1]).toBe('true')
    expect(retrySession[1]).toBe('after-cancel')
  })
}

describe('module', () => {
  beforeAll(async () => {
    nuxt = new Nuxt(config)

    // Spy addTemplate
    addTemplate = nuxt.moduleContainer.addTemplate = jest.fn(
      nuxt.moduleContainer.addTemplate
    )

    await new Builder(nuxt).build()
    await nuxt.listen(3000)
  })

  afterAll(async () => {
    await nuxt.close()
  })

  testSuite()
})

describe('other options', () => {
  beforeAll(async () => {
    config.axios = {
      prefix: '/api',
      proxy: {},
      credentials: true,
      https: true,
      retry: false
    }

    await setupNuxt(config)
  })

  afterAll(async () => {
    await nuxt.close()
  })

  testSuite()
})

describe('browserBaseURL', () => {
  beforeAll(async () => {
    config.axios = {
      browserBaseURL: '/api'
    }

    await setupNuxt(config)
  })

  afterAll(async () => {
    await nuxt.close()
  })

  test('custom', () => {
    expect(addTemplate).toBeDefined()
    const call = addTemplate.mock.calls.find(args => args[0].src.includes('plugin.js'))
    const options = call[0].options
    expect(options.baseURL.toString()).toBe('http://localhost:3000/')
    expect(options.browserBaseURL.toString()).toBe('/api')
  })
})

describe('empty config', () => {
  beforeAll(async () => {
    config.axios = {}

    await setupNuxt(config)
  })

  afterAll(async () => {
    await nuxt.close()
  })

  test('preset baseURL and browserBaseURL', () => {
    expect(addTemplate).toBeDefined()
    const call = addTemplate.mock.calls.find(args => args[0].src.includes('plugin.js'))
    const options = call[0].options
    expect(options.baseURL.toString()).toBe('http://localhost:3000/')
    expect(options.browserBaseURL.toString()).toBe('http://localhost:3000/')
  })
})
