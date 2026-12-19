import { useState } from "react";

/* Sección "Historial y últimos partidos": dos tarjetas por equipo (Local /
   Todos / Visitante) y debajo los enfrentamientos directos, con el diseño de
   la referencia (filas fecha · rival · marcador · G/P/E). Cada fila abre el
   partido completo (estadísticas y alineación). */

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function partesFecha(dateStr) {
  if (!dateStr) return { dia: "", mes: "", anio: "" };
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return { dia: "", mes: "", anio: "" };
  return { dia: d.getDate(), mes: MESES[d.getMonth()], anio: d.getFullYear() };
}

// Colores distintos para que se vea de un vistazo si fue victoria, empate o derrota.
const COLOR_RESULTADO = { G: "#3F7A58", P: "#B8482F", E: "#7D7068" };
const NOMBRE_RESULTADO = { G: "Ganado", P: "Perdido", E: "Empatado" };

/* ¿El equipo jugó de local en este partido? */
function deLocal(game, team) {
  const nombre = (team?.name || "").toLowerCase();
  if (!nombre) return true;
  const local = (game?.home?.name || "").toLowerCase();
  const visitante = (game?.away?.name || "").toLowerCase();
  if (visitante === nombre && local !== nombre) return false;
  return true;
}

function leerPartido(game, team) {
  const local = deLocal(game, team);
  const mio = local ? game?.home : game?.away;
  const rival = local ? game?.away : game?.home;
  const gf = Number(mio?.score);
  const gc = Number(rival?.score);
  const valido = Number.isFinite(gf) && Number.isFinite(gc);
  return {
    local,
    rival,
    gf: valido ? gf : mio?.score,
    gc: valido ? gc : rival?.score,
    resultado: valido ? (gf > gc ? "G" : gf < gc ? "P" : "E") : null,
  };
}

/* Props comunes de una fila clicable: abre el partido con todo su detalle. */
function propsFila(game, onOpen) {
  const abrir = game?.id && onOpen ? () => onOpen(game.id) : undefined;
  if (!abrir) return { className: "h2h-fila", props: {} };
  return {
    className: "h2h-fila h2h-fila--link",
    props: {
      onClick: abrir,
      role: "button",
      tabIndex: 0,
      title: `Ver estadísticas y alineación: ${game?.away?.name || "?"} vs ${game?.home?.name || "?"}`,
      onKeyDown: (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          abrir();
        }
      },
    },
  };
}

function EtiquetaResultado({ resultado }) {
  if (!resultado) return null;
  return (
    <span
      title={NOMBRE_RESULTADO[resultado] || "Empatado"}
      aria-label={NOMBRE_RESULTADO[resultado] || "Empatado"}
      style={{
        width: 22, height: 22, borderRadius: 4, flexShrink: 0,
        display: "grid", placeItems: "center",
        background: COLOR_RESULTADO[resultado], color: "#FFFFFF",
        fontSize: 11, fontWeight: 800,
      }}
    >
      {resultado}
    </span>
  );
}

function FilaPartido({ game, team, onOpen }) {
  const { local, rival, gf, gc, resultado } = leerPartido(game, team);
  const { dia, mes } = partesFecha(game?.date);
  const { className, props } = propsFila(game, onOpen);
  return (
    <div
      {...props}
      className={className}
      style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "11px 16px", borderTop: "1px solid #EFDCD2", fontSize: 13,
      }}
    >
      <span style={{
        width: 54, flexShrink: 0, textAlign: "center",
        color: "#7E7176", fontSize: 11.5, lineHeight: 1.3,
      }}>
        {dia} de {mes}
      </span>
      <span style={{ color: "#7E7176", fontSize: 11.5, flexShrink: 0, width: 16 }}>
        {local ? "vs" : "en"}
      </span>
      <span style={{
        flex: 1, minWidth: 0, color: "#241D20", fontWeight: 600,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}>
        {rival?.name || "?"}
      </span>
      <span style={{
        color: "#241D20", fontWeight: 800, letterSpacing: 0.3,
        flexShrink: 0, fontVariantNumeric: "tabular-nums",
      }}>
        {gf ?? "-"}-{gc ?? "-"}
      </span>
      <EtiquetaResultado resultado={resultado} />
    </div>
  );
}

function TarjetaEquipo({ team, juegos, label, onOpen }) {
  const [vista, setVista] = useState("todos");
  const filtrados = (juegos || []).filter((g) => {
    if (vista === "todos") return true;
    const local = deLocal(g, team);
    return vista === "local" ? local : !local;
  });

  return (
    <div style={{
      background: "#F3E6DE", border: "1px solid #EFDCD2", borderRadius: 12,
      overflow: "hidden", display: "flex", flexDirection: "column", minWidth: 0,
    }}>
      <h4 style={{
        margin: 0, padding: "15px 16px 12px",
        color: "#241D20", fontSize: 15, fontWeight: 800,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}>
        {label} {team?.name || ""}
      </h4>

      <div style={{
        display: "flex", gap: 4, margin: "0 16px 10px",
        background: "#F3E6DE", borderRadius: 999, padding: 3,
      }}>
        {[
          { key: "local", label: "Local" },
          { key: "todos", label: "Todos" },
          { key: "visitante", label: "Visitante" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setVista(t.key)}
            style={{
              flex: 1, padding: "7px 8px", borderRadius: 999, border: "none",
              cursor: "pointer", fontSize: 12.5, fontWeight: 700,
              background: vista === t.key ? "#B85C42" : "transparent",
              color: vista === t.key ? "#FFFFFF" : "#7E7176",
              transition: "background .15s, color .15s",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="h2h-scroll" style={{ maxHeight: 470, overflowY: "auto" }}>
        {filtrados.length > 0 ? (
          filtrados.map((g, i) => (
            <FilaPartido key={g.id || i} game={g} team={team} onOpen={onOpen} />
          ))
        ) : (
          <div style={{ padding: "18px 16px", color: "#7E7176", fontSize: 12, textAlign: "center" }}>
            Sin partidos en esta vista
          </div>
        )}
      </div>
    </div>
  );
}

function FilaH2H({ game, onOpen }) {
  const { dia, mes, anio } = partesFecha(game?.date);
  const { className, props } = propsFila(game, onOpen);
  const hs = Number(game?.home?.score);
  const as = Number(game?.away?.score);
  const valido = Number.isFinite(hs) && Number.isFinite(as);
  const resultado = valido ? (hs > as ? "G" : hs < as ? "P" : "E") : null;
  const gana = resultado === "G" ? game?.home?.name : resultado === "P" ? game?.away?.name : null;
  return (
    <div
      {...props}
      className={className}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        padding: "12px 16px", borderTop: "1px solid #EFDCD2",
      }}
    >
      <span style={{
        width: 52, flexShrink: 0, textAlign: "center",
        color: "#7E7176", fontSize: 11.5, lineHeight: 1.3,
      }}>
        {dia} de {mes}
        <br />
        {anio}
      </span>
      <span style={{
        flex: 1, minWidth: 0, fontSize: 13.5, color: "#241D20", fontWeight: 700,
        display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap",
      }}>
        {game?.home?.name || "?"}
        <span style={{ color: "#7E7176", fontWeight: 500 }}>vs</span>
        {game?.away?.name || "?"}
      </span>
      <span style={{
        color: "#241D20", fontWeight: 800, fontSize: 14, flexShrink: 0,
        fontVariantNumeric: "tabular-nums",
      }}>
        {game?.home?.score ?? "-"}-{game?.away?.score ?? "-"}
      </span>
      {resultado ? (
        <span
          className={resultado === "E" ? "h2h-gana h2h-gana--empate" : "h2h-gana"}
          title={gana ? `Ganó ${gana}` : "Empate"}
        >
          {gana ? `Ganó ${gana}` : "Empate"}
        </span>
      ) : null}
    </div>
  );
}

export default function H2HSection({ home, away, h2h, theme, favs, onToggleFav, onOpenGame }) {
  return (
    <div className="sd-card" data-tab="h2h">
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        marginBottom: 10, flexWrap: "wrap",
      }}>
        <h3 style={{
          color: "#241D20", margin: 0, fontSize: 14, fontWeight: 800,
          letterSpacing: 0.2, display: "flex", alignItems: "center", gap: 8,
        }}>
          ⚔️ Historial y últimos partidos
        </h3>
        <span className="h2h-leyenda">
          {["G", "E", "P"].map((r) => (
            <span key={r}>
              <i style={{ background: COLOR_RESULTADO[r] }}>{r}</i>
              {NOMBRE_RESULTADO[r]}
            </span>
          ))}
        </span>
        {[home, away].filter(Boolean).map((t) => (
          <button
            key={t.id || t.name}
            onClick={() => onToggleFav?.(t)}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "5px 10px", borderRadius: 999,
              border: `1px solid ${favs?.[`equipo:${t.id}`] ? theme.accent : "#EFDCD2"}`,
              background: favs?.[`equipo:${t.id}`] ? `${theme.accent}18` : "#FFFFFF",
              color: favs?.[`equipo:${t.id}`] ? theme.accent : "#7E7176",
              cursor: "pointer", fontSize: 12,
            }}
            title={favs?.[`equipo:${t.id}`] ? "Quitar de favoritos" : "Seguir equipo"}
          >
            <span style={{ filter: favs?.[`equipo:${t.id}`] ? "none" : "grayscale(1)" }}>⭐</span>
            {t.short_name || t.name}
          </button>
        ))}
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        gap: 12,
      }}>
        <TarjetaEquipo
          team={home}
          juegos={home?.recent_games}
          label="Últimos partidos de"
          onOpen={onOpenGame}
        />
        <TarjetaEquipo
          team={away}
          juegos={away?.recent_games}
          label="Últimos partidos de"
          onOpen={onOpenGame}
        />
      </div>

      <div style={{
        background: "#F3E6DE", border: "1px solid #EFDCD2", borderRadius: 12,
        overflow: "hidden", marginTop: 12,
      }}>
        <h4 style={{
          margin: 0, padding: "15px 16px 12px",
          color: "#241D20", fontSize: 15, fontWeight: 800,
        }}>
          Enfrentamientos directos
        </h4>
        <div className="h2h-scroll" style={{ maxHeight: 470, overflowY: "auto" }}>
          {(h2h || []).length > 0 ? (
            h2h.map((g, i) => <FilaH2H key={g.id || i} game={g} onOpen={onOpenGame} />)
          ) : (
            <div style={{ padding: "18px 16px", color: "#7E7176", fontSize: 12, textAlign: "center" }}>
              No hay datos H2H disponibles
            </div>
          )}
        </div>
      </div>

      <p style={{
        margin: "10px 2px 0", color: "#7E7176", fontSize: 11.5,
        display: "flex", alignItems: "center", gap: 5,
      }}>
        👆 Toca un partido para ver sus estadísticas completas y alineaciones
      </p>
    </div>
  );
}
