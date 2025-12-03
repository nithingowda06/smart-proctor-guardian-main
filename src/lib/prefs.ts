export type Density = 'comfort' | 'compact'
export type ZenSize = 'normal' | 'large'

const LC = typeof window !== 'undefined' ? window.localStorage : undefined

const calmKey = 'zen_proctor_calm'
const densityKey = 'zen_proctor_density'
const zenSizeKey = 'zen_proctor_zen_size'

export function getCalm(): boolean {
  try { return (LC?.getItem(calmKey) ?? 'true') === 'true' } catch { return true }
}
export function setCalm(value: boolean) {
  try { LC?.setItem(calmKey, String(value)) } catch {}
}

export function getDensity(): Density {
  try { return (LC?.getItem(densityKey) as Density) || 'comfort' } catch { return 'comfort' }
}
export function setDensity(value: Density) {
  try { LC?.setItem(densityKey, value) } catch {}
}

export function applyPrefsToRoot() {
  if (typeof document === 'undefined') return
  const calm = getCalm()
  const density = getDensity()
  const root = document.documentElement
  root.dataset.calm = String(calm)
  root.dataset.density = density
  root.dataset.zenSize = getZenSize()
}

export function getZenSize(): ZenSize {
  try { return (LC?.getItem(zenSizeKey) as ZenSize) || 'normal' } catch { return 'normal' }
}
export function setZenSize(value: ZenSize) {
  try { LC?.setItem(zenSizeKey, value) } catch {}
}
