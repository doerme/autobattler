import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const { GAME_PORT = '3001' } = loadEnv(mode, root, '')
  const backend = `127.0.0.1:${GAME_PORT}`
  return {
    server: {
      host: '127.0.0.1', port: 5173, strictPort: true,
      proxy: {
        '/api': `http://${backend}`,
        '/ws': { target: `ws://${backend}`, ws: true },
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'game-content', test: /[\\/]packages[\\/]content[\\/]src[\\/]/, priority: 3 },
              { name: 'hero-archetypes', test: /[\\/]scene[\\/]hero-archetypes\.ts$/, priority: 3 },
              { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/, priority: 2 },
              { name: 'three-renderer', test: /[\\/]three[\\/]build[\\/]/, priority: 1 },
              { name: 'character-models', test: /[\\/]scene[\\/](?:models[\\/]|hero-(?:models|heads|tailoring)\.ts$)/ },
            ],
          },
        },
      },
    },
  }
})
