import { createServerFn } from '@tanstack/react-start'
import type { RequestData, Page } from './model'
export const lookup = createServerFn({ method: 'POST' })
  .validator((input: RequestData) => {
    const { kind, q, page, sort } = input
    if (
      ![
        'anime',
        'characters',
        'people',
        'character',
        'cast',
        'roles',
        'list',
      ].includes(kind) ||
      typeof q !== 'string' ||
      q.length > 150 ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 10000 ||
      (sort && !['Name', 'Popularity', 'Score', 'Best match'].includes(sort))
    )
      throw Error('Invalid search')
    if (['character', 'cast', 'roles'].includes(kind) && !/^\d{1,9}$/.test(q))
      throw Error('Invalid ID')
    if (kind === 'list' && !/^[a-zA-Z0-9_-]{1,32}$/.test(q))
      throw Error('Invalid username')
    return { kind, q: q.trim(), page, sort }
  })
  .handler(async ({ data }): Promise<Page> => {
    const { getPage } = await import('./catalog.server')
    return getPage(data)
  })
