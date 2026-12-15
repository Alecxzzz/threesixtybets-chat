/**
 * Modal reutilizable: notificacion centrada con un boton "Aceptar".
 * Se usa para canje de codigos (exito / error) y para bloqueo premium.
 *
 * Props:
 *  - open: boolean (si mostrar o no)
 *  - title: string (titulo grande)
 *  - message: string (cuerpo del mensaje)
 *  - onClose: function (al tocar Aceptar o el overlay)
 *  - variant: "success" | "error" | "premium" (color del acento)
 *  - children: nodos extra (ej. precios y formas de pago)
 *  - acceptLabel: string (texto del boton, default "Aceptar")
 */
function Modal({
  open,
  title,
  message,
  onClose,
  variant = "success",
  children,
  acceptLabel = "Aceptar",
}) {
  if (!open) return null;

  const colors = {
    success: { accent: "#6F8F7A", bg: "#EFDCD2", border: "#6F8F7A" },
    error: { accent: "#6F8F7A", bg: "#EFDCD2", border: "#6F8F7A" },
    premium: { accent: "#B85C42", bg: "#FFFFFF", border: "#B85C42" },
  };
  const c = colors[variant] || colors.success;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        background: "rgba(184, 92, 66, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        boxSizing: "border-box",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "440px",
          background: "#F3E6DE",
          border: `1px solid ${c.border}`,
          borderRadius: "18px",
          padding: "28px 24px",
          boxShadow: `0 24px 70px rgba(184, 92, 66, 0.5), 0 0 30px ${c.accent}22`,
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          maxHeight: "85vh",
          overflowY: "auto",
          boxSizing: "border-box",
        }}
      >
        <h2 style={{ margin: 0, color: c.accent, fontSize: 22, fontWeight: 800, lineHeight: 1.2 }}>
          {title}
        </h2>

        {message && (
          <p style={{ margin: 0, color: "#241D20", fontSize: 15, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
            {message}
          </p>
        )}

        {children}

        <button
          onClick={onClose}
          style={{
            marginTop: 4,
            padding: "13px",
            border: "none",
            borderRadius: "12px",
            background: c.accent,
            color: "#FFFFFF",
            fontWeight: 800,
            fontSize: 16,
            cursor: "pointer",
            width: "100%",
          }}
        >
          {acceptLabel}
        </button>
      </div>
    </div>
  );
}

export default Modal;
