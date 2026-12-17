import { Button } from '@renderer/components/ui/button'
import BasePage from '@renderer/components/base/base-page'
import GeneralConfig from '@renderer/components/settings/general-config'
import AdvancedSettings from '@renderer/components/settings/advanced-settings'
import Actions from '@renderer/components/settings/actions'
import ShortcutConfig from '@renderer/components/settings/shortcut-config'
import AppearanceConfig from '@renderer/components/settings/appearance-confis'
import ProxySwitches from '@renderer/components/settings/proxy-switches'
import { useTranslation } from 'react-i18next'
import { Github } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

// Noctur: one page with a section index on the left.
const SECTIONS = [
  { id: 'connection', label: 'noctur.settings.connection' },
  { id: 'general', label: 'noctur.settings.general' },
  { id: 'appearance', label: 'noctur.settings.appearance' },
  { id: 'advanced', label: 'noctur.settings.advanced' },
  { id: 'shortcuts', label: 'noctur.settings.shortcuts' },
  { id: 'about', label: 'noctur.settings.about' }
]

const Settings: React.FC = () => {
  const { t } = useTranslation()
  const [showHiddenSettings, setShowHiddenSettings] = useState(false)
  const [current, setCurrent] = useState('connection')
  const navRef = useRef<HTMLElement>(null)
  // After a click, keep the clicked section highlighted while the page scrolls to it: until the
  // scroll ends (scrollend), at most a few seconds in case no scroll follows. A fixed delay could end
  // before a long smooth scroll does, and the index would jump to a section passing by and back.
  const clickedUntil = useRef(0)

  // Highlight the section whose heading has passed the top of the page; the last one at the bottom.
  useEffect(() => {
    const scroller = navRef.current?.closest('.noctur-content') as HTMLElement | null
    if (!scroller) return
    const update = (): void => {
      if (Date.now() < clickedUntil.current) return
      // Headings pass under the top bar, so count from its lower edge (base-page.tsx).
      const top =
        scroller.getBoundingClientRect().top + (parseFloat(getComputedStyle(scroller).paddingTop) || 0)
      let active = SECTIONS[0].id
      for (const sec of SECTIONS) {
        const el = document.getElementById(`set-${sec.id}`)
        if (el && el.getBoundingClientRect().top - top <= 80) active = sec.id
      }
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) {
        active = SECTIONS[SECTIONS.length - 1].id
      }
      setCurrent(active)
    }
    const settled = (): void => {
      clickedUntil.current = 0
      update()
    }
    scroller.addEventListener('scroll', update, { passive: true })
    scroller.addEventListener('scrollend', settled)
    update()
    return (): void => {
      scroller.removeEventListener('scroll', update)
      scroller.removeEventListener('scrollend', settled)
    }
  }, [])

  return (
    <BasePage
      title={t('pages.settings.title')}
      header={
        <>
          <Button
            size="icon-sm"
            variant="ghost"
            className="app-nodrag"
            title={t('pages.settings.githubRepo')}
            onClick={() => {
              window.open('https://github.com/Derpcrawler/noctur')
            }}
          >
            <Github className="text-lg" />
          </Button>
        </>
      }
    >
      <div className="noctur-settings">
        <nav ref={navRef} className="noctur-subnav" aria-label={t('pages.settings.sections')}>
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              aria-current={current === sec.id}
              onClick={() => {
                setCurrent(sec.id)
                clickedUntil.current = Date.now() + 3000
                requestAnimationFrame(() =>
                  document
                    .getElementById(`set-${sec.id}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                )
              }}
            >
              {t(sec.label)}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          <div id="set-connection">
            <h3 className="noctur-sec-title">{t('noctur.settings.connection')}</h3>
            <ProxySwitches />
          </div>
          <div id="set-general">
            <h3 className="noctur-sec-title">{t('noctur.settings.general')}</h3>
            <GeneralConfig showHiddenSettings={showHiddenSettings} />
          </div>
          <div id="set-appearance">
            <AppearanceConfig showHiddenSettings={showHiddenSettings} />
          </div>
          <div id="set-advanced">
            <AdvancedSettings showHiddenSettings={showHiddenSettings} />
          </div>
          <div id="set-shortcuts">
            <ShortcutConfig />
          </div>
          <div id="set-about">
            <h3 className="noctur-sec-title">{t('noctur.settings.about')}</h3>
            <Actions
              showHiddenSettings={showHiddenSettings}
              onUnlockHiddenSettings={() => setShowHiddenSettings(true)}
            />
            {/* Noctur: GPL-3.0 credits, shown on every platform. */}
            <p className="noctur-credits">{t('noctur.about.credits')}</p>
          </div>
        </div>
      </div>
    </BasePage>
  )
}

export default Settings
