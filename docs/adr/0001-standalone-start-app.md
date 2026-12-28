# Run a standalone TanStack Start app

The Python service mainly forwards requests to Jikan and MyAnimeList. Moving that work into server functions keeps credentials on the server and lets one Vercel project serve the UI and API. We accept per-instance caching and keep the existing project intact while verifying parity. Reconsider a shared index if alias coverage or request volume warrants it.
