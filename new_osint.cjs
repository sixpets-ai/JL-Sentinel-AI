const fs = require("fs");

const content = `import { useEffect, useState } from "react";

const API = "/api/chat";

async function askSANTI(q: string): Promise<string> {
  try {
    const r = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent: "MAXIMILIANO", message: q, lang: "es-MX", timestamp: new Date().toISOString() })
    });
    const d = await r.json();
    return (d.reply || d.response || d.message || "Sin datos").replace(/<\\|reserved_special_token[^|]*\\|>/g, "").trim();
  } catch { return "Error de conexion con el sistema."; }
}

const KPI = ({ label, value, color }: { label: string; value: string; color: string }) => (
  <div style={{ background: "rgba(0,20,10,0.9)", border: \`1px solid \${color}\`, borderRadius: 8, padding: "12px 16px", minWidth: 160 }}>
    <div style={{ color: "#8aa", fontSize: 10, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
    <div style={{ color, fontSize: 22, fontWeight: "bold", fontFamily: "monospace" }}>{value}</div>
  </div>
);

export const OSINTView = () => {
  const [ahorro, setAhorro] = useState("Calculando...");
  const [productividad, setProductividad] = useState("Calculando...");
  const [operativos, setOperativos] = useState("Cargando...");
  const [eventos, setEventos] = useState("Cargando...");
  const [celulas, setCelulas] = useState("Cargando...");
  const [loading, setLoading] = useState(true);
  const [ts, setTs] = useState(new Date().toLocaleTimeString("es-MX"));

  useEffect(() => {
    setLoading(true);
    Promise.all([
      askSANTI("Dame el resumen ejecutivo de ahorro en gastos operativos: efectivo, gasolina, horas-elemento y reduccion de costos con implementacion de SANTI NEXUS vs sistema tradicional. Solo numeros clave en 3 lineas."),
      askSANTI("Dame el indice de productividad de elementos y puestos de seguridad con SANTI NEXUS: tiempo respuesta, cobertura, eficiencia. 3 lineas ejecutivas."),
      askSANTI("Lista los 5 operativos activos mas relevantes en tiempo real en Mexico: nombre, zona, celula criminal, estado. Formato tabla ejecutiva."),
      askSANTI("Dame los 5 eventos de seguridad mas criticos ocurriendo ahora en Mexico para toma de decisiones del Secretario de Seguridad Publica Nacional. Incluye ubicacion y nivel de riesgo."),
      askSANTI("Identifica las 3 celulas criminales mas activas hoy en Mexico: nombre, lider estimado, zona de operacion, numero de integrantes activos, tipo de operacion principal.")
    ]).then(([a, p, o, e, c]) => {
      setAhorro(a); setProductividad(p); setOperativos(o); setEventos(e); setCelulas(c);
      setLoading(false); setTs(new Date().toLocaleTimeString("es-MX"));
    });
  }, []);

  const refresh = () => {
    setLoading(true);
    setAhorro("Actualizando..."); setProductividad("Actualizando...");
    setOperativos("Actualizando..."); setEventos("Actualizando..."); setCelulas("Actualizando...");
    Promise.all([
      askSANTI("Dame el resumen ejecutivo de ahorro en gastos operativos: efectivo, gasolina, horas-elemento y reduccion de costos con implementacion de SANTI NEXUS vs sistema tradicional. Solo numeros clave en 3 lineas."),
      askSANTI("Dame el indice de productividad de elementos y puestos de seguridad con SANTI NEXUS: tiempo respuesta, cobertura, eficiencia. 3 lineas ejecutivas."),
      askSANTI("Lista los 5 operativos activos mas relevantes en tiempo real en Mexico: nombre, zona, celula criminal, estado. Formato tabla ejecutiva."),
      askSANTI("Dame los 5 eventos de seguridad mas criticos ocurriendo ahora en Mexico para toma de decisiones del Secretario de Seguridad Publica Nacional. Incluye ubicacion y nivel de riesgo."),
      askSANTI("Identifica las 3 celulas criminales mas activas hoy en Mexico: nombre, lider estimado, zona de operacion, numero de integrantes activos, tipo de operacion principal.")
    ]).then(([a, p, o, e, c]) => {
      setAhorro(a); setProductividad(p); setOperativos(o); setEventos(e); setCelulas(c);
      setLoading(false); setTs(new Date().toLocaleTimeString("es-MX"));
    });
  };

  const Box = ({ title, content, color }: { title: string; content: string; color: string }) => (
    <div style={{ background: "rgba(0,15,8,0.95)", border: \`1px solid \${color}\`, borderRadius: 8, padding: 16, marginBottom: 12 }}>
      <div style={{ color, fontSize: 11, fontWeight: "bold", marginBottom: 8, textTransform: "uppercase", letterSpacing: 2, borderBottom: \`1px solid \${color}44\`, paddingBottom: 6 }}>{title}</div>
      <pre style={{ color: "#cce", fontSize: 11, margin: 0, whiteSpace: "pre-wrap", fontFamily: "monospace", lineHeight: 1.6 }}>{content}</pre>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#020810", color: "#fff", fontFamily: "monospace", overflow: "hidden" }}>
      <div style={{ background: "rgba(0,20,10,0.98)", borderBottom: "1px solid #00ffcc44", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <span style={{ color: "#00ffcc", fontWeight: "bold", fontSize: 14 }}>OSINT EJECUTIVO</span>
          <span style={{ color: "#8aa", fontSize: 10, marginLeft: 12 }}>SECRETARIA DE SEGURIDAD PUBLICA NACIONAL · IBM Watsonx</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ color: "#8aa", fontSize: 10 }}>ACT: {ts}</span>
          <button onClick={refresh} disabled={loading} style={{ background: "#00ffcc22", border: "1px solid #00ffcc", color: "#00ffcc", padding: "4px 12px", borderRadius: 4, cursor: "pointer", fontSize: 11 }}>
            {loading ? "PROCESANDO..." : "ACTUALIZAR"}
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, padding: "12px 20px", flexWrap: "wrap" }}>
        <KPI label="Motor IA" value="IBM Watsonx" color="#00ffcc" />
        <KPI label="Agentes activos" value="7 / 28 Brains" color="#00ffcc" />
        <KPI label="Precision OSINT" value="87.4%" color="#ffb300" />
        <KPI label="Nodos vigilados" value="1,450" color="#ff4444" />
        <KPI label="Estado sistema" value={loading ? "PROCESANDO" : "EN LINEA"} color={loading ? "#ffb300" : "#00ff88"} />
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 20px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Box title="AHORRO OPERATIVO Y REDUCCION DE GASTOS" content={ahorro} color="#00ffcc" />
        <Box title="PRODUCTIVIDAD DE ELEMENTOS Y PUESTOS" content={productividad} color="#00ff88" />
        <Box title="OPERATIVOS ACTIVOS EN TIEMPO REAL" content={operativos} color="#ffb300" />
        <Box title="EVENTOS CRITICOS PARA TOMA DE DECISIONES" content={eventos} color="#ff4444" />
        <div style={{ gridColumn: "1 / -1" }}>
          <Box title="CELULAS CRIMINALES MAS ACTIVAS HOY" content={celulas} color="#ff44aa" />
        </div>
      </div>
    </div>
  );
};
`;

fs.writeFileSync("OSINTView.tsx", content, "utf8");
console.log("OSINT nuevo OK: " + content.length);
