import { useEffect, useState } from "react";
import { fetchConfianza } from "../services/api";

/**
 * Bloque de confianza para pagar: resultados verificables (los mismos del
 * dashboard), pago con tarjeta y soporte visible. Se usa en la portada,
 * /espn-gratis y en los avisos de cupo agotado.
 */
export default function Confianza({ dark = false, compacto = false, style }) {
  const [datos, setDatos] = useState(null);

  useEffect(() => {
    let vivo = true;
    fetchConfianza().then((d) => {
      if (vivo) setDatos(d);
    });
    return () => { vivo = false; };
  }, []);

  const color = dark ? "#CFE2D3" : "#7E7176";
  const fuerte = dark ? "#FFE9B0" : "#241D20";
  const borde = dark ? "rgba(242, 193, 78, 0.35)" : "#F2DACD";
  const fondo = dark ? "rgba(9, 36, 24, 0.55)" : "#F8F1EC";

  const lineas = [];
  if (datos?.resueltos > 0) {
    lineas.push(`✅ ${datos.aciertos} aciertos verificados de ${datos.resueltos} (${datos.porcentaje}%)`);
  } else {
    lineas.push("✅ Resultados de los picks publicados en el dashboard");
  }
  lineas.push(`💳 ${datos?.pago_seguro || "Pago seguro con tarjeta (Pagadito)"}`);
  lineas.push(`✉️ Soporte: ${datos?.soporte || "3sixtybets@gmail.com"}`);

  return (
    <div
      style={{
        display: "flex", flexWrap: "wrap", gap: compacto ? "4px 12px" : "6px 16px",
        alignItems: "center", justifyContent: "center",
        padding: compacto ? "8px 10px" : "10px 12px",
        borderRadius: 10, border: `1px solid ${borde}`, background: fondo,
        color, fontSize: compacto ? 11.5 : 12.5, lineHeight: 1.45,
        ...style,
      }}
    >
      {lineas.map((linea) => (
        <span key={linea} style={{ color: fuerte, opacity: 0.92 }}>{linea}</span>
      ))}
    </div>
  );
}
