import test from 'node:test'
import assert from 'node:assert/strict'
import { anime, matches, group, rank } from '../src/model'
import { completed, getPage } from '../src/catalog.server'
const title = {
  mal_id: 16498,
  title: 'Shingeki no Kyojin',
  title_english: 'Attack on Titan',
  title_japanese: '進撃の巨人',
  titles: [{ title: 'AoT' }],
}
test('matches aliases, punctuation and native script', () => {
  for (const q of ['AOT', 'attack ON titan', 'Ｓｈｉｎｇｅｋｉ', '進撃の巨人'])
    assert(matches(anime(title), q))
  assert(!matches(anime(title), 'Naruto'))
})
test('exact titles outrank popular sequels', () => {
  const first = anime(title),
    second = { id: 4, image: '', name: 'Attack on Titan II', pop: 12000 }
  assert.deepEqual(rank([second, first], 'attack on titan', 'Best match'), [
    first,
    second,
  ])
})
test('same name, distinct people and distinct appearances', () => {
  const cast = [1, 2, 2].map((id, i) => ({
    id,
    name: 'Kai',
    image: '',
    anime: { ...anime(title), id: i },
  }))
  assert.equal(group(cast, false).length, 2)
  assert.equal(group(cast, true).length, 3)
})
test('completed list imports more than 500, handles empty and respects client ID', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url: string, opts: any) => {
    assert.equal(opts.headers['X-MAL-CLIENT-ID'], 'test-only')
    const offset = Number(new URL(url).searchParams.get('offset'))
    calls++
    if (url.includes('/empty/')) return Response.json({ data: [], paging: {} })
    return Response.json({
      data: Array.from({ length: offset === 0 ? 500 : 51 }, (_, i) => ({
        node: {
          id: i + offset,
          title: 'test',
          alternative_titles: { ja: '例' },
        },
      })),
      paging: offset ? {} : { next: 'next' },
    })
  })
  const list = await completed('test', 'test-only')
  assert.equal(calls, 2)
  assert.equal(list.items.length, 551)
  assert(matches(list.items[1], '例'))
  assert.equal((await completed('empty', 'test-only')).items.length, 0)
  assert.match((await completed('test', '')).error!, /MAL_CLIENT_ID/)
})
test('MAL aliases are retained, results cached and only Japanese credits requested', async (t) => {
  const original = process.env.MAL_CLIENT_ID
  process.env.MAL_CLIENT_ID = 'test-only'
  t.after(() => {
    if (original === undefined) delete process.env.MAL_CLIENT_ID
    else process.env.MAL_CLIENT_ID = original
  })
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url: string, options: any) => {
    calls++
    const path = new URL(url)
    if (path.hostname === 'api.myanimelist.net') {
      assert.equal(options.headers['X-MAL-CLIENT-ID'], 'test-only')
      if (path.searchParams.has('q'))
        assert.equal(path.searchParams.get('q'), title.title)
      return Response.json({
        data: [
          {
            node: {
              id: 16498,
              title: title.title,
              alternative_titles: {
                en: title.title_english,
                ja: title.title_japanese,
              },
            },
          },
        ],
        paging: {},
      })
    }
    assert.equal(path.hostname, 'api.tenrai.org')
    assert.equal(path.pathname, '/v1/anime/16498/characters')
    assert(!options.headers?.['X-MAL-CLIENT-ID'])
    return Response.json({
      data: [
        {
          character: { mal_id: 1, name: 'A' },
          favorites: 43,
          voice_actors: [
            { language: 'English', person: { mal_id: 6, name: 'Dub' } },
            { language: 'Japanese', person: { mal_id: 3, name: 'JP' } },
          ],
        },
        { character: { mal_id: 4, name: 'B' }, voice_actors: [] },
      ],
    })
  })
  const req = { kind: 'anime', q: '', page: 1 } as const
  await getPage(req)
  await getPage(req)
  assert.equal(calls, 1)
  assert.equal(
    (await getPage({ ...req, q: '進撃の巨人' })).items[0].name,
    'Attack on Titan',
  )
  const cast = await getPage({ kind: 'cast', q: '16498', page: 1 })
  assert.equal(cast.items[0].actor?.id, 3)
  assert.equal(cast.items[1].actor, undefined)
  assert.equal(cast.items[0].pop, 43)
  assert(!cast.more)
})
test('Tenrai rate limits are reported and not cached', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return new Response(null, { status: 429, headers: { 'Retry-After': '1' } })
  })
  const req = { kind: 'characters', q: 'Levi', page: 1 } as const
  assert.match((await getPage(req)).error!, /limiting requests/)
  await getPage(req)
  assert.equal(calls, 2)
})

test('people search restricts to Japanese credits and maps pagination', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const u = new URL(url)
    assert.equal(u.pathname, '/v1/people')
    assert.equal(u.searchParams.get('voice_language'), 'japanese')
    return Response.json({
      data: [{ mal_id: 118, name: 'Kamiya, Hiroshi' }],
      pagination: { has_next_page: false, items: { total: 1 } },
    })
  })
  const results = await getPage({
    kind: 'people',
    q: 'Hiroshi Kamiya',
    page: 1,
  })
  assert.equal(results.items[0].name, 'Hiroshi Kamiya')
  assert.equal(results.more, false)
  assert.equal(results.total, 1)
})
