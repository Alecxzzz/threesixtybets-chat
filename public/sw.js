/* Service worker minimo de 3SIXTYBETS AI.
   Necesario para que Chrome y Edge de escritorio permitan instalar la web
   como app (beforeinstallprompt). No cachea nada: solo deja pasar las
   peticiones a la red. */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Sin interceptar: el navegador sigue su curso normal.
});
