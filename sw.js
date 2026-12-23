/*
 * Service worker de la PWA.
 * - Navegación: red primero, con el cascarón cacheado como respaldo sin conexión.
 * - Recursos estáticos: caché primero (los archivos llevan hash de Vite).
 * - Las rutas se resuelven contra el ámbito (scope) real, así funciona igual
 *   en la raíz del dominio o en una subruta como GitHub Pages.
 */
const at = (path) => new URL(path, self.registration.scope).pathname
const CACHE = 'senas-independencia-v4'
const SHELL = [
  at(''),
  at('index.html'),
  at('manifest.webmanifest'),
  at('icon.svg'),
  at('favicon.svg'),
  at('icon-192.png'),
  at('icon-512.png'),
  at('icon-maskable-512.png'),
  at('apple-touch-icon.png'),
  at('manos.png'),
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(at('index.html'), copy))
          return response
        })
        .catch(() => caches.match(at('index.html'))),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })
    }),
  )
})
