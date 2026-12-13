import { initializeContent, parseContent } from '@autobattler/content'
import { apiOrigin } from './api.ts'

async function start() {
  const response = await fetch(new URL('/api/content', apiOrigin), { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`Game content request failed (${response.status})`)
  initializeContent(parseContent(await response.json()))

  const page = document.documentElement.dataset.gamePage
  if (import.meta.env.DEV && page === 'asset-preview') await import('./dev/asset-preview.ts')
  else if (import.meta.env.DEV && page === 'hero-portraits') await import('./dev/render-hero-portraits.ts')
  else await import('./main.ts')
}

void start().catch(error => {
  console.error(error)
  const message = document.createElement('p')
  message.setAttribute('role', 'alert')
  message.textContent = '无法加载游戏内容。请确认游戏服务可用，然后刷新页面。'
  document.body.replaceChildren(message)
})
