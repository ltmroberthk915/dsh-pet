import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import clsx from 'clsx'
import { originalActions } from '../original-actions.ts'
import type { PetSpriteProps } from './PetSprite.tsx'
import styles from './pet.module.css'

const paths = {
  settings: 'M9.5 3.6 10 2h4l.5 1.6 2 1.2 1.9-.3 2 3.5-1.2 1.5v4.9l1.2 1.6-2 3.5-1.9-.3-2 1.2L14 22h-4l-.5-1.6-2-1.2-1.9.3-2-3.5 1.2-1.6V9.5L3.6 8l2-3.5 1.9.3Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'm10 5-7 7 7 7M3 12h18',
  pin: 'm15 3 6 6-2 2-1.8-.2-4.4 4.4.2 3.3-1.2 1.2-7.5-7.5L5.5 11l3.3.2 4.4-4.4L13 5ZM8 16l-5 5',
  feed: 'M4 12h16a8 8 0 0 1-16 0ZM8 20h8M5 8q2-4 6-2L9 3m2 3q4-2 5 1l3-1-1 3',
  play: 'M9 6h6c4 0 5 3 6.2 9.4.5 3.8-2.7 4.6-4.6 2.2L15 16H9l-1.6 1.6c-1.9 2.4-5.1 1.6-4.6-2.2C4 9 5 6 9 6ZM6 11h4M8 9v4m6.5-1h.1m2.4-2h.1',
  hide: 'm3 3 18 18M10 5.3A12 12 0 0 1 22 12l-2.2 3.2M6.6 6.6A18 18 0 0 0 2 12q7 10 15.4 5.4M9.5 9.5a3.5 3.5 0 0 0 5 5',
  stop: 'M6 6h12v12H6Z',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
}

function Orbit() {
  return <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <circle cx="16" cy="16" r="10.3" fill="#174160" stroke="#57cfef" strokeWidth="1.3" />
    <path d="M7 20q13 3 17-10c7 13-10 23-17 10" fill="#2877b0" />
    <path d="M6 16c-11 12 5 8 12 4s18-14 7-11" stroke="#84faff" strokeWidth="1.7" strokeLinecap="round" />
    <path d="m13 8 1.3 4.2L18 14l-3.7 1.3L13 19l-1.4-3.7L8 14l3.6-1.8Z" fill="#dcffff" />
    <circle cx="25" cy="5" r="1.6" fill="#62ebfa" />
  </svg>
}

type PanelProps = {
  pet: PetSpriteProps
  manual: boolean
  busy: boolean
  bubble: RefObject<HTMLElement | null>
  original?: number
  failed: boolean
  onPlay: (index?: number) => void
  onClose: () => void
  onEnter: () => void
  gameSlot: (slot: HTMLDivElement | null) => void
}

// The native window has transparent margins and can extend past the monitor.
// Clip to its visible portion in CSS pixels, including negative monitor origins.
function availableArea() {
  const full = { x: 0, y: 0, right: window.innerWidth, bottom: window.innerHeight }
  const screen = window.screen as Screen & { availLeft?: number; availTop?: number }
  if (!window.dshPetOverlay || screen.availLeft == null || screen.availTop == null) return full
  const x = screen.availLeft - window.screenX
  const y = screen.availTop - window.screenY
  const area = {
    x: Math.max(0, x), y: Math.max(0, y),
    right: Math.min(full.right, x + screen.availWidth),
    bottom: Math.min(full.bottom, y + screen.availHeight),
  }
  return area.right > area.x && area.bottom > area.y ? area : full
}

/** Keep the same anchor when switching pages. A short window scrolls inside the
 * card, never by growing every native pet window or covering its status text. */
function usePlacement({ pet, bubble, manual }: PanelProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { right, bottom, bubbleOnly } = pet.display
  const [above, setAbove] = useState(false)
  useLayoutEffect(() => {
    const card = ref.current!
    const anchor = card.parentElement!
    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const area = availableArea()
      card.style.maxWidth = Math.max(0, area.right - area.x - 16) + 'px'
      const width = card.offsetWidth || card.getBoundingClientRect().width
      const left = Math.max(area.x + 8, Math.min(area.right - width - 8, rect.left + (rect.width - width) / 2))
      const bubbleHeight = !bubbleOnly && bubble.current ? Math.ceil(bubble.current.getBoundingClientRect().height) : 0
      const gap = bubbleHeight ? bubbleHeight + 14 : 8
      const belowRoom = area.bottom - rect.bottom - 16
      const aboveRoom = rect.top - gap - 8 - area.y
      const up = belowRoom < 108 && aboveRoom > belowRoom
      const room = up ? aboveRoom : belowRoom
      // Very short viewports may fit neither side. Move the card just enough
      // over the pet to keep the header and first action reachable.
      const minimum = Math.min(108, area.bottom - area.y - 16)
      const shift = Math.max(0, minimum - room)
      card.style.left = (left - rect.left) + 'px'
      card.style.marginBottom = up && (bubbleHeight || shift) ? (gap - shift) + 'px' : ''
      card.style.marginTop = !up && shift ? (8 - shift) + 'px' : ''
      card.style.setProperty('--panel-room', Math.max(minimum, room) + 'px')
      setAbove(up)
    }
    place()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null
    observer?.observe(anchor)
    if (bubble.current && !bubbleOnly) observer?.observe(bubble.current)
    window.addEventListener('resize', place)
    return () => { observer?.disconnect(); window.removeEventListener('resize', place) }
  }, [right, bottom, bubbleOnly, bubble, pet.feedback, pet.snapshot?.sessions?.length, pet.snapshot?.bubble])
  useLayoutEffect(() => { if (manual) ref.current?.focus({ preventScroll: true }) }, [manual])
  return { ref, above }
}

export function CarePanel(props: PanelProps) {
  const { pet, busy, original, failed, onPlay, onClose, gameSlot } = props
  const { t, snapshot, definition, display, kept, onToggleKeep, onOpenSettings } = pet
  const { ref, above } = usePlacement(props)
  const [play, setPlay] = useState(false)
  const name = snapshot?.name || definition.displayName
  const panel = definition.panel
  const shows = (action: 'feed' | 'keep' | 'hide') => !panel?.actions || panel.actions.includes(action)
  const rawRank = snapshot?.affinity.rank ?? '?'
  const rankKey = `pet.rank.name.${rawRank}`
  const translated = t(rankKey as Parameters<typeof t>[0])
  const values = { rank: translated === rankKey ? rawRank : translated, n: snapshot?.treats.stocked ?? 0, points: snapshot?.affinity.points ?? 0 }
  const stat = (slot: 'rank' | 'treats' | 'points') => {
    let format = panel?.stats?.[slot]
    if (!format) return t(`pet.${slot}`, values)
    for (const [key, value] of Object.entries(values)) format = format.replaceAll('{' + key + '}', String(value))
    return format
  }
  const clips = display.bubbleOnly ? [] : originalActions(definition.id)
  const hasPlay = !display.bubbleOnly && ((!!pet.hud && !!snapshot?.gameplay) || !!pet.onGameplayMenu || clips.length > 0)
  const keepText = kept ? t('pet.menu.unkeep') : panel?.labels?.keep ?? t('pet.menu.keep')
  const label = t('pet.panel.openSettings')
  let clipIndex = 0
  const changePage = (next: boolean) => {
    setPlay(next)
    ref.current?.focus({ preventScroll: true })
  }
  return <div ref={ref} tabIndex={-1} role="group" aria-label={name} data-pet-care-panel="true"
    data-placement={above ? 'above' : 'below'} data-panel-page={play ? 'play' : 'home'}
    className={clsx(styles.panel, above && styles.panelAbove)}
    onPointerEnter={props.onEnter}
    onKeyDown={event => {
      if (event.key === 'Escape' && play) {
        event.preventDefault()
        event.stopPropagation()
        changePage(false)
      }
    }}>
    <div className={styles.panelSurface} key={play ? 'play' : 'home'}>
      <div className={styles.panelHeader}>
        {play ? <button type="button" className={styles.panelIcon} aria-label={t('pet.gameplay.back')} onClick={() => changePage(false)}>
          <Icon name="back" /></button> : <Orbit />}
        <strong className={styles.nameCell} title={name}>{play ? t('pet.gameplay.menu') : name}</strong>
        {onOpenSettings && <button type="button" className={styles.settingsKey} aria-label={label} aria-keyshortcuts="Alt+,"
          title={label + ' (Alt + ,)'} onClick={() => { onClose(); onOpenSettings() }}>
          <Icon name="settings" />{t('pet.panel.settings')}
        </button>}
        <button type="button" className={styles.panelIcon} aria-label={t('pet.panel.close')} title={t('pet.panel.close') + ' (Esc)'}
          onClick={onClose}><Icon name="close" /></button>
      </div>
      {play ? <div className={styles.panelPlay}>
        {clips.length > 0 && (original === undefined
          ? <select className={styles.petSelect} value="" disabled={busy} aria-label={t('pet.panel.clips')}
            onChange={event => { if (event.target.value) onPlay(Number(event.target.value)) }}>
            <option value="" disabled>{t(busy ? 'pet.panel.busy' : 'pet.panel.clips')}</option>
            {clips.map(group => <optgroup key={group.label} label={group.label}>
              {group.names.map(clip => <option key={clip} value={clipIndex++}>{clip}</option>)}
            </optgroup>)}
          </select>
          : <button type="button" className={styles.action} onClick={() => onPlay()}><Icon name="stop" />{t('pet.panel.stop')}</button>)}
        {failed && <span role="status">{t('pet.panel.unavailable')}</span>}
        {pet.hud && <div ref={gameSlot} className={styles.gameSlot} />}
      </div> : <>
        <div className={styles.panelStats}>
          {(['rank', 'points', 'treats'] as const).map(slot => {
            const text = stat(slot)
            return <span key={slot} title={text} data-stat={slot}>{text}</span>
          })}
        </div>
        <div className={styles.actions}>
          {shows('keep') && onToggleKeep && <button type="button" className={styles.keepAction}
            title={t('pet.keepHint')} aria-pressed={kept === true} onClick={() => onToggleKeep(!kept)}>
            <Icon name="pin" /><span>{keepText}</span></button>}
          {shows('feed') && <button type="button" onClick={pet.onFeed}>
            <Icon name="feed" /><span>{panel?.labels?.feed ?? t('pet.feed')}</span></button>}
          {hasPlay && <button type="button" data-pet-play onClick={() => {
            if (pet.hud || clips.length) changePage(true)
            else pet.onGameplayMenu?.()
          }}><Icon name="play" /><span>{t('pet.gameplay.menu')}</span></button>}
          {shows('hide') && <button type="button" onClick={pet.onHide}>
            <Icon name="hide" /><span>{panel?.labels?.hide ?? t('pet.hide')}</span></button>}
        </div>
      </>}
    </div>
  </div>
}
