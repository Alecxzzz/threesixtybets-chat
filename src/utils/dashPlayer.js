// Carga de dash.js desde su CDN (solo cuando la senal es DASH).
//
// El paquete npm dash.js@4 trae el campo "exports" mal formado y rompe el
// build de Vite, por eso se baja el script en tiempo de ejecucion. Pesa
// ~300 KB y la mayoria de las senales son HLS, asi que no se carga hasta que
// hace falta.
// Version 4: la 5 filtra las calidades con MediaCapabilities y en Chromium
// descartaba todas las pistas ("No streams to play") aunque el navegador si
// decodifica H.264. La 4 pide ClearKey con robustez; el ajuste de abajo lo
// reintenta con la configuracion simple.
const DASH_CDN = "https://cdn.dashjs.org/v4.7.4/dash.all.min.js";

let promesa = null;

/**
 * Chromium rechaza algunas configuraciones de ClearKey que pide dash.js
 * (robustez, estado persistente) aunque si acepta la configuracion simple.
 * Se envuelve requestMediaKeySystemAccess para reintentar con la simple.
 */
function ajustarClearKey() {
  if (typeof navigator === "undefined" || navigator.__ckAjustado) return;
  const original = navigator.requestMediaKeySystemAccess?.bind(navigator);
  if (!original) return;

  const simple = (cfg) => {
    const salida = {
      initDataTypes: cfg?.initDataTypes?.length ? cfg.initDataTypes : ["cenc"],
    };
    const video = (cfg?.videoCapabilities || []).map((v) => ({
      contentType: v.contentType,
    }));
    const audio = (cfg?.audioCapabilities || []).map((a) => ({
      contentType: a.contentType,
    }));
    if (video.length) salida.videoCapabilities = video;
    if (audio.length) salida.audioCapabilities = audio;
    return salida;
  };

  navigator.requestMediaKeySystemAccess = async (sistema, configs) => {
    if (sistema !== "org.w3.clearkey") return original(sistema, configs);
    const intentos = [
      configs,
      (configs || []).map(simple),
      [
        {
          initDataTypes: ["cenc"],
          videoCapabilities: [{ contentType: 'video/mp4;codecs="avc1.42E01E"' }],
          audioCapabilities: [{ contentType: 'audio/mp4;codecs="mp4a.40.2"' }],
        },
      ],
    ];
    let ultimo;
    for (const cfg of intentos) {
      try {
        return await original(sistema, cfg);
      } catch (err) {
        ultimo = err;
      }
    }
    throw ultimo;
  };
  navigator.__ckAjustado = true;
}

export function cargarDashJs() {
  if (typeof window === "undefined") return Promise.reject(new Error("sin window"));
  ajustarClearKey();
  if (window.dashjs?.MediaPlayer) return Promise.resolve(window.dashjs);
  if (promesa) return promesa;
  promesa = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = DASH_CDN;
    script.async = true;
    script.onload = () =>
      window.dashjs?.MediaPlayer
        ? resolve(window.dashjs)
        : reject(new Error("dash.js sin MediaPlayer"));
    script.onerror = () => reject(new Error("no se pudo cargar dash.js"));
    document.head.appendChild(script);
  });
  return promesa;
}
