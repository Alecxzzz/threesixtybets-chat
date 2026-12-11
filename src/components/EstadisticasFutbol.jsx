import { useState, useEffect } from "react";
import { Calendar, Play } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export default function EstadisticasFutbol() {
  const [partidos, setPartidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fechaBase, setFechaBase] = useState(() => new Date());
  const [filtro] = useState("todos");
  const [fechasRapidas] = useState(() => {
    const hoy = new Date();
    const dia = 86400000;
    return {
      ayer: new Date(hoy.getTime() - dia).toISOString().split("T")[0],
      hoy: hoy.toISOString().split("T")[0],
      manana: new Date(hoy.getTime() + dia).toISOString().split("T")[0],
    };
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/partidos?fechaBase=${fechaBase.toISOString()}`);
        if (!res.ok) throw new Error("Error");
        setPartidos(await res.json());
      } catch { setError("No se pudieron cargar los partidos"); }
      finally { setLoading(false); }
    };
    load();
  }, [fechaBase]);

  const filtrar = p =>
    (filtro === "todos") ||
    (filtro === "vivos" && (p.jugando || p.en_transmision)) ||
    (filtro === "terminados" && p.terminado);

  const agrupar = partidos.filter(filtrar).reduce((acc, p) => {
    const fecha = p.fecha?.split("T")[0] || "Sin fecha";
    (acc[fecha] = acc[fecha] || []).push(p);
    return acc;
  }, {});

  const fechas = Object.keys(agrupar).sort();

  const contar = lista => ({
    en_vivo: lista.filter(p => p.jugando || p.en_transmision).length,
    terminados: lista.filter(p => p.terminado).length,
    programados: lista.filter(p => !p.terminado && !p.jugando && !p.en_transmision).length,
  });

  return (
    <div style={{ minHeight: "100vh", background: "#0f1117", color: "#e6edf3" }}>
      <header style={{ padding: "20px 0", maxWidth: "1200px", margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="14" fill="#dc2626" opacity="0.2" />
                <circle cx="16" cy="16" r="10" fill="#dc2626" opacity="0.1" />
                <circle cx="16" cy="16" r="6" fill="#dc2626" opacity="0.15" />
                <circle cx="16" cy="16" r="2" fill="#dc2626" />
              </svg>
              Estadísticas de Fútbol
            </h1>
            <p style={{ color: "#8b95a1", fontSize: 14, margin: "4px 0 0" }}>Partidos de ayer, hoy y mañana</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Calendar size={18} style={{ color: "#8b95a1" }} />
              <select
                value={fechaBase.toISOString().split("T")[0]}
                onChange={e => setFechaBase(new Date(e.target.value))}
                style={{ background: "#1c1510", color: "#e6edf3", border: "1px solid #334155", borderRadius: 8, padding: "8px 12px", fontSize: 14, cursor: "pointer", outline: "none" }}
              >
                <option value={fechasRapidas.ayer}>Ayer</option>
                <option value={fechasRapidas.hoy}>Hoy</option>
                <option value={fechasRapidas.manana}>Mañana</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "24px 0 40px" }}>
        {error && <div style={{ background: "#7f1d1d", color: "#fca5a5", padding: 12, borderRadius: 8, marginBottom: 16 }}>Error: {error}</div>}
        {loading && <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "200px", color: "#8b95a1" }}>Cargando...</div>}

        {!loading && fechas.length === 0 && (
          <div style={{ textAlign: "center", padding: 40, background: "#1c1510", borderRadius: 12, color: "#8b95a1" }}>
            <p style={{ fontSize: 16 }}>No hay partidos para la fecha seleccionada.</p>
          </div>
        )}

        {!loading && fechas.map(fecha => {
          const lista = agrupar[fecha];
          const stats = contar(lista);
          return (
            <section key={fecha}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: "#1c1510", borderRadius: 12, marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Calendar size={18} />
                  <span style={{ fontWeight: 600 }}>{stats.en_vivo} en vivo · {stats.terminados} terminados · {stats.programados} programados · {lista.length} total</span>
                </div>
                <span style={{ color: "#8b95a1", fontSize: 13 }}>{fecha}</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
                {lista.map(p => {
                  const estado = p.terminado ? 3 : (p.jugando || p.en_transmision) ? 2 : (p.enplazamiento ? 1 : 0);
                  const label = ["Programado", "Plazamiento", "En vivo", "Terminado"][estado];
                  const color = estado === 2 ? "#ef4444" : estado === 1 ? "#f59e0b" : estado === 3 ? "#22c55e" : "#64748b";
                  const emoji = { 0: "⚪", 1: "🔶", 2: "🔴", 3: "🟢" }[estado];

                  return (
                    <article key={p.id} style={{
                      background: "#1c1510", border: `1px solid ${color}40`, borderRadius: 12, padding: 16,
                      borderLeft: `4px solid ${color}`, transition: "border-color 0.3s"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 999, background: `${color}20`, color: color, fontSize: 11, fontWeight: 600 }}>
                              {emoji} {label}
                            </span>
                            <span style={{ color: "#8b95a1", fontSize: 12 }}>{p.fecha} · {p.hora}</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
                              <div style={{ width: 40, height: 40, borderRadius: "50%", background: "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 13 }}>{p.equipo_local?.charAt(0).toUpperCase()}</div>
                              <div style={{ flex: 1 }}>
                                <div style={{ color: "#e6edf3", fontWeight: 600, fontSize: 15 }}>{p.equipo_local}</div>
                                <div style={{ color: "#8b95a1", fontSize: 12 }}>Local</div>
                              </div>
                            </div>
                            {p.marcador && (
                              <div style={{ textAlign: "center", padding: "8px 16px", background: "#0f1117", borderRadius: 8, fontWeight: 700, fontSize: 18, color: "#e6edf3", minWidth: 60 }}>{p.marcador}</div>
                            )}
                            <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
                              <div style={{ width: 40, height: 40, borderRadius: "50%", background: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 13 }}>{p.equipo_visitante?.charAt(0).toUpperCase()}</div>
                              <div style={{ flex: 1 }}>
                                <div style={{ color: "#e6edf3", fontWeight: 600, fontSize: 15 }}>{p.equipo_visitante}</div>
                                <div style={{ color: "#8b95a1", fontSize: 12 }}>Visitante</div>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
                          <button style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #334155", background: "#1c1510", color: "#e6edf3", fontSize: 12, cursor: "pointer" }}>Ver detalles</button>
                          {p.en_transmision && <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#ef4444", fontSize: 11 }}><Play size={10} /> EN VIVO</div>}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
