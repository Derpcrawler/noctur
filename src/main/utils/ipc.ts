import { app, BrowserWindow, ipcMain } from 'electron'
import {
  mihomoChangeProxy,
  mihomoCloseAllConnections,
  mihomoCloseConnection,
  mihomoGroupDelay,
  mihomoGroups,
  mihomoProxies,
  mihomoProxyDelay,
  mihomoProxyProviders,
  mihomoRuleProviders,
  mihomoRules,
  mihomoUnfixedProxy,
  mihomoUpdateProxyProviders,
  mihomoUpdateRuleProviders,
  mihomoUpgrade,
  mihomoUpgradeUI,
  mihomoUpgradeGeo,
  mihomoHotReloadConfig,
  mihomoVersion,
  mihomoConfig,
  patchMihomoConfig,
  restartMihomoConnections
} from '../core/mihomoApi'
import { checkAutoRun, disableAutoRun, enableAutoRun } from '../sys/autoRun'
import {
  getAppConfig,
  patchAppConfig,
  getControledMihomoConfig,
  patchControledMihomoConfig,
  getProfileConfig,
  getCurrentProfileItem,
  getProfileItem,
  addProfileItem,
  removeProfileItem,
  changeCurrentProfile,
  getProfileStr,
  getProfileParseStr,
  getFileStr,
  setFileStr,
  getRuleStr,
  setRuleStr,
  setProfileStr,
  updateProfileItem,
  setProfileConfig,
  convertMrsRuleset
} from '../config'
import {
  manualGrantCorePermition,
  quitWithoutCore,
  restartCore,
  startNetworkDetection,
  stopNetworkDetection,
  revokeCorePermission,
  checkCorePermission,
  coreRun
} from '../core/manager'
import { triggerSysProxy } from '../sys/sysproxy'
import { checkUpdate, downloadAndInstallUpdate, cancelUpdate } from '../resolve/autoUpdater'
import {
  checkElevateTask,
  deleteElevateTask,
  getFilePath,
  openFile,
  openUWPTool,
  readTextFile,
  resetAppConfig,
  setNativeTheme,
  setupFirewall
} from '../sys/misc'
import {
  serviceStatus,
  installService,
  uninstallService,
  startService,
  stopService,
  initService,
  testServiceConnection,
  restartService
} from '../service/manager'
import { findSystemMihomo } from './dirs'
import {
  getRuntimeConfig,
  getEffectivePorts,
  getRuntimeConfigStr,
  getRawProfileStr,
  getCurrentProfileStr
} from '../core/factory'
import { getInterfaces } from '../sys/interface'
import { changeConnectionMethod, setConnected, setMethodEnabled } from '../noctur/connection'
import { connectedSince, noteConnection } from '../noctur/connected-since'
import { takeAutoTestSlot } from '../noctur/auto-test'
import {
  closeTrayIcon,
  copyEnv,
  setDockVisible,
  showTrayIcon,
  updateTrayIcon
} from '../resolve/tray'
import { registerShortcut } from '../resolve/shortcut'
import {
  closeMainWindow,
  mainWindow,
  needsFirstRunAdmin,
  setNeedsFirstRunAdmin,
  setNotQuitDialog,
  showError,
  showMainWindow,
  triggerMainWindow
} from '..'
import { takePendingErrors, windowSeen } from '../noctur/pending-errors'
import {
  applyTheme,
  fetchThemes,
  importThemes,
  readTheme,
  resolveThemes,
  writeTheme
} from '../resolve/theme'
import { declineElevation } from './elevation'
import { elevatedArgs, elevatedStartScript } from '../noctur/admin-relaunch'
import { safeSend } from './safeSend'
import { appendFile } from 'fs/promises'
import { promisify } from 'util'
import { logDir, logPath } from './dirs'
import path from 'path'
import v8 from 'v8'
import { getIconDataURL, getImageDataURL } from './icon'
import { closeFloatingWindow, showContextMenu, showFloatingWindow } from '../resolve/floatingWindow'
import { getAppName } from './appName'
import { getUserAgent } from './userAgent'
import { setLanguage } from './i18n'
import { updateApplicationMenu } from '../resolve/menu'
import { lookUpAddress } from '../noctur/address'
import { cachedAddresses, rememberAddress } from '../noctur/address-cache'
import {
  coreState,
  downloadCore,
  latestCore,
  removeCore,
  useDownloadedCore
} from '../noctur/core-download'

function ipcErrorWrapper<T>( // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fn: (...args: any[]) => Promise<T> // eslint-disable-next-line @typescript-eslint/no-explicit-any
): (...args: any[]) => Promise<T | { invokeError: unknown }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return async (...args: any[]) => {
    try {
      return await fn(...args)
    } catch (e) {
      if (e && typeof e === 'object') {
        if ('message' in e) {
          return { invokeError: e.message }
        } else {
          return { invokeError: JSON.stringify(e) }
        }
      }
      if (e instanceof Error || typeof e === 'string') {
        return { invokeError: e }
      }
      return { invokeError: 'Unknown Error' }
    }
  }
}
export function registerIpcMainHandlers(): void {
  ipcMain.handle('mihomoVersion', ipcErrorWrapper(mihomoVersion))
  ipcMain.handle('mihomoConfig', ipcErrorWrapper(mihomoConfig))
  ipcMain.handle('mihomoCloseConnection', (_e, id) => ipcErrorWrapper(mihomoCloseConnection)(id))
  ipcMain.handle('mihomoCloseAllConnections', (_e, name) =>
    ipcErrorWrapper(mihomoCloseAllConnections)(name)
  )
  ipcMain.handle('mihomoRules', ipcErrorWrapper(mihomoRules))
  ipcMain.handle('mihomoProxies', ipcErrorWrapper(mihomoProxies))
  ipcMain.handle('mihomoGroups', ipcErrorWrapper(mihomoGroups))
  // Noctur: downloaded mihomo cores
  ipcMain.handle('nocturLatestCore', () => ipcErrorWrapper(latestCore)())
  ipcMain.handle('nocturCoreState', () => ipcErrorWrapper(coreState)())
  ipcMain.handle('nocturDownloadCore', () => ipcErrorWrapper(downloadCore)())
  ipcMain.handle('nocturUseDownloadedCore', (_e, version) =>
    ipcErrorWrapper(useDownloadedCore)(version)
  )
  ipcMain.handle('nocturRemoveCore', (_e, version) => ipcErrorWrapper(removeCore)(version))
  // Noctur: the Home address tiles (noctur/address.ts)
  ipcMain.handle('nocturAddress', (_e, kind) =>
    ipcErrorWrapper(lookUpAddress)(
      ['proxied', 'direct6', 'proxied6'].includes(kind) ? kind : 'direct'
    )
  )
  // Noctur: Proxy IP results kept past the window (noctur/address-cache.ts)
  ipcMain.handle('nocturAddressCached', () => cachedAddresses())
  ipcMain.handle('nocturAddressRemember', (_e, server, entry) => rememberAddress(server, entry))
  ipcMain.handle('mihomoProxyProviders', ipcErrorWrapper(mihomoProxyProviders))
  ipcMain.handle('mihomoUpdateProxyProviders', (_e, name) =>
    ipcErrorWrapper(mihomoUpdateProxyProviders)(name)
  )
  ipcMain.handle('mihomoRuleProviders', ipcErrorWrapper(mihomoRuleProviders))
  ipcMain.handle('mihomoUpdateRuleProviders', (_e, name) =>
    ipcErrorWrapper(mihomoUpdateRuleProviders)(name)
  )
  ipcMain.handle('mihomoChangeProxy', (_e, group, proxy) =>
    ipcErrorWrapper(mihomoChangeProxy)(group, proxy)
  )
  ipcMain.handle('mihomoUnfixedProxy', (_e, group) => ipcErrorWrapper(mihomoUnfixedProxy)(group))
  ipcMain.handle('mihomoUpgradeGeo', ipcErrorWrapper(mihomoUpgradeGeo))
  ipcMain.handle('mihomoUpgradeUI', ipcErrorWrapper(mihomoUpgradeUI))
  ipcMain.handle('mihomoUpgrade', ipcErrorWrapper(mihomoUpgrade))
  ipcMain.handle('mihomoHotReloadConfig', ipcErrorWrapper(mihomoHotReloadConfig))
  ipcMain.handle('takePendingErrors', (e) => {
    const window = BrowserWindow.fromWebContents(e.sender)
    return takePendingErrors(!!window && windowSeen(window))
  })
  ipcMain.handle('mihomoProxyDelay', (_e, proxy, url, provider) =>
    ipcErrorWrapper(mihomoProxyDelay)(proxy, url, provider)
  )
  ipcMain.handle('mihomoGroupDelay', (_e, group, url) =>
    ipcErrorWrapper(mihomoGroupDelay)(group, url)
  )
  ipcMain.handle('patchMihomoConfig', (_e, patch) => ipcErrorWrapper(patchMihomoConfig)(patch))
  ipcMain.handle('checkAutoRun', ipcErrorWrapper(checkAutoRun))
  ipcMain.handle('enableAutoRun', ipcErrorWrapper(enableAutoRun))
  ipcMain.handle('disableAutoRun', ipcErrorWrapper(disableAutoRun))
  ipcMain.handle('getAppConfig', (_e, force) => ipcErrorWrapper(getAppConfig)(force))
  ipcMain.handle('patchAppConfig', (_e, config) => ipcErrorWrapper(patchAppConfig)(config))
  ipcMain.handle('getControledMihomoConfig', (_e, force) =>
    ipcErrorWrapper(getControledMihomoConfig)(force)
  )
  // Noctur: the TUN page can turn the TUN off; the connected time follows (noctur/connected-since.ts).
  ipcMain.handle('patchControledMihomoConfig', async (_e, config) => {
    const result = await ipcErrorWrapper(patchControledMihomoConfig)(config)
    await noteConnection()
    return result
  })
  ipcMain.handle('getProfileConfig', (_e, force) => ipcErrorWrapper(getProfileConfig)(force))
  ipcMain.handle('setProfileConfig', (_e, config) => ipcErrorWrapper(setProfileConfig)(config))
  ipcMain.handle('getCurrentProfileItem', ipcErrorWrapper(getCurrentProfileItem))
  ipcMain.handle('getProfileItem', (_e, id) => ipcErrorWrapper(getProfileItem)(id))
  ipcMain.handle('getProfileStr', (_e, id) => ipcErrorWrapper(getProfileStr)(id))
  ipcMain.handle('getProfileParseStr', (_e, id) => ipcErrorWrapper(getProfileParseStr)(id))
  ipcMain.handle('getFileStr', (_e, path) => ipcErrorWrapper(getFileStr)(path))
  ipcMain.handle('setFileStr', (_e, path, str) => ipcErrorWrapper(setFileStr)(path, str))
  ipcMain.handle('getRuleStr', (_e, path) => ipcErrorWrapper(getRuleStr)(path))
  ipcMain.handle('setRuleStr', (_e, path, str) => ipcErrorWrapper(setRuleStr)(path, str))
  ipcMain.handle('convertMrsRuleset', (_e, path, behavior) =>
    ipcErrorWrapper(convertMrsRuleset)(path, behavior)
  )
  ipcMain.handle('setProfileStr', (_e, id, str) => ipcErrorWrapper(setProfileStr)(id, str))
  ipcMain.handle('updateProfileItem', (_e, item) => ipcErrorWrapper(updateProfileItem)(item))
  ipcMain.handle('changeCurrentProfile', (_e, id) => ipcErrorWrapper(changeCurrentProfile)(id))
  ipcMain.handle('addProfileItem', (_e, item) => ipcErrorWrapper(addProfileItem)(item))
  ipcMain.handle('removeProfileItem', (_e, id) => ipcErrorWrapper(removeProfileItem)(id))
  ipcMain.handle('restartCore', ipcErrorWrapper(restartCore))
  ipcMain.handle('restartMihomoConnections', ipcErrorWrapper(restartMihomoConnections))
  ipcMain.handle('triggerSysProxy', (_e, enable, onlyActiveDevice) =>
    ipcErrorWrapper(triggerSysProxy)(enable, onlyActiveDevice)
  )
  ipcMain.handle('manualGrantCorePermition', (_e, cores?: 'mihomo'[]) =>
    ipcErrorWrapper(manualGrantCorePermition)(cores)
  )
  ipcMain.handle('checkCorePermission', () => ipcErrorWrapper(checkCorePermission)())
  ipcMain.handle('revokeCorePermission', (_e, cores?: 'mihomo'[]) =>
    ipcErrorWrapper(revokeCorePermission)(cores)
  )
  ipcMain.handle('checkElevateTask', () => ipcErrorWrapper(checkElevateTask)())
  ipcMain.handle('deleteElevateTask', () => ipcErrorWrapper(deleteElevateTask)())
  ipcMain.handle('serviceStatus', () => ipcErrorWrapper(serviceStatus)())
  ipcMain.handle('testServiceConnection', () => ipcErrorWrapper(testServiceConnection)())
  ipcMain.handle('initService', () => ipcErrorWrapper(initService)())
  ipcMain.handle('installService', () => ipcErrorWrapper(installService)())
  ipcMain.handle('uninstallService', () => ipcErrorWrapper(uninstallService)())
  ipcMain.handle('startService', () => ipcErrorWrapper(startService)())
  ipcMain.handle('restartService', () => ipcErrorWrapper(restartService)())
  ipcMain.handle('stopService', () => ipcErrorWrapper(stopService)())
  ipcMain.handle('findSystemMihomo', () => findSystemMihomo())
  ipcMain.handle('getFilePath', (_e, ext) => getFilePath(ext))
  ipcMain.handle('readTextFile', (_e, filePath) => ipcErrorWrapper(readTextFile)(filePath))
  ipcMain.handle('getRuntimeConfigStr', ipcErrorWrapper(getRuntimeConfigStr))
  ipcMain.handle('getRawProfileStr', ipcErrorWrapper(getRawProfileStr))
  ipcMain.handle('getCurrentProfileStr', ipcErrorWrapper(getCurrentProfileStr))
  ipcMain.handle('getRuntimeConfig', ipcErrorWrapper(getRuntimeConfig))
  ipcMain.handle('getEffectivePorts', ipcErrorWrapper(getEffectivePorts))
  ipcMain.handle('downloadAndInstallUpdate', (_e, version) =>
    ipcErrorWrapper(downloadAndInstallUpdate)(version)
  )
  ipcMain.handle('checkUpdate', ipcErrorWrapper(checkUpdate))
  ipcMain.handle('cancelUpdate', ipcErrorWrapper(cancelUpdate))
  ipcMain.handle('getVersion', () => app.getVersion())
  ipcMain.handle('platform', () => process.platform)
  ipcMain.handle('openUWPTool', ipcErrorWrapper(openUWPTool))
  ipcMain.handle('setupFirewall', ipcErrorWrapper(setupFirewall))
  ipcMain.handle('getInterfaces', getInterfaces)
  ipcMain.handle('registerShortcut', (_e, oldShortcut, newShortcut, action) =>
    ipcErrorWrapper(registerShortcut)(oldShortcut, newShortcut, action)
  )
  ipcMain.handle('setNativeTheme', (_e, theme) => {
    setNativeTheme(theme)
  })
  ipcMain.handle('setTitleBarOverlay', (_e, overlay) =>
    ipcErrorWrapper(async (overlay): Promise<void> => {
      if (typeof mainWindow?.setTitleBarOverlay === 'function') {
        mainWindow.setTitleBarOverlay(overlay)
      }
    })(overlay)
  )
  ipcMain.handle('setAlwaysOnTop', (_e, alwaysOnTop) => {
    mainWindow?.setAlwaysOnTop(alwaysOnTop)
  })
  ipcMain.handle('isAlwaysOnTop', () => {
    return mainWindow?.isAlwaysOnTop()
  })
  ipcMain.handle('showTrayIcon', () => ipcErrorWrapper(showTrayIcon)())
  ipcMain.handle('closeTrayIcon', () => ipcErrorWrapper(closeTrayIcon)())
  ipcMain.handle('updateTrayIcon', () => ipcErrorWrapper(updateTrayIcon)())
  ipcMain.handle('changeConnectionMethod', (_e, to) => ipcErrorWrapper(changeConnectionMethod)(to))
  ipcMain.handle('setConnected', (_e, enable) => ipcErrorWrapper(setConnected)(enable === true))
  ipcMain.handle('connectedSince', () => ({ since: connectedSince() }))
  // Noctur: the number of the running core start, for a window that loads after it.
  ipcMain.handle('coreRun', () => coreRun())
  // Noctur: whether a test the app starts by itself may run now (noctur/auto-test.ts).
  ipcMain.handle('nocturAutoTest', () => takeAutoTestSlot())
  ipcMain.handle('setConnectionMethodEnabled', (_e, method, enable) => {
    if (method !== 'tun' && method !== 'sysproxy')
      return { invokeError: `unknown connection method: ${method}` }
    return ipcErrorWrapper(setMethodEnabled)(method, enable === true)
  })
  ipcMain.handle('setDockVisible', (_e, visible: boolean) => setDockVisible(visible))
  ipcMain.handle('showMainWindow', showMainWindow)
  ipcMain.handle('closeMainWindow', closeMainWindow)
  ipcMain.handle('triggerMainWindow', triggerMainWindow)
  ipcMain.handle('showFloatingWindow', () => ipcErrorWrapper(showFloatingWindow)())
  ipcMain.handle('closeFloatingWindow', () => ipcErrorWrapper(closeFloatingWindow)())
  ipcMain.handle('showContextMenu', () => ipcErrorWrapper(showContextMenu)())
  ipcMain.handle('openFile', (_e, id) => openFile(id))
  ipcMain.handle('openDevTools', () => {
    mainWindow?.webContents.openDevTools()
  })
  ipcMain.handle('createHeapSnapshot', () => {
    v8.writeHeapSnapshot(path.join(logDir(), `${Date.now()}.heapsnapshot`))
  })
  ipcMain.handle('getUserAgent', () => ipcErrorWrapper(getUserAgent)())
  ipcMain.handle('getAppName', (_e, appPath) => ipcErrorWrapper(getAppName)(appPath))
  ipcMain.handle('getImageDataURL', (_e, url) => ipcErrorWrapper(getImageDataURL)(url))
  ipcMain.handle('getIconDataURL', (_e, appPath) => ipcErrorWrapper(getIconDataURL)(appPath))
  ipcMain.handle('resolveThemes', () => ipcErrorWrapper(resolveThemes)())
  ipcMain.handle('fetchThemes', () => ipcErrorWrapper(fetchThemes)())
  ipcMain.handle('importThemes', (_e, file) => ipcErrorWrapper(importThemes)(file))
  ipcMain.handle('readTheme', (_e, theme) => ipcErrorWrapper(readTheme)(theme))
  ipcMain.handle('writeTheme', (_e, theme, css) => ipcErrorWrapper(writeTheme)(theme, css))
  ipcMain.handle('applyTheme', (_e, theme) => ipcErrorWrapper(applyTheme)(theme))
  ipcMain.handle('copyEnv', (_e, type) => ipcErrorWrapper(copyEnv)(type))
  ipcMain.handle('alert', (_e, msg) => {
    showError('Noctur', msg)
  })
  ipcMain.handle('resetAppConfig', resetAppConfig)
  ipcMain.handle('relaunchApp', () => {
    setNotQuitDialog()
    app.relaunch()
    app.quit()
  })
  ipcMain.handle('quitWithoutCore', ipcErrorWrapper(quitWithoutCore))
  ipcMain.handle('startNetworkDetection', ipcErrorWrapper(startNetworkDetection))
  ipcMain.handle('stopNetworkDetection', ipcErrorWrapper(stopNetworkDetection))
  ipcMain.handle('quitApp', () => app.quit())
  ipcMain.handle('notDialogQuit', () => {
    setNotQuitDialog()
    app.quit()
  })
  ipcMain.handle('setLanguage', async (_e, lang: string) => {
    setLanguage(lang)
    // Noctur: saved so the next start uses it before the window loads (utils/i18n.ts pickLanguage).
    if ((await getAppConfig()).language !== lang) await patchAppConfig({ language: lang })
    ipcMain.emit('updateTrayMenu')
    await updateApplicationMenu()
  })
  ipcMain.handle('windowMinimize', () => {
    mainWindow?.minimize()
  })
  ipcMain.handle('windowMaximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
  })
  ipcMain.handle('windowClose', () => {
    mainWindow?.close()
  })
  ipcMain.handle('windowIsMaximized', () => {
    return mainWindow?.isMaximized() ?? false
  })
  ipcMain.handle('needsFirstRunAdmin', () => needsFirstRunAdmin)
  ipcMain.handle('declineElevation', () =>
    ipcErrorWrapper(async () => {
      await declineElevation()
      setNeedsFirstRunAdmin(false)
      safeSend(mainWindow, 'appConfigUpdated')
    })()
  )
  ipcMain.handle('restartAsAdmin', async () => {
    if (process.platform !== 'win32') return false
    // Noctur: ask for the elevated start while this window is in front, and quit only after it
    // succeeded (noctur/admin-relaunch.ts). Quitting first and asking from a hidden background
    // process can leave nothing running.
    const log = (line: string): Promise<void> =>
      appendFile(logPath(), `[Elevation]: ${line}\n`).catch(() => {})
    const { execFile } = await import('child_process')
    const args = elevatedArgs(process.pid)
    const script = elevatedStartScript(process.execPath, args)
    await log('asking for the elevated start')
    try {
      await promisify(execFile)(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { windowsHide: true, timeout: 120000 }
      )
    } catch (error) {
      // A cancelled prompt counts as declining: system proxy mode, no question on every launch.
      await log(`elevated start failed or was cancelled: ${error}`)
      await declineElevation()
      setNeedsFirstRunAdmin(false)
      safeSend(mainWindow, 'appConfigUpdated')
      return false
    }
    await log('elevated copy started, quitting this one')
    await patchAppConfig({ elevationDeclined: false }).catch(() => {})
    setNotQuitDialog()
    // The quit below ends with an explicit exit within about 4.5 s (noctur/shutdown-sequence.ts),
    // including a forced kill of a core that does not stop. This is only a last resort in case the
    // quit never starts; the elevated copy waits up to 15 s for this process.
    setTimeout(() => app.exit(), 8000)
    app.quit()
    return true
  })
}
