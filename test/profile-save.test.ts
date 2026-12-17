// Saving a profile. An update whose profile is deleted while it downloads must not add the profile
// again and switch to it. Content the core refuses for the profile in use must not replace the file
// or lead to a restart, which stops the running core before the config is checked. Runs the real
// profile code against a local HTTP server; files go to a temporary folder and the core is faked.
import { createServer, Server } from 'http'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const s = vi.hoisted(() => ({
  dir: '',
  restarts: 0,
  hotReload: async (): Promise<void> => {},
  check: async (): Promise<void> => {},
  appConfig: {} as Record<string, unknown>
}))

vi.mock('../src/main/utils/dirs', () => ({
  profileConfigPath: () => `${s.dir}/profile.yaml`,
  profilePath: (id: string) => `${s.dir}/${id}.yaml`,
  mihomoProfileWorkDir: (id: string) => `${s.dir}/work-${id}`,
  mihomoWorkDir: () => `${s.dir}/work`,
  rulePath: (id: string) => `${s.dir}/rule-${id}.yaml`
}))
vi.mock('../src/main/config', () => ({ getAppConfig: async () => s.appConfig }))
vi.mock('../src/main/config/app', () => ({
  getAppConfig: async () => s.appConfig,
  patchAppConfig: async () => {}
}))
vi.mock('../src/main/config/controledMihomo', () => ({
  getControledMihomoConfig: async () => ({}),
  patchControledMihomoConfig: async () => {}
}))
vi.mock('../src/main/core/manager', () => ({
  restartCore: async () => {
    s.restarts++
  },
  checkCurrentProfile: () => s.check()
}))
vi.mock('../src/main/core/factory', () => ({
  getRuntimeConfig: async () => ({}),
  generateProfile: async () => ({ logLevel: 'info' })
}))
vi.mock('../src/main/core/mihomoApi', () => ({
  mihomoHotReloadConfig: () => s.hotReload(),
  patchMihomoConfig: async () => {}
}))
vi.mock('../src/main/index', () => ({ mainWindow: null, showError: () => {} }))
vi.mock('../src/main/utils/i18n', () => ({ t: (k: string) => k }))

import {
  addProfileItem,
  getProfileConfig,
  getProfileItem,
  removeProfileItem,
  setProfileStr
} from '../src/main/config/profile'
import { ProfileRejectedError } from '../src/main/noctur/core-errors'

const OLD = 'proxies: []\n'
let server: Server
let url = ''
let onRequest: () => Promise<void> = async () => {}

beforeAll(async () => {
  s.dir = mkdtempSync(join(tmpdir(), 'noctur-save-'))
  server = createServer(async (_req, res) => {
    await onRequest()
    res.setHeader('content-type', 'text/plain')
    res.end('proxies:\n  - { name: a, type: socks5, server: 127.0.0.1, port: 1080 }\n')
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const address = server.address()
  if (address && typeof address === 'object') url = `http://127.0.0.1:${address.port}/sub`
})

afterAll(() => {
  server.close()
  rmSync(s.dir, { recursive: true, force: true })
})

beforeEach(async () => {
  s.restarts = 0
  s.hotReload = async () => {}
  s.check = async () => {}
  s.appConfig = {}
  onRequest = async () => {}
  writeFileSync(
    join(s.dir, 'profile.yaml'),
    `current: used\nitems:\n  - { id: used, type: local, name: Used }\n  - { id: sub, type: remote, name: Sub, url: "${url}" }\n`
  )
  writeFileSync(join(s.dir, 'used.yaml'), OLD)
  writeFileSync(join(s.dir, 'sub.yaml'), OLD)
  await getProfileConfig(true)
})

describe('a subscription deleted during its update', () => {
  it('stays deleted when it goes during the download', async () => {
    const item = await getProfileItem('sub')
    onRequest = () => removeProfileItem('sub')
    await addProfileItem(item!)
    const config = await getProfileConfig(true)
    expect(config.items.map((i) => i.id)).toEqual(['used'])
    expect(config.current).toBe('used')
    expect(existsSync(join(s.dir, 'sub.yaml'))).toBe(false)
  })

  it('stays deleted when it goes while the core reloads it', async () => {
    const config = await getProfileConfig()
    config.current = 'sub'
    const item = await getProfileItem('sub')
    s.hotReload = async () => {
      s.hotReload = async () => {}
      await removeProfileItem('sub')
    }
    await addProfileItem(item!)
    const after = await getProfileConfig(true)
    expect(after.items.map((i) => i.id)).toEqual(['used'])
    expect(after.current).toBe('used')
    expect(existsSync(join(s.dir, 'sub.yaml'))).toBe(false)
  })
})

describe('content the core refuses for the profile in use', () => {
  const file = (): string => readFileSync(join(s.dir, 'used.yaml'), 'utf8')

  it('is not kept and the core is not restarted after a refused reload', async () => {
    s.hotReload = async () => {
      throw new ProfileRejectedError('bad proxy')
    }
    await expect(setProfileStr('used', 'proxies: bad\n')).rejects.toThrow('bad proxy')
    expect(file()).toBe(OLD)
    expect(s.restarts).toBe(0)
  })

  it('is found by the check before a restart when hot reload is off', async () => {
    s.appConfig = { useHotReloadProfile: false }
    s.check = async () => {
      throw new ProfileRejectedError('bad proxy')
    }
    await expect(setProfileStr('used', 'proxies: bad\n')).rejects.toThrow('bad proxy')
    expect(file()).toBe(OLD)
    expect(s.restarts).toBe(0)
  })
})
