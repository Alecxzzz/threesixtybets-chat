import { useEffect, useState } from "react";
import { redeemCode, refreshSession, createPagaditoPayment } from "../services/api";
import Confianza from "./Confianza";
import Modal from "./Modal";

const PLANS = [
  { price: "$10", days: "15 dias", label: "PREMIUM", code: "plan15", perDay: "≈ $0.67 por día" },
  { price: "$15", days: "30 dias", label: "PREMIUM", code: "plan30", perDay: "≈ $0.50 por día" },
  { price: "$25", days: "60 dias", label: "PREMIUM", code: "plan60", perDay: "≈ $0.42 por día" },
];

const PAYMENT_METHODS = [
  {
    icon: "/payments/usdt.png",
    name: "USDT RED BEP20",
    value: "0xc80245be011abd92d58404943f9f34b769177a79",
  },
  {
    icon: "/payments/btc.png",
    name: "BTC RED BEP20",
    value: "0xc80245be011abd92d58404943f9f34b769177a79",
  },
  {
    icon: "/payments/ltc.png",
    name: "LTC RED BEP20",
    value: "0xc80245be011abd92d58404943f9f34b769177a79",
  },
  {
    icon: "/payments/binance.png",
    name: "BINANCE ID",
    value: "555983259 - A HollyWoodAlecxz",
  },
];

function planInicial() {
  try {
    const pedido = (new URLSearchParams(window.location.search).get("plan") || "").toLowerCase();
    return PLANS.some((p) => p.code === pedido) ? pedido : "";
  } catch {
    return "";
  }
}

function Credits({ session, onSessionRefresh }) {
  const [copied, setCopied] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [buying, setBuying] = useState("");
  const [planElegido, setPlanElegido] = useState(planInicial);

  // Estado del modal de notificacion
  const [modal, setModal] = useState({
    open: false,
    variant: "success",
    title: "",
    message: "",
  });

  // Mensaje de resultado al volver de Pagadito: ahora lo maneja App.jsx
  // globalmente para que aparezca en cualquier seccion, incluido el chat.
  useEffect(() => {
    if (!planElegido) return undefined;
    try {
      document.getElementById(`plan-${planElegido}`)?.scrollIntoView({ block: "nearest" });
    } catch {
      /* sin scroll disponible */
    }
    return undefined;
  }, [planElegido]);

  async function buy(plan) {
    if (!session) {
      setModal({
        open: true,
        variant: "error",
        title: "Inicia sesion",
        message: "Debes iniciar sesion para comprar un plan.",
      });
      return;
    }

    setPlanElegido(plan.code);
    setBuying(plan.code);
    try {
      const result = await createPagaditoPayment(session, plan.code);
      if (result?.checkout_url) {
        window.location.href = result.checkout_url;
        return;
      }
      throw new Error("No se recibio la URL de pago.");
    } catch (error) {
      let msg = error.message || "No se pudo iniciar el pago.";

      if (msg === "Failed to fetch") {
        msg =
          "No se pudo conectar con el servidor. Espera 30s e intenta de nuevo.";
      }

      setModal({
        open: true,
        variant: "error",
        title: "No se pudo iniciar el pago",
        message: msg,
      });
    } finally {
      setBuying("");
    }
  }

  async function copyValue(value, name) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(name);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      /* sin portapapeles: el usuario copia a mano */
    }
  }

  async function redeem(event) {
    event.preventDefault();

    if (!code.trim()) {
      setModal({
        open: true,
        variant: "error",
        title: "Falta el codigo",
        message: "Escribe tu codigo de canjeo para continuar.",
      });
      return;
    }

    setLoading(true);
    try {
      const result = await redeemCode(session, code.trim().toUpperCase());
      setCode("");

      // Recargar la sesion para que los dias se actualicen al instante
      // (sin necesidad de que el usuario actualice la pagina).
      try {
        const updated = await refreshSession(session);
        if (onSessionRefresh) onSessionRefresh(updated);
      } catch {
        // Si falla la recarga, no importa: el canje ya se hizo.
      }

      setModal({
        open: true,
        variant: "success",
        title: "✅ Codigo canjeado",
        message: `Se acreditaron ${result.days_added} dias a tu cuenta. Ya puedes usar todos los modelos, estadisticas y TV.`,
      });
    } catch (error) {
      let msg = error.message || "No se pudo canjear el codigo.";

      // "Failed to fetch" = el backend no respondio (CORS, caido, o sin internet)
      if (msg === "Failed to fetch") {
        msg =
          "No se pudo conectar con el servidor. Esto puede ser por:\n" +
          "• El servidor esta reiniciandose (espera 30s e intenta de nuevo)\n" +
          "• Problema de conexion a internet\n" +
          "• Bloqueo del navegador (CORS)";
      }

      setModal({
        open: true,
        variant: "error",
        title: "No se pudo canjear",
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="tool-page">
      <div className="tool-panel payments-panel">
        <h2>Compra y canjeo de creditos</h2>

        <p className="payment-note" style={{ textAlign: "left", marginBottom: 14 }}>
          <strong>Pago seguro con tarjeta.</strong> Elige tu plan y paga en
          Pagadito (crédito o débito). Los días se acreditan solos al confirmar
          el pago.
        </p>

        <div className="plans-grid">
          {PLANS.map((plan) => {
            const activo = planElegido === plan.code;
            return (
              <div
                id={`plan-${plan.code}`}
                className={`plan-card${activo ? " plan-seleccionado" : ""}`}
                key={plan.code}
                style={activo ? { outline: "2px solid #B85C42", outlineOffset: 2 } : undefined}
              >
                <strong>{plan.price}</strong>
                <span>
                  {plan.days} de {plan.label}
                </span>
                <small style={{ color: "#7E7176", fontSize: 11 }}>{plan.perDay}</small>
                <button
                  type="button"
                  className="plan-buy-btn"
                  disabled={buying === plan.code}
                  onClick={() => buy(plan)}
                >
                  {buying === plan.code ? "Redirigiendo..." : "💳 Pagar con tarjeta"}
                </button>
              </div>
            );
          })}
        </div>

        <div style={{ margin: "14px 0 6px" }}>
          <Confianza compacto />
        </div>

        <h3 className="section-title">Criptomonedas (pago manual)</h3>
        <p className="payment-note" style={{ textAlign: "left", marginBottom: 10 }}>
          Alternativa: envía el monto del plan a una de estas direcciones y
          comparte el comprobante con soporte para acreditar tus días. Puede
          tardar más que el pago con tarjeta.
        </p>
        <div className="payment-list">
          {PAYMENT_METHODS.map((method) => (
            <div className="payment-row" key={method.name}>
              <div className="payment-icon">
                <img src={method.icon} alt="" />
              </div>
              <div className="payment-copy">
                <strong>{method.name}</strong>
                <span>{method.value}</span>
              </div>
              <button
                type="button"
                onClick={() => copyValue(method.value, method.name)}
              >
                {copied === method.name ? "Copiado" : "Copiar"}
              </button>
            </div>
          ))}
        </div>

        <form className="redeem-panel" onSubmit={redeem}>
          <label>
            Canjear codigo
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="SIXTYBETS-XXXX-XXXX"
              autoComplete="off"
            />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Canjeando..." : "Canjear"}
          </button>
        </form>
      </div>

      <Modal
        open={modal.open}
        variant={modal.variant}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
      />
    </section>
  );
}

export default Credits;
