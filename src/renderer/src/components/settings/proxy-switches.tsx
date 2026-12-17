import React from 'react'
import { toast } from 'sonner'
import SettingCard from '../base/base-setting-card'
import SettingItem from '../base/base-setting-item'
import { Button } from '@renderer/components/ui/button'
import { Switch } from '@renderer/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@renderer/components/ui/tabs'
import { useControledMihomoConfig } from '@renderer/hooks/use-controled-mihomo-config'
import { useAppConfig } from '@renderer/hooks/use-app-config'
import { setConnectionMethodEnabled, updateTrayIcon } from '@renderer/utils/ipc'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Settings } from 'lucide-react'
import { useConnection } from '@renderer/noctur/use-connection'

const ProxySwitches: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { controledMihomoConfig } = useControledMihomoConfig()
  const { tun } = controledMihomoConfig || {}
  const { appConfig } = useAppConfig()
  // Noctur: Main Switch changes the method the way the sidebar does, reconnecting when connected.
  const { changeMethod } = useConnection()
  const {
    sysProxy,
    proxyMode = false,
    mainSwitchMode = 'tun'
  } = appConfig || {}
  const { enable: writeSysProxy = true, mode } = sysProxy || {}
  const { 'mixed-port': mixedPort } = controledMihomoConfig || {}
  const sysProxyDisabled = mixedPort == 0

  return (
    <SettingCard>
      <SettingItem title={t('settings.advanced.mainSwitch')} divider>
        <Tabs
          value={mainSwitchMode}
          onValueChange={changeMethod}
        >
          <TabsList>
            <TabsTrigger value="tun">{t('settings.advanced.mainSwitchTun')}</TabsTrigger>
            <TabsTrigger value="sysproxy">{t('settings.advanced.mainSwitchProxyMode')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </SettingItem>
      <SettingItem
        title={t('sider.virtualInterface')}
        actions={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('guide.tunSettings')}
            onClick={() => navigate('/tun')}
          >
            <Settings className="text-lg" />
          </Button>
        }
        divider
      >
        <Switch
          checked={tun?.enable}
          onCheckedChange={async (enable: boolean) => {
            try {
              await setConnectionMethodEnabled('tun', enable)
            } catch (e) {
              toast.error(`${e}`)
            }
            window.electron.ipcRenderer.send('updateFloatingWindow')
            window.electron.ipcRenderer.send('updateTrayMenu')
            await updateTrayIcon()
          }}
        />
      </SettingItem>
      <SettingItem
        title={t('sider.proxyMode')}
        actions={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t('guide.sysProxySettings')}
            onClick={() => navigate('/sysproxy')}
          >
            <Settings className="text-lg" />
          </Button>
        }
      >
        <Switch
          checked={proxyMode}
          disabled={writeSysProxy && mode == 'manual' && sysProxyDisabled}
          onCheckedChange={async (enable: boolean) => {
            if (enable && writeSysProxy && mode == 'manual' && sysProxyDisabled) return
            try {
              await setConnectionMethodEnabled('sysproxy', enable)
              window.electron.ipcRenderer.send('updateFloatingWindow')
              window.electron.ipcRenderer.send('updateTrayMenu')
              await updateTrayIcon()
            } catch (e) {
              toast.error(`${e}`)
            }
          }}
        />
      </SettingItem>
    </SettingCard>
  )
}

export default ProxySwitches
