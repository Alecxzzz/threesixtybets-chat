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

// Avisos de los partidos: al tocar la notificacion, abrir o enfocar la app.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if ("focus" in c) return c.focus();
      }
      return self.clients.openWindow ? self.clients.openWindow(destino) : null;
    })
  );
});

// Avisos push de los partidos que manda el backend: llegan aunque la pagina
// este cerrada o la pantalla apagada (inicio, goles, cuartos y final).
self.addEventListener("push", (event) => {
  let datos = {};
  try {
    datos = event.data ? event.data.json() : {};
  } catch {
    datos = { body: event.data ? event.data.text() : "" };
  }
  const opciones = {
    body: datos.body || "",
    icon: "/logo.png",
    badge: "/logo.png",
    data: { url: datos.url || "/" },
  };
  if (datos.tag) opciones.tag = datos.tag;
  event.waitUntil(self.registration.showNotification(datos.title || "Partido", opciones));
});
