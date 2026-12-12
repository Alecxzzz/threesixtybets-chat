// Carga de Shaka Player desde su CDN (solo cuando la senal es DASH).
//
// dash.js se probo y no sirve para estas senales: el .mpd de iptv-123 declara
// Widevine y PlayReady (no ClearKey), asi que dash.js pide Widevine y el
// navegador lo niega ("Unsupported keySystem or supportedConfigurations").
// Shaka permite forzar ClearKey con las llaves del #KODIPROP (preferredKeySystems
// + clearKeys) y el video se descifra sin servidor de licencias.
//
// Se baja el script en tiempo de ejecucion (~200 KB) para no cargarlo cuando la
// senal es HLS, que es la mayoria.
const SHAKA_CDN =
  "https://ajax.googleapis.com/ajax/libs/shaka-player/4.7.11/shaka-player.compiled.js";

let promesa = null;

export function cargarShaka() {
  if (typeof window === "undefined") return Promise.reject(new Error("sin window"));
  if (window.shaka?.Player) return Promise.resolve(window.shaka);
  if (promesa) return promesa;
  promesa = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SHAKA_CDN;
    script.async = true;
    script.onload = () => {
      if (!window.shaka?.Player) {
        reject(new Error("shaka sin Player"));
        return;
      }
      // Soporte de DASH para los navegadores que no lo traen de fabrica.
      try {
        window.shaka.polyfill.installAll();
      } catch {
        // sin polyfills se intenta igual
      }
      resolve(window.shaka);
    };
    script.onerror = () => reject(new Error("no se pudo cargar Shaka"));
    document.head.appendChild(script);
  });
  return promesa;
}

/** Mensaje del error de Shaka (codigo 6007 = DRM no disponible). */
export function describirErrorShaka(codigo) {
  if (codigo === 6007) {
    return "Este navegador no acepta la llave de esta senal (DRM). Prueba otro partido.";
  }
  if (codigo === 1001) return "La senal DASH esta caida o fuera de linea.";
  if (codigo === 1002) return "El servidor de la senal DASH no responde.";
  if (codigo === 1003) return "La senal DASH no se puede pedir desde esta pagina.";
  return `No se pudo reproducir esta senal DASH${codigo ? ` (${codigo})` : ""}.`;
}
