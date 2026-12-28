import { defineConfig, loadEnv } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, mode }) => {
  if (command === 'serve') {
    process.env.MAL_CLIENT_ID ??= loadEnv(
      mode,
      process.cwd(),
      'MAL_',
    ).MAL_CLIENT_ID
  }
  return { plugins: [tailwindcss(), tanstackStart(), nitro(), react()] }
})
