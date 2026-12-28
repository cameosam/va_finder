export type Kind =
  'anime' | 'characters' | 'people' | 'cast' | 'roles' | 'character' | 'list'
export type Item = {
  id: number
  name: string
  image: string
  aliases?: string[]
  sub?: string
  year?: number
  score?: number
  format?: string
  pop?: number
  main?: boolean
  actor?: Item
  anime?: Item
}
export type Page = {
  items: Item[]
  more?: boolean
  total?: number
  profile?: Item
  sample?: boolean
  error?: string
}
export type RequestData = { kind: Kind; q: string; page: number; sort?: string }
export const hours = (kind: Kind, q: string) =>
  kind === 'list'
    ? 1
    : kind === 'anime' && !q
      ? 6
      : ['anime', 'characters', 'people'].includes(kind)
        ? 1
        : 24
export const clean = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\s]/gu, '')
export const names = (x: Item) =>
  [x.name, x.sub, ...(x.aliases ?? [])].filter((v): v is string => !!v)
export const matches = (x: Item, q: string) =>
  names(x).some((n) => clean(n).includes(clean(q)))
export function rank(items: Item[], q: string, sort: string) {
  const term = clean(q)
  const relevance = (x: Item) =>
    !term
      ? 0
      : Math.max(
          ...names(x).map((n) =>
            clean(n) === term
              ? 3
              : clean(n).startsWith(term)
                ? 2
                : clean(n).includes(term)
                  ? 1
                  : 0,
          ),
        )
  const popularity = (x: Item) => x.pop ?? (x.main ? 1 : 0)
  return [...items].sort((a, b) =>
    sort === 'Name'
      ? a.name.localeCompare(b.name)
      : sort === 'Score'
        ? (b.score ?? 0) - (a.score ?? 0)
        : (sort === 'Best match' ? relevance(b) - relevance(a) : 0) ||
          popularity(b) - popularity(a) ||
          Number(!!b.main) - Number(!!a.main),
  )
}
export function group(items: Item[], separate: boolean) {
  const map = new Map<string, Item[]>()
  for (const item of items) {
    const key = item.id + '-' + (separate ? item.anime?.id : '')
    const group = map.get(key) ?? []
    if (!group.some((i) => i.anime?.id === item.anime?.id)) group.push(item)
    map.set(key, group)
  }
  return [...map.values()]
}
export function anime(a: any): Item {
  const name = a.title_english || a.alternative_titles?.en || a.title
  const aliases = [
    a.title,
    a.title_japanese,
    a.alternative_titles?.ja,
    ...(a.title_synonyms ?? []),
    ...(a.alternative_titles?.synonyms ?? []),
    ...(a.titles ?? []).map((t: any) => t.title),
  ].filter(Boolean)
  return {
    id: a.mal_id ?? a.id,
    name,
    sub: a.title !== name ? a.title : undefined,
    aliases: [...new Set<string>(aliases)],
    image: a.images?.jpg?.image_url ?? a.main_picture?.medium ?? '',
    format: a.type ?? a.media_type?.toUpperCase(),
    year:
      a.year ||
      Number(a.start_date?.slice(0, 4) || a.aired?.from?.slice(0, 4)) ||
      undefined,
    score: a.score ?? a.mean,
    pop: a.members ?? a.num_list_users,
  }
}
