import { useEffect, useRef, useState, useCallback } from "react";
import Hls from "hls.js";
import { channels as staticChannels } from "../data/channels";
import { resolveStreamUrl, needsProxy, puedeDirecto, transcoderUrl, conTokenSesion, channelSources, channelSourcesDetailed, esErrorDeCodec, primerNivelSoportado, describirErrorPlayer, hlsRequestConfig } from "../utils/stream";
import ChannelLogo from "./ChannelLogo";
import StreamSlot from "./StreamSlot";
import { fetchAgendaHoy } from "../utils/agendaHoy";
import { fetchAgendaIptv123 } from "../utils/agendaIptv123";
import { cargarShaka, describirErrorShaka } from "../utils/shakaPlayer";
import {
  fetchChannels,
  fetchEvents,
  eventResolve,
  getStoredSession,
} from "../services/api";

// Cola de cierres de Shaka: un reproductor DASH nuevo no se puede enganchar al
// <video> hasta que el anterior termine de soltarlo.
let cierreShaka = Promise.resolve();

// Icono por deporte (la agenda trae `sport` = soccer / nba / nfl / ...).
const ICONO_DEPORTE = {
  soccer: "⚽",
  nba: "🏀",
  nfl: "🏈",
  nhl: "🏒",
  mlb: "⚾",
  tennis: "🎾",
  mma: "🥊",
  boxeo: "🥊",
};

function iconoDeporte(sport) {
  return ICONO_DEPORTE[String(sport || "").toLowerCase()] || "🏆";
}

function horaEvento(iso) {
  if (!iso) return "";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return fecha.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Ordena la agenda por hora de inicio (los que no tienen hora, al final). */
function ordenarPorHora(lista) {
  return [...(lista || [])].sort((a, b) => {
    const ta = a?.kickoff ? new Date(a.kickoff).getTime() : Number.MAX_SAFE_INTEGER;
    const tb = b?.kickoff ? new Date(b.kickoff).getTime() : Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return String(a?.name || "").localeCompare(String(b?.name || ""));
  });
}

function TV({ forzarProxy = false } = {}) {
  const [channels, setChannels] = useState(() =>
    [...staticChannels].sort((a, b) => a.name.localeCompare(b.name))
  );
  // Arranca vacio: la agenda la sirve el backend (ESPN + dlive). El events.js
  // estatico era una foto del scraper de la18hd con tokens vencidos; usarlo de
  // fallback mostraba partidos viejos repetidos. Si el backend no da eventos,
  // el panel muestra el aviso de "no hay partidos".
  const [todayEvents, setTodayEvents] = useState([]);
  const [cargandoCalendario, setCargandoCalendario] = useState(true);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [playerError, setPlayerError] = useState("");
  const [viaProxy, setViaProxy] = useState(false); // reintento automático
  const [viaTranscoder, setViaTranscoder] = useState(false);
  // true = el proxy fallo y se intenta la MISMA fuente directo en el navegador
  const [directo, setDirecto] = useState(false);
  const [srcIdx, setSrcIdx] = useState(0); // fuente activa del canal (0=principal, 1+=alternatives)
  const [reloadEpoch, setReloadEpoch] = useState(0); // reinicio completo del player
  const [loading, setLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(true); // arranca en mute para autoplay
  const [isPip, setIsPip] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Controles del reproductor: se muestran al tocar/mover y se ocultan solos
  // a los 3 segundos sin actividad. Despues queda solo la pantalla del video.
  const [controlesVisibles, setControlesVisibles] = useState(true);
  const ocultarControlesRef = useRef(null);
  const mostrarControles = useCallback(() => {
    setControlesVisibles(true);
    clearTimeout(ocultarControlesRef.current);
    ocultarControlesRef.current = setTimeout(() => setControlesVisibles(false), 3000);
  }, []);

  // Estados para modo multiview (2 streams)
  const [viewMode, setViewMode] = useState("single"); // "single" | "dual"
  const [channel1, setChannel1] = useState(null);
  const [channel2, setChannel2] = useState(null);
  const [activeStream, setActiveStream] = useState(1); // 1 o 2: a qué stream se asigna el clic de canal

  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const dashRef = useRef(null); // reproductor Shaka (señales DASH .mpd)
  const playerBoxRef = useRef(null);
  const reloadAttemptsRef = useRef(0); // intentos de reconexión automática
  const restartLimpioRef = useRef(0); // reinicios "desde cero" del mismo stream
  const lastChannelKeyRef = useRef(null);

  // Carga los canales desde la BD (solo los ACTIVOS) y los combina con los
  // estaticos de channels.js. Los estaticos tienen prioridad: si un canal
  // existe en ambos, se usa EXACTAMENTE la URL de channels.js.
  useEffect(() => {
    let active = true;
    fetchChannels(getStoredSession())
      .then((data) => {
        if (active && data?.channels?.length) {
          const staticNames = new Set(
            staticChannels.map((c) => (c.name || "").trim().toLowerCase())
          );
          const deBD = data.channels.filter(
            (c) => !staticNames.has((c.name || "").trim().toLowerCase())
          );
          setChannels(
            [...staticChannels, ...deBD].sort((a, b) =>
              a.name.localeCompare(b.name)
            )
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Canales de cdnlivetv.tv: DESACTIVADOS a pedido del usuario (se quitaron
  // todos los canales CDN). El catalogo dinamico de cdnlivetv.tv YA NO se
  // solicita ni se inyecta. Se deja el useEffect vacio (no-op) para no romper
  // el orden de hooks; si algun dia se quiere reactivar, restaurar el bloque
  // anterior que llamaba a fetchCdnChannels().
  useEffect(() => {}, []);



  // Canales vigentes para cruzar la agenda de respaldo. El efecto de la
  // agenda corre una sola vez; aqui se guarda la ultima lista de canales.
  const channelsRef = useRef(channels);
  useEffect(() => {
    channelsRef.current = channels;
  }, [channels]);

  // Carga los eventos del dia. Fuente principal: la agenda de iptv-123.live
  // (partidos reales de hoy con su senal). Si no trae nada, se usa /events del
  // backend y, si tampoco hay, ESPN cruzado con los canales de la pagina.
  useEffect(() => {
    let active = true;

    const cargarAgenda = async () => {
      try {
        const agenda = await fetchAgendaIptv123();
        if (agenda.length) return agenda;
      } catch {
        // si el sitio no responde se pasa al siguiente respaldo
      }
      try {
        const data = await fetchEvents(getStoredSession());
        // Solo eventos con stream directo (m3u8). Los que llegan como "iframe"
        // abren el player de daddylive dentro de la pagina (su marca, "Embed
        // code", "THEATER MODE", botones PLAYER 1-7) y se veia muy mal.
        const jugables = (data?.events || []).filter((ev) => ev?.type !== "iframe");
        if (jugables.length) return jugables;
      } catch {
        // sin eventos del backend: se usa ESPN + canales
      }
      return fetchAgendaHoy(channelsRef.current);
    };

    cargarAgenda()
      .then((agenda) => {
        if (active && agenda) setTodayEvents(ordenarPorHora(agenda));
      })
      .catch(() => {})
      .finally(() => {
        // Pase lo que pase se quita el "Cargando calendario...": si falla, el
        // panel muestra el aviso de "no hay partidos" en vez de quedarse
        // girando para siempre.
        if (active) setCargandoCalendario(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Limpia la instancia HLS anterior antes de crear una nueva
  const destroyHls = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!currentChannel || !videoRef.current) return;
    if (currentChannel.type === "iframe") return;

    const video = videoRef.current;

    // Señal DASH (.mpd): hls.js no la lee, la reproduce Shaka. El .mpd suele
    // declarar Widevine/PlayReady, pero la playlist trae la llave ClearKey
    // (kid:key) y Shaka la usa para descifrar sin servidor de licencias.
    if (currentChannel.type === "dash") {
      let cancelado = false;
      destroyHls();
      setLoading(true);
      setPlayerError("");
      setViaProxy(false);
      setDirecto(false);
      setViaTranscoder(false);
      video.pause();
      video.removeAttribute("src");
      video.load();

      const pintado = () => {
        if (!cancelado) setLoading(false);
      };
      video.addEventListener("loadeddata", pintado);
      video.addEventListener("playing", pintado);

      // Shaka suelta el <video> de forma asincrona al destruirse. Si el
      // reproductor siguiente se crea antes de que acabe ese cierre, attach()
      // se queda colgado (el video nunca pide el manifiesto). Los cierres van
      // encadenados y el attach nuevo espera al anterior.
      const cerrar = () => {
        const previo = dashRef.current;
        dashRef.current = null;
        cierreShaka = cierreShaka.then(async () => {
          try {
            await previo?.destroy();
          } catch {
            // el reproductor ya estaba cerrado
          }
        });
        return cierreShaka;
      };

      cargarShaka()
        .then(async (shaka) => {
          await cerrar();
          if (cancelado) return;
          video.pause();
          video.removeAttribute("src");
          video.load();
          const player = new shaka.Player();
          dashRef.current = player;
          player.addEventListener("error", (evento) => {
            const codigo = evento?.detail?.code;
            console.log("[TV] Shaka error:", codigo, evento?.detail?.data);
            if (cancelado) return;
            setLoading(false);
            setPlayerError(describirErrorShaka(codigo));
          });
          const drm = currentChannel.drm;
          player.configure({
            drm:
              drm?.kid && drm?.key
                ? {
                    clearKeys: {
                      [String(drm.kid).toLowerCase()]: String(drm.key).toLowerCase(),
                    },
                    preferredKeySystems: ["org.w3.clearkey"],
                    advanced: {
                      "org.w3.clearkey": { videoRobustness: "", audioRobustness: "" },
                    },
                  }
                : {},
            streaming: { lowLatencyMode: false, rebufferingGoal: 2, bufferingGoal: 12 },
          });
          try {
            await player.attach(video);
            await player.load(conTokenSesion(currentChannel.stream));
            if (cancelado) return;
            setLoading(false);
            await video.play().catch(() => {});
          } catch (err) {
            if (cancelado) return;
            console.log("[TV] Shaka load fallo:", err?.code, err?.message);
            setLoading(false);
            setPlayerError(describirErrorShaka(err?.code));
          }
        })
        .catch(() => {
          if (cancelado) return;
          setLoading(false);
          setPlayerError("No se pudo cargar el reproductor DASH.");
        });

      return () => {
        cancelado = true;
        video.removeEventListener("loadeddata", pintado);
        video.removeEventListener("playing", pintado);
        cerrar();
      };
    }

    // Cualquier otra señal es HLS: se apaga un DASH anterior si quedaba vivo.
    try {
      dashRef.current?.destroy();
    } catch {
      // el reproductor ya estaba cerrado
    }
    dashRef.current = null;
    // Fuentes del canal: principal + alternatives. srcIdx elige cuál se prueba.
    // Al agotar la cadena directo->proxy->transcoder en una fuente, el handler
    // de error salta a la siguiente (ver bloque de error fatal).
    const fuentes = channelSources(currentChannel);
    const srcActiva = fuentes[Math.min(srcIdx, fuentes.length - 1)] || "";
    const effChannel = { ...currentChannel, stream: srcActiva };
    const rawUrl = srcActiva.trim();
    // URL: transcodificador -> directo desde el navegador -> proxy.
    // "directo" solo aparece tras un fallo del proxy (ver bloque 3b-bis).
    const streamUrl = viaTranscoder
      ? transcoderUrl(rawUrl, currentChannel.referer)
      : directo
        ? rawUrl
        : resolveStreamUrl(effChannel, viaProxy || forzarProxy);
    // `forzarProxy` (prueba gratis de TV): todo pasa por el backend para que
    // el limite de 5 minutos se aplique de verdad en el servidor.
    const alreadyProxied =
      viaTranscoder || (!directo && (viaProxy || forzarProxy || needsProxy(effChannel)));
    let hls;
    let cancelled = false;
    let mediaRecoveryAttempts = 0;
    let videoHaPintado = false; // ya salio al menos un fotograma

    // Reset del contador de reconexiones cuando se cambia de canal
    const channelKey = `${currentChannel.id || currentChannel.name}`;
    if (lastChannelKeyRef.current !== channelKey) {
      lastChannelKeyRef.current = channelKey;
      reloadAttemptsRef.current = 0;
      restartLimpioRef.current = 0;
      setDirecto(false);
    }

    setLoading(true);
    setPlayerError("");
    console.log("[TV] cargando:", streamUrl, alreadyProxied ? "(proxy)" : "(directo)");

    video.pause();
    video.removeAttribute("src");
    video.load();

    // La franja "Cargando..." se quita en cuanto el <video> pinta el primer
    // fotograma. Antes solo se quitaba en MANIFEST_PARSED: si el manifiesto
    // llegaba pero los fragmentos fallaban en silencio (habitual en estos
    // servidores) o el decoder no arrancaba, el spinner se quedaba fijo para
    // siempre aunque no hubiera nada cargando.
    const marcarPintado = () => {
      if (cancelled) return;
      videoHaPintado = true;
      restartLimpioRef.current = 0;
      setLoading(false);
      setPlayerError("");
    };
    video.addEventListener("loadeddata", marcarPintado);
    video.addEventListener("playing", marcarPintado);

    // Vigia de arranque: si en 25 s (45 s con transcodificador, que tarda en
    // dar el primer segmento) no hay imagen ni error fatal, se escala solo en
    // vez de dejar el spinner fijo: proxy/opcion siguiente -> transcodificador
    // -> reintentos -> mensaje.
    const vigiaArranque = setTimeout(() => {
      if (cancelled || videoHaPintado) return;
      console.log("[TV] Vigia: sin imagen tras el arranque, escalando");
      setLoading(false);
      const totalFuentes = channelSources(currentChannel).length;
      destroyHls();
      if (srcIdx < totalFuentes - 1) {
        setPlayerError(`Esta opción no arrancó. Probando alternativa ${srcIdx + 2} de ${totalFuentes}...`);
        reloadAttemptsRef.current = 0;
        restartLimpioRef.current = 0;
        setViaProxy(false);
        setDirecto(false);
        setViaTranscoder(false);
        setSrcIdx((i) => i + 1);
      } else if (!viaTranscoder) {
        setPlayerError("El canal no arrancó. Activando transcodificador compatible...");
        setViaProxy(true);
        setViaTranscoder(true);
      } else if (reloadAttemptsRef.current < 1) {
        reloadAttemptsRef.current++;
        setPlayerError("El canal no arrancó. Reintentando...");
        setReloadEpoch((e) => e + 1);
      } else {
        setPlayerError("El canal no arrancó. Prueba otra opción o recarga el canal.");
      }
    }, viaTranscoder ? 45000 : 25000);

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        // false: el modo baja latencia provoca saltos de timeline en estos
        // servidores IPTV (2 s por segmento) y acaba en bufferAppendError.
        lowLatencyMode: false,
        // Reintentos más tolerantes: muchos servidores IPTV cortan segmentos
        manifestLoadingMaxRetry: 6,
        manifestLoadingMaxRetryTimeout: 10000,
        levelLoadingMaxRetry: 6,
        levelLoadingMaxRetryTimeout: 10000,
        fragLoadingMaxRetry: 8,
        fragLoadingMaxRetryTimeout: 10000,
        manifestLoadingTimeOut: 20000,
        levelLoadingTimeOut: 20000,
        fragLoadingTimeOut: 20000,
        // Buffer más grande para estabilidad en streams inestables
        // Buffer más pequeño = menos bufferAppendError en móviles
        maxBufferLength: 20,
        maxMaxBufferLength: 40,
        maxBufferSize: 25 * 1000 * 1000,
        // Flush del buffer viejo: evita que se llene y dé appendError
        backBufferLength: 15,
        // Backoff exponencial para reintentos
        fragLoadingRetryDelay: 500,
        levelLoadingRetryDelay: 500,
        manifestLoadingRetryDelay: 500,
        // Tolerancia a saltos de buffer (evita congelamiento en ESPN)
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 6,
        // Mas reintentos internos antes de declarar bufferAppendError fatal
        appendErrorMaxRetry: 6,
        // Ignora discontinuidades menores del servidor (muy comunes en IPTV)
        nudgeMaxRetry: 10,
        // Ajuste de ancho de banda: empezar con nivel más bajo para carga rápida
        startLevel: -1, // auto: hls.js elige el mejor nivel inicial
        ...hlsRequestConfig(),
        // El transcodificador necesita margen: FFmpeg tarda en dar el primer
        // segmento y con el timeout por defecto hls.js abortaba antes (va al
        // final a propósito, para pisar los valores de arriba).
        ...(viaTranscoder
          ? { manifestLoadingTimeOut: 45000, manifestLoadingMaxRetry: 1, manifestLoadingRetryDelay: 3000 }
          : {}),
      });
      hlsRef.current = hls;

      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // Si el master anuncia codecs que este navegador no decodifica
        // (HEVC/hvc1, audio AC-3...) se salta directo al transcodificador:
        // pasar por el proxy no cambia el codec, solo los headers.
        if (!viaTranscoder) {
          const idxSoportado = primerNivelSoportado(hls.levels);
          if (idxSoportado < 0) {
            setPlayerError("Este canal usa un códec que el navegador no soporta (H.265/AC-3). Activando transcodificador...");
            destroyHls();
            if (!cancelled) setViaTranscoder(true);
            return;
          }
          // Varias calidades: fijar la soportada para que el ABR no elija HEVC.
          if (idxSoportado > 0 || hls.levels.length > 1) hls.currentLevel = idxSoportado;
        }
        setPlayerError("");
        setLoading(false);
        reloadAttemptsRef.current = 0; // conexión exitosa: reinicia el contador
        video.play().catch((err) => {
          console.log("Autoplay bloqueado:", err);
        });
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.log("HLS ERROR:", data.type, data.details, "fatal:", data.fatal, data);

        if (!data.fatal) return; // los no fatales los recupera hls.js solo

        // 0) Códec que el navegador no puede decodificar (HEVC/AC-3): ni el
        //    proxy ni recoverMediaError lo arreglan. Se transcodifica.
        if (esErrorDeCodec(data.details) && !viaTranscoder) {
          console.log("[TV] codec no soportado (" + data.details + "): transcodificando");
          setPlayerError("Este canal usa un códec que el navegador no soporta (H.265/AC-3). Activando transcodificador...");
          destroyHls();
          if (!cancelled) setViaTranscoder(true);
          return;
        }

        // 1) Los errores de red/manifiesto se resuelven abajo (bloque 3), que
        //    prueba proxy -> otra opcion del canal -> transcodificador, en ese
        //    orden. Antes se saltaba al transcodificador en cuanto el proxy
        //    fallaba, y un m3u8 caido dejaba al usuario 45 s en "Cargando...".

        // 2) Errores de media. Si el canal NUNCA dio imagen, recuperar el
        //    SourceBuffer no sirve: el problema esta en el primer fragmento
        //    (timestamps rotos o discontinuidad al entrar al directo). Se
        //    reinicia el stream desde cero, que es justo lo que hacia el
        //    usuario a mano con "Recargar canal" para que arrancara.
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          setLoading(false); // hay imagen congelada o error: nada esta "cargando"
          if (!videoHaPintado && restartLimpioRef.current < 2) {
            restartLimpioRef.current++;
            setLoading(true);
            setPlayerError(`Reiniciando el canal (${restartLimpioRef.current}/2)...`);
            destroyHls();
            if (!cancelled) {
              setTimeout(() => {
                if (!cancelled) setReloadEpoch((e) => e + 1);
              }, 600);
            }
            return;
          }
          if (mediaRecoveryAttempts < 6) {
            mediaRecoveryAttempts++;
            // Si el buffer sigue rompiendose tras varios intentos, escalar
            // al transcodificador (repara codecs y timeline de raiz).
            if (mediaRecoveryAttempts >= 4 && !viaTranscoder) {
              setPlayerError("Activando transcodificador compatible...");
              destroyHls();
              if (!cancelled) setViaTranscoder(true);
              return;
            }
            const isBufferError = data.details === Hls.ErrorDetails.BUFFER_APPEND_ERROR;
            setPlayerError(
              isBufferError
                ? `Corrigiendo el buffer (${mediaRecoveryAttempts}/6)...`
                : `Reparando la reproducción (${mediaRecoveryAttempts}/6)...`
            );
            try {
              if (isBufferError) {
                // bufferAppendError casi siempre es un gap/overlap en el
                // timeline: saltar al final de lo que ya esta bufferizado
                // desbloquea el append sin recargar el stream.
                const b = video.buffered;
                if (b.length > 0) {
                  const end = b.end(b.length - 1);
                  if (end - video.currentTime > 0.2) {
                    video.currentTime = end - 0.25;
                  }
                }
              }
              if (mediaRecoveryAttempts % 2 === 0) {
                // Intentos pares: intercambiar codec de audio (común en ESPN)
                const tracks = hls.audioTracks;
                if (tracks && tracks.length > 1) {
                  hls.audioTrack = (hls.audioTrack + 1) % tracks.length;
                }
              }
              hls.recoverMediaError();
              return;
            } catch {
              /* cae al reinicio de abajo */
            }
            setPlayerError("Reiniciando el canal...");
            destroyHls();
            if (!cancelled) setReloadEpoch((e) => e + 1);
            return;
          }
        }

        // 3) Errores de carga de manifiesto/segmentos.
        const MAX_RELOADS = 4;
        const esCarga = data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR ||
          data.details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT ||
          data.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR ||
          data.details === Hls.ErrorDetails.LEVEL_LOAD_ERROR ||
          data.details === Hls.ErrorDetails.LEVEL_LOAD_TIMEOUT ||
          data.details === Hls.ErrorDetails.FRAG_LOAD_ERROR;
        if (esCarga) {
          const totalFuentes = channelSources(currentChannel).length;

          // 3a) Ya estaba emitiendo: es un corte de red. Reintentar el MISMO
          //     stream con backoff antes de saltar a otra cosa.
          if (videoHaPintado && reloadAttemptsRef.current < MAX_RELOADS) {
            reloadAttemptsRef.current++;
            const espera = Math.min(1500 * reloadAttemptsRef.current, 6000);
            setPlayerError(`Conexión perdida. Reconectando (${reloadAttemptsRef.current}/${MAX_RELOADS})...`);
            setTimeout(() => {
              if (!cancelled) {
                destroyHls();
                setReloadEpoch((e) => e + 1);
              }
            }, espera);
            return;
          }

          // 3b) Nunca arranco: cadena rapida proxy -> otra opcion -> transcoder.
          //     El transcodificador NO va antes de las alternativas: si el
          //     m3u8 esta caido FFmpeg tampoco lo abre y el reproductor se
          //     quedaba 45 s en "Cargando..." sin decir nada.
          if (!alreadyProxied) {
            // Solo se habla de CORS cuando la peticion ni siquiera obtuvo
            // respuesta. Si el servidor contesto un codigo, ese es el motivo.
            const codigo = data.response?.code;
            setPlayerError(
              codigo
                ? `El servidor de la señal respondió ${codigo}. Probando vía proxy...`
                : `No se pudo abrir la señal desde esta conexión (CORS). Probando vía proxy...`
            );
            destroyHls();
            if (!cancelled) setViaProxy(true);
            return;
          }
          // 3b-bis) El proxy no pudo traer el m3u8, pero la fuente es https: se
          //     prueba DIRECTO en el navegador antes de dar la opcion por
          //     muerta. Los CDN suelen bloquear la IP del servidor (datacenter)
          //     y responder sin problema a la IP del usuario: por eso el mismo
          //     enlace abre en el navegador o en VLC. Sin este paso un canal
          //     vivo se reportaba como "no responde el m3u8".
          const codigoProxy = data.response?.code;
          if (alreadyProxied && !viaTranscoder && !directo && puedeDirecto(effChannel)) {
            setPlayerError(
              `El proxy del sitio recibió un ${codigoProxy || "error"} del CDN. Probando directo desde tu conexión...`
            );
            destroyHls();
            if (!cancelled) setDirecto(true);
            return;
          }
          if (srcIdx < totalFuentes - 1) {
            setPlayerError(`Esta opción no responde (${data.details}). Probando alternativa ${srcIdx + 2} de ${totalFuentes}...`);
            destroyHls();
            if (!cancelled) {
              reloadAttemptsRef.current = 0;
              restartLimpioRef.current = 0;
              setViaProxy(false);
              setDirecto(false);
              setViaTranscoder(false);
              setSrcIdx((i) => i + 1);
            }
            return;
          }
          if (!viaTranscoder) {
            setPlayerError("Activando transcodificador compatible...");
            destroyHls();
            if (!cancelled) setViaTranscoder(true);
            return;
          }

          // 3c) Ultimo recurso: reintentos con backoff en la misma URL.
          if (reloadAttemptsRef.current < MAX_RELOADS) {
            reloadAttemptsRef.current++;
            const espera = Math.min(1500 * reloadAttemptsRef.current, 6000);
            setPlayerError(`Reintentando el canal (${reloadAttemptsRef.current}/${MAX_RELOADS})...`);
            setTimeout(() => {
              if (!cancelled) {
                destroyHls();
                setReloadEpoch((e) => e + 1);
              }
            }, espera);
            return;
          }
        }

        // 4) Mensajes específicos (ya se agotaron los reintentos y las fuentes)
        if (data.details === Hls.ErrorDetails.BUFFER_INCOMPATIBLE_CODECS_ERROR) {
          setPlayerError(
            "Este canal usa un códec que tu navegador no soporta (ej. HEVC/H.265). Prueba en otro navegador o dispositivo."
          );
        } else if (data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR || data.details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT) {
          const codigoHttp = data.response?.code;
          setPlayerError(
            codigoHttp === 403
              ? "El CDN rechazó la conexión (HTTP 403): bloquea al servidor del sitio, no a tu conexión. Prueba otra opción del canal."
              : `No se pudo cargar el m3u8${codigoHttp ? ` (HTTP ${codigoHttp})` : ""}. El canal puede seguir emitiendo: prueba otra opción o recarga el canal.`
          );
        } else if (data.details === Hls.ErrorDetails.MANIFEST_PARSING_ERROR) {
          setPlayerError("El m3u8 no es válido (¿el servidor devolvió HTML de error?).");
        } else if (data.details === Hls.ErrorDetails.FRAG_LOAD_ERROR) {
          setPlayerError("No se pudo cargar un segmento .ts. El servidor puede estar saturado.");
        } else if (data.details === Hls.ErrorDetails.KEY_LOAD_ERROR) {
          setPlayerError("No se pudo cargar la llave del stream.");
        } else {
          setPlayerError(describirErrorPlayer(data.details));
        }

        setLoading(false);
        destroyHls();
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Safari / iOS: HLS nativo (no aplica CORS del mismo modo)
      video.src = streamUrl;
      video.play().catch(console.error);
      setLoading(false);
    } else {
      setPlayerError("Tu navegador no soporta HLS.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
      clearTimeout(vigiaArranque);
      video.removeEventListener("loadeddata", marcarPintado);
      video.removeEventListener("playing", marcarPintado);
      destroyHls();
    };
  }, [currentChannel, viaProxy, viaTranscoder, directo, reloadEpoch, srcIdx, destroyHls, forzarProxy]);

  // Vigilante anti-congelamiento: si la imagen se queda quieta (stream cortado
  // sin error reportado por hls.js), fuerza la reconexión del mismo canal.
  useEffect(() => {
    if (!currentChannel || currentChannel.type === "iframe") return;
    let lastTime = -1;
    let staleCount = 0;
    const id = setInterval(() => {
      const video = videoRef.current;
      if (!video) return;
      // Si está pausado o bufferizando, no es un congelamiento
      if (video.paused || video.readyState < 3) {
        lastTime = video.currentTime;
        return;
      }
      if (video.currentTime === lastTime) {
        staleCount++;
        if (staleCount >= 3) {
          // ~15 segundos sin avanzar
          staleCount = 0;
          console.log("[TV] Watchdog: stream congelado, reconectando...");
          setPlayerError("El stream se congeló.");
          setReloadEpoch((e) => e + 1);
          return;
        }
      } else {
        staleCount = 0;
      }
      lastTime = video.currentTime;
    }, 5000);
    return () => clearInterval(id);
  }, [currentChannel, reloadEpoch]);

  // Determinar el sandbox para iframes: bloquear popups pero permitir autoplay
  const getIframeSandbox = (channel) => {
    if (channel.ads) {
      // Canales con anuncios: bloquear popups, navegación, etc.
      // Pero permitir scripts y autoplay para que el reproductor funcione
      return "allow-scripts allow-same-origin allow-presentation";
    }
    // Canales sin anuncios: permitir más cosas pero seguir bloqueando popups
    return "allow-scripts allow-same-origin allow-presentation allow-popups";
  };

  // ============================
  // Controles personalizados
  // ============================

  // Al entrar o cambiar de canal, los controles se muestran y el reloj de
  // 3 segundos vuelve a empezar.
  useEffect(() => {
    mostrarControles();
    return () => clearTimeout(ocultarControlesRef.current);
  }, [mostrarControles, currentChannel]);

  // Sincroniza el mute del <video> con el estado del botón
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = isMuted;
  }, [isMuted, currentChannel]);

  // Escucha cambios de pantalla completa / PiP iniciados desde fuera (ESC, etc.)
  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(!!(document.fullscreenElement || document.webkitIsFullscreen));
    const onPipChange = () => setIsPip(Boolean(document.pictureInPictureElement));
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    document.addEventListener("enterpictureinpicture", onPipChange);
    document.addEventListener("leavepictureinpicture", onPipChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      document.removeEventListener("enterpictureinpicture", onPipChange);
      document.removeEventListener("leavepictureinpicture", onPipChange);
    };
  }, []);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
    if (!video.muted) video.play().catch(() => {});
  };

  const togglePip = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch (err) {
      console.log("PiP no disponible:", err);
    }
  };

  const toggleFullscreen = async () => {
    const box = playerBoxRef.current;
    const video = videoRef.current;
    if (!box) return;
    try {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        }
      } else if (box.requestFullscreen) {
        await box.requestFullscreen();
      } else if (box.webkitRequestFullscreen) {
        // Safari / iOS
        await box.webkitRequestFullscreen();
      } else if (video?.webkitSupportsFullscreen && video.webkitEnterFullscreen) {
        // iOS: fullscreen directo en el video
        video.webkitEnterFullscreen();
      }
    } catch (err) {
      console.log("Fullscreen no disponible:", err);
    }
  };

  // Recarga manual del canal: resetea los intentos y reinicia el player
  const reloadChannel = () => {
    setPlayerError("");
    setLoading(true);
    reloadAttemptsRef.current = 0;
    setViaProxy(needsProxy(currentChannel));
    setDirecto(false);
    setViaTranscoder(false);
    setSrcIdx(0);
    setReloadEpoch((e) => e + 1);
  };

  // Al hacer clic en un partido: pide al backend el playbackURL FRESCO de la
  // pagina del canal (la fuente invalida tokens viejos, asi que el m3u8
  // guardado en la BD puede estar muerto). Si la resolucion falla, usa el
  // m3u8 guardado como fallback. Reproduccion DIRECTA en el navegador (el
  // host del stream bloquea IPs de datacenter, el proxy no puede traerlo).
  const playEvent = async (ev) => {
    // Senal comprobada al cargar la agenda y no responde: no se intenta.
    if (ev.disponible === false) {
      setPlayerError(
        "La agenda no da una senal para este partido ahora mismo. Prueba otro."
      );
      return;
    }
    // Partido de la agenda de respaldo: ya trae el canal de la pagina.
    if (ev.channel) {
      setPlayerError("");
      setLoading(ev.channel.type !== "iframe");
      if (viewMode === "dual") {
        if (activeStream === 1) setChannel1(ev.channel);
        else setChannel2(ev.channel);
      } else {
        setViaProxy(needsProxy(ev.channel));
        setDirecto(false);
        setViaTranscoder(false);
        setSrcIdx(0);
        setCurrentChannel(ev.channel);
      }
      return;
    }
    setPlayerError("");
    setLoading(true);
    // iptv-123 entrega enlaces con token temporal: al pulsar se vuelve a
    // pedir la agenda para usar el enlace fresco del mismo partido.
    let origen = ev;
    if (String(ev.id || "").startsWith("123-")) {
      try {
        const frescos = await fetchAgendaIptv123();
        const nuevo =
          frescos.find((p) => p.id === ev.id) ||
          frescos.find((p) => p.name === ev.name);
        if (nuevo && nuevo.disponible !== false) origen = { ...ev, ...nuevo };
      } catch {
        // sin agenda fresca: se usa el enlace ya cargado
      }
    }
    let url = (origen.stream || "").trim();
    if (origen.referer) {
      try {
        const res = await eventResolve(getStoredSession(), origen.referer);
        if (res?.url) url = res.url;
      } catch (err) {
        console.log("[TV] event-resolve fallo, uso el link guardado:", err?.message);
      }
    }
    if (!url) {
      setLoading(false);
      setPlayerError("Este partido no tiene stream disponible.");
      return;
    }
    const ch = {
      id: ev.id,
      name: ev.sport ? `${ev.sport.toUpperCase()} · ${ev.name}` : ev.name,
      status: "ACTIVO",
      ads: false,
      stream: url,
      type: origen.type || "m3u8",
      drm: origen.drm || null,
      referer: origen.referer,
      useProxy: false,
      geoRestriction: "NONE",
    };

    if (viewMode === "dual") {
      if (activeStream === 1) setChannel1(ch);
      else setChannel2(ch);
    } else {
      setViaProxy(needsProxy(ch));
      setDirecto(false);
      setViaTranscoder(false);
      setSrcIdx(0);
      setCurrentChannel(ch);
    }
  };




  return (
    <section className="tv-page">
      <div className="tv-layout">
        {/* Toggle de vista: 1 stream o 2 streams (multiview) */}
        <div className="tv-view-toggle">
          <button
            type="button"
            className={"tv-view-btn " + (viewMode === "single" ? "active" : "")}
            onClick={() => { setViewMode("single"); setActiveStream(1); }}
            title="Ver un solo canal"
          >
            1 stream
          </button>
          <button
            type="button"
            className={"tv-view-btn " + (viewMode === "dual" ? "active" : "")}
            onClick={() => setViewMode("dual")}
            title="Ver dos canales al mismo tiempo"
          >
            2 streams
          </button>
          {viewMode === "dual" && (
            <div className="tv-active-stream">
              Stream activo:{" "}
              <button
                type="button"
                className={"tv-stream-btn " + (activeStream === 1 ? "active" : "")}
                onClick={() => setActiveStream(1)}
              >
                1
              </button>{" "}
              <button
                type="button"
                className={"tv-stream-btn " + (activeStream === 2 ? "active" : "")}
                onClick={() => setActiveStream(2)}
              >
                2
              </button>
            </div>
          )}
        </div>

        {/* Modo single: un reproductor (comportamiento original) */}
        {viewMode === "single" && currentChannel && (
          <div className="tv-player-box">
            <div className={controlesVisibles ? "tv-title" : "tv-title is-hidden"}>
              Reproduciendo: <span>{currentChannel.name}</span>
              {loading && <span className="loading-indicator"> ⏳ Cargando...</span>}
            </div>

            <div className="tv-player">
              {currentChannel.type === "iframe" ? (
                <iframe
                  src={currentChannel.stream}
                  width="100%"
                  height="500"
                  allowFullScreen
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  sandbox={getIframeSandbox(currentChannel)}
                  referrerPolicy="no-referrer"
                  frameBorder="0"
                  title={currentChannel.name}
                />
              ) : (
                <div
                  className={`tv-player-shell ${isFullscreen ? "is-fullscreen" : ""}`}
                  ref={playerBoxRef}
                  onPointerMove={mostrarControles}
                  onPointerDown={mostrarControles}
                  onTouchStart={mostrarControles}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted={isMuted}
                    style={{ width: "100%", height: "100%" }}
                  />
                  {loading && (
                    <div className="tv-loading-overlay" aria-live="polite">
                      <div className="tv-spinner" />
                      <span className="tv-loading-text">Cargando…</span>
                    </div>
                  )}
                  <div className={controlesVisibles ? "tv-controls-bar" : "tv-controls-bar is-hidden"}>
                    <div className="tv-controls-left">
                      <button
                        type="button"
                        className="tv-ctrl-btn"
                        onClick={toggleMute}
                        aria-label={isMuted ? "Activar sonido" : "Silenciar"}
                        title={isMuted ? "Activar sonido" : "Silenciar"}
                      >
                        {isMuted ? (
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73 4.27 3zM12 4 9.91 6.09 12 8.18V4z" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05A4.47 4.47 0 0 0 16.5 12zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                          </svg>
                        )}
                      </button>
                      <span className="tv-live-badge">LIVE</span>
                    </div>
                    <div className="tv-controls-right">
                      <button
                        type="button"
                        className="tv-ctrl-btn"
                        onClick={togglePip}
                        aria-label="Picture in Picture"
                        title="Picture in Picture"
                      >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                          <path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="tv-ctrl-btn"
                        onClick={toggleFullscreen}
                        aria-label="Pantalla completa"
                        title="Pantalla completa"
                      >
                        {isFullscreen ? (
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {playerError && (
              <div className="tv-error-row">
                <p className="tv-error-text">{playerError}</p>
                <button
                  type="button"
                  className="tv-reload-btn"
                  onClick={reloadChannel}
                  title="Recargar el canal"
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                    <path d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 8 8h-2a6 6 0 1 1-6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
                  </svg>
                  Recargar canal
                </button>
              </div>
            )}
          </div>
        )}

        {/* Modo dual: dos reproductores lado a lado (multiview) */}
        {viewMode === "dual" && (
          <div className="tv-multiview">
            <div className="mv-grid">
              <div className="mv-slot">
                <div className="mv-slot-header">
                  <span className="mv-slot-label">Stream 1</span>
                  {channel1 ? (
                    <span className={activeStream === 1 ? "mv-active-dot active" : "mv-active-dot"}>●</span>
                  ) : null}
                </div>
                <StreamSlot channel={channel1} slotId="1" muted={true} forzarProxy={forzarProxy} />
              </div>
              <div className="mv-slot">
                <div className="mv-slot-header">
                  <span className="mv-slot-label">Stream 2</span>
                  {channel2 ? (
                    <span className={activeStream === 2 ? "mv-active-dot active" : "mv-active-dot"}>●</span>
                  ) : null}
                </div>
                <StreamSlot channel={channel2} slotId="2" muted={true} forzarProxy={forzarProxy} />
              </div>
            </div>
            {!channel1 && !channel2 && (
              <div className="mv-empty">
                <p>Selecciona dos canales de la lista para verlos al mismo tiempo.</p>
                <p>El <b>stream activo</b> recibe el canal al hacer clic en la lista.</p>
              </div>
            )}
          </div>
        )}

        {viewMode === "single" && currentChannel && channelSources(currentChannel).length > 1 && (
          <div className="tv-sources">
            <h3>Opciones del canal</h3>
            <p className="tv-sources-hint">
              Si una fuente no carga, toca otra. Se prueba sola si falla.
            </p>
            <div className="tv-sources-list">
              {channelSourcesDetailed(currentChannel).map((src, i) => (
                <button
                  key={`${currentChannel.id || currentChannel.name}-src-${i}`}
                  type="button"
                  className={`tv-source-btn ${srcIdx === i ? "active" : ""}`}
                  onClick={() => {
                    if (i === srcIdx) return;
                    setPlayerError("");
                    setLoading(true);
                    setViaProxy(false);
                    setDirecto(false);
                    setViaTranscoder(false);
                    setSrcIdx(i);
                  }}
                >
                  Opción {i + 1}
                  {src.label && (
                    <span className="tv-source-label"> {src.label}</span>
                  )}
                  {srcIdx === i && <span className="tv-source-live">● En uso</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="channels-box">
          <h2>Canales disponibles</h2>

          {cargandoCalendario ? (
            <div className="events-box events-box-loading">
              <div className="events-box-header">
                <span className="events-live-dot" />
                Partidos de hoy
              </div>
              <div className="events-loading" role="status" aria-live="polite">
                <span className="events-spinner" aria-hidden="true" />
                <span>Cargando calendario…</span>
              </div>
            </div>
          ) : todayEvents.length > 0 ? (
            <div className="events-box">
              <div className="events-box-header">
                <span className="events-live-dot" />
                Partidos de hoy
                <span className="events-count">{todayEvents.length}</span>
              </div>
              <div className="events-list">
                {todayEvents.map((ev, i) => (
                  <button
                    key={ev.id}
                    type="button"
                    className={`event-card ${
                      currentChannel?.id === ev.id ? "selected" : ""
                    }`}
                    style={{ animationDelay: `${Math.min(i, 12) * 45}ms` }}
                    onClick={() => playEvent(ev)}
                  >
                    <span className="event-hora">{horaEvento(ev.kickoff) || "--:--"}</span>
                    <span className="event-icono" aria-hidden="true">
                      {iconoDeporte(ev.sport)}
                    </span>
                    <span className="event-info">
                      <span className="event-name">{ev.name}</span>
                      {ev.liga ? <span className="event-liga">{ev.liga}</span> : null}
                    </span>
                    <span className="event-play">
                      {ev.disponible === false ? "Sin señal" : "Ver ▸"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="events-box events-box-empty">
              <div className="events-box-header">
                <span className="events-live-dot" />
                Partidos de hoy
              </div>
              <div className="events-empty-msg">
                No hay partidos con canal disponible para hoy.
              </div>
            </div>
          )}

          {/*
            Canales directos ya verificados (fubo18, etc.) y siempre
            reproducen algo. La agenda de partidos se quito de la pagina: el
            canal que sugeria podia no emitir ese partido y terminaba siendo
            una lista de opciones que fallaban.
          */}
          <h2>Canales disponibles</h2>
          <div className="channel-list">
            {channels.map((channel) => (
              <button
                key={channel.id}
                className={`channel-card ${
                  currentChannel?.id === channel.id ? "selected" : ""
                }`}
                onClick={() => {
                  setPlayerError("");
                  // Un iframe no pasa por el player HLS: no lleva spinner.
                  setLoading(channel.type !== "iframe");
                  if (viewMode === "dual") {
                    if (activeStream === 1) setChannel1(channel);
                    else setChannel2(channel);
                  } else {
                    setViaProxy(needsProxy(channel));
                    setDirecto(false);
                    setViaTranscoder(false);
                    setSrcIdx(0);
                    setCurrentChannel(channel);
                  }
                }}
              >
                <span className="channel-card-name">
                  <ChannelLogo name={channel.name} />
                  <span>{channel.name}</span>
                </span>

                <div>
                  <b className="active">● {channel.status}</b>
                </div>
              </button>
            ))}
          </div>


        </div>
      </div>
    </section>
  );
}

export default TV;