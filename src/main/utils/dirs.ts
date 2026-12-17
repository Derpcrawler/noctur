import { is } from '@electron-toolkit/utils'
import { existsSync, mkdirSync, readdirSync } from 'fs'
import { app } from 'electron'
import path from 'path'
import os from 'os'
import { exec } from 'child_process'
import { promisify } from 'util'
import { getAppConfigSync } from '../config/app'
import { checkCorePermissionSync } from '../core/manager'
import { t } from './i18n'
import { privateSocketDir } from '../noctur/private-dir'

export const homeDir = app.getPath('home')

export function isPortable(): boolean {
  return existsSync(path.join(exeDir(), 'PORTABLE'))
}

export function dataDir(): string {
  if (isPortable()) {
    return path.join(exeDir(), 'data')
  } else {
    return app.getPath('userData')
  }
}

export function taskDir(): string {
  const dir = path.join(app.getPath('userData'), 'tasks')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function exeDir(): string {
  return path.dirname(exePath())
}

export function exePath(): string {
  return app.getPath('exe')
}

export function resourcesDir(): string {
  if (is.dev) {
    return path.join(__dirname, '../../extra')
  } else {
    if (app.getAppPath().endsWith('asar')) {
      return process.resourcesPath
    } else {
      return path.join(app.getAppPath(), 'resources')
    }
  }
}

export function resourcesFilesDir(): string {
  return path.join(resourcesDir(), 'files')
}

export function themesDir(): string {
  return path.join(dataDir(), 'themes')
}

export function mihomoIpcPath(): string {
  if (process.platform === 'win32') {
    // Noctur: own pipe name, so the core does not collide with Koala Clash's on one PC.
    return '\\\\.\\pipe\\Noctur\\mihomo'
  }
  const { core = 'mihomo' } = getAppConfigSync()
  if (process.platform === 'linux') return linuxIpcPath(core === 'system' ? 'external' : 'api')
  if (core === 'system') {
    return '/tmp/noctur-mihomo-external.sock'
  }
  if (!checkCorePermissionSync('mihomo')) {
    return '/tmp/noctur-mihomo-api-noperm.sock'
  }
  return '/tmp/noctur-mihomo-api.sock'
}

// Noctur: on Linux the core runs as the user (with file capabilities, not setuid root), so one
// name per core kind is enough. The socket goes in a folder only this user can open
// (noctur/private-dir.ts): the runtime folder, else one in the data folder, else a short one in the
// temp folder when the others are unsuitable or too long. Checked on every call.
function linuxIpcPath(kind: 'api' | 'external'): string {
  const uid = process.getuid?.() ?? -1
  const dir = privateSocketDir(
    [
      { dir: process.env.XDG_RUNTIME_DIR, create: false },
      { dir: path.join(dataDir(), 'run'), create: true },
      { dir: path.join(os.tmpdir(), `noctur-${uid}`), create: true }
    ],
    uid
  )
  return path.join(dir, `noctur-mihomo-${kind}.sock`)
}

export function serviceIpcPath(): string {
  if (process.platform === 'win32') {
    return '\\\\.\\pipe\\sparkle\\service'
  }
  return '/tmp/sparkle-service.sock'
}

export function mihomoCoreDir(): string {
  return path.join(resourcesDir(), 'sidecar')
}

// Noctur: cores downloaded from Settings, Core (noctur/core-download.ts). Root-owned folder.
export const NOCTUR_CORE_DIR = '/Library/Application Support/Noctur/cores'

export function downloadedCorePath(): string | null {
  if (process.platform !== 'darwin') return null
  const { downloadedCore } = getAppConfigSync()
  if (!downloadedCore || !/^v\d+\.\d+\.\d+$/.test(downloadedCore)) return null
  const p = path.join(NOCTUR_CORE_DIR, `mihomo-${downloadedCore}`)
  return existsSync(p) ? p : null
}

export function mihomoCorePath(core: string): string {
  if (core === 'mihomo') {
    const downloaded = downloadedCorePath()
    if (downloaded) return downloaded
  }
  if (core === 'mihomo') {
    const isWin = process.platform === 'win32'
    return path.join(mihomoCoreDir(), `${core}${isWin ? '.exe' : ''}`)
  }
  if (core === 'system') {
    const sysPath = systemCorePath()
    if (!sysPath || !existsSync(sysPath)) {
      const errorMsg = sysPath ? `${t('error.systemCorePathInvalid')}: ${sysPath}` : t('error.systemCorePathNotSet')
      throw new Error(errorMsg)
    }
    return sysPath
  }
  throw new Error(t('error.corePathError'))
}

function systemCorePath(): string {
  const { systemCorePath = '' } = getAppConfigSync()
  return systemCorePath
}

export function servicePath(): string {
  const isWin = process.platform === 'win32'
  return path.join(resourcesFilesDir(), `sparkle-service${isWin ? '.exe' : ''}`)
}

export function appConfigPath(): string {
  return path.join(dataDir(), 'config.yaml')
}

export function controledMihomoConfigPath(): string {
  return path.join(dataDir(), 'mihomo.yaml')
}

// Noctur: the last delay of each server (noctur/delay-cache.ts).
export function delayCachePath(): string {
  return path.join(dataDir(), 'delays.json')
}

// Noctur: the last Proxy IP result of each server (noctur/address-cache.ts).
export function addressCachePath(): string {
  return path.join(dataDir(), 'addresses.json')
}

export function profileConfigPath(): string {
  return path.join(dataDir(), 'profile.yaml')
}

export function profilesDir(): string {
  return path.join(dataDir(), 'profiles')
}

export function profilePath(id: string): string {
  return path.join(profilesDir(), `${id}.yaml`)
}

export function mihomoWorkDir(): string {
  return path.join(dataDir(), 'work')
}

export function mihomoProfileWorkDir(id: string | undefined): string {
  return path.join(mihomoWorkDir(), id || 'default')
}

export function mihomoTestDir(): string {
  return path.join(dataDir(), 'test')
}

export function mihomoWorkConfigPath(id: string | undefined): string {
  if (id === 'work') {
    return path.join(mihomoWorkDir(), 'config.yaml')
  } else {
    return path.join(mihomoProfileWorkDir(id), 'config.yaml')
  }
}

export function logDir(): string {
  return path.join(dataDir(), 'logs')
}

export function logPath(): string {
  const date = new Date()
  const name = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
  return path.join(logDir(), `${name}.log`)
}

export function rulesDir(): string {
  return path.join(dataDir(), 'rules')
}

export function rulePath(id: string): string {
  return path.join(rulesDir(), `${id}.yaml`)
}

// Noctur: the search runs its commands without blocking the main process; a slow `brew` or
// `where` call froze the window and the menu bar menu while it ran (after Sparkle 23d89d97).
const execAsync = promisify(exec)

async function run(command: string): Promise<string> {
  const { stdout } = await execAsync(command, { encoding: 'utf8', windowsHide: true })
  return stdout.trim()
}

async function hasCommand(command: string): Promise<boolean> {
  try {
    const isWin = process.platform === 'win32'
    const whichCmd = isWin ? 'where' : 'which'
    await run(`${whichCmd} ${command}`)
    return true
  } catch (error) {
    return false
  }
}

export async function findSystemMihomo(): Promise<string[]> {
  const isWin = process.platform === 'win32'
  const isLinux = process.platform === 'linux'
  const isMac = process.platform === 'darwin'
  const foundPaths: string[] = []
  const searchNames = ['mihomo', 'clash']

  for (const name of searchNames) {
    try {
      const command = isWin ? 'where' : 'which'
      const result = await run(`${command} ${name}`)
      if (result) {
        const paths = result.split('\n').filter((p) => p && existsSync(p))
        for (const p of paths) {
          if (!foundPaths.includes(p)) {
            foundPaths.push(p)
          }
        }
      }
    } catch (error) {
      // ignore
    }
  }

  if (!isWin) {
    const commonDirs = [
      '/bin',
      '/usr/bin',
      '/usr/local/bin',
      path.join(homeDir, '.local/bin'),
      path.join(homeDir, 'bin')
    ]

    for (const dir of commonDirs) {
      if (existsSync(dir)) {
        try {
          const files = readdirSync(dir)
          for (const file of files) {
            if (file.startsWith('mihomo') || file.startsWith('clash')) {
              const binPath = path.join(dir, file)
              if (existsSync(binPath) && !foundPaths.includes(binPath)) {
                foundPaths.push(binPath)
              }
            }
          }
        } catch (error) {
          // ignore
        }
      }
    }
  }

  if (isMac || isLinux) {
    // Homebrew
    if (await hasCommand('brew')) {
      for (const name of searchNames) {
        try {
          const result = await run(`brew --prefix ${name} 2>/dev/null`)
          if (result) {
            const binPath = path.join(result, 'bin', name)
            if (existsSync(binPath) && !foundPaths.includes(binPath)) {
              foundPaths.push(binPath)
            }
          }
        } catch (error) {
          // ignore
        }
      }
    }
  }

  if (isLinux) {
    // apt/dpkg (Debian/Ubuntu)
    if (await hasCommand('dpkg')) {
      for (const name of searchNames) {
        try {
          const result = await run(`dpkg -L ${name} 2>/dev/null | grep bin/${name}$`)
          if (result) {
            const paths = result.split('\n').filter((p) => p && existsSync(p))
            for (const p of paths) {
              if (!foundPaths.includes(p)) {
                foundPaths.push(p)
              }
            }
          }
        } catch (error) {
          // ignore
        }
      }
    }

    // rpm/yum (RedHat/CentOS/Fedora)
    if (await hasCommand('rpm')) {
      for (const name of searchNames) {
        try {
          const result = await run(`rpm -ql ${name} 2>/dev/null | grep bin/${name}$`)
          if (result) {
            const paths = result.split('\n').filter((p) => p && existsSync(p))
            for (const p of paths) {
              if (!foundPaths.includes(p)) {
                foundPaths.push(p)
              }
            }
          }
        } catch (error) {
          // ignore
        }
      }
    }

    // pacman (Arch Linux)
    if (await hasCommand('pacman')) {
      for (const name of searchNames) {
        try {
          const result = await run(`pacman -Ql ${name} 2>/dev/null | grep bin/${name}$`)
          if (result) {
            const paths = result
              .split('\n')
              .map((line) => line.split(' ')[1])
              .filter((p) => p && existsSync(p))
            for (const p of paths) {
              if (!foundPaths.includes(p)) {
                foundPaths.push(p)
              }
            }
          }
        } catch (error) {
          // ignore
        }
      }
    }
  }

  if (isWin) {
    // Scoop
    if (await hasCommand('scoop')) {
      for (const name of searchNames) {
        try {
          const result = await run(`scoop which ${name} 2>nul`)
          if (result && existsSync(result) && !foundPaths.includes(result)) {
            foundPaths.push(result)
          }
        } catch (error) {
          // ignore
        }
      }
    }
  }

  return Array.from(new Set(foundPaths)).sort()
}
