import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const { GAME_PORT = '3001' } = loadEnv(mode, root, '')
  const backend = `127.0.0.1:${GAME_PORT}`
  return {
    envDir: root,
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
          assetFileNames: ({ originalFileNames }) => originalFileNames.some(
            name => /(?:^|[\\/])(?:star-harbor-cards[\\/]portraits|harbor[\\/]heroes)[\\/]/.test(name),
          ) ? 'assets/portrait-[hash][extname]' : 'assets/[name]-[hash][extname]',
          codeSplitting: {
            groups: [
              { name: 'game-content', test: /[\\/]packages[\\/]content[\\/]src[\\/]/, priority: 3 },
              { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/, priority: 2 },
              { name: 'three-renderer', test: /[\\/]three[\\/]build[\\/]/, priority: 1 },
              { name: 'hero-models', test: /[\\/]scene[\\/]hero-(?:archetypes|models|heads|tailoring|identities|gear|creatures|dragons)\.ts$/ },
              { name: 'original-minion-models', test: /[\\/]scene[\\/]models[\\/](?:beasts|demons|dragons|machines|murlocs|neutral-tokens|people)\.ts$/, priority: 1 },
              { name: 'minion-models', test: /[\\/]scene[\\/]models[\\/]/ },
            ],
          },
        },
      },
    },
  }
})
