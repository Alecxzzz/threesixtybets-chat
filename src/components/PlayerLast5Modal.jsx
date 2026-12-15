import { useEffect, useState } from "react";
import { fetchPlayerLast5, getStoredSession } from "../services/api";
import Modal from "./Modal";

export default function PlayerLast5Modal({ player, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const session = getStoredSession();
        const result = await fetchPlayerLast5(
          player.sport,
          player.id,
          player.season,
          session,
          { league: player.league, teamIds: player.teamIds }
        );
        if (!cancelled) {
          if (result?.error) {
            setError(true);
          } else {
            setData(result);
          }
        }
      } catch (e) {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [player]);

  const closeOnEsc = (e) => {
    if (e.key === "Escape") onClose();
  };

  return (
    <Modal open={true} onClose={onClose}>
      <div
        style={{
          background: "#F3E6DE",
          borderRadius: 12,
          padding: 20,
          maxWidth: 520,
          maxHeight: "85vh",
          overflowY: "auto",
          position: "relative",
          outline: "none",
        }}
        tabIndex={-1}
        onKeyDown={closeOnEsc}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          {player.headshot && (
            <img
              src={player.headshot}
              alt={player.name}
              width={48}
              height={48}
              style={{ borderRadius: "50%", objectFit: "cover" }}
            />
          )}
          <div>
            <h3 style={{ margin: 0, color: "#241D20", fontSize: 18 }}>
              Últimas 5 actuaciones
            </h3>
            <p style={{ margin: 0, color: "#7E7176", fontSize: 13 }}>
              {player.name}
            </p>
          </div>
        </div>

        {loading && (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#7E7176" }}>
            <div className="spinner" style={{
              border: "3px solid #EFDCD2",
              borderTop: "3px solid #B85C42",
              borderRadius: "50%",
              width: 32,
              height: 32,
              margin: "0 auto 12px",
              animation: "spin 1s linear infinite"
            }}></div>
            Cargando últimas actuaciones...
          </div>
        )}

        {error && !loading && (
          <div style={{
            padding: "20px",
            textAlign: "center",
            color: "#6F8F7A",
            fontSize: 13
          }}>
            No se pudieron cargar las estadísticas del jugador.
          </div>
        )}

        {data && !loading && !error && (
          <div style={{ overflowX: "auto" }}>
            {(data.last_5_games?.length || 0) === 0 ? (
              <div style={{ padding: "20px", textAlign: "center", color: "#7E7176", fontSize: 13 }}>
                No hay estadísticas disponibles para este jugador todavía.
              </div>
            ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ color: "#7E7176" }}>
                  <th style={{ padding: "6px 8px", textAlign: "left", borderBottom: "1px solid #EFDCD2" }}>Fecha</th>
                  <th style={{ padding: "6px 8px", textAlign: "left", borderBottom: "1px solid #EFDCD2" }}>Rival</th>
                  <th style={{ padding: "6px 8px", textAlign: "left", borderBottom: "1px solid #EFDCD2" }}>Stats</th>
                </tr>
              </thead>
              <tbody>
                {data.last_5_games?.map((g, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #FFFFFF" }}>
                    <td style={{ padding: "6px 8px", color: "#241D20" }}>
                      {new Date(g.date).toLocaleDateString("es-AR", {
                        day: "numeric",
                        month: "short"
                      })}
                    </td>
                    <td style={{ padding: "6px 8px", color: "#B85C42" }}>{g.opponent}</td>
                    <td style={{ padding: "6px 8px", color: "#7E7176" }}>
                      {Object.entries(g.stats || {})
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        )}

        <button
          onClick={onClose}
          style={{
            marginTop: 16,
            width: "100%",
            padding: "8px",
            background: "#6F8F7A",
            color: "#FFFFFF",
            border: "none",
            borderRadius: 6,
            fontSize: 13,
            cursor: "pointer",
            transition: "background .2s"
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = "#6F8F7A"}
          onMouseLeave={(e) => e.currentTarget.style.background = "#6F8F7A"}
        >
          Cerrar
        </button>
      </div>
    </Modal>
  );
}
