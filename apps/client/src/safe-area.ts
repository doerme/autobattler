type HostRect = {
  left: number
  top: number
  right: number
  bottom: number
}

type HostWindowInfo = {
  windowWidth: number
  windowHeight: number
  screenWidth?: number
  screenHeight?: number
  safeArea?: HostRect
}

type MiniGameHost = {
  getWindowInfo?: () => HostWindowInfo
  getSystemInfoSync?: () => HostWindowInfo
  getMenuButtonBoundingClientRect?: () => HostRect
  onWindowResize?: (listener: () => void) => void
}

const root = document.documentElement
const bridge = globalThis as typeof globalThis & { wx?: MiniGameHost; __wxjs_environment?: string }
const userAgent = navigator.userAgent
let safeAreaProbe: HTMLDivElement | undefined

function cssPixels(value: number): string {
  return `${Math.round(value * 100) / 100}px`
}

function readHostValue<T>(read: () => T | undefined): T | undefined {
  try {
    return read()
  } catch {
    return undefined
  }
}

function physicalInsets(rect: HostRect, width: number, height: number) {
  const { left, top } = rect
  const right = width - rect.right
  const bottom = height - rect.bottom
  if (left >= 0 && right >= 0 && Math.max(left, right) <= width / 4
    && top >= 0 && bottom >= 0 && Math.max(top, bottom) <= height / 4) {
    return { left, right, top, bottom }
  }
}

function getHostInsets(info: HostWindowInfo) {
  const { safeArea } = info
  if (!safeArea) return
  const screenWidth = info.screenWidth || info.windowWidth
  const screenHeight = info.screenHeight || info.windowHeight
  if (!Number.isFinite(screenWidth) || !Number.isFinite(screenHeight)) return
  const shortSide = Math.min(screenWidth, screenHeight)
  const longSide = Math.max(screenWidth, screenHeight)
  const landscape = info.windowWidth > info.windowHeight
  const insets = physicalInsets(safeArea, landscape ? longSide : shortSide, landscape ? shortSide : longSide)
  if (insets || !landscape) return insets

  // Some hosts report safeArea in portrait coordinates even in landscape.
  const portrait = physicalInsets(safeArea, shortSide, longSide)
  if (portrait) {
    const side = Math.max(portrait.top, portrait.bottom)
    const vertical = Math.max(portrait.left, portrait.right)
    return { left: side, right: side, top: vertical, bottom: vertical }
  }
}

function updateHostSafeArea() {
  const host = bridge.wx
  if (!/miniprogram/i.test(userAgent) && bridge.__wxjs_environment !== 'miniprogram'
    && !host?.getWindowInfo && !host?.getSystemInfoSync && !host?.getMenuButtonBoundingClientRect) return
  root.classList.add('mini-game-shell')
  root.classList.toggle('ios-shell', /iPhone|iPod/i.test(userAgent))

  const { clientWidth, clientHeight } = root
  const info = readHostValue(() => host?.getWindowInfo?.()) ?? readHostValue(() => host?.getSystemInfoSync?.())
  const width = info?.windowWidth ?? clientWidth
  const height = info?.windowHeight ?? clientHeight
  const scaleX = clientWidth / width
  const scaleY = clientHeight / height
  const matchingViewport = scaleX > 0 && scaleY > 0
    && (width > height) === (clientWidth > clientHeight)
    && scaleX / scaleY >= 0.8 && scaleX / scaleY <= 1.25

  const safe = info && matchingViewport ? getHostInsets(info) : undefined
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    const property = `--host-safe-${side}`
    const scale = side === 'left' || side === 'right' ? scaleX : scaleY
    if (safe) root.style.setProperty(property, cssPixels(safe[side] * scale))
    else root.style.removeProperty(property)
  }

  const menu = matchingViewport ? readHostValue(() => host?.getMenuButtonBoundingClientRect?.()) : undefined
  // During rotation the capsule can still carry its previous screen coordinates.
  if (menu && menu.left >= width * 0.75 && menu.left < menu.right && menu.right <= width
    && menu.top >= 0 && menu.top < menu.bottom && menu.bottom <= height / 4) {
    root.style.setProperty('--host-menu-right', cssPixels((width - menu.left) * scaleX + 8))
    root.style.setProperty('--host-menu-bottom', cssPixels(menu.bottom * scaleY + 6))
  } else {
    root.style.removeProperty('--host-menu-right')
    root.style.removeProperty('--host-menu-bottom')
  }
}

export function setupSafeArea() {
  let observedHost: MiniGameHost | undefined
  function setupHost() {
    updateHostSafeArea()
    const host = bridge.wx
    if (host?.onWindowResize && host !== observedHost) {
      host.onWindowResize(updateHostSafeArea)
      observedHost = host
    }
  }
  document.addEventListener('WeixinJSBridgeReady', setupHost, { once: true })
  window.addEventListener('resize', updateHostSafeArea, { passive: true })
  setupHost()
}

export function readSafeArea() {
  if (!safeAreaProbe) {
    safeAreaProbe = document.createElement('div')
    safeAreaProbe.setAttribute('aria-hidden', 'true')
    safeAreaProbe.style.cssText = `
      position: fixed;
      visibility: hidden;
      pointer-events: none;
      contain: strict;
      padding: var(--app-content-top) var(--app-safe-right) var(--app-safe-bottom) var(--app-safe-left);
    `
    document.body.append(safeAreaProbe)
  }
  const style = getComputedStyle(safeAreaProbe)
  return {
    left: Number.parseFloat(style.paddingLeft) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
    top: Number.parseFloat(style.paddingTop) || 0,
    bottom: Number.parseFloat(style.paddingBottom) || 0,
  }
}
