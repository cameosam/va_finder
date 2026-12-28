import { useContext, useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useRouter, useRouterState } from '@tanstack/react-router'
import { useInfiniteQuery } from '@tanstack/react-query'
import {
  Search,
  Mic2,
  Users,
  Clapperboard,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  TrendingUp,
  ListChecks,
  ArrowDownWideNarrow,
  History,
  X,
} from 'lucide-react'
import { lookup } from './api'
import { hours, rank, group, matches, type Kind, type Item } from './model'
import { Grid, Picture } from './grid'
import { LibraryContext, read, save } from './shell'
import { Button } from './components/ui/button'
const tabs = [
  ['anime', 'Anime', Clapperboard],
  ['characters', 'Characters', Users],
  ['people', 'Voice actors', Mic2],
] as const
function useParams() {
  const search = useRouterState({ select: (s) => s.location.search }) as Record<
    string,
    string
  >
  const navigate = useNavigate()
  function change(values: Record<string, unknown>, replace = true) {
    navigate({
      to: '.',
      search: { ...search, ...values } as any,
      replace,
      resetScroll: false,
    })
  }
  return { search, change }
}
export function Explore() {
  const { search, change } = useParams()
  const tab = tabs.find((t) => t[0] === search.tab) ?? tabs[0]
  const [q, set] = useState(String(search.q ?? ''))
  const [recent, update] = useState<string[]>([])
  const [focus, show] = useState(false)
  const [cursor, select] = useState(-1)
  const field = useRef<HTMLInputElement>(null)
  function remember(term: string) {
    if (!term.trim()) return
    const next = [
      term.trim(),
      ...read<string[]>('recent', []).filter((v) => v !== term.trim()),
    ].slice(0, 5)
    save('recent', next)
    update(next)
  }
  function submit(value: string) {
    set(value)
    show(false)
    remember(value)
    change({ q: value.trim() || undefined, n: undefined, sort: undefined })
    field.current?.blur()
  }
  useEffect(() => {
    update(read('recent', []))
    const reset = () => {
      set('')
      show(false)
    }
    window.addEventListener('reset-search', reset)
    return () => window.removeEventListener('reset-search', reset)
  }, [])
  useEffect(() => {
    if (q.trim() === String(search.q ?? '')) return
    const id = setTimeout(
      () => change({ q: q.trim() || undefined, n: undefined, sort: undefined }),
      350,
    )
    return () => clearTimeout(id)
  }, [q, search.q])
  useEffect(() => {
    if (!q) return
    const id = setTimeout(() => remember(q), 1800)
    return () => clearTimeout(id)
  }, [q])
  const menu = focus && !q && recent.length > 0
  return (
    <main>
      <section className="hero">
        <h1>
          Who’s that <em>voice actor?</em>
        </h1>
        <p>Find the voices behind your favorite anime characters.</p>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            submit(menu && cursor >= 0 ? recent[cursor] : q)
          }}
        >
          <Search size={22} />
          <input
            type="text"
            enterKeyHint="search"
            ref={field}
            maxLength={150}
            value={q}
            onChange={(e) => {
              set(e.target.value)
              select(-1)
            }}
            placeholder={
              tab[0] === 'anime'
                ? 'English or Japanese title…'
                : 'Search ' + tab[1].toLowerCase() + '…'
            }
            aria-label={'Search ' + tab[1]}
            onFocus={() => show(true)}
            onBlur={() => {
              show(false)
              select(-1)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                show(false)
                field.current?.blur()
              }
              if (menu && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
                e.preventDefault()
                select(
                  (cursor + (e.key === 'ArrowDown' ? 1 : -1) + recent.length) %
                    recent.length,
                )
              }
            }}
          />
          {q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => submit('')}
            >
              <X size={18} />
            </button>
          )}
          <button aria-label="Submit search" className="go">
            <ArrowRight size={21} />
          </button>
          {menu && (
            <div className="recents">
              {recent.map((v, i) => (
                <button
                  key={v}
                  type="button"
                  className={i === cursor ? 'highlight' : ''}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => submit(v)}
                >
                  <History size={15} />
                  {v}
                </button>
              ))}
            </div>
          )}
        </form>
        <div className="tabs">
          {tabs.map(([key, label, Icon]) => (
            <Button
              key={key}
              variant="ghost"
              aria-pressed={tab[0] === key}
              onClick={() =>
                change({
                  tab: key,
                  q: q.trim() || undefined,
                  sort: undefined,
                  n: undefined,
                })
              }
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
      </section>
      <Results
        key={tab[0] + search.q}
        kind={tab[0]}
        q={String(search.q ?? '')}
      />
    </main>
  )
}
export function Detail({ section, id }: { section: string; id: string }) {
  return (
    <main>
      <Results
        key={section + id}
        q={id}
        kind={
          section === 'actor'
            ? 'roles'
            : section === 'character'
              ? 'character'
              : 'cast'
        }
      />
    </main>
  )
}
function Results({ kind, q }: { kind: Kind; q: string }) {
  const detail = ['roles', 'character', 'cast'].includes(kind)
  const { search, change } = useParams()
  const router = useRouter()
  const account = useContext(LibraryContext)
  const library = account.only ? account.library?.items : undefined
  const local = !!library && kind === 'anime'
  const sort = [
    'Popularity',
    'Name',
    ...(kind === 'anime' ? ['Score'] : []),
  ].includes(search.sort)
    ? search.sort
    : q && !detail
      ? 'Best match'
      : 'Popularity'
  const limit = Math.min(100000, Math.max(24, Number(search.n) || 24))
  const filter = String(search.filter ?? '')
  const separate = !!search.separate
  const query = useInfiniteQuery({
    queryKey: ['results', kind, q, detail ? '' : sort],
    enabled: !local,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const result = await lookup({
        data: { kind, q, page: pageParam, sort },
        signal,
      })
      if (result.error) throw Error(result.error)
      return result
    },
    getNextPageParam: (last, pages) => {
      if (!last.more || last.items.length === 0) return undefined
      const seen = new Set(
        pages.slice(0, -1).flatMap((p) => p.items.map((i) => i.id)),
      )
      return last.items.some((i) => !seen.has(i.id))
        ? pages.length + 1
        : undefined
    },
    staleTime: hours(kind, q) * 3600000,
  })
  const first = local ? undefined : query.data?.pages[0]
  const profile = first?.profile
  const groups = useMemo(() => {
    let all = local
      ? library.filter((t) => matches(t, q))
      : (query.data?.pages.flatMap((p) => p.items) ?? [])
    // Keep earlier cards in place as additional search pages arrive.
    if (!detail && !local) {
      const unique = new Map<number, Item>()
      for (const page of query.data?.pages ?? []) {
        for (const item of rank(page.items, q, sort))
          if (!unique.has(item.id)) unique.set(item.id, item)
      }
      return [...unique.values()].map((item) => [item])
    }
    if (library && kind === 'roles') {
      const watched = new Map(library.map((a) => [a.id, a]))
      all = all
        .filter((r) => watched.has(r.anime!.id))
        .map((r) => ({ ...r, anime: watched.get(r.anime!.id)! }))
    }
    if (filter)
      all = all.filter(
        (i) =>
          matches(i, filter) ||
          (separate && i.anime && matches(i.anime, filter)),
      )
    if (kind === 'roles') {
      const counts = new Map<number, number>()
      for (const i of all) counts.set(i.id, (counts.get(i.id) ?? 0) + 1)
      all = all.map((i) => ({
        ...i,
        pop: i.pop ?? (i.main ? 10000 : 0) + counts.get(i.id)!,
      }))
    }
    if (kind === 'character')
      return [...new Map(all.map((x) => [x.actor?.id, [x]])).values()]
    return group(rank(all, detail ? '' : q, sort), kind !== 'roles' || separate)
  }, [local, library, kind, q, query.data, filter, separate, sort])
  const pending = !local && query.isPending
  const error = !local && query.error
  const more = !local && query.hasNextPage
  // Check the next page before offering to reveal more cards.
  const checking = more && !error && groups.length <= limit
  useEffect(() => {
    if (!checking || query.isFetching) return
    const timer = setTimeout(() => void query.fetchNextPage(), 300)
    return () => clearTimeout(timer)
  }, [checking, query.isFetching, query.fetchNextPage, groups.length])
  function scope(only: boolean) {
    if (only && !account.library) {
      account.connect()
      return
    }
    account.filter(only)
    change({ n: undefined })
  }
  const title = detail
    ? kind === 'cast'
      ? 'Characters'
      : kind === 'roles'
        ? 'Voice roles'
        : 'Japanese voice actors'
    : q
      ? 'Results for “' + q + '”'
      : (local ? 'Completed ' : 'Popular ') +
        tabs.find((t) => t[0] === kind)?.[1].toLowerCase()
  const total = more ? first?.total : groups.length
  const [draft, setDraft] = useState(filter)
  const count = Math.min(groups.length, limit)
  function load() {
    change({ n: limit + 24 })
  }
  return (
    <section className={'wrap results ' + (detail ? 'detail' : '')}>
      {detail && (
        <button
          className="back"
          onClick={() =>
            router.history.canGoBack()
              ? router.history.back()
              : router.navigate({ to: '/' })
          }
        >
          <ArrowLeft size={17} />
          Back
        </button>
      )}
      {profile && (
        <div className="profile">
          <Picture item={profile} />
          <div>
            <h1>{profile.name}</h1>
            <p>
              {kind === 'roles' && typeof search.as === 'string' && search.as
                ? 'Voice of ' + search.as
                : profile.sub ||
                  (kind === 'roles' && first?.items.length
                    ? 'Japanese voice actor'
                    : profile.format)}
            </p>
          </div>
        </div>
      )}
      <div className="heading">
        <h2 style={{ minWidth: 0 }}>
          {!detail && !q && <TrendingUp />}
          {title}
        </h2>
        <div className="tools">
          {(kind === 'anime' || kind === 'roles') && (
            <div
              className="scope"
              role="group"
              aria-label="Filter by MyAnimeList completion"
            >
              <button aria-pressed={!account.only} onClick={() => scope(false)}>
                {kind === 'anime' ? 'All anime' : 'All roles'}
              </button>
              <button
                aria-pressed={account.only}
                onClick={() => scope(true)}
                title="Only anime marked Completed on MyAnimeList"
              >
                <ListChecks size={16} />
                My completed anime
              </button>
            </div>
          )}
          {kind !== 'character' && (
            <label className="sort">
              <ArrowDownWideNarrow size={16} />
              <select
                aria-label="Sort results"
                value={sort}
                onChange={(e) => change({ sort: e.target.value, n: undefined })}
              >
                {q && !detail && <option>Best match</option>}
                <option>Popularity</option>
                {kind === 'anime' && <option>Score</option>}
                <option>Name</option>
              </select>
              <ChevronDown size={14} />
            </label>
          )}
        </div>
      </div>
      {library && (kind === 'anime' || kind === 'roles') && (
        <p className="scope-note" role="status">
          {kind === 'roles' ? 'Showing roles from' : 'Searching'}{' '}
          {library.length} anime marked Completed by @
          {account.library?.username} on MyAnimeList.
        </p>
      )}
      {detail && kind !== 'character' && (
        <div className="filters">
          <label>
            <Search size={18} />
            <input
              value={draft}
              placeholder={
                separate ? 'Search character or anime…' : 'Search characters…'
              }
              aria-label="Search characters"
              onChange={(e) => {
                setDraft(e.target.value)
                change({ filter: e.target.value || undefined, n: undefined })
              }}
            />
          </label>
          {kind === 'roles' && (
            <label>
              <input
                type="checkbox"
                checked={separate}
                onChange={() =>
                  change({ separate: !separate || undefined, n: undefined })
                }
              />
              Include anime
            </label>
          )}
        </div>
      )}
      {first?.sample && (
        <p className="sample">Sample catalog · Limited cast and credits</p>
      )}
      {!pending && <Grid groups={groups.slice(0, limit)} section={kind} />}
      {pending && (
        <div className="gridbox skeleton" aria-label="Loading results">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} />
          ))}
        </div>
      )}
      {error ? (
        <div className="empty" role="alert">
          {error.message}
          <Button
            variant="outline"
            onClick={() =>
              query.isFetchNextPageError
                ? query.fetchNextPage()
                : query.refetch()
            }
          >
            Try again
          </Button>
        </div>
      ) : (
        !pending &&
        !more &&
        !groups.length && (
          <p className="empty">
            {first?.sample
              ? 'No matches in the sample catalog. Try Attack on Titan.'
              : library && (kind === 'roles' || local)
                ? 'No matches in your completed list. Select All anime or All roles to expand the search.'
                : kind === 'roles' && !filter
                  ? 'No Japanese voice credits could be verified.'
                  : kind === 'character'
                    ? 'No Japanese voice actors listed.'
                    : 'No results found. Try another name or title.'}
          </p>
        )
      )}
      {(!!groups.length || more) && (
        <div className="bottom">
          <small>
            Showing {count}
            {total ? ' of ' + total : ''}
          </small>
          {checking && <small role="status">Checking for more results…</small>}
          {limit < groups.length && (
            <Button variant="outline" className="load" onClick={load}>
              Load more <ChevronDown />
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
