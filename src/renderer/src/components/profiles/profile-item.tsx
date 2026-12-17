import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { cn } from '@renderer/lib/utils'
import { useTranslation } from 'react-i18next'
import React, { useEffect, useMemo, useState } from 'react'
import EditFileModal from './edit-file-modal'
import EditRulesModal from './edit-rules-modal'
import EditInfoModal from './edit-info-modal'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { openFile } from '@renderer/utils/ipc'
import PlanMoon from '@renderer/noctur/plan-moon'
import { formatBytes, intervalLabel } from '@renderer/noctur/plan-card'
import { Spinner } from '@renderer/components/ui/spinner'
import dayjs from 'dayjs'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle
} from '@renderer/components/ui/alert-dialog'
import {
  EllipsisVertical,
  ExternalLink,
  FileText,
  FolderOpen,
  HeadsetIcon,
  ListTree,
  Pencil,
  RefreshCcw,
  Trash2
} from 'lucide-react'

interface Props {
  info: ProfileItem
  isCurrent: boolean
  addProfileItem: (item: Partial<ProfileItem>) => Promise<void>
  updateProfileItem: (item: ProfileItem) => Promise<void>
  removeProfileItem: (id: string) => Promise<void>
  onClick: () => Promise<void>
  switching: boolean
}

interface MenuItem {
  key: string
  label: string
  icon: React.ReactNode
  showDivider: boolean
  variant: 'default' | 'destructive'
}

const ProfileItem: React.FC<Props> = (props) => {
  const { t } = useTranslation()
  const {
    info,
    addProfileItem,
    removeProfileItem,
    updateProfileItem,
    onClick,
    isCurrent,
    switching
  } = props
  const [updating, setUpdating] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [openInfoEditor, setOpenInfoEditor] = useState(false)
  const [openFileEditor, setOpenFileEditor] = useState(false)
  const [openRulesEditor, setOpenRulesEditor] = useState(false)
  const {
    attributes,
    listeners,
    setNodeRef,
    transform: tf,
    transition,
    isDragging
  } = useSortable({
    id: info.id
  })
  const transform = tf ? { x: tf.x, y: tf.y, scaleX: 1, scaleY: 1 } : null
  const [disableSelect, setDisableSelect] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const menuItems: MenuItem[] = useMemo(() => {
    const list: MenuItem[] = []
    if (info.home) {
      list.push({
        key: 'home',
        label: t('profile.homepage'),
        icon: <ExternalLink />,
        showDivider: false,
        variant: 'default'
      })
    }
    if (info.supportUrl) {
      list.push({
        key: 'support',
        label: t('profile.support'),
        icon: <HeadsetIcon />,
        showDivider: false,
        variant: 'default'
      })
    }
    list.push(
      {
        key: 'edit-info',
        label: t('profile.editInfo'),
        icon: <Pencil />,
        showDivider: false,
        variant: 'default'
      },
      {
        key: 'edit-file',
        label: t('profile.editFile'),
        icon: <FileText />,
        showDivider: false,
        variant: 'default'
      },
      {
        key: 'edit-rules',
        label: t('profile.editRule'),
        icon: <ListTree />,
        showDivider: false,
        variant: 'default'
      },
      {
        key: 'open-file',
        label: t('profile.openFile'),
        icon: <FolderOpen />,
        showDivider: true,
        variant: 'default'
      },
      {
        key: 'delete',
        label: t('profile.delete'),
        icon: <Trash2 />,
        showDivider: false,
        variant: 'destructive'
      }
    )
    return list
  }, [info, t])

  const onMenuAction = async (key: string): Promise<void> => {
    switch (key) {
      case 'update': {
        setUpdating(true)
        try {
          await addProfileItem(info)
        } finally {
          setUpdating(false)
        }
        break
      }
      case 'edit-info': {
        setOpenInfoEditor(true)
        break
      }
      case 'edit-file': {
        setOpenFileEditor(true)
        break
      }
      case 'edit-rules': {
        setOpenRulesEditor(true)
        break
      }
      case 'open-file': {
        openFile(info.id)
        break
      }
      case 'delete': {
        setConfirmOpen(true)
        break
      }
      case 'home': {
        open(info.home)
        break
      }
      case 'support': {
        open(info.supportUrl)
        break
      }
    }
  }

  useEffect(() => {
    if (isDragging) {
      setTimeout(() => setDisableSelect(true), 100)
    } else {
      setTimeout(() => setDisableSelect(false), 100)
    }
  }, [isDragging])

  const handleSelect = (): void => {
    if (disableSelect || switching) return
    setSelecting(true)
    onClick().finally(() => setSelecting(false))
  }

  // Noctur: one row of the Profiles list (fork-theme.css, .np-*). A click anywhere selects the
  // profile and the row drags to reorder. The profile in use has the filled mark and aria-current.
  // The traffic and date columns have fixed widths so they line up from row to row; a narrow window
  // drops the date column first, then the update time's companions and the action labels.
  const remote = info.type === 'remote'
  const sub = info.extra
  const used = (sub?.upload ?? 0) + (sub?.download ?? 0)
  const total = sub?.total ?? 0
  const left = total > 0 ? Math.max(0, total - used) : 0
  const share = total > 0 ? Math.min(1, used / total) : 0
  const expire = sub?.expire ?? 0
  const every = remote ? intervalLabel(info.interval ?? 0, t) : null
  const changed = info.updated ? dayjs(info.updated).fromNow() : null
  const stop = (e: React.SyntheticEvent): void => e.stopPropagation()

  return (
    <>
      {openFileEditor && <EditFileModal id={info.id} onClose={() => setOpenFileEditor(false)} />}
      {openRulesEditor && <EditRulesModal id={info.id} onClose={() => setOpenRulesEditor(false)} />}
      {openInfoEditor && (
        <EditInfoModal
          item={info}
          isCurrent={isCurrent}
          onClose={() => setOpenInfoEditor(false)}
          updateProfileItem={updateProfileItem}
        />
      )}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 className="size-8 text-destructive" />
            </AlertDialogMedia>
            <AlertDialogTitle>{t('profile.confirmDeleteProfile')}</AlertDialogTitle>
            <AlertDialogDescription className="truncate max-w-3xs">
              {info.name}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setTimeout(() => removeProfileItem(info.id), 200)
              }}
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-label={info.name}
        aria-current={isCurrent ? 'true' : undefined}
        aria-busy={selecting || switching}
        onClick={handleSelect}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            handleSelect()
          }
        }}
        style={{
          transform: CSS.Transform.toString(transform),
          transition,
          zIndex: isDragging ? 'calc(infinity)' : undefined
        }}
        className={cn('np-row', isCurrent && 'on', selecting && 'opacity-60', switching && 'cursor-wait')}
      >
        <span className="np-mark" title={isCurrent ? t('noctur.profile.inUse') : undefined} aria-hidden />
        <span className="np-logo" aria-hidden>
          {!remote ? (
            <FileText strokeWidth={1.5} />
          ) : info.logo ? (
            <img
              src={info.logo}
              alt=""
              onError={(e) => {
                ;(e.target as HTMLImageElement).style.display = 'none'
              }}
            />
          ) : (
            <PlanMoon />
          )}
        </span>
        <span className="np-main">
          <span className="np-name">{info.name}</span>
          <span className="np-meta">
            {remote ? (
              <>
                {changed && <span>{t('noctur.home.updated', { time: changed })}</span>}
                {every && (
                  <span className="np-extra">
                    {t('noctur.profile.every', { interval: every })}
                  </span>
                )}
                {info.supportUrl && (
                  <button
                    type="button"
                    className="nh-underline np-extra"
                    onClick={(e) => {
                      stop(e)
                      onMenuAction('support')
                    }}
                    onPointerDown={stop}
                  >
                    {t('pages.profiles.support')}
                  </button>
                )}
              </>
            ) : (
              <>
                <span>{t('noctur.profile.localFile')}</span>
                {changed && <span>{t('noctur.profile.edited', { time: changed })}</span>}
              </>
            )}
          </span>
        </span>
        {remote && (
          <span className="np-traffic">
            <span className="np-traffic-line">
              {total > 0 ? (
                <>
                  <span>
                    <b>{formatBytes(left)}</b>{' '}
                    <span className="nh-muted">{t('noctur.profile.left')}</span>
                  </span>
                  <span className="nh-muted">{Math.round((1 - share) * 100)}%</span>
                </>
              ) : (
                <>
                  <span className="nh-muted">{t('noctur.home.trafficLeft')}</span>
                  <b>∞</b>
                </>
              )}
            </span>
            <span className="nh-bar np-bar">
              {total > 0 && <i style={{ width: `${share * 100}%` }} />}
            </span>
          </span>
        )}
        {remote && (
          <span className="np-date">
            {/* Noctur: the label above the value, as on Home. */}
            {expire > 0 ? (
              <>
                <span className="nh-muted">
                  {t('noctur.home.daysLeft', {
                    count: Math.max(0, dayjs.unix(expire).diff(dayjs(), 'day'))
                  })}
                </span>
                <span>{dayjs.unix(expire).format('ll')}</span>
              </>
            ) : (
              <>
                <span className="nh-muted">{t('noctur.home.plan')}</span>
                <span>∞</span>
              </>
            )}
          </span>
        )}
        <span className="np-acts" onClick={stop} onPointerDown={stop}>
          {remote ? (
            <button
              type="button"
              className="nh-link"
              onClick={() => onMenuAction('update')}
              disabled={updating}
              aria-label={t('common.update')}
            >
              {updating ? <Spinner className="size-3" /> : <RefreshCcw className="size-3" />}
              <span className="np-act-label">{t('common.update')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="nh-link"
              onClick={() => onMenuAction('edit-file')}
              aria-label={t('common.edit')}
            >
              <Pencil className="size-3" />
              <span className="np-act-label">{t('common.edit')}</span>
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label={t('pages.profiles.profileSettings')}>
                <EllipsisVertical className="text-base text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {menuItems.map((item) => (
                <React.Fragment key={item.key}>
                  <DropdownMenuItem variant={item.variant} onClick={() => onMenuAction(item.key)}>
                    {item.icon}
                    {item.label}
                  </DropdownMenuItem>
                  {item.showDivider && <DropdownMenuSeparator />}
                </React.Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </div>
    </>
  )
}

export default ProfileItem
