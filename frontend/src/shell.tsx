import { Link, useRouterState } from '@tanstack/react-router'
import { createContext, useState, useEffect, type ReactNode } from 'react'
import { AudioLines, Sun, Moon, Library, X, RefreshCw } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { Button } from './components/ui/button'
import { lookup } from './api'
import type { Item } from './model'
type LibraryData = { username: string; items: Item[]; updated: number }
export const LibraryContext = createContext<{
  library: LibraryData | null
  only: boolean
  filter: (active: boolean) => void
  connect: () => void
}>({ library: null, only: false, filter: () => {}, connect: () => {} })
export function read<T>(key: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem('va:' + key) ?? 'null') ?? initial
  } catch {
    return initial
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('va:' + key, JSON.stringify(value))
  } catch {
    /* private browsing */
  }
}
export function Shell({ children }: { children: ReactNode }) {
  const [light, toggle] = useState(false)
  const [library, setLibrary] = useState<LibraryData | null>(null)
  const [only, setOnly] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [username, setUsername] = useState('')
  const home = useRouterState({ select: (s) => s.location.pathname === '/' })
  function filter(v: boolean) {
    setOnly(v)
    save('only', v)
  }
  async function connect(user: string, quiet = false) {
    setBusy(true)
    setError('')
    try {
      const response = await lookup({
        data: { kind: 'list', q: user, page: 1 },
      })
      if (response.error) {
        setError(response.error)
        return
      }
      const value = {
        username: user,
        items: response.items,
        updated: Date.now(),
      }
      setLibrary(value)
      save('library', value)
      if (!quiet) {
        filter(true)
        setOpen(false)
      }
    } catch {
      setError('Unable to import. Check the username and try again.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    toggle(read('light', false))
    const stored = read<LibraryData | null>('library', null)
    setLibrary(stored)
    setOnly(read('only', false))
    if (stored && Date.now() - stored.updated > 3600000)
      void connect(stored.username, true)
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('light', light)
  }, [light])
  return (
    <LibraryContext.Provider
      value={{
        library,
        only: !!library && only,
        filter,
        connect: () => setOpen(true),
      }}
    >
      <header>
        <div className="wrap bar">
          <Link
            to="/"
            className="logo"
            onClick={() => {
              if (home) window.dispatchEvent(new Event('reset-search'))
            }}
          >
            <span>
              <AudioLines size={25} />
            </span>
            VA Finder
          </Link>
          <div className="actions">
            <Button
              variant="ghost"
              className="icon"
              aria-label={light ? 'Dark mode' : 'Light mode'}
              onClick={() => {
                toggle(!light)
                save('light', !light)
              }}
            >
              {light ? <Moon /> : <Sun />}
            </Button>
            <Dialog.Root open={open} onOpenChange={setOpen}>
              <Dialog.Trigger asChild>
                <Button variant="outline" className="mal">
                  <Library />
                  <span>{library?.username || 'MyAnimeList'}</span>
                  {error && ' !'}
                </Button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="overlay" />
                <Dialog.Content className="modal">
                  <Dialog.Close className="close" aria-label="Close">
                    <X size={20} />
                  </Dialog.Close>
                  <Dialog.Title>MyAnimeList</Dialog.Title>
                  <Dialog.Description>
                    {library
                      ? '@' +
                        library.username +
                        ' · ' +
                        library.items.length +
                        ' completed anime'
                      : 'Connect your public list to show only anime marked Completed and their voice roles. You can switch back to all results anytime.'}
                  </Dialog.Description>
                  {library ? (
                    <div className="actions">
                      <Button
                        disabled={busy}
                        className="primary"
                        onClick={() => connect(library.username, true)}
                      >
                        <RefreshCw />
                        {busy ? 'Refreshing…' : 'Refresh'}
                      </Button>
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => {
                          filter(false)
                          save('library', null)
                          setLibrary(null)
                          setError('')
                          setUsername('')
                        }}
                      >
                        Disconnect
                      </Button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        void connect(username.trim())
                      }}
                    >
                      <input
                        placeholder="MyAnimeList username"
                        aria-label="MyAnimeList username"
                        required
                        pattern="[A-Za-z0-9_\-]{1,32}"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                      />
                      <Button className="primary" disabled={busy}>
                        {busy ? 'Connecting…' : 'Connect'}
                      </Button>
                    </form>
                  )}
                  {error && <p role="alert">{error}</p>}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </div>
        </div>
      </header>
      {children}
    </LibraryContext.Provider>
  )
}
