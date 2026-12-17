import { FORK } from '@renderer/fork'
import { useTheme } from 'next-themes'
import React, { useEffect, useRef, useState } from 'react'
import { NavigateFunction, useLocation, useNavigate, useRoutes } from 'react-router-dom'
import './i18n'
import { useTranslation } from 'react-i18next'
import routes from '@renderer/routes'
import { useAppConfig } from '@renderer/hooks/use-app-config'
import {
  applyTheme,
  declineElevation,
  needsFirstRunAdmin,
  restartAsAdmin,
  setNativeTheme,
  takePendingErrors
} from '@renderer/utils/ipc'
import { platform } from '@renderer/utils/init'
import ConfirmModal from '@renderer/components/base/base-confirm'
import { SidebarProvider } from '@renderer/components/ui/sidebar'
import HwidLimitAlert from '@renderer/components/profiles/hwid-limit-alert'
import WindowControls from '@renderer/components/window-controls'
import mapDark from '@renderer/assets/map_darktheme.svg'
import mapLight from '@renderer/assets/map_lighttheme.svg'
import Background, { resolveBackground } from '@renderer/noctur/background'
import LiquidGlass from '@renderer/noctur/glass/glass'
import { glassOn } from '@renderer/noctur/glass/glass-on'
import { errorToast } from '@renderer/noctur/error-toast'
import NocturSidebar from '@renderer/noctur/sidebar'
import { applyPalette, DEFAULT_PALETTE } from '@renderer/noctur/palettes'
import { attachCardLight } from '@renderer/noctur/card-light'
import { attachConnectionsStore } from '@renderer/store/connections-store'
import { attachTrafficStore } from '@renderer/store/traffic-store'
import { attachLogsStore } from '@renderer/store/logs-store'
import { attachUpdaterStore } from '@renderer/store/updater-store'
import { attachCoreLifecycleStore } from '@renderer/store/core-lifecycle-store'
import { TriangleAlert } from 'lucide-react'

let navigate: NavigateFunction

const App: React.FC = () => {
  const { t } = useTranslation()
  const { appConfig } = useAppConfig()
  const {
    appTheme = 'system',
    customTheme,
    palette = DEFAULT_PALETTE,
    background,
    backgroundFps
  } = appConfig || {}
  const bgKind = resolveBackground(background)
  const liquid = glassOn(appConfig, bgKind)
  // Noctur palettes apply unless an imported custom theme is chosen.
  const paletteActive = !customTheme || customTheme === 'default.css'
  const { setTheme, systemTheme, resolvedTheme } = useTheme()
  const mapBg = resolvedTheme === 'dark' ? mapDark : mapLight
  navigate = useNavigate()
  const location = useLocation()
  const isHome = location.pathname === '/' || location.pathname.includes('/home')
  const page = useRoutes(routes)

  useEffect(() => {
    const detachConnections = attachConnectionsStore()
    const detachTraffic = attachTrafficStore()
    const detachLogs = attachLogsStore()
    const detachUpdater = attachUpdaterStore()
    const detachCoreLifecycle = attachCoreLifecycleStore()
    const detachCardLight = attachCardLight()
    return (): void => {
      detachCardLight()
      detachConnections()
      detachTraffic()
      detachLogs()
      detachUpdater()
      detachCoreLifecycle()
    }
  }, [])

  useEffect(() => {
    if (!appConfig) return
    const tourShown = window.localStorage.getItem('tourShown')
    if (!tourShown) {
      import('@renderer/utils/driver').then(({ startTour }) => {
        startTour(navigate, {
          onMainGuideCompleted: (): void => {
            window.localStorage.setItem('tourShown', 'true')
          }
        })
      })
    }
  }, [!!appConfig])

  useEffect(() => {
    setNativeTheme(appTheme)
    setTheme(appTheme)
  }, [appTheme, systemTheme])

  useEffect(() => {
    applyTheme(customTheme || 'default.css')
  }, [customTheme])

  useEffect(() => {
    applyPalette(paletteActive ? palette : null)
  }, [palette, paletteActive])

  // Noctur: the theme is applied above, so the first-paint cover from index.html is removed, and
  // the main process shows the window on this message. Two animation frames: the first draws the
  // theme, and the second runs after that frame is done.
  useEffect(() => {
    if (!appConfig) return
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        document.getElementById('noctur-first-paint')?.remove()
        window.electron.ipcRenderer.send('nocturFirstFrame')
      })
    )
  }, [!!appConfig])

  const [showQuitConfirm, setShowQuitConfirm] = useState(false)
  const [showProfileInstallConfirm, setShowProfileInstallConfirm] = useState(false)
  const [showAdminRequired, setShowAdminRequired] = useState(false)
  const adminRestartRequestedRef = useRef(false)
  const profileInstallConfirmedRef = useRef(false)
  const [profileInstallData, setProfileInstallData] = useState<{
    url: string
    name?: string | null
  }>()

  useEffect(() => {
    const handleShowQuitConfirm = (): void => {
      setShowQuitConfirm(true)
    }
    const handleShowProfileInstallConfirm = (
      _event: unknown,
      data: { url: string; name?: string | null }
    ): void => {
      profileInstallConfirmedRef.current = false
      setProfileInstallData(data)
      setShowProfileInstallConfirm(true)
    }

    window.electron.ipcRenderer.on('show-quit-confirm', handleShowQuitConfirm)
    window.electron.ipcRenderer.on('show-profile-install-confirm', handleShowProfileInstallConfirm)

    const handleShowError = (
      _event: unknown,
      title: string,
      message: string,
      supportUrl?: string
    ): void => {
      errorToast(title, message, supportUrl)
    }
    window.electron.ipcRenderer.on('showError', handleShowError)
    // Errors from before this window listened, such as a failed first core start.
    takePendingErrors().then((errors) => {
      for (const e of errors) errorToast(e.title, e.message, e.supportUrl)
    })

    const handleNeedsAdminSetup = (): void => {
      setShowAdminRequired(true)
    }
    window.electron.ipcRenderer.on('needs-admin-setup', handleNeedsAdminSetup)

    if (platform === 'win32') {
      needsFirstRunAdmin().then((needs) => {
        if (needs) setShowAdminRequired(true)
      })
    }

    return (): void => {
      window.electron.ipcRenderer.removeAllListeners('show-quit-confirm')
      window.electron.ipcRenderer.removeAllListeners('show-profile-install-confirm')
      window.electron.ipcRenderer.removeAllListeners('needs-admin-setup')
      window.electron.ipcRenderer.removeAllListeners('showError')
    }
  }, [])

  const handleQuitConfirm = (confirmed: boolean): void => {
    setShowQuitConfirm(false)
    window.electron.ipcRenderer.send('quit-confirm-result', confirmed)
  }

  const handleProfileInstallConfirm = (confirmed: boolean): void => {
    setShowProfileInstallConfirm(false)
    window.electron.ipcRenderer.send('profile-install-confirm-result', confirmed)
  }

  return (
    <SidebarProvider
      defaultOpen={false}
      className="relative w-full h-screen overflow-hidden"
      style={
        paletteActive
          ? undefined
          : { backgroundColor: resolvedTheme === 'dark' ? '#080F16' : '#C5D4F1' }
      }
    >
      {paletteActive ? (
        <Background
          kind={bgKind}
          palette={palette}
          dark={resolvedTheme !== 'light'}
          fps={backgroundFps}
          liquid={liquid}
        />
      ) : (
        <img
          src={mapBg}
          alt=""
          className={`pointer-events-none absolute inset-0 opacity-65 w-full h-full object-cover z-0 transition-[filter] duration-500 ${
            isHome ? '' : 'blur-3xl'
          }`}
        />
      )}
      <LiquidGlass on={liquid} />
      {showQuitConfirm && (
        <ConfirmModal
          title={t('modal.confirmQuit')}
          description={
            <div>
              <p className="text-sm text-foreground mt-2">{t('modal.quitWarning')}</p>
              <p className="text-sm text-(--noctur-fg2) mt-1">
                {t('modal.quickQuitHint')} {platform === 'darwin' ? '⌘Q' : 'Ctrl+Q'}{' '}
                {t('modal.canQuitDirectly')}
              </p>
            </div>
          }
          confirmText={t('common.quit')}
          cancelText={t('common.cancel')}
          danger
          onChange={(open) => {
            if (!open) {
              handleQuitConfirm(false)
            }
          }}
          onConfirm={() => handleQuitConfirm(true)}
        />
      )}
      {showProfileInstallConfirm && profileInstallData && (
        <ConfirmModal
          title={t('modal.confirmImportProfile')}
          description={
            <div className="max-w-md">
              <p className="text-sm text-(--noctur-fg2) mb-2">
                {t('modal.nameLabel')}
                {profileInstallData.name || t('common.unnamed')}
              </p>
              <p className="text-sm text-(--noctur-fg2) mb-2 truncate">
                {t('modal.linkLabel')}
                {profileInstallData.url}
              </p>
              <p className="text-sm text-(--noctur-warn) font-medium mt-2 text-balance">
                <TriangleAlert
                  className="inline size-4 mr-1.5 -mt-0.5 text-(--noctur-warn)"
                  aria-hidden
                />
                {t('modal.ensureTrustedSource')}
              </p>
            </div>
          }
          confirmText={t('common.import')}
          cancelText={t('common.cancel')}
          onChange={(open) => {
            if (!open) {
              handleProfileInstallConfirm(profileInstallConfirmedRef.current)
              profileInstallConfirmedRef.current = false
            }
          }}
          onConfirm={() => {
            profileInstallConfirmedRef.current = true
          }}
          className="min-w-lg guide-profile-install-modal"
        />
      )}
      {showAdminRequired && (
        <ConfirmModal
          title={t('modal.adminRequired')}
          description={
            <div>
              <p className="text-sm">{t('modal.adminRequiredDesc')}</p>
            </div>
          }
          confirmText={t('modal.restartAsAdmin')}
          cancelText={t('modal.continueWithoutAdmin')}
          onChange={(open) => {
            if (!open) {
              setShowAdminRequired(false)
              // Dismissing the dialog means the user declines: remember it so the app stops
              // asking on every launch and falls back to system proxy only.
              if (!adminRestartRequestedRef.current) {
                declineElevation().catch(() => {})
              }
              adminRestartRequestedRef.current = false
            }
          }}
          onConfirm={async () => {
            adminRestartRequestedRef.current = true
            await restartAsAdmin()
          }}
          className="guide-admin-required-modal"
        />
      )}
      <HwidLimitAlert />
      {platform === 'darwin' && !FORK.nativeWindowButtons && (
        <div className="fixed top-0.5 -left-1 h-14.25 flex items-center pl-3 z-100 app-drag">
          <WindowControls />
        </div>
      )}
      <NocturSidebar />
      <div className="relative z-10 main grow h-full overflow-y-auto">{page}</div>
    </SidebarProvider>
  )
}

export default App
