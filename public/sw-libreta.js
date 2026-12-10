/* Service worker de "Mi libreta" (Egresados LVE): solo avisos push.
   No guarda páginas en caché: la libreta siempre muestra lo último. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = { title: "Mi libreta", body: event.data ? event.data.text() : "" };
  }
  const titulo = d.title || "Mi libreta · La Vieja Escuela";
  event.waitUntil(
    self.registration.showNotification(titulo, {
      body: d.body || "",
      icon: "/icon.png",
      badge: "/icon.png",
      tag: d.tag || "libreta",
      renotify: true,
      data: { url: d.url || "/libreta" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL((event.notification.data && event.notification.data.url) || "/libreta", self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((ventanas) => {
      for (const v of ventanas) {
        if (new URL(v.url).pathname.startsWith("/libreta") && "focus" in v) {
          v.navigate(destino.href).catch(() => {});
          return v.focus();
        }
      }
      return self.clients.openWindow(destino.href);
    }),
  );
});
