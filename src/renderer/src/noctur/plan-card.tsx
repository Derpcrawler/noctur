import React from 'react'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { TFunction } from 'i18next'
import { RefreshCcw } from 'lucide-react'
import { Spinner } from '@renderer/components/ui/spinner'
import PlanMoon from './plan-moon'

// Noctur: Home's plan card. It shows the profile's logo (the moon when the provider sends none),
// its name, the provider's announcement, the update time and interval, the support link, the
// traffic left with its share and the end date with the days left, then the usage bar; the
// renewal notice can take the place of the numbers. The Profiles list (profiles/profile-item.tsx)
// shows the same figures in compact rows and shares formatBytes and intervalLabel.

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 1 ? 1 : 0)} ${units[i]}`
}

/** "6h", "1d", "30m" for an update interval in minutes; null when there is none. */
export function intervalLabel(minutes: number, t: TFunction): string | null {
  if (minutes <= 0) return null
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)}${t('profile.dayShort')}`
  if (minutes >= 60) return `${Math.floor(minutes / 60)}${t('profile.hourShort')}`
  return `${minutes}${t('profile.minuteShort')}`
}

interface Props {
  profile: ProfileItem
  updating?: boolean
  onUpdate?: () => void
  // Shown in place of the numbers and the bar (the renewal notice).
  notice?: React.ReactNode
}

const PlanCard: React.FC<Props> = ({ profile, updating = false, onUpdate, notice }) => {
  const { t } = useTranslation()
  const remote = profile.type === 'remote'

  const sub = profile.extra
  const used = (sub?.upload ?? 0) + (sub?.download ?? 0)
  const total = sub?.total ?? 0
  const left = total > 0 ? Math.max(0, total - used) : 0
  const share = total > 0 ? Math.min(1, used / total) : 0
  const expire = sub?.expire ?? 0
  const expireDate = expire > 0 ? dayjs.unix(expire).format('ll') : '∞'
  const daysLeft = expire > 0 ? Math.max(0, dayjs.unix(expire).diff(dayjs(), 'day')) : 0

  // "Updated 5 min ago · every 6 h" (remote profiles only).
  const updated = remote && profile.updated ? dayjs(profile.updated).fromNow() : null
  const every = remote ? intervalLabel(profile.interval ?? 0, t) : null
  let supportHref: string | null = null
  try {
    supportHref = profile.supportUrl ? new URL(profile.supportUrl).toString() : null
  } catch {
    supportHref = null
  }

  return (
    <section className="noctur-card nh-plan" data-guide="home-profile-header">
      <div className="nh-plan-row">
        <div className="nh-plan-id">
          <span className="nh-logo">
            {profile.logo ? (
              <img
                src={profile.logo}
                alt=""
                onError={(e) => {
                  ;(e.target as HTMLImageElement).style.display = 'none'
                }}
              />
            ) : (
              <PlanMoon />
            )}
          </span>
          <div className="min-w-0">
            <div className="nh-plan-name">
              <span className="truncate">{profile.name}</span>
              {remote && onUpdate && (
                <button type="button" className="nh-link" onClick={onUpdate} disabled={updating}>
                  {updating ? <Spinner className="size-3" /> : <RefreshCcw className="size-3" />}
                  {t('common.update')}
                </button>
              )}
            </div>
            {profile.announce && (
              <div data-guide="home-profile-announce" className="nh-muted nh-announce">
                {profile.announce}
              </div>
            )}
            {(updated || every || supportHref) && (
              <div className="nh-muted nh-plan-meta">
                {updated && <span>{t('noctur.home.updated', { time: updated })}</span>}
                {every && <span>{t('noctur.profile.every', { interval: every })}</span>}
                {supportHref && (
                  <button
                    data-guide="home-support-link"
                    type="button"
                    className="nh-underline"
                    onClick={() => open(supportHref)}
                  >
                    {t('pages.profiles.support')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        {sub && !notice && (
          <>
            <div className="nh-plan-stat">
              <span className="nh-muted">{t('noctur.home.trafficLeft')}</span>
              <b>
                {total > 0 ? (
                  <>
                    {formatBytes(left)}
                    <span className="nh-pct">{Math.round((1 - share) * 100)}%</span>
                  </>
                ) : (
                  '∞'
                )}
              </b>
            </div>
            <div className="nh-plan-stat">
              <span className="nh-muted">
                {expire > 0 ? t('noctur.home.daysLeft', { count: daysLeft }) : t('noctur.home.plan')}
              </span>
              <b>{expireDate}</b>
            </div>
          </>
        )}
      </div>
      {sub && !notice && total > 0 && (
        <>
          <div className="nh-bar">
            <i style={{ width: `${share * 100}%` }} />
          </div>
          <div className="nh-muted">
            {t('noctur.home.used', { used: formatBytes(used), total: formatBytes(total) })}
          </div>
        </>
      )}
      {sub && notice}
    </section>
  )
}

export default PlanCard
