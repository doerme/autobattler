type HostRect = {
  left: number
  top: number
  right: number
  bottom: number
}

type HostWindowInfo = {
  windowWidth: number
  windowHeight: number
  safeArea?: HostRect
}

type MiniGameHost = {
  getWindowInfo?: () => HostWindowInfo
  getSystemInfoSync?: () => HostWindowInfo
  getMenuButtonBoundingClientRect?: () => HostRect
  onWindowResize?: (listener: () => void) => void
}

const root = document.documentElement
const host = (globalThis as typeof globalThis & { wx?: MiniGameHost }).wx
const isMiniGame = !!host || /miniprogram/i.test(navigator.userAgent)
let safeAreaProbe: HTMLDivElement | undefined

function cssPixels(value: number, scale: number): string {
  return `${Math.max(0, Math.round(value * scale * 100) / 100)}px`
}

function updateHostSafeArea() {
  if (!host) return

  try {
    const info = host.getWindowInfo?.() ?? host.getSystemInfoSync?.()
    if (info?.windowWidth && info.windowHeight) {
      const scaleX = root.clientWidth / info.windowWidth
      const scaleY = root.clientHeight / info.windowHeight
      const safe = info.safeArea
      root.style.setProperty('--host-safe-left', cssPixels(safe?.left ?? 0, scaleX))
      root.style.setProperty('--host-safe-right', cssPixels(info.windowWidth - (safe?.right ?? info.windowWidth), scaleX))
      root.style.setProperty('--host-safe-top', cssPixels(safe?.top ?? 0, scaleY))
      root.style.setProperty('--host-safe-bottom', cssPixels(info.windowHeight - (safe?.bottom ?? info.windowHeight), scaleY))
      root.classList.add('host-window-measured')
    }

    const menu = host.getMenuButtonBoundingClientRect?.()
    if (menu && Number.isFinite(menu.left)) {
      const hostWidth = info?.windowWidth ?? root.clientWidth
      const scaleX = root.clientWidth / hostWidth
      // The capsule contains both the menu and close controls. Keep an extra
      // touch gutter between it and the game's interactive content.
      root.style.setProperty('--host-menu-right', cssPixels(hostWidth - menu.left + 8, scaleX))
      root.classList.add('host-menu-measured')
    }
  } catch {
    // Some shells expose `wx` before its synchronous APIs are ready. The CSS
    // fallback remains active and a later resize will retry the measurement.
  }
}

export function setupSafeArea() {
  if (!isMiniGame) return
  root.classList.add('mini-game-shell')
  updateHostSafeArea()
  window.addEventListener('resize', updateHostSafeArea, { passive: true })
  host?.onWindowResize?.(updateHostSafeArea)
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
      padding: var(--app-safe-top) var(--app-safe-right) var(--app-safe-bottom) var(--app-safe-left);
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
