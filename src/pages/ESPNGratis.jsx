import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import AdSense from "../components/AdSense";
import Confianza from "../components/Confianza";
import { cargarShaka, describirErrorShaka } from "../utils/shakaPlayer";
import { toProxyUrl } from "../utils/stream";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://api.threesixtybets.xyz"
).replace(/\/$/, "");

// Senal de la pagina: ESPN Deportes por iptvcat. Es http, asi que pasa por
// /hls-proxy. Es la unica senal de la pagina.
const STREAM_ESPN = "http://168.228.194.242:48002/play/a0of/index.m3u8?checkedby:iptvcat.net";
const STREAM_EMBED = `${API_URL}/hls-proxy?url=${encodeURIComponent(STREAM_ESPN)}`;

// El backend ya entrega las señales pasadas por /hls-proxy; solo se envuelve
// lo que venga crudo (respaldo). Envolver dos veces encadena proxies y la
// señal no arranca.
function urlHls(url) {
  return /\/hls-proxy\?/i.test(String(url || "")) ? url : toProxyUrl(url);
}

// Logo de la liga en la tabla (CDN de ESPN, igual que el resto de la app).
const LOGO_NBA = "https://a.espncdn.com/i/teamlogos/leagues/500/nba.png";

// TEMA OSCURO de /especiales (estilo tabla de streams): fondo casi negro,
// filas con linea fina y botones turquesa. Todo va aqui, con prefijo "esp-".
const ESP_CSS = `
.esp-root {
  min-height: 100vh; background: #0b0c10; color: #e6e6e6;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  box-sizing: border-box;
}
.esp-wrap { max-width: 980px; margin: 0 auto; padding: 16px 12px 0; }
.esp-head { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
.esp-logo { width: 38px; height: 38px; border-radius: 10px; border: 1px solid #1f8e99; }
.esp-marca { font-weight: 900; font-size: 16px; color: #ffffff; letter-spacing: 0.4px; }
.esp-sub { font-size: 12px; color: #8b9099; }
.esp-entrar {
  margin-left: auto; padding: 8px 14px; border-radius: 999px;
  border: 1px solid #1fb9c6; background: rgba(31, 185, 198, 0.12);
  color: #5fe0ea; font-weight: 800; font-size: 12.5px; text-decoration: none;
  white-space: nowrap;
}

.esp-anio {
  position: relative; overflow: hidden; border-radius: 14px;
  border: 1px solid #1f2a35; padding: 14px 16px; margin-bottom: 14px;
  text-align: center;
  background:
    radial-gradient(circle at 15% 0%, rgba(31, 185, 198, 0.25), transparent 55%),
    radial-gradient(circle at 85% 100%, rgba(255, 196, 80, 0.14), transparent 50%),
    #10141b;
}
.esp-anio-tit {
  font-size: 11.5px; letter-spacing: 2px; text-transform: uppercase;
  color: #8fdce4; font-weight: 800; margin-bottom: 9px;
}
.esp-anio-reloj { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
.esp-anio-caja {
  min-width: 76px; padding: 8px 6px; border-radius: 10px;
  background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08);
}
.esp-anio-num {
  font-size: 26px; font-weight: 900; color: #ffffff; line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.esp-anio-lbl {
  font-size: 10px; letter-spacing: 1.4px; color: #9aa3ad;
  text-transform: uppercase; margin-top: 3px;
}

.esp-tabla-env {
  border-radius: 14px; overflow: hidden;
  border: 2px solid #d9a441;
  background:
    linear-gradient(180deg, rgba(16, 34, 28, 0.9), rgba(24, 14, 14, 0.92));
  margin-bottom: 16px;
  box-shadow: 0 0 24px rgba(217, 164, 65, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.04);
}
table.esp-tabla { width: 100%; border-collapse: collapse; table-layout: fixed; }
.esp-tabla th {
  font-size: 11px; letter-spacing: 1.6px; color: #ffd36b; font-weight: 800;
  text-align: left; padding: 12px 14px;
  background: linear-gradient(90deg, #7a1c1c, #14532d);
  border-bottom: 2px solid #d9a441;
}
.esp-tabla td {
  padding: 12px 14px; border-bottom: 1px solid rgba(217, 164, 65, 0.22);
  vertical-align: middle; font-size: 14px;
}
.esp-tabla tbody tr:nth-child(odd) td { background: rgba(122, 28, 28, 0.14); }
.esp-tabla tbody tr:nth-child(even) td { background: rgba(20, 83, 45, 0.16); }
.esp-tabla tbody tr:hover td { background: rgba(217, 164, 65, 0.14); }
.esp-tabla tr:last-child td { border-bottom: 0; }
.esp-liga {
  display: flex; align-items: center; gap: 10px; color: #b9bec7;
  font-weight: 600; font-size: 12.5px; letter-spacing: 0.4px;
}
.esp-liga img { width: 30px; height: 30px; object-fit: contain; }
.esp-matchup { font-weight: 800; color: #ffffff; font-size: 14.5px; }
.esp-pill {
  display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px;
  border-radius: 8px; font-size: 12.5px; font-weight: 700; white-space: nowrap;
}
.esp-pill.vivo, .esp-pill.espera {
  background: rgba(160, 22, 22, 0.35); border: 1px solid #e04545; color: #ffb3b3;
}
.esp-pill.vivo i, .esp-pill.espera i {
  width: 8px; height: 8px; border-radius: 50%; background: #ff4d4d;
  box-shadow: 0 0 8px #ff4d4d; display: inline-block;
  animation: espPulso 1.2s ease-in-out infinite;
}
.esp-pill.cuenta {
  background: rgba(217, 164, 65, 0.12); border: 1px solid rgba(217, 164, 65, 0.55);
  color: #ffd36b;
}
@keyframes espPulso { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.esp-watch {
  display: inline-block; padding: 9px 16px; border-radius: 8px;
  background: linear-gradient(180deg, #ffd36b, #d9a441); color: #3a1c0a;
  font-weight: 900; font-size: 13px;
  border: 1px solid #ffecb3; cursor: pointer; white-space: nowrap; text-decoration: none;
  box-shadow: 0 2px 12px rgba(217, 164, 65, 0.45);
}
.esp-watch:hover { background: linear-gradient(180deg, #ffe38f, #e8b54e); }
.esp-pie {
  margin-top: 22px; padding-top: 14px; display: flex; gap: 14px;
  flex-wrap: wrap; justify-content: center; font-size: 12px;
}
.esp-pie a { color: #5fe0ea; font-weight: 700; }
.esp-pie span { color: #8b9099; }
.nav-cta {
  border-radius: 14px; padding: 14px 16px; margin: 14px 0;
  background: linear-gradient(160deg, rgba(22, 182, 195, 0.16), rgba(16, 20, 27, 0.8));
  border: 1px solid #1f8e99; color: #e6e6e6;
}
.nav-cta-titulo { font-weight: 900; font-size: 14.5px; color: #ffffff; margin-bottom: 4px; }
.nav-cta-texto { margin: 0 0 10px; font-size: 12.5px; color: #b9bec7; line-height: 1.5; }
.nav-cta-texto strong { color: #5fe0ea; }
.nav-cta-btn {
  display: inline-block; padding: 10px 18px; border-radius: 10px;
  background: #16b6c3; color: #04222a; font-weight: 900; font-size: 13px;
  text-decoration: none;
}
@media (max-width: 640px) {
  .esp-tabla th { padding: 10px 8px; font-size: 10px; letter-spacing: 0.6px; }
  .esp-tabla td { padding: 10px 8px; }
  .esp-liga img { width: 24px; height: 24px; }
  .esp-liga { font-size: 11px; gap: 6px; }
  .esp-matchup { font-size: 12.5px; }
  .esp-pill { font-size: 11px; padding: 5px 8px; }
  .esp-watch { font-size: 12px; padding: 8px 10px; }
  .esp-anio-num { font-size: 22px; }
  .esp-anio-caja { min-width: 62px; }
}
`;

const FONT = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif";

// Cartelera de Año Nuevo (9 partidos NBA). Las horas van en UTC y el estado
// se calcula con la hora del visitante.
const GOOZ = "https://gooz.aapmains.net/new-stream-embed/";

export const PARTIDOS_ESPECIALES = [
  { id: "hornets-spurs", espnId: "401910226", liga: "NBA", local: "Hornets", visitante: "Spurs", inicio: "2026-12-31T18:00:00Z", stream: `${GOOZ}63765` },
  { id: "hawks-bucks", espnId: "401910227", liga: "NBA", local: "Hawks", visitante: "Bucks", inicio: "2026-12-31T20:00:00Z", stream: `${GOOZ}63777` },
  { id: "cavaliers-clippers", espnId: "401910228", liga: "NBA", local: "Cavaliers", visitante: "Clippers", inicio: "2026-12-31T20:00:00Z", stream: `${GOOZ}63776` },
  { id: "pacers-magic", espnId: "401910229", liga: "NBA", local: "Pacers", visitante: "Magic", inicio: "2026-12-31T20:00:00Z", stream: `${GOOZ}63774` },
  { id: "timberwolves-nuggets", espnId: "401910230", liga: "NBA", local: "Timberwolves", visitante: "Nuggets", inicio: "2026-12-31T21:00:00Z", stream: `${GOOZ}63787` },
  { id: "kings-nets", espnId: "401910231", liga: "NBA", local: "Kings", visitante: "Nets", inicio: "2026-12-31T23:00:00Z", stream: `${GOOZ}63782` },
  { id: "pelicans-lakers", espnId: "401910232", liga: "NBA", local: "Pelicans", visitante: "Lakers", inicio: "2027-01-01T01:00:00Z", stream: null },
  { id: "thunder-heat", espnId: "401910233", liga: "NBA", local: "Thunder", visitante: "Heat", inicio: "2027-01-01T01:00:00Z", stream: `${GOOZ}63781` },
  { id: "suns-knicks", espnId: "401910234", liga: "NBA", local: "Suns", visitante: "Knicks", inicio: "2027-01-01T02:00:00Z", stream: null },
];

function textoEspera(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `en ${min} minuto${min === 1 ? "" : "s"}`;
  const h = Math.round(min / 60);
  return `en ${h} hora${h === 1 ? "" : "s"}`;
}

// estadoEspn: "pre" | "in" | "post" (de ESPN) o undefined si aun no llega.
function estadoPartido(inicio, ahora, estadoEspn) {
  const t = new Date(inicio).getTime();
  if (estadoEspn === "post") return { texto: "Finalizado", tipo: "cuenta" };
  if (estadoEspn === "in") return { texto: "En vivo", tipo: "vivo" };
  if (!Number.isFinite(t)) return { texto: "", tipo: "cuenta" };
  const falta = t - ahora;
  if (falta > 45 * 60000) return { texto: textoEspera(falta), tipo: "cuenta" };
  if (falta > 0 || estadoEspn === "pre") return { texto: "Por empezar", tipo: "espera" };
  if (ahora - t < 3 * 60 * 60 * 1000) return { texto: "En vivo", tipo: "vivo" };
  return { texto: "Finalizado", tipo: "cuenta" };
}

// Estado real de cada partido segun ESPN (marcador publico), cada 30 s.
function useEstadosEspn() {
  const [estados, setEstados] = useState({});
  useEffect(() => {
    let vivo = true;
    async function cargar() {
      try {
        const dias = ["20261231", "20270101"];
        const res = await Promise.all(
          dias.map((d) =>
            fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${d}`)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );
        const mapa = {};
        for (const d of res) {
          for (const ev of d?.events || []) {
            const st = ev?.status?.type?.state;
            if (ev?.id && st) mapa[ev.id] = st;
          }
        }
        if (vivo && Object.keys(mapa).length) setEstados(mapa);
      } catch {
        // Sin ESPN: la tabla sigue con el calculo por hora.
      }
    }
    cargar();
    const id = setInterval(cargar, 30000);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, []);
  return estados;
}

// Reloj del año nuevo: se refresca cada segundo.
function useRelojAnioNuevo() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const datos = useMemo(() => {
    const d = new Date(ahora);
    const esDiaUno = d.getMonth() === 0 && d.getDate() === 1;
    let objetivo = new Date(d.getFullYear(), 0, 1, 0, 0, 0).getTime();
    if (objetivo <= ahora) objetivo = new Date(d.getFullYear() + 1, 0, 1, 0, 0, 0).getTime();
    const restante = Math.max(0, objetivo - ahora);
    const seg = Math.floor(restante / 1000);
    return {
      esDiaUno,
      anio: esDiaUno ? d.getFullYear() : new Date(objetivo).getFullYear(),
      dias: Math.floor(seg / 86400),
      horas: Math.floor((seg % 86400) / 3600),
      minutos: Math.floor((seg % 3600) / 60),
      segundos: seg % 60,
    };
  }, [ahora]);
  return { ahora, ...datos };
}

export default function ESPNGratis() {
  const reloj = useRelojAnioNuevo();
  const estadosEspn = useEstadosEspn();

  useEffect(() => {
    document.body.style.overflow = "auto";
    document.body.style.height = "auto";
    document.body.style.overflowX = "hidden";
    const previo = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = "dark";
    const tituloPrevio = document.title;
    document.title = "Especiales | Partidos en vivo";
    return () => {
      document.body.style.overflow = "";
      document.body.style.height = "";
      document.body.style.overflowX = "";
      document.title = tituloPrevio;
      if (previo) document.documentElement.dataset.theme = previo;
      else delete document.documentElement.dataset.theme;
    };
  }, []);

  const dos = (n) => String(n).padStart(2, "0");
  const cajas = [
    ["Días", reloj.dias],
    ["Horas", dos(reloj.horas)],
    ["Minutos", dos(reloj.minutos)],
    ["Segundos", dos(reloj.segundos)],
  ];

  return (
    <div className="esp-root">
      <style>{ESP_CSS}</style>
      <div className="esp-wrap">
        <header className="esp-head">
          <img src="/logo.png" alt="" width={38} height={38} className="esp-logo" />
          <div>
            <div className="esp-marca">3SIXTYBETS</div>
            <div className="esp-sub">Especiales · Partidos en vivo</div>
          </div>
          <a href="/?entrar=1" className="esp-entrar">Entrar</a>
        </header>

        <div className="esp-anio">
          <div className="esp-anio-tit">
            {reloj.esDiaUno ? `¡Feliz Año Nuevo!` : `Cuenta regresiva · Año Nuevo ${reloj.anio}`}
          </div>
          {reloj.esDiaUno ? (
            <div className="esp-anio-num">🎉 {reloj.anio}</div>
          ) : (
            <div className="esp-anio-reloj">
              {cajas.map(([etiqueta, valor]) => (
                <div className="esp-anio-caja" key={etiqueta}>
                  <div className="esp-anio-num">{valor}</div>
                  <div className="esp-anio-lbl">{etiqueta}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <AdSense ubicacion="top" />

        <div className="esp-tabla-env">
          <table className="esp-tabla">
            <colgroup>
              <col style={{ width: "22%" }} />
              <col style={{ width: "39%" }} />
              <col style={{ width: "23%" }} />
              <col style={{ width: "16%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>LIGA</th>
                <th>PARTIDO</th>
                <th>ESTADO</th>
                <th style={{ textAlign: "right" }}>VER</th>
              </tr>
            </thead>
            <tbody>
              {PARTIDOS_ESPECIALES.map((p) => {
                const est = estadoPartido(p.inicio, reloj.ahora, estadosEspn[p.espnId]);
                return (
                  <tr key={p.id}>
                    <td>
                      <span className="esp-liga">
                        <img src={LOGO_NBA} alt="NBA" width={30} height={30} />
                        {p.liga}
                      </span>
                    </td>
                    <td className="esp-matchup">
                      {p.local} vs {p.visitante}
                    </td>
                    <td>
                      <span className={`esp-pill ${est.tipo}`}>
                        {est.tipo === "vivo" || est.tipo === "espera" ? <i /> : null}
                        {est.texto}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <a className="esp-watch" href={`/especiales/partido/${p.id}`}>
                        Ver ›
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="nav-cta">
          <div className="nav-cta-titulo">¿Quieres ver TODOS los partidos?</div>
          <p className="nav-cta-texto">
            Todos los partidos, chat con IA y estadísticas en vivo.
            Planes desde <strong>$10</strong> (15 días ≈ $0.67/día) ·
            <strong> $15</strong> (30 días) ·
            <strong> $25</strong> (60 días).
            Pago seguro con tarjeta o criptomonedas.
          </p>
          <a href="/?page=credits" className="nav-cta-btn">Ver planes y suscribirme</a>
          <div style={{ marginTop: 10 }}>
            <Confianza dark compacto />
          </div>
        </div>

        <AdSense ubicacion="bottom" />

        <div className="esp-pie">
          <a href="/terminos">Términos y Condiciones</a>
          <a href="/privacidad">Política de Privacidad</a>
          <a href="mailto:3sixtybets@gmail.com">Soporte</a>
          <span>Solo mayores de 18 años</span>
        </div>
      </div>
    </div>
  );
}

// Botones de la barra del reproductor (iconos blancos, sin fondo).
const ICONO_BOTON = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: 34, height: 34, padding: 0, border: 0, borderRadius: 8,
  background: "transparent", color: "#FFFFFF", cursor: "pointer",
};

function IconoSonido() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="#FFFFFF" />
      <path d="M15.5 8.5a4.5 4.5 0 0 1 0 7" />
      <path d="M18 6a8 8 0 0 1 0 12" />
    </svg>
  );
}

function IconoMudo() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="#FFFFFF" />
      <path d="M16 9.5l5 5" />
      <path d="M21 9.5l-5 5" />
    </svg>
  );
}

function IconoPip() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <rect x="12" y="12" width="6" height="4.5" rx="1" fill="#FFFFFF" stroke="none" />
    </svg>
  );
}

function IconoPantalla() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9V5h4" />
      <path d="M20 9V5h-4" />
      <path d="M4 15v4h4" />
      <path d="M20 15v4h-4" />
    </svg>
  );
}

/** Reproductor de la señal del partido destacado.
 *
 *  El backend (/tv-live/stream) decide qué señales tocan según el evento
 *  programado y las entrega ya listas: una página embed (iframe), un HLS (que
 *  llega pasado por /hls-proxy con su Referer) o un DASH CENC con llave
 *  ClearKey, que dash.js descifra con el CDM del propio navegador.
 *  Si no hay evento programado se queda la señal de respaldo de siempre.
 */
function SenalGratis({ streamUrl = "", opcionesForzadas = null }) {
  const urlStream = streamUrl || `${API_URL}/tv-live/stream`;
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const dashRef = useRef(null);
  const [opciones, setOpciones] = useState([{ label: "SEÑAL 1", url: STREAM_EMBED }]);
  const [idx, setIdx] = useState(0);
  const [estado, setEstado] = useState("cargando"); // cargando | listo | error
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);
  // Evento sin señales (boxeo exclusivo de Netflix): el backend manda el motivo
  // y en lugar del video se pinta ese aviso.
  const [motivo, setMotivo] = useState("");
  // Barra propia del reproductor (el video va sin los controles del navegador).
  const [silenciado, setSilenciado] = useState(false);
  const [pantalla, setPantalla] = useState(false);
  const cajaRef = useRef(null);

  useEffect(() => {
    let vivo = true;
    if (opcionesForzadas?.length) {
      setMotivo("");
      setOpciones(opcionesForzadas);
      setIdx(0);
      setAviso("");
      setEstado("listo");
      return () => { vivo = false; };
    }
    setEstado("cargando");
    setAviso("");
    (async () => {
      try {
        const r = await fetch(urlStream);
        const d = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) {
          setEstado("error");
          setAviso(typeof d?.detail === "string" ? d.detail : "La señal no está disponible hoy.");
          return;
        }
        const lista = (d?.opciones || []).filter((o) => o?.url);
        setMotivo(lista.length ? "" : (typeof d?.motivo === "string" ? d.motivo : ""));
        setOpciones(lista.length ? lista : [{ label: "STREAM 1", url: STREAM_EMBED }]);
        setIdx(0);
        setEstado("listo");
      } catch {
        if (!vivo) return;
        setEstado("error");
        setAviso("No se pudo conectar con la señal.");
      }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intento, urlStream, opcionesForzadas]);

  const op = opciones[idx];

  useEffect(() => {
    const video = videoRef.current;
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    if (dashRef.current) { try { dashRef.current.destroy(); } catch { /* ya liberado */ } dashRef.current = null; }
    if (!video || !op || op.embed) return undefined;

    // Chrome bloquea el autoplay CON sonido y ademas el primer play() cae
    // antes de que haya datos: el video se queda en pausa y en negro. Se
    // arranca SIEMPRE silenciado (eso nunca se bloquea) y se reintenta cada
    // 2 s hasta que hay imagen. La barra devuelve el audio con un toque.
    video.muted = true;
    const arrancar = () => {
      if (video.paused) video.play().catch(() => { /* siguiente intento */ });
    };
    const alVolumen = () => setSilenciado(video.muted);
    const alListo = () => arrancar();
    video.addEventListener("canplay", alListo);
    video.addEventListener("volumechange", alVolumen);
    setSilenciado(true);
    const reintento = setInterval(arrancar, 2000);

    let vivo = true;
    if (op.dash) {
      cargarShaka()
        .then(async (shaka) => {
          if (!vivo) return;
          const player = new shaka.Player(video);
          dashRef.current = player;
          player.addEventListener("error", (evento) => {
            console.log("[ESPN] Shaka error:", evento?.detail?.code, evento?.detail?.data);
          });
          const llave = op.drm;
          player.configure({
            drm:
              llave?.type === "clearkey" && llave.kid && llave.key
                ? {
                    clearKeys: {
                      [String(llave.kid).toLowerCase()]: String(llave.key).toLowerCase(),
                    },
                    preferredKeySystems: ["org.w3.clearkey"],
                    advanced: {
                      "org.w3.clearkey": { videoRobustness: "", audioRobustness: "" },
                    },
                  }
                : {},
            streaming: { lowLatencyMode: false, rebufferingGoal: 2, bufferingGoal: 12 },
          });
          // El MPD pasa por /dash-proxy para que llegue con UN SOLO periodo:
          // los MPD de estos canales traen varios y Shaka falla con 4038.
          const urlDash = `${API_URL}/dash-proxy?url=${encodeURIComponent(op.url)}`;
          let intentosCarga = 0;
          const cargarSenal = async () => {
            try {
              await player.load(urlDash);
              if (!vivo) return;
              arrancar();
            } catch (err) {
              if (!vivo) return;
              intentosCarga += 1;
              // Corte de la senal o error de llave: se vuelve a cargar el
              // manifiesto (llega fresco del proxy) hasta 3 veces.
              if (intentosCarga <= 3) {
                setTimeout(() => { if (vivo) cargarSenal(); }, 3000);
              } else {
                // En mobile, el DASH con ClearKey a veces no es compatible.
                if (/Mobi|Android/i.test(navigator.userAgent)) {
                  setAviso("Esta señal DASH no funciona en tu navegador móvil. Prueba en desktop o cambia a otra señal.");
                } else {
                  setAviso(describirErrorShaka(err?.code));
                }
              }
            }
          };
          try {
            await cargarSenal();
            if (!vivo) return;
            // Estas señales traen una linea de tiempo enorme y a veces se
            // quedan sin datos: si a los 4 s no hay imagen, se salta al
            // borde en vivo y se reintenta.
            const revisar = setInterval(() => {
              if (!vivo || video.readyState >= 2) return;
              try {
                const rango = player.seekRange();
                if (rango && rango.end - rango.start > 60) {
                  video.currentTime = Math.max(rango.start, rango.end - 3);
                  video.play().catch(() => {});
                }
              } catch { /* sin rango todavia */ }
            }, 4000);
            setTimeout(() => clearInterval(revisar), 30000);
          } catch (err) {
            console.log("[ESPN] DASH no arranco:", err?.code, err?.message);
            if (vivo) {
              if (/Mobi|Android/i.test(navigator.userAgent)) {
                setAviso("Esta señal DASH no funciona en tu navegador móvil. Prueba en desktop o cambia a otra señal.");
              } else {
                setAviso(describirErrorShaka(err?.code));
              }
            }
          }
        })
        .catch((err) => {
          console.log("[ESPN] Shaka no cargo:", err?.message);
          if (vivo) {
            if (/Mobi|Android/i.test(navigator.userAgent)) {
              setAviso("No se pudo cargar el reproductor DASH en tu móvil. Prueba en desktop.");
            } else {
              setAviso("No se pudo cargar el reproductor DASH.");
            }
          }
        });
    } else if (Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hlsRef.current = hls;
      hls.loadSource(urlHls(op.url));
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { arrancar(); });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data?.fatal) setAviso("Esta señal falló. Prueba otra opción.");
      });
    } else if (/Mobi|Android/i.test(navigator.userAgent) && video.canPlayType("video/mpd")) {
      // Intentar reproducción nativa DASH en Android Chrome.
      video.src = urlHls(op.url);
      arrancar();
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = urlHls(op.url);
      arrancar();
    } else {
      setAviso("Tu navegador no puede reproducir esta señal.");
    }

    return () => {
      vivo = false;
      clearInterval(reintento);
      video.removeEventListener("canplay", alListo);
      video.removeEventListener("volumechange", alVolumen);
      if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
      if (dashRef.current) { try { dashRef.current.destroy(); } catch { /* ya liberado */ } dashRef.current = null; }
    };
  }, [op]);

  function cambiar(i) {
    setAviso("");
    setIdx(i);
  }

  // Pantalla completa del cuadro del reproductor (no del video suelto, para
  // que la barra siga visible dentro).
  useEffect(() => {
    const alCambio = () => setPantalla(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", alCambio);
    return () => document.removeEventListener("fullscreenchange", alCambio);
  }, []);

  async function alternarSilencio() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted) v.play().catch(() => {});
  }

  async function alternarPantalla() {
    const caja = cajaRef.current;
    if (!caja) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await caja.requestFullscreen();
    } catch { /* el navegador no lo permite */ }
  }

  async function alternarPip() {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (document.pictureInPictureEnabled) await v.requestPictureInPicture();
    } catch { /* sin PiP disponible */ }
  }

  if (motivo) {
    return (
      <div className="nav-panel" style={{ padding: "28px 18px", textAlign: "center" }}>
        <div style={{ fontSize: 34, marginBottom: 8 }}>🎁</div>
        <p style={{ margin: 0, color: "#F7ECD4", lineHeight: 1.5 }}>{motivo}</p>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 14 }}>
      <div
        ref={cajaRef}
        style={{
          position: "relative", borderRadius: pantalla ? 0 : 14, overflow: "hidden",
          border: pantalla ? "none" : "2px solid #16b6c3", background: "#0d1014",
          boxShadow: pantalla ? "none" : "0 0 22px rgba(22, 182, 195, 0.25)",
          width: pantalla ? "100vw" : "100%", height: pantalla ? "100vh" : "auto",
        }}
      >
        {/* key=idx: cada opcion estrena su propio <video>, para que Shaka no
            herede el MediaSource de la senal anterior (la segunda se quedaba
            en negro al cambiar de canal). */}
        <video
          key={op?.label || idx}
          ref={videoRef}
          playsInline
          muted
          autoplay
          onClick={() => {
            const v = videoRef.current;
            if (!v) return;
            if (v.paused) {
              v.play().catch((e) => {
                // En mobile, el primer play() tras silencio suele bloquearse.
                // Mostramos un botón manual.
                setAviso("Toque el video para iniciar la señal.");
              });
            } else v.pause();
          }}
          style={{
            width: "100%", aspectRatio: pantalla ? "auto" : "16/9",
            height: pantalla ? "100%" : "auto", objectFit: pantalla ? "contain" : "fill",
            display: op?.embed ? "none" : "block", background: "#0d1014", backgroundColor: "#0d1014", cursor: "pointer",
          }}
          // Atributos obligatorios para iOS y Android: evitan que el video
          // se abra en pantalla completa o se bloquee por politica de autoplay.
          webkitPlaysInline
          playsInline
        />
        {op?.embed ? (
          <iframe
            title="Stream del partido"
            src={op.url}
            style={{ width: "100%", aspectRatio: "16/9", display: "block", border: 0, background: "#0d1014" }}
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
            referrerPolicy="origin"
          />
        ) : null}
        {/* BARRA DEL REPRODUCTOR: silencio, LIVE, PiP y pantalla completa. */}
        {estado === "listo" && !op?.embed ? (
          <div style={{
            position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2,
            display: "flex", alignItems: "center", gap: 14,
            padding: "10px 14px 12px",
            background: "transparent",
          }}>
            <button
              type="button"
              onClick={alternarSilencio}
              aria-label={silenciado ? "Activar sonido" : "Silenciar"}
              title={silenciado ? "Activar sonido" : "Silenciar"}
              style={ICONO_BOTON}
            >
              {silenciado ? <IconoMudo /> : <IconoSonido />}
            </button>
            <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#3DDC84", display: "inline-block", boxShadow: "0 0 8px #3DDC84" }} />
              <span style={{ fontWeight: 800, fontSize: 14, letterSpacing: 0.6, color: "#FFFFFF" }}>EN VIVO</span>
            </span>
            <span style={{ flex: 1 }} />
            {document.pictureInPictureEnabled ? (
              <button type="button" onClick={alternarPip} aria-label="Ventana flotante" title="Ventana flotante" style={ICONO_BOTON}>
                <IconoPip />
              </button>
            ) : null}
            <button
              type="button"
              onClick={alternarPantalla}
              aria-label={pantalla ? "Salir de pantalla completa" : "Pantalla completa"}
              title={pantalla ? "Salir de pantalla completa" : "Pantalla completa"}
              style={ICONO_BOTON}
            >
              <IconoPantalla />
            </button>
          </div>
        ) : null}
        {estado !== "listo" ? (
          <div style={{
            position: "absolute", inset: 0, zIndex: 3, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: 8, padding: 16, textAlign: "center",
            background: "rgba(8, 16, 22, 0.92)", color: "#F7ECD4",
          }}>
            {estado === "cargando" ? (
              <p style={{ margin: 0 }}>Conectando con la señal...</p>
            ) : (
              <>
                <div style={{ fontSize: 34 }}>📡</div>
                <p style={{ margin: 0, maxWidth: 400 }}>{aviso}</p>
                <button
                  type="button"
                  onClick={() => setIntento((n) => n + 1)}
                  style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid #16b6c3", background: "rgba(22, 182, 195, 0.14)", color: "#bfeff4", fontWeight: 800, cursor: "pointer" }}
                >
                  Reintentar
                </button>
              </>
            )}
          </div>
        ) : null}
      </div>

      {estado === "listo" && aviso ? (
        <p style={{ margin: "8px 0 0", fontSize: 12, color: "#5fe0ea", textAlign: "center" }}>{aviso}</p>
      ) : null}

      {opciones.length > 1 ? (
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
          {opciones.map((o, i) => (
            <button
              key={o.url || i}
              type="button"
              onClick={() => cambiar(i)}
              style={{
                padding: "8px 14px", borderRadius: 9, fontWeight: 800, fontSize: 12.5, cursor: "pointer",
                border: i === idx ? "1px solid #16b6c3" : "1px solid rgba(22, 182, 195, 0.35)",
                background: i === idx ? "rgba(22, 182, 195, 0.18)" : "transparent",
                color: i === idx ? "#bfeff4" : "#b9bec7",
              }}
            >
              {o.label || `Opción ${i + 1}`}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

