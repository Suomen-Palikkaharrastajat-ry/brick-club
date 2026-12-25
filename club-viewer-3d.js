// Lazy 3D build & club showcase preview helper powered by `brick-frame`
// (`<bricks-viewer>` Web Component + `kehys.palikkaharrastajat.fi` fallback)
// and `brick-catalog` (`catalog.palikkaharrastajat.fi/raw`).

export const DEFAULT_BRICK_FRAME_URL = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BRICK_FRAME_URL
    ? import.meta.env.VITE_BRICK_FRAME_URL
    : 'https://kehys.palikkaharrastajat.fi'
).replace(/\/+$/, '')

export const DEFAULT_BRICK_VIEWER_SCRIPT_URL = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BRICK_VIEWER_URL
    ? import.meta.env.VITE_BRICK_VIEWER_URL
    : `${DEFAULT_BRICK_FRAME_URL}/bricks-viewer.iife.js`
).trim()

export const DEFAULT_LDRAW_BASE = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_LDRAW_BASE
    ? import.meta.env.VITE_LDRAW_BASE
    : 'https://catalog.palikkaharrastajat.fi/raw'
).replace(/\/+$/, '')

/**
 * Curated miniature LDraw showcase models corresponding to the clubhouse
 * glass display vitrines (Pääsali & Jäsentila).
 */
export const CLUB_SHOWCASES = Object.freeze({
  castle: {
    id: 'castle',
    title: 'Kerhotilan vitriini: Minilinna',
    description: 'Pieni palikkalinna Pääsalin lasivitriinistä — pyöritä 3D-mallia vapaasti.',
    ldr: [
      '0 Kerhotilan Minilinna',
      '0 Name: club-castle.ldr',
      '1 2 0 0 0 1 0 0 0 1 0 0 0 1 3020.dat',
      '1 2 0 0 40 1 0 0 0 1 0 0 0 1 3020.dat',
      '1 71 -30 -24 -10 1 0 0 0 1 0 0 0 1 3003.dat',
      '1 71 30 -24 -10 1 0 0 0 1 0 0 0 1 3003.dat',
      '1 71 0 -24 20 1 0 0 0 1 0 0 0 1 3001.dat',
      '1 71 -30 -48 -10 1 0 0 0 1 0 0 0 1 3003.dat',
      '1 71 30 -48 -10 1 0 0 0 1 0 0 0 1 3003.dat',
      '1 4 -30 -72 -10 1 0 0 0 1 0 0 0 1 3040b.dat',
      '1 4 30 -72 -10 1 0 0 0 1 0 0 0 1 3040b.dat',
      '1 14 0 -48 20 1 0 0 0 1 0 0 0 1 3005.dat',
    ].join('\n'),
  },
  train: {
    id: 'train',
    title: 'Kerhotilan vitriini: Höyryveturi',
    description: 'Klassinen palikkajuna Pääsalin lasivitriinistä — pyöritä 3D-mallia vapaasti.',
    ldr: [
      '0 Kerhotilan Hoyryveturi',
      '0 Name: club-train.ldr',
      '1 0 0 0 0 1 0 0 0 1 0 0 0 1 3020.dat',
      '1 0 0 0 40 1 0 0 0 1 0 0 0 1 3020.dat',
      '1 4 0 -24 0 1 0 0 0 1 0 0 0 1 3001.dat',
      '1 1 0 -24 40 1 0 0 0 1 0 0 0 1 3003.dat',
      '1 14 0 -48 40 1 0 0 0 1 0 0 0 1 3003.dat',
      '1 0 0 -48 -10 1 0 0 0 1 0 0 0 1 3005.dat',
      '1 4 0 -72 40 1 0 0 0 1 0 0 0 1 3020.dat',
    ].join('\n'),
  },
})

/**
 * Normalize a `#b/<base64url>` build hash and construct its `brick-frame` URL.
 */
export function buildFramePreviewUrl(rawHash, frameBaseUrl = DEFAULT_BRICK_FRAME_URL) {
  const str = String(rawHash ?? '').trim()
  if (!str) return ''
  const idx = str.indexOf('#')
  const body = (idx >= 0 ? str.slice(idx + 1) : str).trim()
  const segment = body
    .split('&')
    .map((s) => s.trim())
    .find((s) => s.startsWith('b/') && s.length > 2)
  if (!segment) return ''
  const base = String(frameBaseUrl || DEFAULT_BRICK_FRAME_URL).replace(/\/+$/, '')
  return `${base}/#${segment}`
}

let viewerLoadPromise = null

/**
 * Lazily load `<bricks-viewer>` from `bricks-viewer.iife.js` once per page.
 */
export function ensureBricksViewerLoaded({
  scriptUrl = DEFAULT_BRICK_VIEWER_SCRIPT_URL,
  doc = typeof document !== 'undefined' ? document : null,
  customElementsRef = typeof customElements !== 'undefined' ? customElements : null,
} = {}) {
  if (customElementsRef?.get('bricks-viewer')) {
    return Promise.resolve(true)
  }
  if (!doc || typeof doc.createElement !== 'function' || !doc.head) {
    return Promise.resolve(false)
  }
  if (viewerLoadPromise) return viewerLoadPromise

  viewerLoadPromise = new Promise((resolve) => {
    const script = doc.createElement('script')
    script.src = scriptUrl
    script.async = true
    script.onload = () => resolve(Boolean(customElementsRef?.get('bricks-viewer')))
    script.onerror = () => {
      viewerLoadPromise = null
      resolve(false)
    }
    doc.head.appendChild(script)
  })
  return viewerLoadPromise
}

/**
 * Mount a 3D preview inside `container`:
 *   - `{ kind: 'showcase', showcaseId }` -> `<bricks-viewer>` Web Component loading inline `.ldr`
 *   - `{ kind: 'build', hash }` -> embedded `brick-frame` (`kehys.palikkaharrastajat.fi/#b/...`)
 */
export async function mountClub3dPreview(
  container,
  request,
  {
    doc = typeof document !== 'undefined' ? document : null,
    ldrawBase = DEFAULT_LDRAW_BASE,
    frameBaseUrl = DEFAULT_BRICK_FRAME_URL,
    scriptUrl = DEFAULT_BRICK_VIEWER_SCRIPT_URL,
    customElementsRef = typeof customElements !== 'undefined' ? customElements : null,
  } = {},
) {
  if (!container || !doc || typeof doc.createElement !== 'function') return false
  container.innerHTML = ''
  if (!request || typeof request !== 'object') return false

  if (request.kind === 'showcase') {
    const showcase = CLUB_SHOWCASES[String(request.showcaseId || '')]
    if (!showcase) return false
    const loaded = await ensureBricksViewerLoaded({ scriptUrl, doc, customElementsRef })
    if (!loaded) {
      const msg = doc.createElement('div')
      msg.textContent = '3D-esikatselun lataus epäonnistui (tarkista verkkoyhteys).'
      msg.style.padding = '24px'
      msg.style.color = '#CBD5E1'
      msg.style.fontSize = '13px'
      container.appendChild(msg)
      return false
    }
    const viewer = doc.createElement('bricks-viewer')
    viewer.setAttribute('controls', '')
    viewer.setAttribute('ldraw-base', ldrawBase)
    viewer.style.setProperty('--bricks-min-height', '360px')
    viewer.style.width = '100%'
    viewer.style.height = '360px'
    container.appendChild(viewer)
    if (typeof viewer.loadFromText === 'function') {
      await viewer.loadFromText(showcase.ldr, `${showcase.id}.ldr`)
    }
    return true
  }

  if (request.kind === 'build') {
    const previewUrl = buildFramePreviewUrl(request.hash, frameBaseUrl)
    if (!previewUrl) return false
    const iframe = doc.createElement('iframe')
    iframe.src = previewUrl
    iframe.title = String(request.title || '3D-esikatselu')
    iframe.setAttribute('data-club-3d-iframe', 'true')
    iframe.style.width = '100%'
    iframe.style.height = '360px'
    iframe.style.border = '0'
    iframe.style.borderRadius = '10px'
    iframe.style.background = '#05131D'
    container.appendChild(iframe)
    return true
  }

  return false
}
