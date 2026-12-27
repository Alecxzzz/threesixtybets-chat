import { useEffect } from "react";
import Confianza from "../components/Confianza";

/**
 * Portada publica: el visitante decide si mira el partido gratis, entra a su
 * cuenta o crea una. No se le manda de frente al registro ni al dashboard.
 */
export default function Landing({ onEntrar, onCrearCuenta }) {
  useEffect(() => {
    const previo = document.title;
    document.title = "3SIXTYBETS AI - partido gratis, chat con IA y estadísticas";
    return () => { document.title = previo; };
  }, []);

  const puntos = [
    {
      icono: "📺",
      titulo: "Partido en vivo gratis",
      texto: "Mira el partido destacado del día sin cuenta y sin pagar.",
    },
    {
      icono: "💬",
      titulo: "Chat con IA",
      texto: "Analiza partidos con datos reales. Incluye consultas gratis cada día.",
    },
    {
      icono: "📊",
      titulo: "Estadísticas y picks",
      texto: "Resultados, cuotas y pronósticos con seguimiento verificable.",
    },
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg, #FBF7F2 0%, #F3E6DE 48%, #DDE7DE 100%)",
      color: "#241D20",
      fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
      display: "flex", flexDirection: "column",
    }}>
      <header style={{
        maxWidth: 1040, width: "100%", margin: "0 auto", padding: "18px 18px 0",
        display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
      }}>
        <img src="/logo.png" alt="3SIXTYBETS AI" width={42} height={42} style={{ borderRadius: 12 }} />
        <strong style={{ fontSize: 17, letterSpacing: 0.2 }}>3SIXTYBETS AI</strong>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            onClick={onEntrar}
            style={{
              padding: "9px 14px", borderRadius: 10, border: "1px solid #6F8F7A",
              background: "transparent", color: "#3F5D4B", fontWeight: 700,
              fontSize: 13.5, cursor: "pointer",
            }}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={onCrearCuenta}
            style={{
              padding: "9px 14px", borderRadius: 10, border: "1px solid #B85C42",
              background: "#B85C42", color: "#FFFFFF", fontWeight: 800,
              fontSize: 13.5, cursor: "pointer",
            }}
          >
            Crear cuenta
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 1040, width: "100%", margin: "0 auto", padding: "38px 18px 24px", flex: 1 }}>
        <section style={{ textAlign: "center", maxWidth: 720, margin: "0 auto" }}>
          <div style={{
            display: "inline-block", padding: "5px 12px", borderRadius: 999,
            background: "rgba(184, 92, 66, 0.10)", color: "#8A3F2C",
            fontSize: 11.5, fontWeight: 800, letterSpacing: 0.8, marginBottom: 14,
          }}>
            TV EN VIVO · CHAT CON IA · ESTADÍSTICAS
          </div>
          <h1 style={{ margin: "0 0 12px", fontSize: "clamp(30px, 6vw, 50px)", lineHeight: 1.08, letterSpacing: -0.8 }}>
            Todo el deporte,{" "}
            <span style={{ color: "#B85C42" }}>sin complicaciones.</span>
          </h1>
          <p style={{ margin: "0 auto 22px", maxWidth: 560, color: "#6B5F63", fontSize: 16, lineHeight: 1.6 }}>
            Mira el partido gratis del día, consulta estadísticas y analiza con IA.
            Empieza por lo gratis y decide después si quieres más.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <a
              href="/espn-gratis"
              style={{
                padding: "13px 22px", borderRadius: 12, textDecoration: "none",
                background: "#6F8F7A", color: "#FFFFFF", fontWeight: 800, fontSize: 14.5,
              }}
            >
              ▶ Ver partido gratis
            </a>
            <button
              type="button"
              onClick={onCrearCuenta}
              style={{
                padding: "13px 22px", borderRadius: 12, border: "1px solid #6F8F7A",
                background: "rgba(255, 255, 255, 0.55)", color: "#3F5D4B",
                fontWeight: 800, fontSize: 14.5, cursor: "pointer",
              }}
            >
              Probar el chat gratis
            </button>
          </div>
        </section>

        <section style={{
          display: "grid", gap: 12, marginTop: 34,
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        }}>
          {puntos.map((p) => (
            <div key={p.titulo} style={{
              background: "rgba(255, 255, 255, 0.72)", border: "1px solid #EAD9CE",
              borderRadius: 14, padding: "16px 16px 15px", textAlign: "left",
            }}>
              <div style={{ fontSize: 24 }}>{p.icono}</div>
              <div style={{ margin: "6px 0 4px", fontWeight: 800, fontSize: 14.5 }}>{p.titulo}</div>
              <div style={{ color: "#7E7176", fontSize: 13, lineHeight: 1.5 }}>{p.texto}</div>
            </div>
          ))}
        </section>

        <section style={{ marginTop: 26 }}>
          <Confianza />
        </section>

        <p style={{
          margin: "22px auto 0", maxWidth: 620, textAlign: "center",
          color: "#8A7D81", fontSize: 11.5, lineHeight: 1.5,
        }}>
          La IA puede equivocarse: verifica cuotas y resultados en la fuente oficial.
          Solo para mayores de 18 años. Si apuestas, hazlo de forma responsable.
        </p>
      </main>

      <footer style={{
        maxWidth: 1040, width: "100%", margin: "0 auto", padding: "14px 18px 22px",
        display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center",
        fontSize: 12, color: "#7E7176",
      }}>
        <a href="/terminos" style={{ color: "#6F8F7A", fontWeight: 700 }}>Términos y Condiciones</a>
        <a href="/privacidad" style={{ color: "#6F8F7A", fontWeight: 700 }}>Política de Privacidad</a>
        <a href="mailto:3sixtybets@gmail.com" style={{ color: "#6F8F7A", fontWeight: 700 }}>Soporte</a>
      </footer>
    </div>
  );
}
