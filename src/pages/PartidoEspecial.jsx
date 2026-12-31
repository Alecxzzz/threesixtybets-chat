import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import Confianza from "../components/Confianza";
import { PARTIDOS_ESPECIALES } from "./ESPNGratis";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://api.threesixtybets.xyz"
).replace(/\/$/, "");

// El embed de gooz apunta a esta lista HLS. Pasa por /hls-proxy (con Referer
// de gooz) porque los segmentos no traen CORS.
const GOOZ_REFERER = "https://gooz.aapmains.net/";
function urlStreamGooz(goozId) {
  const lista = `https://chatgpt.hereisman.net/playlist/${goozId}/load-playlist`;
  return `${API_URL}/hls-proxy?url=${encodeURIComponent(lista)}&referer=${encodeURIComponent(GOOZ_REFERER)}`;
}

const ESPN_SUMMARY =
  "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=";

const EPD_CSS = `
.epd-root {
  min-height: 100vh; background: #0b0c10; color: #e6e6e6;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  box-sizing: border-box;
}
.epd-wrap { max-width: 980px; margin: 0 auto; padding: 16px 12px 0; }
.epd-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.epd-logo { width: 38px; height: 38px; border-radius: 10px; border: 1px solid #1f8e99; }
.epd-marca { font-weight: 900; font-size: 16px; color: #ffffff; letter-spacing: 0.4px; }
.epd-sub { font-size: 12px; color: #8b9099; }
.epd-entrar {
  margin-left: auto; padding: 8px 14px; border-radius: 999px;
  border: 1px solid #1fb9c6; background: rgba(31, 185, 198, 0.12);
  color: #5fe0ea; font-weight: 800; font-size: 12.5px; text-decoration: none;
  white-space: nowrap;
}
.epd-volver {
  display: inline-block; margin-bottom: 14px; color: #8fdce4;
  font-size: 13px; font-weight: 700; text-decoration: none;
}
.epd-volver:hover { color: #b9f1f6; }

.epd-hero {
  border-radius: 14px; border: 2px solid #d9a441; padding: 18px 16px;
  margin-bottom: 14px; text-align: center;
  background:
    radial-gradient(circle at 15% 0%, rgba(122, 28, 28, 0.55), transparent 55%),
    radial-gradient(circle at 85% 100%, rgba(20, 83, 45, 0.55), transparent 55%),
    #10141b;
  box-shadow: 0 0 24px rgba(217, 164, 65, 0.18);
}
.epd-hero .epd-liga { color: #ffd36b; }
.epd-hero .epd-eq-pts.gana { color: #ffd36b; }
.epd-liga {
  font-size: 11.5px; letter-spacing: 2px; text-transform: uppercase;
  color: #8fdce4; font-weight: 800; margin-bottom: 12px;
}
.epd-equipos {
  display: flex; align-items: center; justify-content: center; gap: 14px;
}
.epd-eq { flex: 1; max-width: 230px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.epd-eq img { width: 62px; height: 62px; object-fit: contain; }
.epd-eq-nombre { font-weight: 800; font-size: 15px; color: #ffffff; line-height: 1.2; }
.epd-eq-pts {
  font-size: 40px; font-weight: 900; color: #ffffff; line-height: 1;
  font-variant-numeric: tabular-nums;
}
.epd-eq-pts.gana { color: #5fe0ea; }
.epd-medio { min-width: 84px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.epd-medio-vs { font-size: 12px; color: #8b9099; font-weight: 800; letter-spacing: 1px; }
.epd-vivo {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px;
  border-radius: 999px; background: #3a1418; border: 1px solid #5a1e24;
  color: #ff6b6b; font-size: 11px; font-weight: 800; letter-spacing: 0.6px;
  white-space: nowrap;
}
.epd-vivo i {
  width: 7px; height: 7px; border-radius: 50%; background: #ff4d4d;
  box-shadow: 0 0 8px #ff4d4d; display: inline-block;
  animation: epdPulso 1.2s ease-in-out infinite;
}
@keyframes epdPulso { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
.epd-estado-txt { font-size: 12px; color: #aeb4bd; font-weight: 700; }

.epd-cuenta-tit {
  font-size: 12px; letter-spacing: 1.6px; text-transform: uppercase;
  color: #8fdce4; font-weight: 800; margin: 14px 0 10px;
}
.epd-cuenta { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
.epd-caja {
  min-width: 72px; padding: 9px 6px; border-radius: 10px;
  background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08);
}
.epd-caja-num {
  font-size: 26px; font-weight: 900; color: #ffffff; line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.epd-caja-lbl {
  font-size: 10px; letter-spacing: 1.4px; color: #9aa3ad;
  text-transform: uppercase; margin-top: 3px;
}

.epd-bloque {
  border-radius: 12px; border: 1px solid #1c1f26; background: #101217;
  padding: 14px; margin-bottom: 14px;
}
.epd-bloque-tit {
  font-size: 11.5px; letter-spacing: 1.6px; text-transform: uppercase;
  color: #8fdce4; font-weight: 800; margin-bottom: 10px;
}
.epd-stream-btn {
  display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px;
  border-radius: 10px; background: #16b6c3; color: #04222a; font-weight: 900;
  font-size: 14.5px; text-decoration: none; border: 0; cursor: pointer;
}
.epd-stream-btn:hover { background: #25c7d4; }
.epd-stream-caja {
  position: relative; width: 100%; aspect-ratio: 16/9;
  border-radius: 10px; overflow: hidden; background: #0d1014;
  border: 1px solid #1f2a35;
}
.epd-stream-caja iframe {
  position: absolute; inset: 0; width: 100%; height: 100%;
  border: 0; display: block;
}
.epd-stream-aviso {
  position: absolute; left: 0; right: 0; bottom: 44px; text-align: center;
  font-size: 12px; color: #cfd4da; pointer-events: none;
  text-shadow: 0 1px 3px #000;
}
.epd-stream-mute { color: #5fe0ea; }
.epd-nota { margin: 10px 0 0; font-size: 12px; color: #9aa3ad; line-height: 1.45; }
.epd-espera { margin: 0; font-size: 13.5px; color: #aeb4bd; line-height: 1.5; }

.epd-box-eq { margin-bottom: 16px; }
.epd-box-eq:last-child { margin-bottom: 0; }
.epd-box-cab { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.epd-box-cab img { width: 24px; height: 24px; object-fit: contain; }
.epd-box-cab span { font-weight: 800; font-size: 14px; color: #ffffff; }
.epd-box-cab em { margin-left: auto; font-style: normal; font-size: 12px; color: #8fdce4; font-weight: 800; }
.epd-tabla-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
table.epd-tabla { width: 100%; border-collapse: collapse; font-size: 12.5px; min-width: 520px; }
.epd-tabla th {
  text-align: right; font-size: 10.5px; letter-spacing: 0.8px; color: #8b9099;
  font-weight: 800; padding: 7px 6px; border-bottom: 1px solid #1f242c;
  white-space: nowrap;
}
.epd-tabla td {
  text-align: right; padding: 7px 6px; border-bottom: 1px solid #171b21;
  color: #d9dde3; white-space: nowrap; font-variant-numeric: tabular-nums;
}
.epd-tabla th:first-child, .epd-tabla td:first-child { text-align: left; position: sticky; left: 0; background: #101217; }
.epd-jug { display: flex; align-items: center; gap: 7px; min-width: 140px; }
.epd-jug img { width: 26px; height: 26px; border-radius: 50%; object-fit: cover; background: #1a1f27; }
.epd-jug-nombre { font-weight: 700; color: #ffffff; }
.epd-jug-nombre b { color: #5fe0ea; margin-right: 3px; }
.epd-pts { color: #ffffff; font-weight: 800; }

.epd-pie {
  margin-top: 22px; padding-top: 14px; display: flex; gap: 14px;
  flex-wrap: wrap; justify-content: center; font-size: 12px; color: #8b9099;
}
.epd-pie a { color: #8fdce4; text-decoration: none; }
.epd-no { text-align: center; padding: 40px 12px; }
.epd-no h1 { font-size: 20px; margin: 0 0 8px; color: #ffffff; }
.epd-no p { color: #aeb4bd; font-size: 13.5px; margin: 0 0 16px; }

@media (max-width: 560px) {
  .epd-eq img { width: 46px; height: 46px; }
  .epd-eq-pts { font-size: 30px; }
  .epd-eq-nombre { font-size: 12.5px; }
  .epd-equipos { gap: 6px; }
  .epd-medio { min-width: 60px; }
  .epd-caja { min-width: 60px; }
  .epd-caja-num { font-size: 21px; }
}
`;

/* ---------- Lectura de ESPN ---------- */

function textoPeriodo(n) {
  if (!n) return "";
  if (n <= 4) return ["1.er", "2.º", "3.er", "4.º"][n - 1] + " cuarto";
  return n === 5 ? "Prórroga" : `${n - 4}.ª prórroga`;
}

function parsearPartido(d) {
  const comp = d?.header?.competitions?.[0];
  if (!comp) return null;
  const st = comp.status || {};
  const equipos = (comp.competitors || []).map((c) => ({
    homeAway: c.homeAway,
    nombre: c.team?.name || c.team?.displayName || "",
    logo: c.team?.logos?.[0]?.href || "",
    marcador:
      c.score == null || c.score === "" ? null : Number(c.score),
    ganador: Boolean(c.winner),
  }));
  return {
    estado: st.type?.state || "pre", // pre | in | post
    reloj: st.displayClock || "",
    periodo: Number(st.period) || 0,
    equipos,
  };
}

function parsearBoxscore(d) {
  const lista = [];
  for (const bloque of d?.boxscore?.players || []) {
    const st = bloque?.statistics?.[0];
    if (!st) continue;
    const nombres = st.names || [];
    const ix = (n) => nombres.indexOf(n);
    const iMin = ix("MIN");
    const iPts = ix("PTS");
    const iFg = ix("FG");
    const iT3 = ix("3PT");
    const iFt = ix("FT");
    const iReb = ix("REB");
    const iAst = ix("AST");
    const iTo = ix("TO");
    const iStl = ix("STL");
    const iBlk = ix("BLK");
    const iPlus = ix("+/-");

    const num = (v) => {
      const n = Number(String(v ?? "").replace(",", "."));
      return Number.isFinite(n) ? n : 0;
    };
    const jugadores = (st.athletes || [])
      .filter((a) => !a?.didNotPlay && a?.stats?.length)
      .map((a) => {
        const s = a.stats || [];
        const campos = (i) => {
          const [m, f] = String(s[i] ?? "").split("-");
          return { m: Number(m) || 0, f: Number(f) || 0 };
        };
        const fg = campos(iFg);
        const t3 = campos(iT3);
        const ft = campos(iFt);
        const pts = num(s[iPts]);
        const ts =
          fg.f || ft.f
            ? Math.round((pts / (2 * (fg.f + 0.44 * ft.f))) * 1000) / 10
            : null;
        return {
          id: a?.athlete?.id,
          nombre: a?.athlete?.shortName || a?.athlete?.displayName || "",
          completo: a?.athlete?.displayName || "",
          foto: a?.athlete?.headshot?.href || "",
          titular: Boolean(a?.starter),
          min: s[iMin] || "-",
          pts,
          reb: num(s[iReb]),
          ast: num(s[iAst]),
          stl: num(s[iStl]),
          blk: num(s[iBlk]),
          to: num(s[iTo]),
          fg,
          t3,
          ft,
          plus: s[iPlus] || "",
          ts,
        };
      });
    if (jugadores.length) {
      lista.push({
        id: bloque?.team?.id,
        nombre: bloque?.team?.displayName || bloque?.team?.name || "",
        logo: bloque?.team?.logos?.[0]?.href || "",
        jugadores,
      });
    }
  }
  return lista;
}

// El resumen de ESPN trae marcador, reloj y boxscore del partido en un solo JSON.
function useDatosEspn(espnId) {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    if (!espnId) return undefined;
    let vivo = true;
    async function cargar() {
      try {
        const r = await fetch(`${ESPN_SUMMARY}${espnId}`);
        if (!r.ok) return;
        const d = await r.json();
        if (vivo) setDatos(d);
      } catch {
        // Sin datos de ESPN: la pagina sigue mostrando el contador local.
      }
    }
    cargar();
    const id = setInterval(cargar, 8000);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, [espnId]);
  return datos;
}

function useReloj() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}

function Cuenta({ ms }) {
  const seg = Math.max(0, Math.floor(ms / 1000));
  const cajas = [
    ["Días", Math.floor(seg / 86400)],
    ["Horas", String(Math.floor((seg % 86400) / 3600)).padStart(2, "0")],
    ["Min", String(Math.floor((seg % 3600) / 60)).padStart(2, "0")],
    ["Seg", String(seg % 60).padStart(2, "0")],
  ];
  return (
    <div className="epd-cuenta">
      {cajas.map(([etiqueta, valor]) => (
        <div className="epd-caja" key={etiqueta}>
          <div className="epd-caja-num">{valor}</div>
          <div className="epd-caja-lbl">{etiqueta}</div>
        </div>
      ))}
    </div>
  );
}

function TablaEquipo({ equipo }) {
  return (
    <div className="epd-box-eq">
      <div className="epd-box-cab">
        {equipo.logo ? <img src={equipo.logo} alt="" /> : null}
        <span>{equipo.nombre}</span>
        <em>{equipo.jugadores.length} jug</em>
      </div>
      <div className="epd-tabla-wrap">
        <table className="epd-tabla">
          <thead>
            <tr>
              <th>Jugador</th>
              <th>MIN</th>
              <th>PTS</th>
              <th>REB</th>
              <th>AST</th>
              <th>ROB</th>
              <th>TAP</th>
              <th>PER</th>
              <th>TC</th>
              <th>3P</th>
              <th>TL</th>
              <th>+/-</th>
            </tr>
          </thead>
          <tbody>
            {equipo.jugadores.map((j) => (
              <tr key={j.id || j.nombre}>
                <td>
                  <span className="epd-jug">
                    {j.foto ? <img src={j.foto} alt="" loading="lazy" /> : null}
                    <span className="epd-jug-nombre">
                      {j.titular ? <b title="Titular">•</b> : null}
                      {j.nombre}
                    </span>
                  </span>
                </td>
                <td>{j.min}</td>
                <td className="epd-pts">{j.pts}</td>
                <td>{j.reb}</td>
                <td>{j.ast}</td>
                <td>{j.stl}</td>
                <td>{j.blk}</td>
                <td>{j.to}</td>
                <td>
                  {j.fg.m}-{j.fg.f}
                </td>
                <td>
                  {j.t3.m}-{j.t3.f}
                </td>
                <td>
                  {j.ft.m}-{j.ft.f}
                </td>
                <td>{j.plus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ReproStream({ goozId, titulo }) {
  const videoRef = useRef(null);
  const [estado, setEstado] = useState("cargando"); // cargando | listo | error
  const [silencio, setSilencio] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !goozId) return undefined;
    setEstado("cargando");
    let hls = null;
    let vivo = true;
    const arrancar = () => {
      video.muted = true;
      video.play().catch(() => { /* siguiente intento */ });
    };
    const alVolumen = () => setSilencio(video.muted);
    video.addEventListener("volumechange", alVolumen);

    const url = urlStreamGooz(goozId);
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!vivo) return;
        setEstado("listo");
        arrancar();
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!vivo || !data?.fatal) return;
        setEstado("error");
        try { hls.destroy(); } catch { /* ya liberado */ }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      video.addEventListener("loadedmetadata", () => {
        if (!vivo) return;
        setEstado("listo");
        arrancar();
      });
      video.addEventListener("error", () => { if (vivo) setEstado("error"); });
    } else {
      setEstado("error");
    }

    return () => {
      vivo = false;
      video.removeEventListener("volumechange", alVolumen);
      if (hls) { try { hls.destroy(); } catch { /* ya liberado */ } }
    };
  }, [goozId]);

  if (estado === "error") {
    return (
      <p className="epd-espera">
        El stream no está disponible ahora. Suele activarse cuando empieza el
        partido.
      </p>
    );
  }

  return (
    <div className="epd-stream-caja">
      <video
        ref={videoRef}
        title={titulo}
        playsInline
        muted
        autoPlay
        controls
        poster=""
        onClick={() => {
          const v = videoRef.current;
          if (!v) return;
          v.muted = !v.muted;
          if (!v.muted) v.play().catch(() => {});
        }}
        style={{ width: "100%", height: "100%", display: "block", background: "#0d1014", cursor: "pointer" }}
      />
      {estado === "cargando" ? (
        <div className="epd-stream-aviso">Conectando con el stream...</div>
      ) : null}
      {estado === "listo" && silencio ? (
        <div className="epd-stream-aviso epd-stream-mute">Toca el video para activar el sonido</div>
      ) : null}
    </div>
  );
}

export default function PartidoEspecial({ id }) {
  const partido = useMemo(
    () => PARTIDOS_ESPECIALES.find((p) => p.id === id) || null,
    [id]
  );
  const ahora = useReloj();
  const datos = useDatosEspn(partido?.espnId);
  const comp = useMemo(() => parsearPartido(datos), [datos]);
  const boxscore = useMemo(() => parsearBoxscore(datos), [datos]);

  useEffect(() => {
    document.body.style.overflow = "auto";
    document.body.style.height = "auto";
    document.body.style.overflowX = "hidden";
    const previo = document.documentElement.dataset.theme;
    document.documentElement.dataset.theme = "dark";
    const tituloPrevio = document.title;
    if (partido) {
      document.title = `${partido.local} vs ${partido.visitante} | Especiales`;
    }
    return () => {
      document.body.style.overflow = "";
      document.body.style.height = "";
      document.body.style.overflowX = "";
      document.title = tituloPrevio;
      if (previo) document.documentElement.dataset.theme = previo;
      else delete document.documentElement.dataset.theme;
    };
  }, [partido]);

  if (!partido) {
    return (
      <div className="epd-root">
        <style>{EPD_CSS}</style>
        <div className="epd-wrap">
          <div className="epd-no">
            <h1>Partido no encontrado</h1>
            <p>Este partido no está en la cartelera de Especiales.</p>
            <a className="epd-stream-btn" href="/especiales">
              Volver a Especiales
            </a>
          </div>
        </div>
      </div>
    );
  }

  const inicioMs = new Date(partido.inicio).getTime();
  const falta = inicioMs - ahora;
  const estado = comp?.estado ||
    (falta > 0 ? "pre" : ahora - inicioMs < 3 * 60 * 60 * 1000 ? "in" : "post");
  const enVivo = estado === "in";
  const terminado = estado === "post";
  const equipoHome = comp?.equipos?.find((e) => e.homeAway === "home");
  const equipoAway = comp?.equipos?.find((e) => e.homeAway === "away");

  // Reloj/periodo de ESPN mientras el partido está en juego.
  const detalleVivo = enVivo
    ? [textoPeriodo(comp?.periodo), comp?.reloj].filter(Boolean).join(" · ")
    : "";

  return (
    <div className="epd-root">
      <style>{EPD_CSS}</style>
      <div className="epd-wrap">
        <header className="epd-head">
          <img src="/logo.png" alt="" width={38} height={38} className="epd-logo" />
          <div>
            <div className="epd-marca">3SIXTYBETS</div>
            <div className="epd-sub">Especiales · Partido</div>
          </div>
          <a href="/?entrar=1" className="epd-entrar">Entrar</a>
        </header>

        <a className="epd-volver" href="/especiales">
          ← Volver a Especiales
        </a>

        <div className="epd-hero">
          <div className="epd-liga">
            {partido.liga} · {enVivo ? "EN VIVO" : terminado ? "FINALIZADO" : "PRÓXIMO"}
          </div>

          <div className="epd-equipos">
            <div className="epd-eq">
              {equipoHome?.logo ? (
                <img src={equipoHome.logo} alt="" />
              ) : null}
              <div className="epd-eq-nombre">{partido.local}</div>
              {(enVivo || terminado) && equipoHome?.marcador != null ? (
                <div className={`epd-eq-pts ${equipoHome.ganador ? "gana" : ""}`}>
                  {equipoHome.marcador}
                </div>
              ) : null}
            </div>

            <div className="epd-medio">
              {enVivo ? (
                <>
                  <span className="epd-vivo">
                    <i /> EN VIVO
                  </span>
                  {detalleVivo ? (
                    <span className="epd-estado-txt">{detalleVivo}</span>
                  ) : null}
                </>
              ) : terminado ? (
                <span className="epd-estado-txt">FINALIZADO</span>
              ) : (
                <span className="epd-medio-vs">VS</span>
              )}
            </div>

            <div className="epd-eq">
              {equipoAway?.logo ? (
                <img src={equipoAway.logo} alt="" />
              ) : null}
              <div className="epd-eq-nombre">{partido.visitante}</div>
              {(enVivo || terminado) && equipoAway?.marcador != null ? (
                <div className={`epd-eq-pts ${equipoAway.ganador ? "gana" : ""}`}>
                  {equipoAway.marcador}
                </div>
              ) : null}
            </div>
          </div>

          {!enVivo && !terminado ? (
            <>
              <div className="epd-cuenta-tit">
                {falta > 0
                  ? "El partido empieza en"
                  : "El partido está por empezar"}
              </div>
              {falta > 0 ? <Cuenta ms={falta} /> : null}
            </>
          ) : null}
        </div>

        {!terminado ? (
        <div className="epd-bloque">
          <div className="epd-bloque-tit">Stream</div>
          {partido.stream ? (
            <ReproStream
              goozId={String(partido.stream).split("/").pop()}
              titulo={`Stream ${partido.local} vs ${partido.visitante}`}
            />
          ) : (
            <p className="epd-espera">
              El stream de este partido todavía no está disponible. Vuelve a
              entrar cuando se acerque la hora del partido.
            </p>
          )}
        </div>
        ) : null}

        <div className="epd-bloque">
          <div className="epd-bloque-tit">Box score</div>
          {boxscore.length ? (
            boxscore.map((equipo) => (
              <TablaEquipo key={equipo.id || equipo.nombre} equipo={equipo} />
            ))
          ) : (
            <p className="epd-espera">
              El box score aparece cuando empiece el partido.
            </p>
          )}
        </div>

        <div style={{ marginTop: 4 }}>
          <Confianza dark compacto />
        </div>

        <div className="epd-pie">
          <a href="/terminos">Términos y Condiciones</a>
          <a href="/privacidad">Política de Privacidad</a>
          <a href="mailto:3sixtybets@gmail.com">Soporte</a>
          <span>Solo mayores de 18 años</span>
        </div>
      </div>
    </div>
  );
}
