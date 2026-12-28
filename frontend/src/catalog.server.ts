import {
  anime,
  clean,
  names,
  hours,
  type Item,
  type Kind,
  type RequestData,
  type Page,
} from './model'
import { sample } from './sample'
const cache = new Map<string, { until: number; value: Promise<Page> }>()
// Retain aliases from public results only. Never put user libraries in this cache.
const index = new Map<number, Item>()

function remember(item: Item) {
  if (index.size >= 3000) index.delete(index.keys().next().value!)
  index.set(item.id, item)
  return item
}
function exactTitle(term: string) {
  const key = clean(term)
  if (!key) return
  return Array.from(index.values()).find((item) =>
    names(item).some((n) => clean(n) === key),
  )
}
export async function completed(
  user: string,
  key = process.env.MAL_CLIENT_ID,
): Promise<Page> {
  if (!key)
    return {
      items: [],
      error:
        'Set MAL_CLIENT_ID in .env.local and restart the server to connect MyAnimeList.',
    }
  const entries = new Map<number, Item>()
  for (let offset = 0; ; offset += 500) {
    const r = await fetch(
      'https://api.myanimelist.net/v2/users/' +
        encodeURIComponent(user) +
        '/animelist?status=completed&limit=500&offset=' +
        offset +
        '&fields=alternative_titles,mean,start_date,media_type,num_list_users',
      {
        headers: { 'X-MAL-CLIENT-ID': key },
        signal: AbortSignal.timeout(10000),
      },
    )
    if (!r.ok)
      return {
        items: [],
        error:
          r.status === 401
            ? 'Check the server’s MyAnimeList client ID.'
            : 'Check the username and make sure the list is public.',
      }
    const body = await r.json()
    const before = entries.size
    for (const { node } of body.data) entries.set(node.id, anime(node))
    if (!body.paging?.next) break
    if (entries.size === before) throw Error('Invalid pagination')
  }
  return { items: [...entries.values()] }
}
type Person = {
  mal_id: number
  name: string
  images?: { jpg?: { image_url?: string } }
  favorites?: number
  name_kanji?: string
  nicknames?: string[]
  alternate_names?: string[]
}
type Voice = { language: string; person: Person }
type CastRow = {
  character: Person
  role: string
  favorites?: number
  voice_actors: Voice[]
}
type Title = { mal_id: number; title: string }
type Credit = { anime: Title; character: Person; role: string }
type Result<T> = {
  data: T
  pagination?: { has_next_page: boolean; items?: { total: number } }
}
function person(p: Person): Item {
  const name = p.name.replace(/^([^,]+),\s*([^,]+)$/, '$2 $1')
  return {
    id: p.mal_id,
    name,
    image: p.images?.jpg?.image_url ?? '',
    pop: p.favorites,
    aliases: [
      p.name,
      p.name_kanji,
      ...(p.nicknames ?? []),
      ...(p.alternate_names ?? []),
    ].filter((v): v is string => !!v),
  }
}
class RateLimit extends Error {}
let nextRequest = 0
async function tenrai<T>(path: string): Promise<Result<T>> {
  // Share the public quota across requests on this server instance.
  const now = Date.now()
  const delay = Math.max(0, nextRequest - now)
  if (delay > 4000) throw new RateLimit()
  nextRequest = now + delay + 510
  if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
  const response = await fetch('https://api.tenrai.org/v1/' + path, {
    signal: AbortSignal.timeout(12000),
  })
  if (response.status === 429) {
    nextRequest = Math.max(
      nextRequest,
      Date.now() + 1000 * (Number(response.headers.get('retry-after')) || 10),
    )
    throw new RateLimit()
  }
  if (!response.ok) throw Error('Tenrai unavailable')
  return response.json()
}
async function detail(kind: Kind, id: number): Promise<Page> {
  if (kind === 'cast') {
    const profile =
      index.get(id) ??
      remember(anime((await tenrai<Title>('anime/' + id)).data))
    const { data } = await tenrai<CastRow[]>('anime/' + id + '/characters')
    const items = data.map((row) => {
      const actor = row.voice_actors?.find(
        (v) => v.language === 'Japanese',
      )?.person
      return {
        ...person(row.character),
        pop: row.favorites,
        main: row.role === 'Main',
        actor: actor ? person(actor) : undefined,
      }
    })
    return { profile, items }
  }
  if (kind === 'character') {
    const { data } = await tenrai<Person & { voices: Voice[] }>(
      'characters/' + id + '/full',
    )
    const profile = person(data)
    return {
      profile,
      items: data.voices
        .filter((v) => v.language === 'Japanese')
        .map((v) => ({ ...profile, actor: person(v.person) })),
    }
  }
  const profile = person((await tenrai<Person>('people/' + id)).data)
  const { data } = await tenrai<Credit[]>(
    'people/' + id + '/voices?order_by=favorites',
  )
  // Tenrai orders credits by character favorites but omits that count on each credit.
  const items = data.map((row, i) => ({
    ...person(row.character),
    main: row.role === 'Main',
    pop: data.length - i,
    anime: index.get(row.anime.mal_id) ?? anime(row.anime),
  }))
  return { profile, items }
}
async function searchTenrai({
  kind,
  q,
  page,
  sort,
}: RequestData): Promise<Page> {
  const params = new URLSearchParams({ limit: '24', page: String(page) })
  if (q) params.set('q', q)
  if (kind === 'people') params.set('voice_language', 'japanese')
  if (kind === 'anime') params.set('sfw', 'true')
  if (!q || sort !== 'Best match') {
    params.set(
      'order_by',
      sort === 'Name'
        ? kind === 'anime'
          ? 'title'
          : 'name'
        : sort === 'Score'
          ? 'score'
          : kind === 'anime'
            ? 'members'
            : 'favorites',
    )
    params.set('sort', sort === 'Name' ? 'asc' : 'desc')
  }
  const { data, pagination } = await tenrai<(Person | Title)[]>(
    kind + '?' + params,
  )
  return {
    items: data.map((item) =>
      'title' in item ? remember(anime(item)) : person(item),
    ),
    more: !!pagination?.has_next_page,
    total: pagination?.items?.total,
  }
}
async function live(req: RequestData): Promise<Page> {
  const { kind, q, page, sort } = req
  if (kind === 'cast' || kind === 'character' || kind === 'roles')
    return detail(kind, +q)
  if (kind !== 'anime') return searchTenrai(req)
  const known = q ? exactTitle(q) : undefined
  const key = process.env.MAL_CLIENT_ID
  const term = known?.sub || q
  if (
    key &&
    (!term || term.length >= 3) &&
    sort !== 'Name' &&
    (!term || !sort || sort === 'Best match')
  ) {
    const params = new URLSearchParams({
      limit: '24',
      offset: String(24 * (page - 1)),
      fields: 'alternative_titles,mean,start_date,media_type,num_list_users',
    })
    if (term) params.set('q', term)
    else params.set('ranking_type', sort === 'Score' ? 'all' : 'bypopularity')
    const url =
      'https://api.myanimelist.net/v2/anime' +
      (term ? '' : '/ranking') +
      '?' +
      params
    const r = await fetch(url, {
      headers: { 'X-MAL-CLIENT-ID': key },
      signal: AbortSignal.timeout(7000),
    }).catch(() => null)
    if (r?.ok) {
      const body = await r.json()
      const items: Item[] = body.data.map((e: any) => remember(anime(e.node)))
      if (known && page === 1 && !items.some((i) => i.id === known.id))
        items.unshift(known)
      if (items.length || page > 1) return { items, more: !!body.paging?.next }
    }
  }
  return searchTenrai({ ...req, q: term })
}
export async function getPage(req: RequestData): Promise<Page> {
  if (req.kind === 'list') {
    try {
      return await completed(req.q)
    } catch {
      return {
        items: [],
        error: 'MyAnimeList is temporarily unavailable. Please try again.',
      }
    }
  }
  if (process.env.VA_SAMPLE === '1') return sample(req)
  const key = JSON.stringify(req)
  const old = cache.get(key)
  if (old && old.until > Date.now()) return old.value
  const value = live(req).catch((err) => {
    cache.delete(key)
    return {
      items: [],
      error:
        err instanceof RateLimit
          ? 'Tenrai is limiting requests. Try again in a minute.'
          : 'Could not load these results. Please try again.',
    }
  })
  if (cache.size >= 180) cache.delete(cache.keys().next().value!)
  cache.set(key, {
    value,
    until: Date.now() + hours(req.kind, req.q) * 3600000,
  })
  return value
}
