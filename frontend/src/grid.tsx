import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { Link } from '@tanstack/react-router'
import { useRef, useLayoutEffect, useState } from 'react'
import { Star, ImageOff, ChevronDown } from 'lucide-react'
import type { Item } from './model'
export function Picture({
  item,
  eager = false,
}: {
  item: Item
  eager?: boolean
}) {
  const [failed, set] = useState(false)
  return failed || !item.image ? (
    <ImageOff className="fallback" />
  ) : (
    <img
      src={item.image}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      onError={() => set(true)}
    />
  )
}
function Card({
  rows,
  section,
  eager,
}: {
  rows: Item[]
  section: string
  eager: boolean
}) {
  const item = rows[0],
    actor =
      section === 'cast' || section === 'character' ? item.actor : undefined
  const missing = section === 'cast' && !actor
  const link =
    section === 'anime'
      ? '/anime/$id'
      : section === 'characters'
        ? '/character/$id'
        : section === 'roles'
          ? '/anime/$id'
          : '/actor/$id'
  const id = section === 'roles' ? item.anime!.id : (actor?.id ?? item.id)
  const sub =
    section === 'characters' || section === 'character'
      ? undefined
      : section === 'anime'
        ? [item.format, item.year].filter(Boolean).join('  ·  ')
        : (actor?.name ??
          item.anime?.name ??
          (missing ? 'No Japanese actor listed' : item.sub))
  const content = (
    <>
      <div className="poster">
        <Picture
          item={section === 'character' && actor ? actor : item}
          eager={eager}
        />
        {!!item.score && (
          <span className="rating">
            <Star size={12} fill="currentColor" />
            {item.score.toFixed(2)}
          </span>
        )}
      </div>
      <strong title={item.name}>
        {section === 'character' && actor ? actor.name : item.name}
      </strong>
      {item.sub && section === 'anime' && (
        <small title={item.sub}>{item.sub}</small>
      )}
      {sub && <small>{sub}</small>}
    </>
  )
  return (
    <article>
      {missing ? (
        <div aria-disabled="true">{content}</div>
      ) : (
        <Link
          to={link}
          params={{ id: String(id) }}
          search={actor ? { as: item.name } : ({} as any)}
        >
          {content}
        </Link>
      )}
      {rows.length > 1 && section === 'roles' && (
        <details>
          <summary>
            {rows.length} appearances <ChevronDown size={14} />
          </summary>
          {rows.map((r) => (
            <Link
              key={r.anime!.id}
              to="/anime/$id"
              params={{ id: String(r.anime!.id) }}
            >
              {r.anime!.name}
            </Link>
          ))}
        </details>
      )}
    </article>
  )
}
export function Grid({
  groups,
  section,
}: {
  groups: Item[][]
  section: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [layout, set] = useState({ cols: 6, top: 0, height: 360 })
  useLayoutEffect(() => {
    const el = ref.current!
    function measure() {
      const cols = Number(getComputedStyle(el).getPropertyValue('--cols')) || 6
      set({
        cols,
        top: el.getBoundingClientRect().top + window.scrollY,
        height: (el.clientWidth / cols) * 1.45 + 95,
      })
    }
    let frame = 0
    let width = el.clientWidth
    const obs = new ResizeObserver(() => {
      if (width === el.clientWidth) return
      width = el.clientWidth
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    })
    obs.observe(el)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      obs.disconnect()
    }
  }, [])
  const { cols, top, height } = layout
  const active = groups.length > 72
  const rows = useWindowVirtualizer({
    count: Math.ceil(groups.length / cols),
    estimateSize: () => height,
    overscan: 3,
    useAnimationFrameWithResizeObserver: true,
    scrollMargin: top,
    enabled: active,
  })
  const cards = (list: Item[][], start: number) =>
    list.map((g, i) => (
      <Card
        key={g[0].id + '-' + g[0].anime?.id + '-' + g[0].actor?.id}
        rows={g}
        section={section}
        eager={start + i < 6}
      />
    ))
  return (
    <div ref={ref} className="collection">
      {active ? (
        <div style={{ position: 'relative', height: rows.getTotalSize() }}>
          {rows.getVirtualItems().map((r) => (
            <div
              className="gridbox vrow"
              key={r.key.toString()}
              data-index={r.index}
              ref={rows.measureElement}
              style={{ transform: 'translateY(' + (r.start - top) + 'px)' }}
            >
              {cards(
                groups.slice(r.index * cols, (r.index + 1) * cols),
                r.index * cols,
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="gridbox">{cards(groups, 0)}</div>
      )}
    </div>
  )
}
