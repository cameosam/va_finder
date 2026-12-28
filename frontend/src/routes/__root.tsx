import {
  createRootRoute,
  HeadContent,
  Scripts,
  Outlet,
} from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Shell } from '../shell'
import styles from '../styles.css?url'
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Who’s That Voice Actor?' },
    ],
    links: [
      { rel: 'icon', href: '/icon.svg' },
      { rel: 'stylesheet', href: styles },
    ],
  }),
  component: Root,
  notFoundComponent: () => (
    <main>
      <a href="/">Return to search</a>
    </main>
  ),
})
function Root() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            gcTime: 3600000,
          },
        },
      }),
  )
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={client}>
          <Shell>
            <Outlet />
          </Shell>
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
