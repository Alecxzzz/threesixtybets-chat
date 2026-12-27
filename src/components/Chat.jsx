import { useEffect, useState } from "react";
import Message from "./Message";
import Input from "./Input";
import {
  AuthExpiredError,
  fetchChatCupo,
  loadChatMessages,
  saveChatMessage,
  sendChatMessage,
  enriquecerConDatos,
} from "../services/api";

// Saludo de bienvenida ROTATIVO y personalizado con el nombre del usuario.
const SALUDOS = [
  (u) => `Bienvenido ${u}, que tienes en mente para hoy?`,
  (u) => `Hola de nuevo ${u}, que partido analizamos hoy?`,
  (u) => `${u}, listo para buscar valor en los partidos de hoy?`,
  (u) => `Que gusto verte ${u}. Preguntame lo que quieras del mundo deportivo.`,
  (u) => `Adelante ${u}, escribe un partido y te doy el analisis completo.`,
  (u) => `Hola ${u}, el dia esta lleno de partidos. Cual te interesa?`,
  (u) => `Bienvenido ${u}, tus analisis y picks te esperan. Que buscamos hoy?`,
  (u) => `Nos alegra verte ${u}. Cual es el partido de tu interes hoy?`,
  (u) => `Bienvenido devuelta ${u}. Que parlay hay para hoy?`,
];

function mensajeBienvenida(session) {
  const usuario = session?.user?.username || "";
  const saludo = SALUDOS[Math.floor(Math.random() * SALUDOS.length)](usuario);
  return { role: "ai", text: saludo };
}
const MODELS = [
  { id: "you", name: "Demian tipster" },
  { id: "groq", name: "365AI Tipster" },
];

function horaReinicio(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "00:00";
  }
}

function avisoCupo(cupo) {
  const hora = horaReinicio(cupo?.reinicia_en);
  const limite = cupo?.limite ? `${cupo.limite} ` : "";
  return `Se terminaron tus ${limite}chats gratis de hoy. Se restablecen a las ${hora} (tu hora).`;
}

function Chat({ session }) {
  const [messages, setMessages] = useState(() => [mensajeBienvenida(session)]);
  const [value, setValue] = useState("");
  const [model, setModel] = useState("you");
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [cupo, setCupo] = useState(null);

  async function refrescarCupo() {
    try {
      const datos = await fetchChatCupo(session);
      if (datos) setCupo(datos);
    } catch {
      /* la cuota es informativa; el backend aplica el limite */
    }
  }

  useEffect(() => {
    refrescarCupo();
    // Solo al montar/cambiar de sesion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        let savedMessages = await loadChatMessages(session);
        if (!active) return;
        // Blindaje: si el backend devolvio algo inesperado (null, objeto,
        // string), normalizar a lista para no crashear el render.
        if (!Array.isArray(savedMessages)) {
          savedMessages = savedMessages?.messages || savedMessages?.items || [];
        }
        if (!Array.isArray(savedMessages)) savedMessages = [];

        setMessages(
          savedMessages.length ? savedMessages : [mensajeBienvenida(session)]
        );
      } catch (error) {
        if (!active) return;

        if (error instanceof AuthExpiredError) return;

        setMessages([
          mensajeBienvenida(session),
          {
            role: "ai",
            text: "No pude cargar tu historial: " + error.message,
          },
        ]);
      } finally {
        if (active) setHistoryLoading(false);
      }
    }

    loadHistory();

    return () => {
      active = false;
    };
  }, [session]);

  async function appendAndSave(message) {
    setMessages((prev) => [...prev, message]);

    try {
      await saveChatMessage(session, message);
    } catch (error) {
      if (error instanceof AuthExpiredError) return false;

      if ((error?.message || "").toLowerCase().includes("limite gratuito")) {
        setMessages((prev) => [
          ...prev,
          { role: "ai", text: `⏳ ${avisoCupo(cupo)}` },
        ]);
        refrescarCupo();
        return false;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "ai",
          text: "No pude guardar este mensaje en tu cuenta: " + error.message,
        },
      ]);
    }
    return true;
  }

  // Detecta los errores que vale la pena reintentar: timeout de You.com,
  // "Failed to fetch" (backend dormido), o el error "leyendo respuesta".
  function isRetryableError(error) {
    const msg = (error?.message || "").toLowerCase();
    const code = String(error?.code || "");
    return (
      msg === "failed to fetch" ||
      msg.includes("timeout") ||
      msg.includes("leyendo respuesta") ||
      msg.includes("error leyendo respuesta") ||
      code === "35" ||
      msg.includes("request timed out")
    );
  }

  async function send() {
    if (!value.trim() || loading || retrying) return;
    if (cupo && !cupo.premium && cupo.restantes === 0) return;

    const userMessage = { role: "user", text: value.trim() };
    setValue("");
    setLoading(true);
    const guardado = await appendAndSave(userMessage);
    if (guardado === false) {
      // Limite gratuito alcanzado: no gastamos la IA.
      setLoading(false);
      return;
    }
    refrescarCupo();

    const MAX_ATTEMPTS = 3;

    // ---- MOTOR DE BUSQUEDA: adjunta DATOS REALES del partido (si lo detecta) ----
    let mensajeParaIA = userMessage.text;
    try {
      const { mensaje: enriquecido, datos } = await enriquecerConDatos(userMessage.text);
      if (datos && enriquecido !== userMessage.text) {
        mensajeParaIA = enriquecido;
        setMessages((prev) => [
          ...prev,
          {
            role: "ai",
            text: `🔎 Datos reales cargados: ${datos.home} vs ${datos.away} (${datos.sport}). La IA respondera con informacion verificada.`,
          },
        ]);
      }
    } catch {
      // si el motor de datos falla, el chat sigue funcionando normal
    }

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        const text = await sendChatMessage({
          mensaje: mensajeParaIA,
          modelo: model,
        }, session);
        const aiMessage = { role: "ai", text };
        await appendAndSave(aiMessage);
        setLoading(false);
        setRetrying(false);
        return;
      } catch (error) {
        const lastAttempt = attempt === MAX_ATTEMPTS - 1;

        // Si NO es un error de timeout/reintentable, mostrar y salir.
        if (lastAttempt || !isRetryableError(error)) {
          setLoading(false);
          setRetrying(false);

          if ((error?.message || "").toLowerCase().includes("limite gratuito")) {
            setMessages((prev) => [
              ...prev,
              { role: "ai", text: `⏳ ${avisoCupo(cupo)}` },
            ]);
            refrescarCupo();
            return;
          }

          const isFailFetch = error?.message === "Failed to fetch";
          setMessages((prev) => [
            ...prev,
            {
              role: "ai",
              text:
                lastAttempt
                  ? "No pude obtener la respuesta tras varios intentos (timeout). Intenta de nuevo o cambia de modelo."
                  : isFailFetch
                    ? "No pude conectar con el backend. Revisa que el backend este desplegado y que la URL de la API este bien configurada."
                    : "Error real: " + error.message,
            },
          ]);
          return;
        }

        // Timeout / error de You.com -> mostrar "Reintentando..." y volver
        // a "Analizando partido" en el siguiente intento.
        setLoading(false);
        setRetrying(true);
        await new Promise((r) => setTimeout(r, 3000));
        setRetrying(false);
        setLoading(true);
      }
    }

    setLoading(false);
    setRetrying(false);
  }

  const agotado = Boolean(cupo && !cupo.premium && cupo.restantes === 0);

  return (
    <section className="chat">
      <div className="messages">
        {historyLoading && (
          <div className="thinking-card">
            <div className="thinking-title">Cargando historial</div>
            <div className="thinking-text">
              Recuperando las busquedas visibles de las ultimas 24 horas
              <span className="dots">...</span>
            </div>
            <div className="shimmer-line"></div>
            <div className="shimmer-line short"></div>
          </div>
        )}

        {messages.map((m, i) => (
          <Message
            key={m?.id || `${i}-${String(m?.role || "x")}`}
            role={m?.role || "ai"}
            text={typeof m?.text === "string" ? m.text : m?.text?.text || String(m?.text ?? "")}
            animate={i === messages.length - 1 && m?.role === "ai" && !loading}
          />
        ))}

        {loading && (
          <div className="thinking-card">
            <div className="thinking-title">Analizando partido</div>
            <div className="thinking-text">
              Consultando datos web y preparando el analisis
              <span className="dots">...</span>
            </div>
            <div className="shimmer-line"></div>
            <div className="shimmer-line short"></div>
          </div>
        )}

        {retrying && (
          <div className="thinking-card">
            <div className="thinking-title" style={{ color: "#B85C42" }}>
              Reintentando...
            </div>
            <div className="thinking-text">
              La conexion tardo demasiado. Reintentando el analisis
              <span className="dots">...</span>
            </div>
            <div className="shimmer-line"></div>
            <div className="shimmer-line short"></div>
          </div>
        )}
      </div>

      <div className="composer">
        {agotado ? (
          <div
            role="status"
            style={{
              margin: "0 0 8px", padding: "10px 12px", borderRadius: 10,
              background: "rgba(184, 92, 66, 0.08)",
              border: "1px solid rgba(184, 92, 66, 0.35)",
              color: "#241D20", fontSize: 12.5, lineHeight: 1.5,
              textAlign: "center",
            }}
          >
            <strong>Se terminaron tus chats gratis de hoy.</strong>{" "}
            Se restablecen a las {horaReinicio(cupo?.reinicia_en)} (tu hora).{" "}
            <a href="/?page=credits" style={{ color: "#B85C42", fontWeight: 800 }}>
              Ver planes
            </a>
          </div>
        ) : (
          <>
            {cupo && !cupo.premium && cupo.restantes !== null ? (
              <div style={{
                fontSize: 11.5, color: "#7E7176", textAlign: "center", margin: "0 0 6px",
              }}>
                Chats gratis restantes hoy: {cupo.restantes} de {cupo.limite}
              </div>
            ) : null}
            <Input
              value={value}
              setValue={setValue}
              onSend={send}
              loading={loading}
            />

            <div className="chat-toolbar">
              <label>
                Modelo
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  disabled={loading}
                >
                  {MODELS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}

        {/* Aviso legal del chat: la IA puede equivocarse y sus respuestas no
            son una garantia ni una invitacion a apostar. */}
        <p style={{
          margin: "8px 2px 0", fontSize: 11, lineHeight: 1.5, color: "#7E7176",
        }}>
          La IA puede equivocarse: verifica cuotas, alineaciones y resultados en la
          fuente oficial. Solo mayores de 18 años.{" "}
          <a href="/terminos" style={{ color: "#6F8F7A" }}>Términos</a> ·{" "}
          <a href="/privacidad" style={{ color: "#6F8F7A" }}>Privacidad</a>
        </p>
      </div>
    </section>
  );
}

export default Chat;
