import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import NbaBoxscore from "../components/NbaBoxscore";
import Alineacion from "../components/Alineacion";
import EstadisticasPartido from "../components/EstadisticasPartido";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://xn--sixtyserver--b61q52a.up.railway.app"
).replace(/\/$/, "");

const DARK = {
  minHeight: "100vh",
  background: "#0b0f14",
  color: "#e6edf3",
  fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  padding: "16px 12px 40px",
  boxSizing: "border-box",
};

function fmtHora(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "--:--";
  }
}

function restar(iso) {
  const t = new Date(iso).getTime() - Date.now();
  return Number.isFinite(t) ? Math.max(0, t) : 0;
}

// Señal de respaldo: mismo Stream 1 que sirve el backend.
const STREAM_FIJO = "https://barinaslive1.boldmss.com/ESPN_2/ESPN_2.isml/ESPN_2.m3u8";
const FALLBACK_STREAM = `${API_URL}/hls-proxy?url=${encodeURIComponent(STREAM_FIJO)}`;

// FINAL COPA LIBERTADORES 2026: Palmeiras vs Estudiantes, sabado 28 de
// noviembre, Estadio Centenario (Montevideo), 17:00 UTC-3.
const LIBERTADORES = {
  titulo: "🏆 FINAL COPA LIBERTADORES",
  subtitulo: "Palmeiras vs Estudiantes · Estadio Centenario, Montevideo",
  opciones: [
    {
      label: "BEIN SPORTS USA",
      // Host con CORS abierto: se pide directo, sin pasar por /hls-proxy.
      url: "https://bigboss.bemtv.cn/STREAM/1716/playlist.m3u8",
    },
    {
      label: "PLUTO TV",
      // Pluto manda CORS solo para pluto.tv: va por el proxy del backend.
      url: `${API_URL}/hls-proxy?url=${encodeURIComponent(
        'https://ipv4.pluto.tv/api/tn/video/playout/v2/stitch/hls/channel/5dcde07af1c85b0009b18651/3321280/playlist.m3u8?sid=115baaf3-a4dd-4d0f-a59c-1e83b610ace1&deviceId=2883e6e6-a46f-463d-8ff2-14089e3e7e8d&appName=web&deviceMake=Chrome'
      )}`,
    },
  ],
};

// DASH: se carga desde el CDN SOLO si el partido trae una opcion .mpd
// (dash.js pesa ~300 KB y el 90% de las señales son HLS). El paquete npm
// dash.js@4 trae el campo "exports" mal formado y rompe el build de Vite.
const DASH_CDN = "https://cdn.dashjs.org/latest/dash.all.min.js";
let dashPromesa = null;

function cargarDashJs() {
  if (window.dashjs?.MediaPlayer) return Promise.resolve(window.dashjs);
  if (dashPromesa) return dashPromesa;
  dashPromesa = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = DASH_CDN;
    script.async = true;
    script.onload = () =>
      window.dashjs?.MediaPlayer ? resolve(window.dashjs) : reject(new Error("dash.js sin MediaPlayer"));
    script.onerror = () => reject(new Error("no se pudo cargar dash.js"));
    document.head.appendChild(script);
  });
  return dashPromesa;
}

export default function ESPNGratis() {
  const [match, setMatch] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [playerState, setPlayerState] = useState("cargando"); // cargando|listo|antes|fuera|error
  const [restanteMs, setRestanteMs] = useState(0);
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const dashRef = useRef(null);
  const reintentosRef = useRef(0);
  const opcionesRef = useRef([]);
  const cambiarOpcionRef = useRef(null);
  const [opcionActiva, setOpcionActiva] = useState(0);
  const [embedUrl, setEmbedUrl] = useState("");
  const muVideoRef = useRef(null);
  const muHlsRef = useRef(null);
  const [muOpcion, setMuOpcion] = useState(0);
  const MU_OPCIONES = [
    { label: "Opción 1", url: `${API_URL}/hls-proxy?url=${encodeURIComponent("https://wapa-updater.onrender.com/WAPA-TV-4-1.m3u8")}` },
    { label: "Opción 2", url: `${API_URL}/hls-proxy?url=${encodeURIComponent("http://190.11.225.124:5000/live/telemundo_hd/playlist.m3u8")}` },
    { label: "Opción 3", url: `${API_URL}/hls-proxy?url=${encodeURIComponent("http://168.228.44.241:9997/play/a07g/index.m3u8")}` },
  ];

  // El CSS global de la app pone body { overflow: hidden } (layout del chat):
  // en esta pagina independiente lo reactivamos para que se pueda scrollear.
  useEffect(() => {
    document.body.style.overflow = "auto";
    document.body.style.height = "auto";
    return () => {
      document.body.style.overflow = "";
      document.body.style.height = "";
    };
  }, []);

  // Stream de Miss Universo: reproductor con Opcion 1/2/3.
  useEffect(() => {
    const video = muVideoRef.current;
    if (!video) return;
    const url = MU_OPCIONES[muOpcion]?.url;
    if (!url) return;
    if (muHlsRef.current) {
      muHlsRef.current.destroy();
      muHlsRef.current = null;
    }
    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
      muHlsRef.current = hls;
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!data?.fatal) return;
        // Si falla, probar la siguiente opcion
        setMuOpcion((prev) => (prev + 1) % MU_OPCIONES.length);
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      video.play().catch(() => {});
    }
    return () => {
      if (muHlsRef.current) {
        muHlsRef.current.destroy();
        muHlsRef.current = null;
      }
    };
  }, [muOpcion]);

  // Esta pagina ahora solo muestra el stream de Miss Universo.
  useEffect(() => { setCargando(false); }, []);

  // Reproductor: pide al backend hasta 3 senales validadas (Opcion 1/2/3).
  // Auto-reintento: si la senal muere, prueba la siguiente opcion sola.
  useEffect(() => {
    let alive = true;
    async function cargarOpciones() {
      try {
        const r = await fetch(`${API_URL}/tv-live/stream`);
        if (!alive) return null;
        if (r.status === 403) {
          setPlayerState((match?.apertura && new Date(match.apertura) > new Date()) ? "antes" : "fuera");
          return null;
        }
        if (!r.ok) return null;
        const d = await r.json();
        return d?.opciones || (d?.url ? [{ label: "Opción 1", url: d.url }] : null);
      } catch {
        return null;
      }
    }
    // --- Utilidades del reproductor -------------------------------------
    function soltarDash() {
      if (dashRef.current) {
        try {
          dashRef.current.reset();
        } catch {
          /* el player ya estaba muerto */
        }
        dashRef.current = null;
      }
    }

    /** Pasa a la siguiente opcion cuando una señal muere. */
    function siguienteOpcion(urlActual) {
      const idx = opcionesRef.current.findIndex((o) => o.url === urlActual);
      const siguiente = opcionesRef.current[(idx + 1) % Math.max(1, opcionesRef.current.length)];
      if (reintentosRef.current < 6 && siguiente) {
        reintentosRef.current += 1;
        setTimeout(() => { if (alive) iniciar(siguiente.url); }, 2500);
      } else {
        setPlayerState("error");
      }
    }

    /** DASH (.mpd): hls.js no lo reproduce. Con llave ClearKey el navegador
     *  descifra solo (CDM org.w3.clearkey), sin servidor de licencias. */
    async function iniciarDash(opcion, video) {
      let dashjs;
      try {
        dashjs = await cargarDashJs();
      } catch {
        if (alive) setPlayerState("error");
        return;
      }
      if (!alive || !video) return;
      soltarDash();
      const player = dashjs.MediaPlayer().create();
      dashRef.current = player;
      const drm = opcion.drm;
      if (drm?.type === "clearkey" && drm.kid && drm.key) {
        player.setProtectionData({
          "org.w3.clearkey": {
            clearkeys: { [String(drm.kid).toLowerCase()]: String(drm.key).toLowerCase() },
          },
        });
      }
      player.on("error", () => {
        if (dashRef.current !== player) return;
        setPlayerState("cargando");
        siguienteOpcion(opcion.url);
      });
      player.initialize(video, opcion.url, true);
      reintentosRef.current = 0;
      setPlayerState("listo");
    }

    async function iniciar(urlPropia) {
      setPlayerState("cargando");
      const video = videoRef.current;
      if (!video) return;
      try {
        let url = urlPropia;
        if (!url) {
          if (opcionesRef.current.length) {
            url = opcionesRef.current[0].url;
          } else {
            const ops = await cargarOpciones();
            if (!alive) return;
            if (ops) opcionesRef.current = ops;
            url = opcionesRef.current[0]?.url || FALLBACK_STREAM;
          }
        }
        if (!alive) return;

        // Señal tipo embed (pagina HTML con su propio player): va en iframe.
        const opcion = opcionesRef.current.find((o) => o.url === url);
        if (opcion?.embed) {
          if (hlsRef.current) {
            hlsRef.current.destroy();
            hlsRef.current = null;
          }
          soltarDash();
          if (video) {
            try {
              video.pause();
              video.removeAttribute("src");
              video.load();
            } catch {
              /* el video puede no haber cargado nada */
            }
          }
          setEmbedUrl(url);
          setPlayerState("listo");
          return;
        }
        setEmbedUrl("");

        if (!alive || !video) return;

        // DASH (.mpd): hls.js no lo abre -> dash.js (+ ClearKey si trae llave).
        if (opcion?.dash) {
          await iniciarDash(opcion, video);
          return;
        }

        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
        soltarDash();
        if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
          hlsRef.current = hls;
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            reintentosRef.current = 0; // senal viva: reiniciar el contador
            video.play().catch(() => { /* autoplay bloqueado: el usuario da play */ });
          });
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (!data?.fatal) return;
            // Senal congelada/muerta: cambiar SOLO a la siguiente opcion
            // (el backend entrega opciones validadas en vivo).
            siguienteOpcion(url);
          });
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = url;
          video.play().catch(() => {});
        } else {
          setPlayerState("error");
          return;
        }
        setPlayerState("listo");
      } catch {
        if (alive) setPlayerState("error");
      }
    }
    function cambiarOpcion(idx) {
      const op = opcionesRef.current[idx];
      if (!op) return;
      reintentosRef.current = 0;
      setOpcionActiva(idx);
      iniciar(op.url);
    }
    cambiarOpcionRef.current = cambiarOpcion;
    window.__cambiarSenal = cambiarOpcion;

    if (!match) return; // esperando datos del backend
    if (!match.teams) {
      // Partido no encontrado en ESPN: reproducir igual con el stream fijo
      iniciar(FALLBACK_STREAM);
      return;
    }
    if (match.disponible) iniciar();
    else setPlayerState(match?.apertura ? "antes" : "fuera");
    return () => {
      alive = false;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (dashRef.current) {
        try {
          dashRef.current.reset();
        } catch {
          /* ya estaba destruido */
        }
        dashRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.disponible, !!match?.teams]);

  const home = match?.teams?.[0] || {};
  const away = match?.teams?.[1] || {};
  const enVivo = match?.estado === "in";
  // Cuartos y boxscore SOLO con el partido ya iniciado (antes no existen).
  const iniciado = match?.estado === "in" || match?.estado === "post";
  const minutosRestantes = Math.ceil(restanteMs / 60000);
  // Futbol: alineaciones y estadisticas/tracker de FotMob. La pagina es
  // publica, asi que se piden a /tv-live/* (sin sesion).
  const esFutbol = (match?.sport || "soccer") === "soccer";
  // Respaldo: la tabla plana de ESPN que ya trae /tv-live/match, para cuando
  // FotMob no publica el partido.
  const respaldoStats = home.statistics?.length
    ? {
        Estadisticas: (home.statistics || []).map((st, i) => ({
          name: (st.name || "")
            .replace(/([A-Z])/g, " $1")
            .replace(/^./, (c) => c.toUpperCase())
            .trim(),
          home: st.label ?? "-",
          away: away.statistics?.[i]?.label ?? "-",
        })),
      }
    : null;

  return (
    <div style={DARK}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {/* STREAM DE LA FINAL DE LA LIBERTADORES */}
        <StreamSimple
          titulo={LIBERTADORES.titulo}
          subtitulo={LIBERTADORES.subtitulo}
          opciones={LIBERTADORES.opciones}
        />

        {/* STREAM DE MISS UNIVERSO (WAPA TV) */}
        <div style={{ marginBottom: 18, textAlign: "center" }}>
          <img src="/miss-universe-logo.svg" alt="Miss Universe" style={{ height: 32, marginBottom: 6, maxWidth: "80%" }} />
          <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #22303c", background: "#000" }}>
            <video
              ref={muVideoRef}
              controls
              playsInline
              style={{ width: "100%", aspectRatio: "16/9", display: "block", background: "#000" }}
            />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
            {MU_OPCIONES.map((o, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setMuOpcion(i)}
                style={{
                  padding: "9px 16px", borderRadius: 9, fontWeight: 800, fontSize: 13, cursor: "pointer",
                  border: i === muOpcion ? "1px solid #4ade80" : "1px solid #3a4450",
                  background: i === muOpcion ? "rgba(74,222,128,0.15)" : "transparent",
                  color: i === muOpcion ? "#4ade80" : "#8b95a1",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {/* PREDICCION POLYMARKET: Miss Universo 2026 */}
        <div style={{ marginBottom: 18, textAlign: "center" }}>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": "¿Ganará Nicaragua Miss Universo 2026?",
            "description": "Prediction market: Sí 20% · No 80% on Polymarket.",
            "url": "https://polymarket.com/event/miss-universe-2026-winner",
            "publisher": { "@type": "Organization", "name": "Polymarket", "url": "https://polymarket.com" }
          }) }} />
          <figure className="polymarket-embed" aria-label="Polymarket prediction market: ¿Ganará Nicaragua Miss Universo 2026?" style={{ position: "relative", display: "inline-block", margin: 0 }}>
            <iframe
              title="¿Ganará Nicaragua Miss Universo 2026? — Polymarket Prediction Market"
              src="https://embed.polymarket.com/market?market=will-nicaragua-win-miss-universe-2026&theme=dark&liveactivity=true&border=true&height=300"
              width="400"
              height="300"
              frameBorder="0"
              allowTransparency="true"
              style={{ maxWidth: "100%" }}
            />
            <a href="https://polymarket.com/event/miss-universe-2026-winner" aria-label="View on Polymarket" target="_blank" rel="noopener" style={{ position: "absolute", top: 16, right: 20, width: 120, height: 24, zIndex: 10 }} />
            <figcaption style={{ position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0,0,0,0)", whiteSpace: "nowrap", border: 0 }}>
              <strong>¿Ganará Nicaragua Miss Universo 2026?</strong><br />
              Sí 20% · No 80%<br />
              <a href="https://polymarket.com/event/miss-universe-2026-winner">View full market &amp; trade on Polymarket</a>
            </figcaption>
          </figure>
        </div>

        <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <img src="/logo.png" alt="" width={34} height={34} style={{ borderRadius: 8 }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>📺 Partido en vivo</div>
            <div style={{ fontSize: 12, color: "#8b95a1" }}>
              Transmisión en vivo del partido destacado
            </div>
          </div>
        </header>

        {cargando ? (
          <p style={{ color: "#8b95a1" }}>Cargando el partido...</p>
        ) : (
          <>


            {/* CTA SUSCRIPCION: aqui se ve gratis; el resto del dia es Premium */}
            <div style={{
              background: "linear-gradient(180deg,#121a23,#0c1219)",
              border: "1px solid #1d2530", borderRadius: 12,
              padding: "12px 14px", marginBottom: 14,
            }}>
              <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>
                ¿Quieres ver TODOS los partidos?
              </div>
              <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#8b95a1", lineHeight: 1.5 }}>
                Planes desde <strong style={{ color: "#e6edf3" }}>$10</strong> (15 días) ·
                <strong style={{ color: "#e6edf3" }}> $15</strong> (30 días) ·
                <strong style={{ color: "#e6edf3" }}> $25</strong> (60 días).
                Pago con tarjeta o criptomonedas.
              </p>
              <a href="/?page=credits" style={{
                display: "inline-block", padding: "10px 18px", borderRadius: 10,
                background: "rgba(74,222,128,0.14)", border: "1px solid #4ade80",
                color: "#4ade80", fontWeight: 800, fontSize: 13, textDecoration: "none",
              }}>
                SUSCRÍBETE — Todo el fútbol en vivo
              </a>
            </div>


          </>
        )}

        {/* PIE LEGAL: enlaces obligatorios, siempre accesibles sin login */}
        <div style={{
          marginTop: 22, paddingTop: 14, borderTop: "1px solid #22303c",
          display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center",
          fontSize: 12,
        }}>
          <a href="/terminos" style={{ color: "#4ade80", fontWeight: 700 }}>Términos y Condiciones</a>
          <a href="/privacidad" style={{ color: "#4ade80", fontWeight: 700 }}>Política de Privacidad</a>
          <a href="mailto:3sixtybets@gmail.com" style={{ color: "#4ade80", fontWeight: 700 }}>Soporte</a>
          <span style={{ color: "#5c6670" }}>Solo mayores de 18 años</span>
        </div>
      </div>
    </div>
  );
}

/** Reproductor HLS sencillo con selector de señales y salto automatico a la
 *  siguiente opcion si la actual muere (mismo criterio que el reproductor
 *  principal de la pagina). */
function StreamSimple({ titulo, subtitulo, opciones = [] }) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const [idx, setIdx] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const op = opciones[idx];
    if (!video || !op) return undefined;
    setError(false);
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    const siguiente = () => {
      if (opciones.length > 1) setIdx((prev) => (prev + 1) % opciones.length);
      else setError(true);
    };
    if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hlsRef.current = hls;
      hls.loadSource(op.url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => { /* autoplay bloqueado: el usuario da play */ });
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) siguiente();
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = op.url;
      video.play().catch(() => {});
    } else {
      setError(true);
    }
    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, opciones]);

  return (
    <div style={{ marginBottom: 18, textAlign: "center" }}>
      <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 2 }}>{titulo}</div>
      <div style={{ fontSize: 12, color: "#8b95a1", marginBottom: 8 }}>{subtitulo}</div>
      <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #22303c", background: "#000" }}>
        <video
          ref={videoRef}
          controls
          playsInline
          style={{ width: "100%", aspectRatio: "16/9", display: "block", background: "#000" }}
        />
        {error && (
          <div style={{
            position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 8, padding: 16,
            background: "rgba(0,0,0,0.75)",
          }}>
            <p style={{ margin: 0 }}>No se pudo conectar con la señal.</p>
            <button
              type="button"
              onClick={() => { setError(false); setIdx((prev) => (prev + 1) % Math.max(1, opciones.length)); }}
              style={{ padding: "10px 18px", border: "1px solid #4ade80", borderRadius: 10, background: "rgba(74,222,128,0.12)", color: "#4ade80", fontWeight: 800, cursor: "pointer" }}
            >
              Reintentar
            </button>
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
        {opciones.map((o, i) => (
          <button
            key={o.label || i}
            type="button"
            onClick={() => setIdx(i)}
            style={{
              padding: "9px 16px", borderRadius: 9, fontWeight: 800, fontSize: 13, cursor: "pointer",
              border: i === idx ? "1px solid #4ade80" : "1px solid #3a4450",
              background: i === idx ? "rgba(74,222,128,0.15)" : "transparent",
              color: i === idx ? "#4ade80" : "#8b95a1",
            }}
          >
            {o.label || `Opción ${i + 1}`}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Marcador por cuartos (Q1..Q4 y prorrogas) debajo del marcador principal. */
function Cuartos({ equipos = [] }) {
  const filas = equipos.filter((t) => (t.linescores || []).length);
  if (!filas.length) return null;
  const cuartos = Math.max(...filas.map((t) => (t.linescores || []).length));

  const cabecera = { color: "#8b95a1", fontWeight: 800, fontSize: 11, padding: "2px 6px" };
  const celda = { textAlign: "center", padding: "4px 6px", fontVariantNumeric: "tabular-nums" };

  return (
    <div style={{
      background: "#111820", border: "1px solid #22303c", borderRadius: 12,
      padding: "10px 12px", marginBottom: 14,
    }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ ...cabecera, textAlign: "left" }} />
            {Array.from({ length: cuartos }, (_, i) => (
              <th key={i} style={cabecera}>{i < 4 ? `Q${i + 1}` : `P${i - 3}`}</th>
            ))}
            <th style={{ ...cabecera, color: "#4ade80" }}>T</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((t, idx) => (
            <tr key={t.id || t.name || idx}>
              <td style={{ padding: "4px 0" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {t.logo ? <img src={t.logo} alt="" width={16} height={16} /> : null}
                  <span style={{ fontWeight: 700 }}>{t.short_name || t.abbr || t.name}</span>
                </span>
              </td>
              {Array.from({ length: cuartos }, (_, i) => {
                const q = (t.linescores || [])[i];
                // El backend normaliza, pero por si llega un string crudo.
                const texto = q?.displayValue ?? q?.value ?? (typeof q === "string" ? q : "-");
                return (
                  <td key={i} style={{ ...celda, color: "#cfd6e2" }}>
                    {texto}
                  </td>
                );
              })}
              <td style={{ ...celda, fontWeight: 800, color: "#4ade80" }}>{t.score ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


function PlayerBox({ playerState, match, videoRef, opciones = [], opcionActiva = 0, onCambiar, embedUrl = "" }) {
  return (
    <div style={{ marginBottom: 14 }}>
    <div style={{ position: "relative", borderRadius: 14, overflow: "hidden", border: "1px solid #22303c", background: "#000" }}>
      <video
        ref={videoRef}
        controls
        playsInline
        style={{ width: "100%", aspectRatio: "16/9", display: embedUrl ? "none" : "block", background: "#000" }}
      />
      {embedUrl ? (
        <iframe
          title="Stream del partido"
          src={embedUrl}
          style={{ width: "100%", aspectRatio: "16/9", display: "block", border: 0, background: "#000" }}
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="origin"
        />
      ) : null}
      {playerState !== "listo" && (
        <div style={{
          position: "absolute", inset: 0, display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", gap: 8, textAlign: "center",
          background: "rgba(0,0,0,0.75)", padding: 16,
        }}>
          {playerState === "cargando" && <p>Conectando con la senal...</p>}
          {playerState === "antes" && (
            <>
              <div style={{ fontSize: 40 }}>⏳</div>
              <p style={{ margin: 0 }}>
                El acceso gratis abre 15 min antes del partido
                {match.kickoff ? ` (${fmtHora(match.kickoff)})` : ""}.
              </p>
              {match.apertura && (
                <p style={{ margin: 0, color: "#facc15", fontWeight: 800 }}>
                  Faltan {Math.max(0, Math.ceil(restar(match.apertura) / 60000))} min
                </p>
              )}
            </>
          )}
          {playerState === "fuera" && (
            <>
              <div style={{ fontSize: 40 }}>🔒</div>
              <p style={{ margin: 0 }}>Las 2 horas de acceso gratis terminaron.</p>
            </>
          )}
          {playerState === "error" && (
            <>
              <div style={{ fontSize: 40 }}>⚠️</div>
              <p style={{ margin: 0 }}>No se pudo conectar con el stream.</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{ padding: "10px 18px", border: "1px solid #4ade80", borderRadius: 10, background: "rgba(74,222,128,0.12)", color: "#4ade80", fontWeight: 800, cursor: "pointer" }}
              >
                Reintentar
              </button>
            </>
          )}
        </div>
      )}
      </div>

      {/* SELECTOR DE SENAL: Opcion 1 / 2 */}
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
        {!embedUrl && (
        <button
          type="button"
          onClick={async () => {
            const video = document.querySelector('video');
            if (!video) return;
            try {
              if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
              } else if (document.pictureInPictureEnabled) {
                await video.requestPictureInPicture();
              }
            } catch(e) {}
          }}
          style={{
            padding: "9px 16px",
            borderRadius: 9,
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
            border: "1px solid #3a4450",
            background: "transparent",
            color: "#c9d1d9",
          }}
        >
          ⛶ Picture-in-Picture
        </button>
        )}
        {opciones.length > 1 && opciones.map((o, i) => (
          <button
            key={o.url || i}
            type="button"
            onClick={() => onCambiar?.(i)}
            style={{
              padding: "9px 16px",
              borderRadius: 9,
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
              border: i === opcionActiva ? "1px solid #4ade80" : "1px solid #3a4450",
              background: i === opcionActiva ? "rgba(74,222,128,0.15)" : "transparent",
              color: i === opcionActiva ? "#4ade80" : "#8b95a1",
            }}
          >
            {o.label || `Opción ${i + 1}`}
          </button>
        ))}
      </div>
    </div>
  );
}
