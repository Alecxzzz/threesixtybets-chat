import { bajaAviso, fetchAvisosClave, suscribirAviso } from "../services/api";

/**
 * Avisos push de partidos (Web Push): el backend vigila el partido y manda la
 * notificacion al celular aunque la pagina este cerrada o la pantalla apagada.
 * La suscripcion es una sola por navegador; cada partido se guarda aparte.
 */

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const salida = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) salida[i] = raw.charCodeAt(i);
  return salida;
}

export function pushSoportado() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function registroActivo() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg && reg.active) return reg;
  if (!reg) await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

/** Suscribe el navegador y registra el aviso del partido en el backend. */
export async function activarAvisoPush({ sport, eventId, league }) {
  if (!pushSoportado() || !sport || !eventId) return { ok: false, motivo: "no-soportado" };
  try {
    const reg = await registroActivo();
    const datos = await fetchAvisosClave();
    if (!datos?.activo || !datos?.clave) return { ok: false, motivo: "sin-clave" };
    const clave = urlBase64ToUint8Array(datos.clave);
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: clave,
      });
    }
    await suscribirAviso({
      suscripcion: sub.toJSON(),
      sport,
      event_id: String(eventId),
      league: league || null,
    });
    return { ok: true, endpoint: sub.endpoint };
  } catch (err) {
    return { ok: false, motivo: String(err?.message || err) };
  }
}

/** Quita el aviso del partido (la suscripcion del navegador se conserva). */
export async function desactivarAvisoPush({ sport, eventId }) {
  try {
    if (!sport || !eventId) return;
    const reg = await navigator.serviceWorker?.getRegistration?.();
    const sub = await reg?.pushManager?.getSubscription?.();
    if (!sub) return;
    await bajaAviso({ endpoint: sub.endpoint, sport, event_id: String(eventId) });
  } catch {
    /* sin red o sin service worker: el backend lo limpia solo */
  }
}
