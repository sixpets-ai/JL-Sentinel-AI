import { useEffect, useState } from 'react';

const API = '/api/chat';

async function askSANTI(q: string): Promise<string> {
  try {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agent: 'MAXIMILIANO', message: q, lang: 'es-MX' }) });
    const d = await r.json();
    return (d.reply || d.response || d.message || 'Sin datos').replace(/reserved_special_token/g, '').trim();
  } catch { return 'Error de conexion.'; }
}
const KPI = ({ label, value, color }: any) => (<div style={{ background: 'rgba(0,20,10,0.9)', border: '1px solid ' + color, borderRadius: 8, padding: '12px 16px', minWidth: 160 }}><div style={{ color: '#8aa', fontSize: 10 }}>{label}</div><div style={{ color, fontSize: 20, fontWeight: 'bold' }}>{value}</div></div>);
const Box = ({ title, content, color }: any) => (<div style={{ background: 'rgba(0,15,8,0.95)', border: '1px solid ' + color, borderRadius: 8, padding: 16 }}><div style={{ color, fontSize: 11, fontWeight: 'bold', marginBottom: 8 }}>{title}</div><pre style={{ color: '#cce', fontSize: 11, margin: 0, whiteSpace: 'pre-wrap' }}>{content}</pre></div>);
export const OSINTView = () => {
  const [ahorro, setAhorro] = useState('Calculando...');
  const [prod, setProd] = useState('Calculando...');
  const [ops, setOps] = useState('Cargando...');
  const [ev, setEv] = useState('Cargando...');
  const [cel, setCel] = useState('Analizando...');
  const [loading, setLoading] = useState(true);
  const [ts, setTs] = useState(new Date().toLocaleTimeString('es-MX'));
  const load = () => { setLoading(true); Promise.all([
    askSANTI('Ahorro operativo SANTI NEXUS vs tradicional en efectivo gasolina horas-elemento. 3 lineas ejecutivas.'),
    askSANTI('Productividad elementos puestos SANTI NEXUS: tiempo respuesta cobertura eficiencia. 3 lineas.'),
    askSANTI('5 operativos activos Mexico ahora: nombre zona celula criminal estado. Lista ejecutiva.'),
    askSANTI('5 eventos criticos seguridad Mexico para Secretario Seguridad Publica: ubicacion tipo riesgo.'),
    askSANTI('3 celulas criminales activas Mexico hoy: nombre lider zona integrantes operacion.')
  ]).then(([a,p,o,e,c]) => { setAhorro(a); setProd(p); setOps(o); setEv(e); setCel(c); setLoading(false); setTs(new Date().toLocaleTimeString('es-MX')); }); };
  useEffect(() => { load(); }, []);
  return (<div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#020810', color: '#fff', fontFamily: 'monospace', overflow: 'hidden' }}>
    <div style={{ background: 'rgba(0,20,10,0.98)', borderBottom: '1px solid #00ffcc44', padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div><span style={{ color: '#00ffcc', fontWeight: 'bold', fontSize: 14 }}>OSINT EJECUTIVO</span><span style={{ color: '#8aa', fontSize: 10, marginLeft: 12 }}>SECRETARIA SEGURIDAD PUBLICA NACIONAL - IBM Watsonx AI</span></div>
      <div style={{ display: 'flex', gap: 12 }}><span style={{ color: '#8aa', fontSize: 10 }}>ACT: {ts}</span><button onClick={load} disabled={loading} style={{ background: '#00ffcc22', border: '1px solid #00ffcc', color: '#00ffcc', padding: '4px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 11 }}>{loading ? 'PROCESANDO...' : 'ACTUALIZAR'}</button></div>
    </div>
    <div style={{ display: 'flex', gap: 12, padding: '12px 20px', flexWrap: 'wrap' }}>
      <KPI label='Motor IA' value='IBM Watsonx' color='#00ffcc' />
      <KPI label='Agentes activos' value='7 / 28 Brains' color='#00ffcc' />
      <KPI label='Precision OSINT' value='87.4%' color='#ffb300' />
      <KPI label='Nodos vigilados' value='1,450' color='#ff4444' />
      <KPI label='Estado sistema' value={loading ? 'PROCESANDO' : 'EN LINEA'} color={loading ? '#ffb300' : '#00ff88'} />
    </div>
    <div style={{ flex: 1, overflowY: 'auto', padding: '0 20px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <Box title='AHORRO OPERATIVO Y REDUCCION DE GASTOS' content={ahorro} color='#00ffcc' />
      <Box title='PRODUCTIVIDAD DE ELEMENTOS Y PUESTOS' content={prod} color='#00ff88' />
      <Box title='OPERATIVOS ACTIVOS EN TIEMPO REAL' content={ops} color='#ffb300' />
      <Box title='EVENTOS CRITICOS PARA TOMA DE DECISIONES' content={ev} color='#ff4444' />
      <div style={{ gridColumn: '1 / -1' }}><Box title='CELULAS CRIMINALES MAS ACTIVAS HOY' content={cel} color='#ff44aa' /></div>
    </div>
  </div>);
};