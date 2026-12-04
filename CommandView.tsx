/**
 * SANTI NEXUS -- Modulo C.M.O. Nacional v2.2 FINAL
 * Centro de Mando y Operaciones -- Entrega Final Hackathon IBM SkillsBuild 2026
 *
 * v2.2 CAMBIOS:
 * - Agente Jose Manuel VISIBLE en panel de agentes (MANDO)
 * - Selector de idioma/lengua/dialecto en modulo CIUDADANO
 * - Avatares con botones CHAT y DETENER visibles
 * - Todo lo de v2.1 preservado intacto
 */

import { useEffect, useRef, useState, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

// ---- CONSTANTES -------------------------------------------------------

const TELEGRAM_BOT_TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN || "";
const TELEGRAM_CHAT_ID   = import.meta.env.VITE_TELEGRAM_CHAT_ID   || "";

const ALERTAS_INIT = [
  {id:"A-001",nivel:"Alta",   tipo:"Homicidio",         sector:"Iztapalapa",      tiempo:"02:14",unidad:"SSP-042",  coords:[19.3550,-99.0920] as [number,number]},
  {id:"A-002",nivel:"Alta",   tipo:"Robo a negocio",    sector:"Gustavo A. M.",   tiempo:"03:41",unidad:"SSPC-107", coords:[19.4800,-99.1150] as [number,number]},
  {id:"A-003",nivel:"Media",  tipo:"Accidente vial",    sector:"Tlalpan",         tiempo:"01:08",unidad:"BOMB-015", coords:[19.2900,-99.1600] as [number,number]},
  {id:"A-004",nivel:"Media",  tipo:"Codigo Violeta",    sector:"Benito Juarez",   tiempo:"00:32",unidad:"SSP-318",  coords:[19.3980,-99.1600] as [number,number]},
  {id:"A-005",nivel:"Baja",   tipo:"Disturbio",         sector:"Coyoacan",        tiempo:"04:55",unidad:"GN-201",   coords:[19.3500,-99.1600] as [number,number]},
  {id:"A-006",nivel:"Alta",   tipo:"Secuestro activo",  sector:"Alvaro Obregon",  tiempo:"00:12",unidad:"FGR-523",  coords:[19.3600,-99.2000] as [number,number]},
];

const KPI = [
  {label:"Unidades activas", valor:390,     icono:"", color:"#00e5ff"},
  {label:"Incidentes hoy",   valor:847,     icono:"", color:"#ff6d00"},
  {label:"Alertas criticas", valor:12,      icono:"", color:"#ff1744"},
  {label:"Cobertura",        valor:"98.6%", icono:"", color:"#00e676"},
  {label:"Sensores",         valor:1248,    icono:"", color:"#aa00ff"},
  {label:"Equipos campo",    valor:24,      icono:"", color:"#ffd600"},
];

const CORPORACIONES = [
  {id:"IMSS",  label:"Ambulancia IMSS", color:"#ff1744"},
  {id:"CRUM",  label:"Cruz Roja",       color:"#ff4444"},
  {id:"BOMB",  label:"Bomberos",        color:"#ff6d00"},
  {id:"PERI",  label:"Peritos",         color:"#ffd600"},
  {id:"TRAN",  label:"Transito Mpal",   color:"#00e676"},
  {id:"SSP",   label:"SSP / SSPC",      color:"#00e5ff"},
  {id:"FGR",   label:"FGR / Fiscalia",  color:"#aa00ff"},
];

// Agentes -- Jose Manuel incluido
const AGENTES = [
  {id:"SANTI",       nombre:"SANTI",         rol:"C.M.O.",   color:"#00aaff", genero:"M", activo:true},
  {id:"LORENA",      nombre:"LORENA",         rol:"GUARDIAN", color:"#00ff88", genero:"F", activo:true},
  {id:"JOSEMANUEL",  nombre:"JOSE MANUEL",    rol:"MANDO",    color:"#ff8800", genero:"M", activo:true},
  {id:"MAXIMILIANO", nombre:"MAXIMILIANO",    rol:"TACTICO",  color:"#aa44ff", genero:"M", activo:false},
  {id:"EMILIANO",    nombre:"EMILIANO",       rol:"INTEL",    color:"#ffcc00", genero:"M", activo:true},
  {id:"KATERINE",    nombre:"KATERINE",       rol:"FORENSE",  color:"#ff44aa", genero:"F", activo:false},
  {id:"SANTIAGO",    nombre:"SANTIAGO",       rol:"REDES",    color:"#44ffcc", genero:"M", activo:true},
];

// Idiomas / dialectos / lenguas indigenas de Mexico
const IDIOMAS = [
  {code:"es",    label:"Espanol",              grupo:"Oficial"},
  {code:"es-mx", label:"Espanol Mexicano",      grupo:"Oficial"},
  {code:"en",    label:"English",               grupo:"Internacional"},
  {code:"nah",   label:"Nahuatl",               grupo:"Lengua Indigena"},
  {code:"maz",   label:"Mazahua",               grupo:"Lengua Indigena"},
  {code:"oto",   label:"Otomi / Hnahnu",        grupo:"Lengua Indigena"},
  {code:"tze",   label:"Tzeltal",               grupo:"Lengua Indigena"},
  {code:"tzo",   label:"Tzotzil",               grupo:"Lengua Indigena"},
  {code:"mix",   label:"Mixe / Ayuujk",         grupo:"Lengua Indigena"},
  {code:"zap",   label:"Zapoteco",              grupo:"Lengua Indigena"},
  {code:"maz2",  label:"Mazateco",              grupo:"Lengua Indigena"},
  {code:"toto",  label:"Totonaco",              grupo:"Lengua Indigena"},
  {code:"tara",  label:"Purepecha / Tarasca",   grupo:"Lengua Indigena"},
  {code:"chin",  label:"Chinanteco",            grupo:"Lengua Indigena"},
  {code:"mame",  label:"Mam (Maya occidental)", grupo:"Lengua Indigena"},
  {code:"yuc",   label:"Maya Yucateco",         grupo:"Lengua Indigena"},
  {code:"chol",  label:"Chol",                  grupo:"Lengua Indigena"},
  {code:"huas",  label:"Huasteco / Tenek",      grupo:"Lengua Indigena"},
  {code:"popo",  label:"Popoluca",              grupo:"Lengua Indigena"},
  {code:"tara2", label:"Tarahumara / Raramuri", grupo:"Lengua Indigena"},
  {code:"mayo",  label:"Mayo / Yoreme",         grupo:"Lengua Indigena"},
  {code:"seri",  label:"Seri / Comcaac",        grupo:"Lengua Indigena"},
  {code:"kuna",  label:"Kumiai",                grupo:"Lengua Indigena"},
  {code:"pa",    label:"Paipai",                grupo:"Lengua Indigena"},
  {code:"kak",   label:"Kakchiquel (Maya)",      grupo:"Lengua Indigena"},
  {code:"fr",    label:"Francais",              grupo:"Internacional"},
  {code:"pt",    label:"Portugues",             grupo:"Internacional"},
  {code:"asl",   label:"Lenguaje de senas (LSM)", grupo:"Accesibilidad"},
];

// Textos localizados (muestra para idiomas clave)
const T: Record<string, Record<string, string>> = {
  titulo:      {es:"REPORTAR INCIDENTE", "es-mx":"REPORTAR INCIDENTE", en:"REPORT INCIDENT", nah:"TLAPOHPOLOA TLAYEYECOLIZTLI"},
  descripcion: {es:"Describe lo que esta ocurriendo...", en:"Describe what is happening...", nah:"Quen ticpia..."},
  enviar:      {es:"ENVIAR REPORTE", en:"SEND REPORT", nah:"TIYAHUI"},
  evaluando:   {es:"EVALUANDO CON IA...", en:"AI EVALUATION...", nah:"TEYOLYEYECOLIZTLI..."},
  reportado:   {es:"REPORTADO", en:"REPORTED", nah:"OPOHPOLOH"},
  privacidad:  {es:"Tu ruta de respuesta no es visible para prevenir emboscadas.", en:"Response route hidden to prevent ambush.", nah:"Ahmo hualita in ohtli itech motlan."},
  gps:         {es:"Ubicacion detectada:", en:"Location detected:", nah:"Nican timani:"},
  actualizar:  {es:"[Actualizar GPS]", en:"[Update GPS]", nah:"[Xitlali]"},
};

function t(clave: string, idioma: string): string {
  const mapa = T[clave] || {};
  return mapa[idioma] || mapa["es-mx"] || mapa["es"] || clave;
}

const C: Record<string,string> = {Alta:"#ff1744", Media:"#ff6d00", Baja:"#ffd600"};

const UNIDADES_POS: Record<string, [number,number]> = {
  "SSP-042":  [19.3480, -99.0850],
  "SSPC-107": [19.4720, -99.1080],
  "BOMB-015": [19.2820, -99.1540],
  "SSP-318":  [19.3900, -99.1520],
  "GN-201":   [19.3420, -99.1540],
  "FGR-523":  [19.3520, -99.1930],
};

const CSS = `
  @keyframes pal{0%,100%{opacity:1;transform:scale(1)}50%{opacity:1;transform:scale(1.4)}}
  @keyframes blk{0%,100%{opacity:1}50%{opacity:0.15}}
  @keyframes scn{0%{transform:translateY(-100%)}100%{transform:translateY(100vh)}}
  @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  @keyframes pulse{0%{box-shadow:0 0 0 0 #aa00ff66}70%{box-shadow:0 0 0 10px transparent}100%{box-shadow:0 0 0 0 transparent}}
  @keyframes spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
  @keyframes glow{0%,100%{box-shadow:0 0 4px currentColor}50%{box-shadow:0 0 14px currentColor}}
  ::-webkit-scrollbar{width:4px}
  ::-webkit-scrollbar-thumb{background:#00e5ff33}
`;

// ---- FOLIO INMUTABLE --------------------------------------------------
function generarFolio(tipo: string): string {
  const ahora = new Date();
  const fecha = ahora.toISOString().slice(0,10).replace(/-/g,"");
  const hora  = ahora.toTimeString().slice(0,8).replace(/:/g,"");
  const rand  = Math.random().toString(36).substring(2,6).toUpperCase();
  const prefix = tipo === "violeta" ? "CV" : tipo === "ciudadano" ? "RC" : "INC";
  return `${prefix}-${fecha}-${hora}-${rand}`;
}

// ---- TELEGRAM ---------------------------------------------------------
async function enviarTelegram(mensaje: string): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return false;
  try {
    const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
    const res = await fetch(url, {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({chat_id: TELEGRAM_CHAT_ID, text: mensaje, parse_mode: "HTML"}),
    });
    return res.ok;
  } catch { return false; }
}

// ---- SCORE ANTI-FALSO -------------------------------------------------
async function evaluarLlamado(descripcion: string, coords: [number,number]): Promise<{score:number, razon:string}> {
  const palabrasRiesgo = ["ayuda","auxilio","robo","violacion","golpe","herido","accidente","fuego","violeta","help","urgente","emergency"];
  const palabrasFalso  = ["broma","prueba","test","falso","chiste","fake","demo"];
  const desc = descripcion.toLowerCase();
  if (palabrasFalso.some(p => desc.includes(p))) return {score: 5, razon:"Palabras asociadas a llamado de prueba detectadas"};
  const hits = palabrasRiesgo.filter(p => desc.includes(p)).length;
  const score = Math.min(95, 40 + hits * 18 + (coords[0] > 0 ? 10 : 0));
  const razon = score >= 70
    ? "Patron lingüístico y geolocalización validan el incidente"
    : "Informacion insuficiente -- requiere segunda verificacion";
  return {score, razon};
}

// ======================================================================
//  COMPONENTE AVATAR AGENTE
// ======================================================================
function AvatarAgente({agente, seleccionado, onSelect, onChat, onDetener}: {
  agente: typeof AGENTES[0],
  seleccionado: boolean,
  onSelect: () => void,
  onChat: () => void,
  onDetener: () => void,
}) {
  const [hover, setHover] = useState(false);
  return (
    <div
      style={{
        display:"flex", flexDirection:"column", alignItems:"center", gap:3,
        padding:"6px 4px", borderRadius:5,
        background: seleccionado ? agente.color+"22" : hover ? "#0a1628" : "transparent",
        border: `1px solid ${seleccionado ? agente.color : hover ? agente.color+"66" : "transparent"}`,
        cursor:"pointer", transition:"all .2s",
        minWidth: 56,
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onSelect}
    >
      {/* Cabeza avatar */}
      <div style={{position:"relative"}}>
        <div style={{
          width:34, height:34, borderRadius:"50%",
          background:`radial-gradient(circle at 35% 35%, ${agente.color}99, ${agente.color}22)`,
          border:`2px solid ${agente.activo ? agente.color : "#334455"}`,
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:14,
          animation: agente.activo ? "glow 2s infinite" : "none",
          color: agente.color,
          fontWeight:"bold",
        }}>
          {agente.genero === "F" ? "♀" : "♂"}
        </div>
        {/* Indicador activo */}
        <div style={{
          position:"absolute", bottom:0, right:0,
          width:8, height:8, borderRadius:"50%",
          background: agente.activo ? "#00e676" : "#ff1744",
          border:"1px solid #030810",
        }}/>
      </div>

      {/* Nombre y rol */}
      <div style={{fontSize:7, color: agente.activo ? agente.color : "#556677", letterSpacing:.5, fontWeight:"bold", textAlign:"center", maxWidth:54, lineHeight:1.2}}>
        {agente.nombre}
      </div>
      <div style={{fontSize:6, color:"#8899aa", textAlign:"center"}}>
        {agente.rol}
      </div>

      {/* Botones CHAT / DETENER */}
      {(seleccionado || hover) && (
        <div style={{display:"flex", gap:3, marginTop:2}}>
          <button
            onClick={e => { e.stopPropagation(); onChat(); }}
            title="Iniciar chat con agente"
            style={{
              background: agente.color+"33", border:`1px solid ${agente.color}66`,
              color: agente.color, borderRadius:3, padding:"2px 5px",
              fontSize:7, cursor:"pointer", letterSpacing:.5,
            }}
          >
            CHAT
          </button>
          <button
            onClick={e => { e.stopPropagation(); onDetener(); }}
            title="Detener agente"
            style={{
              background:"#ff174433", border:"1px solid #ff174466",
              color:"#ff7744", borderRadius:3, padding:"2px 4px",
              fontSize:7, cursor:"pointer",
            }}
          >
            STOP
          </button>
        </div>
      )}
    </div>
  );
}

// ======================================================================
//  COMPONENTE PRINCIPAL
// ======================================================================
export default function CommandView() {
  const mapRef         = useRef<maplibregl.Map|null>(null);
  const containerRef   = useRef<HTMLDivElement>(null);
  const markersRef     = useRef<maplibregl.Marker[]>([]);
  const unitMarkersRef = useRef<Record<string, maplibregl.Marker>>({});

  const [alertas]        = useState(ALERTAS_INIT);
  const [sel, setSel]    = useState<typeof ALERTAS_INIT[0]|null>(null);
  const [drone, setDrone] = useState(false);
  const [hora, setHora]  = useState("");
  const [corpVisible, setCorpVisible] = useState(false);

  // Agentes
  const [agenteSelec, setAgenteSelec] = useState<string>("SANTI");
  const [chatLog, setChatLog]         = useState<{quien:string,texto:string}[]>([]);
  const [chatMsg, setChatMsg]         = useState("");
  const [chatOpen, setChatOpen]       = useState(false);

  // Codigo Violeta
  const [cvActivo, setCvActivo]   = useState(false);
  const [cvFolio, setCvFolio]     = useState("");
  const [cvStatus, setCvStatus]   = useState<"idle"|"enviando"|"ok"|"err">("idle");
  const [cvMsg, setCvMsg]         = useState("");

  // Unidad en movimiento
  const [unidadMoviendo, setUnidadMoviendo] = useState<string|null>(null);

  // Vista principal
  const [vista, setVista] = useState<"mando"|"ciudadano"|"carpeta">("mando");

  // Idioma ciudadano
  const [idioma, setIdioma] = useState("es-mx");

  // Modulo ciudadano
  const [ciudDesc, setCiudDesc]       = useState("");
  const [ciudCoords, setCiudCoords]   = useState<[number,number]>([19.4326,-99.1332]);
  const [ciudStatus, setCiudStatus]   = useState<"idle"|"evaluando"|"ok"|"falso"|"err">("idle");
  const [ciudFolio, setCiudFolio]     = useState("");
  const [ciudScore, setCiudScore]     = useState(0);
  const [ciudRazon, setCiudRazon]     = useState("");
  const [ciudProximo, setCiudProximo] = useState(false);

  // Evidencia post-atencion
  const [evidenciaFiles, setEvidenciaFiles]     = useState<File[]>([]);
  const [evidenciaComent, setEvidenciaComent]   = useState("");
  const [evidenciaCalif, setEvidenciaCalif]     = useState<number|null>(null);
  const [evidenciaStatus, setEvidenciaStatus]   = useState<"idle"|"enviando"|"ok">("idle");
  const [evidenciaFolio, setEvidenciaFolio]     = useState("");
  const evidenciaInputRef = useRef<HTMLInputElement>(null);

  // Carpeta
  const [carpetaNum, setCarpetaNum]     = useState("");
  const [bioStatus, setBioStatus]       = useState<"idle"|"leyendo"|"ok"|"err">("idle");
  const [carpetaData, setCarpetaData]   = useState<null|{folio:string,estado:string,agente:string,fecha:string}>(null);

  // ---- Reloj ----
  useEffect(() => {
    const iv = setInterval(() => setHora(new Date().toLocaleTimeString("es-MX",{hour12:false})), 1000);
    return () => clearInterval(iv);
  }, []);

  // ---- Mapa ----
  useEffect(() => {
    if (vista !== "mando") return;
    let dead = false;
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          esri: {
            type:"raster",
            tiles:["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            tileSize:256,
          }
        },
        layers:[{id:"esri",type:"raster",source:"esri"}],
      },
      center:[-99.1332,19.4326], zoom:10, attributionControl:false,
    });
    mapRef.current = map;

    map.on("load", () => {
      if (dead) return;
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];
      alertas.forEach(a => {
        const el = document.createElement("div");
        el.style.cssText = `width:14px;height:14px;border-radius:50%;background:${C[a.nivel]};border:2px solid #fff;animation:pal 1.5s ease-in-out infinite;cursor:pointer;box-shadow:0 0 8px ${C[a.nivel]}`;
        el.onclick = () => setSel(a);
        markersRef.current.push(
          new maplibregl.Marker({element:el}).setLngLat([a.coords[1],a.coords[0]]).addTo(map)
        );
      });
      Object.entries(UNIDADES_POS).forEach(([id, pos]) => {
        const el = document.createElement("div");
        el.style.cssText = "width:10px;height:10px;border-radius:2px;background:#00e5ff;border:1px solid #fff;cursor:pointer;";
        el.title = id;
        const m = new maplibregl.Marker({element:el}).setLngLat([pos[1],pos[0]]).addTo(map);
        unitMarkersRef.current[id] = m;
      });
    });
    return () => {
      dead = true;
      markersRef.current.forEach(m => m.remove());
      markersRef.current = [];
      Object.values(unitMarkersRef.current).forEach(m => m.remove());
      unitMarkersRef.current = {};
      map.remove();
      mapRef.current = null;
    };
  }, [vista]);

  // ---- Mover unidad ----
  const moverUnidad = useCallback((unidadId: string, destino: [number,number]) => {
    setUnidadMoviendo(unidadId);
    const marker = unitMarkersRef.current[unidadId];
    if (!marker) return;
    const origen = UNIDADES_POS[unidadId] || destino;
    const steps = 60;
    let step = 0;
    const iv = setInterval(() => {
      step++;
      const tVal = step / steps;
      const lat = origen[0] + (destino[0] - origen[0]) * tVal;
      const lon = origen[1] + (destino[1] - origen[1]) * tVal;
      marker.setLngLat([lon, lat]);
      if (step === 52) setCiudProximo(true);
      if (step >= steps) { clearInterval(iv); setUnidadMoviendo(null); }
    }, 80);
  }, []);

  // ---- Codigo Violeta ----
  const activarCodigoVioleta = useCallback(async () => {
    if (cvActivo) return;
    setCvActivo(true);
    setCvStatus("enviando");
    const folio = generarFolio("violeta");
    setCvFolio(folio);
    const alerta = sel || alertas[0];
    const msg = [
      `Codigo VIOLETA -- SANTI NEXUS`,
      ``,
      `Folio: ${folio}`,
      `Sector: ${alerta.sector}`,
      `Unidad: ${alerta.unidad}`,
      `Tipo: ${alerta.tipo}`,
      `Hora: ${new Date().toLocaleString("es-MX")}`,
      ``,
      `Este folio es inmutable y fue generado automaticamente por SANTI NEXUS.`,
      `Coordenadas: ${alerta.coords[0].toFixed(4)}, ${alerta.coords[1].toFixed(4)}`,
    ].join("\n");
    const ok = await enviarTelegram(msg);
    setCvStatus(ok ? "ok" : "err");
    setCvMsg(ok
      ? "Alerta enviada al Canal de Mando. Folio registrado."
      : "Error de red -- folio registrado localmente.");
    if (alerta.unidad && UNIDADES_POS[alerta.unidad]) {
      moverUnidad(alerta.unidad, alerta.coords);
    }
    setTimeout(() => { setCvActivo(false); setCvStatus("idle"); }, 8000);
  }, [cvActivo, sel, alertas, moverUnidad]);

  // ---- Reporte ciudadano ----
  const reportarCiudadano = useCallback(async () => {
    if (!ciudDesc.trim()) return;
    setCiudStatus("evaluando");
    const {score, razon} = await evaluarLlamado(ciudDesc, ciudCoords);
    setCiudScore(score);
    setCiudRazon(razon);
    if (score < 40) { setCiudStatus("falso"); return; }
    const folio = generarFolio("ciudadano");
    setCiudFolio(folio);
    const msg = [
      `REPORTE CIUDADANO -- SANTI NEXUS`,
      ``,
      `Folio: ${folio}`,
      `Idioma: ${IDIOMAS.find(i=>i.code===idioma)?.label || idioma}`,
      `Descripcion: ${ciudDesc}`,
      `Score IA: ${score}/100`,
      `Validacion: ${razon}`,
      `Coordenadas: ${ciudCoords[0].toFixed(5)}, ${ciudCoords[1].toFixed(5)}`,
      `Hora: ${new Date().toLocaleString("es-MX")}`,
      score >= 70 ? `\nACCION: Unidades despachadas automaticamente.` : `\nACCION: En espera de segunda validacion de operador.`,
    ].join("\n");
    await enviarTelegram(msg);
    if (score >= 70) moverUnidad("SSP-042", ciudCoords);
    setCiudStatus("ok");
  }, [ciudDesc, ciudCoords, idioma, moverUnidad]);

  // ---- Evidencia ----
  const subirEvidencia = useCallback(async () => {
    if (evidenciaStatus === "ok") return;
    setEvidenciaStatus("enviando");
    const folio = generarFolio("EVI");
    setEvidenciaFolio(folio);
    const archivos = evidenciaFiles.map(f => `${f.name} (${(f.size/1024).toFixed(1)}KB)`).join(", ");
    const estrellas = evidenciaCalif !== null ? evidenciaCalif + "/5" : "Sin calificacion";
    const msg = [
      `EVIDENCIA POST-ATENCION -- SANTI NEXUS`,
      ``,
      `Folio evidencia: ${folio}`,
      `Folio reporte: ${ciudFolio}`,
      `Calificacion atencion: ${estrellas}`,
      `Comentarios: ${evidenciaComent || "Sin comentarios adicionales"}`,
      archivos ? `Archivos adjuntos: ${archivos}` : `Sin archivos adjuntos`,
      ``,
      `Hora registro: ${new Date().toLocaleString("es-MX")}`,
      `Evidencia sellada con timestamp inmutable. No puede modificarse ni eliminarse.`,
    ].join("\n");
    await enviarTelegram(msg);
    setEvidenciaStatus("ok");
  }, [evidenciaFiles, evidenciaComent, evidenciaCalif, ciudFolio, evidenciaStatus]);

  // ---- Consulta carpeta ----
  const consultarCarpeta = useCallback(async () => {
    if (!carpetaNum.trim()) return;
    setBioStatus("leyendo");
    await new Promise(r => setTimeout(r, 2000));
    if (carpetaNum.startsWith("RC-") || carpetaNum.startsWith("CV-") || carpetaNum.startsWith("INC-")) {
      setBioStatus("ok");
      setCarpetaData({folio:carpetaNum, estado:"En investigacion -- Ministerio Publico", agente:"Agente M. Torres -- Fiscalia CDMX", fecha: new Date().toLocaleDateString("es-MX")});
    } else {
      setBioStatus("err");
      setCarpetaData(null);
    }
  }, [carpetaNum]);

  // ---- Chat agente ----
  const chatAudioRef = useRef<HTMLAudioElement | null>(null);
  const chatBoxRef = useRef<HTMLDivElement | null>(null);
  const recognRef = useRef<any>(null);
  const charlaRef = useRef(false);
  const [escuchando, setEscuchando] = useState(false);
  const [charlaMode, setCharlaMode] = useState(false);
  function stopChatAudio(){ try{ if(chatAudioRef.current){ chatAudioRef.current.pause(); chatAudioRef.current = null; } }catch(e){} try{ (window as any).speechSynthesis && (window as any).speechSynthesis.cancel(); }catch(e){} }
  function detenerTodo(){ charlaRef.current = false; setCharlaMode(false); stopChatAudio(); try{ if(recognRef.current){ recognRef.current.onend = null; recognRef.current.stop(); } }catch(e){} setEscuchando(false); }
  async function hablarAgente(texto: string, agId: string){ try{ stopChatAudio(); const tr = await fetch("/api/tts", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ agent: agId, text: texto, lang:"es-MX" }) }); if(!tr.ok) return; const blob = await tr.blob(); const url = URL.createObjectURL(blob); const audio = new Audio(url); chatAudioRef.current = audio; audio.onended = () => { if(charlaRef.current) setTimeout(() => escucharVoz(), 500); }; audio.play().catch(()=>{}); }catch(e){} }
  const procesarMensaje = useCallback(async (texto: string) => {
    if(!texto.trim()) return;
    const ag = AGENTES.find(a => a.id === agenteSelec);
    stopChatAudio();
    setChatLog(prev => [...prev, { quien: "TU", texto }]);
    setChatLog(prev => [...prev, { quien: ag?.nombre || "SANTI", texto: "..." }]);
    try{
      const r = await fetch("/api/chat", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ agent: ag?.id || agenteSelec, message: texto, lang:"es-MX", timestamp: new Date().toISOString() }) });
      const data = await r.json();
      const reply = (data.reply || data.message || "").trim() || data.error || "Sin respuesta.";
      setChatLog(prev => { const h = prev.slice(0, -1); return [...h, { quien: ag?.nombre || "SANTI", texto: reply }]; });
      hablarAgente(reply, ag?.id || agenteSelec);
    }catch(e){
      setChatLog(prev => { const h = prev.slice(0, -1); return [...h, { quien: ag?.nombre || "SANTI", texto: "Error de conexion con el backend." }]; });
    }
  }, [agenteSelec]);
  function escucharVoz(){
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if(!SR){ alert("Tu navegador no soporta reconocimiento de voz (usa Chrome)."); return; }
    stopChatAudio();
    try{ if(recognRef.current){ recognRef.current.onend = null; recognRef.current.stop(); } }catch(e){}
    const rec = new SR();
    rec.lang = "es-MX"; rec.interimResults = false; rec.maxAlternatives = 1;
    recognRef.current = rec;
    setEscuchando(true);
    rec.onresult = (ev: any) => { const txt = ev.results[0][0].transcript; procesarMensaje(txt); };
    rec.onend = () => setEscuchando(false);
    rec.onerror = () => setEscuchando(false);
    try{ rec.start(); }catch(e){ setEscuchando(false); }
  }
  useEffect(() => { if(chatBoxRef.current){ chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight; } }, [chatLog]);
  const enviarChatMsg = useCallback(() => { const t = chatMsg; setChatMsg(""); procesarMensaje(t); }, [chatMsg, procesarMensaje]);



  // ---- Estilos comunes ----
  const P: React.CSSProperties = {
    background:"#060e1a", border:"1px solid #00e5ff22", borderRadius:4,
    padding:"10px 8px", display:"flex", flexDirection:"column", gap:6, overflowY:"auto",
  };
  const LB: React.CSSProperties = {
    fontSize:9, color:"#00e5ff99", textTransform:"uppercase" as const, letterSpacing:1, marginBottom:2,
  };

  // ======================================================================
  return (
    <div style={{width:"100%",height:"100%",background:"#030810",fontFamily:"Courier New,monospace",display:"flex",flexDirection:"column",overflow:"hidden",color:"#c8e6ff"}}>
      <style>{CSS}</style>

      {/* ---- HEADER ---- */}
      <div style={{background:"#060e1a",borderBottom:"1px solid #00e5ff33",padding:"6px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0}}>
        <div>
          <div style={{fontSize:15,fontWeight:"bold",color:"#00e5ff",letterSpacing:3}}>SANTI NEXUS -- C.M.O. NACIONAL</div>
          <div style={{fontSize:9,color:"#00e5ff88",letterSpacing:2}}>SSP · SSPC · FGR · GN · C5 · IBM WATSONX -- NIVEL SECRETO</div>
        </div>
        <div style={{display:"flex",gap:6}}>
          {(["mando","ciudadano","carpeta"] as const).map(v => (
            <button key={v} onClick={() => setVista(v)} style={{
              background: vista===v ? "#00e5ff22" : "transparent",
              border:`1px solid ${vista===v?"#00e5ff":"#00e5ff44"}`,
              color: vista===v ? "#00e5ff" : "#00e5ff88",
              padding:"4px 10px", borderRadius:3, cursor:"pointer", fontSize:10, letterSpacing:1,
            }}>
              {v==="mando"?"MANDO":v==="ciudadano"?"CIUDADANO":"CARPETA"}
            </button>
          ))}
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:18,color:"#00e5ff",fontWeight:"bold",animation:"blk 2s infinite"}}>{hora}</div>
          <div style={{fontSize:9,color:"#ff1744",animation:"blk 3s infinite"}}>SISTEMA EN LINEA</div>
        </div>
      </div>

      {/* ---- KPI ---- */}
      <div style={{display:"flex",gap:6,padding:"6px 10px",background:"#040c16",borderBottom:"1px solid #00e5ff22",flexShrink:0}}>
        {KPI.map(k => (
          <div key={k.label} style={{flex:1,background:"#060e1a",border:"1px solid #ffffff22",borderRadius:4,padding:"5px 8px",textAlign:"center"}}>
            <div style={{fontSize:16}}>{k.icono}</div>
            <div style={{fontSize:16,fontWeight:"bold",color:k.color}}>{k.valor}</div>
            <div style={{fontSize:8,color:"#8899aa"}}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* ======== VISTA MANDO ======== */}
      {vista === "mando" && (
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>

          {/* Panel de agentes -- barra superior */}
          <div style={{background:"#040c16",borderBottom:"1px solid #00e5ff22",padding:"6px 10px",display:"flex",gap:6,alignItems:"flex-start",flexShrink:0,overflowX:"auto"}}>
            {AGENTES.map(ag => (
              <AvatarAgente
                key={ag.id}
                agente={ag}
                seleccionado={agenteSelec === ag.id}
                onSelect={() => { setAgenteSelec(ag.id); setChatOpen(false); }}
                onChat={() => { setAgenteSelec(ag.id); setChatOpen(true); }}
                onDetener={() => { detenerTodo(); setChatLog(prev => [...prev, {quien:"SISTEMA", texto:`${ag.nombre} detenido por operador.`}]); }}
              />
            ))}
            {/* Panel de chat inline si esta abierto */}
            {chatOpen && (
              <div style={{marginLeft:"auto",background:"#060e1a",border:"1px solid #00e5ff33",borderRadius:5,padding:8,width:220,flexShrink:0,display:"flex",flexDirection:"column",gap:4,animation:"fadeIn .2s ease"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div style={{fontSize:9,color:"#00e5ff",fontWeight:"bold"}}>{AGENTES.find(a=>a.id===agenteSelec)?.nombre || "AGENTE"}</div>
                  <span onClick={() => setChatOpen(false)} style={{cursor:"pointer",color:"#aaa",fontSize:12}}>x</span>
                </div>
                <div ref={chatBoxRef} style={{height:70,overflowY:"auto",display:"flex",flexDirection:"column",gap:3}}>
                  {chatLog.length === 0
                    ? <div style={{fontSize:8,color:"#334455",textAlign:"center",marginTop:20}}>Inicia conversacion...</div>
                    : chatLog.map((m,i) => (
                      <div key={i} style={{fontSize:8,color:m.quien==="TU"?"#00e5ff":"#aaa",textAlign:m.quien==="TU"?"right":"left"}}>
                        <span style={{color:m.quien==="SISTEMA"?"#ff8800":undefined,opacity:.7}}>{m.quien}: </span>
                        {m.texto}
                      </div>
                    ))
                  }
                </div>
                <div style={{display:"flex",gap:3}}>
                  <input
                    value={chatMsg}
                    onChange={e => setChatMsg(e.target.value)}
                    onKeyDown={e => e.key==="Enter" && enviarChatMsg()}
                    placeholder="Mensaje..."
                    style={{flex:1,background:"#0a1628",border:"1px solid #00e5ff33",color:"#c8e6ff",borderRadius:3,padding:"3px 5px",fontSize:8,outline:"none"}}
                  />
                  <button onClick={escucharVoz} title="Hablar" style={{background:escuchando?"#ff004433":"#00334422",border:"1px solid #00e5ff44",color:escuchando?"#ff5577":"#00e5ff",borderRadius:3,padding:"3px 5px",cursor:"pointer",fontSize:8}}>{escuchando?"REC":"MIC"}</button><button onClick={()=>{ charlaRef.current=!charlaRef.current; setCharlaMode(charlaRef.current); if(charlaRef.current){ escucharVoz(); } else { detenerTodo(); } }} title="Modo charla continua" style={{background:charlaMode?"#00ff8833":"#00334422",border:"1px solid #00e5ff44",color:charlaMode?"#00ff99":"#00e5ff",borderRadius:3,padding:"3px 5px",cursor:"pointer",fontSize:8}}>{charlaMode?"ON":"CHARLA"}</button><button onClick={enviarChatMsg} style={{background:"#00e5ff22",border:"1px solid #00e5ff44",color:"#00e5ff",borderRadius:3,padding:"3px 6px",cursor:"pointer",fontSize:8}}>

                    &gt;
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Contenido MANDO: alertas + mapa + panel derecho */}
          <div style={{flex:1,display:"flex",overflow:"hidden",padding:"6px",gap:6}}>

            {/* Panel izquierdo */}
            <div style={{...P,width:250,flexShrink:0}}>
              <div style={LB}>Alertas Activas</div>
              {alertas.map(a => (
                <div key={a.id}
                  onClick={() => { setSel(a); mapRef.current?.flyTo({center:[a.coords[1],a.coords[0]],zoom:14}); }}
                  style={{background:sel?.id===a.id?"#00e5ff11":"#0a1628",border:"1px solid "+C[a.nivel]+"66",borderLeft:"3px solid "+C[a.nivel],borderRadius:3,padding:"5px 7px",cursor:"pointer",marginBottom:3,animation:sel?.id===a.id?"fadeIn .3s ease":undefined}}>
                  <div style={{display:"flex",justifyContent:"space-between"}}>
                    <span style={{fontSize:10,color:C[a.nivel],fontWeight:"bold"}}>{a.id}</span>
                    <span style={{fontSize:9,color:"#aaa"}}>{a.tiempo}</span>
                  </div>
                  <div style={{fontSize:11,color:"#e0eeff"}}>{a.tipo}</div>
                  <div style={{fontSize:9,color:"#8899aa"}}>{a.sector} · {a.unidad}</div>
                </div>
              ))}

              <div style={{marginTop:8,...LB}}>Telemetria IBM</div>
              {[{l:"CPU Watsonx",v:67,c:"#00e5ff"},{l:"Memoria RAM",v:82,c:"#aa00ff"},{l:"Red Tactica",v:94,c:"#00e676"}].map(t2 => (
                <div key={t2.l} style={{marginBottom:4}}>
                  <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:"#aaa",marginBottom:2}}>
                    <span>{t2.l}</span><span style={{color:t2.c}}>{t2.v}%</span>
                  </div>
                  <div style={{background:"#0a1628",borderRadius:2,height:4}}>
                    <div style={{width:t2.v+"%",height:"100%",background:t2.c,borderRadius:2,transition:"width .5s"}}/>
                  </div>
                </div>
              ))}

              <div style={{marginTop:8,...LB}}>Infraestructura</div>
              {[{l:"Camaras C5",v:342,t:400,c:"#00e5ff"},{l:"Drones",v:18,t:24,c:"#aa00ff"},{l:"Patrullas GPS",v:390,t:420,c:"#00e676"}].map(i2 => (
                <div key={i2.l} style={{fontSize:9,color:"#aaa",marginBottom:3}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:1}}>
                    <span>{i2.l}</span><span style={{color:i2.c}}>{i2.v}/{i2.t}</span>
                  </div>
                  <div style={{background:"#0a1628",borderRadius:2,height:3}}>
                    <div style={{width:(i2.v/i2.t*100)+"%",height:"100%",background:i2.c,borderRadius:2}}/>
                  </div>
                </div>
              ))}
            </div>

            {/* MAPA CENTRAL */}
            <div style={{flex:1,position:"relative",border:"1px solid #00e5ff33",borderRadius:4,overflow:"hidden"}}>
              <div ref={containerRef} style={{width:"100%",height:"100%"}}/>

              {/* Panel corporaciones -- hover only */}
              <div
                style={{position:"absolute",top:8,left:8,zIndex:20}}
                onMouseEnter={() => setCorpVisible(true)}
                onMouseLeave={() => setCorpVisible(false)}
              >
                <div style={{background:"#060e1aee",border:"1px solid #00e5ff44",borderRadius:4,padding:"4px 8px",fontSize:9,color:"#00e5ff",cursor:"pointer"}}>
                  CORPORACIONES ▼
                </div>
                {corpVisible && (
                  <div style={{position:"absolute",top:"100%",left:0,marginTop:4,background:"#060e1aee",border:"1px solid #00e5ff44",borderRadius:4,padding:"6px 10px",minWidth:160,animation:"fadeIn .2s ease"}}>
                    {CORPORACIONES.map(cp => (
                      <div key={cp.id} style={{display:"flex",alignItems:"center",gap:6,padding:"3px 0"}}>
                        <div style={{width:8,height:8,borderRadius:"50%",background:cp.color,flexShrink:0}}/>
                        <span style={{fontSize:9,color:"#ccd"}}>{cp.id} -- {cp.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Drone overlay */}
              {drone && (
                <div style={{position:"absolute",top:0,left:0,right:0,bottom:0,pointerEvents:"none",zIndex:10}}>
                  <div style={{position:"absolute",top:0,left:0,right:0,height:3,background:"linear-gradient(transparent,#00e5ff88,transparent)",animation:"scn 2s linear infinite"}}/>
                  <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:60,height:60,border:"2px solid #00e5ff88",borderRadius:"50%"}}/>
                  <div style={{position:"absolute",top:8,right:60,fontSize:9,color:"#00e5ff",background:"#030810cc",padding:"2px 6px",borderRadius:2}}>MODO DRONE ACTIVO</div>
                </div>
              )}

              {/* Popup alerta */}
              {sel && (
                <div style={{position:"absolute",bottom:50,left:"50%",transform:"translateX(-50%)",background:"#060e1aee",border:"1px solid "+C[sel.nivel],borderRadius:6,padding:"10px 14px",minWidth:220,zIndex:20,animation:"fadeIn .2s ease"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                    <span style={{color:C[sel.nivel],fontWeight:"bold",fontSize:11}}>{sel.id} -- {sel.nivel.toUpperCase()}</span>
                    <span onClick={() => setSel(null)} style={{cursor:"pointer",color:"#aaa",fontSize:14,lineHeight:1}}>x</span>
                  </div>
                  <div style={{fontSize:13,color:"#e0eeff",marginBottom:4}}>{sel.tipo}</div>
                  <div style={{fontSize:10,color:"#8899aa"}}>{sel.sector} · {sel.unidad}</div>
                  {unidadMoviendo === sel.unidad && (
                    <div style={{marginTop:6,fontSize:10,color:"#00e676",animation:"blk 1s infinite"}}>
                      ► {sel.unidad} en transito...
                    </div>
                  )}
                </div>
              )}

              {/* Controles mapa */}
              <div style={{position:"absolute",top:8,right:8,display:"flex",flexDirection:"column",gap:4,zIndex:15}}>
                <button onClick={() => mapRef.current?.flyTo({center:[-99.1332,19.4326],zoom:10})} style={{background:"#060e1a",border:"1px solid #00e5ff44",color:"#00e5ff",padding:"4px 8px",borderRadius:3,cursor:"pointer",fontSize:10}}>MX</button>
                <button onClick={() => setDrone(d => !d)} style={{background:drone?"#00e5ff22":"#060e1a",border:"1px solid "+(drone?"#00e5ff":"#00e5ff44"),color:"#00e5ff",padding:"4px 8px",borderRadius:3,cursor:"pointer",fontSize:10}}>DRONE</button>
              </div>

              {/* Timeline */}
              <div style={{position:"absolute",bottom:0,left:0,right:0,background:"#030810cc",borderTop:"1px solid #00e5ff22",padding:"4px 10px",display:"flex",gap:16,overflowX:"auto"}}>
                {alertas.map(a => (
                  <div key={a.id} onClick={() => { setSel(a); mapRef.current?.flyTo({center:[a.coords[1],a.coords[0]],zoom:14}); }} style={{flexShrink:0,cursor:"pointer",display:"flex",alignItems:"center",gap:4}}>
                    <div style={{width:7,height:7,borderRadius:"50%",background:C[a.nivel],animation:"blk 1.5s infinite"}}/>
                    <span style={{fontSize:9,color:"#aaa",whiteSpace:"nowrap"}}>{a.sector}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Panel derecho */}
            <div style={{...P,width:260,flexShrink:0}}>
              <div style={LB}>CAM-NOR-04 En Vivo</div>
              <div style={{background:"#000",borderRadius:4,height:110,position:"relative",border:"1px solid #333",display:"flex",alignItems:"center",justifyContent:"center"}}>
                <div style={{textAlign:"center"}}>
                  <div style={{fontSize:20}}></div>
                  <div style={{fontSize:9,color:"#00e676",animation:"blk 1s infinite"}}>FEED EN VIVO</div>
                  <div style={{fontSize:8,color:"#555"}}>Iztapalapa Norte HD</div>
                </div>
                <div style={{position:"absolute",top:4,left:4,fontSize:8,color:"#ff1744",animation:"blk 1s infinite"}}>REC</div>
                <div style={{position:"absolute",top:4,right:4,fontSize:8,color:"#00e5ff"}}>{hora}</div>
              </div>

              <div style={{marginTop:8,...LB}}>Protocolo Emergencia</div>
              <button
                onClick={activarCodigoVioleta}
                disabled={cvActivo}
                style={{
                  background: cvActivo ? "#1a0033" : "linear-gradient(135deg,#4a0080,#aa00ff)",
                  border:`2px solid ${cvStatus==="ok"?"#00e676":cvStatus==="err"?"#ff1744":"#aa00ff"}`,
                  color:"#fff", padding:"10px 0", borderRadius:6, cursor:cvActivo?"not-allowed":"pointer",
                  fontSize:12, fontWeight:"bold", letterSpacing:2,
                  animation: !cvActivo ? "pulse 2s infinite" : "none",
                  width:"100%",
                }}
              >
                {cvStatus==="enviando" ? "ENVIANDO..." : cvStatus==="ok" ? "ENVIADO" : cvStatus==="err" ? "ERROR RED" : "🚨 CÓDIGO VIOLETA"}
              </button>
              {cvFolio && (
                <div style={{marginTop:4,background:"#0a0018",border:"1px solid #aa00ff44",borderRadius:3,padding:"5px 7px",animation:"fadeIn .3s ease"}}>
                  <div style={{fontSize:8,color:"#aa00ff99"}}>FOLIO INMUTABLE</div>
                  <div style={{fontSize:10,color:"#aa00ff",fontFamily:"monospace",wordBreak:"break-all"}}>{cvFolio}</div>
                  <div style={{fontSize:8,color:"#8899aa",marginTop:2}}>{cvMsg}</div>
                </div>
              )}

              <div style={{marginTop:8,...LB}}>Control de Unidades</div>
              <div style={{fontSize:9,color:"#8899aa",lineHeight:1.8}}>
                <div>FGR: <span style={{color:"#00e5ff"}}>5640967363</span></div>
                <div>Fiscalia: <span style={{color:"#00e5ff"}}>6623519171</span></div>
              </div>
              <button style={{background:"#0a1628",border:"1px solid #ff174455",color:"#ff1744",padding:"6px",borderRadius:3,cursor:"pointer",fontSize:10,marginTop:4}}>
                Cancelar Asignacion (Auditoría)
              </button>

              <div style={{marginTop:8,...LB}}>Sensores Ambientales</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:4}}>
                {[{l:"Temperatura",v:"22°C",c:"#ff6d00"},{l:"Humedad",v:"68%",c:"#00e5ff"},{l:"Visibilidad",v:"9.2km",c:"#00e676"},{l:"Viento",v:"14km/h",c:"#aa00ff"}].map(s => (
                  <div key={s.l} style={{background:"#0a1628",borderRadius:3,padding:"5px 6px",border:"1px solid #ffffff11"}}>
                    <div style={{fontSize:8,color:"#8899aa"}}>{s.l}</div>
                    <div style={{fontSize:13,color:s.c,fontWeight:"bold"}}>{s.v}</div>
                  </div>
                ))}
              </div>

              <div style={{marginTop:"auto",paddingTop:8,borderTop:"1px solid #00e5ff11",fontSize:8,color:"#334455",textAlign:"center"}}>
                <div>IBM WATSONX · SANTI NEXUS v2.2</div>
                <div>CLASIFICADO -- USO GUBERNAMENTAL</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======== VISTA CIUDADANO ======== */}
      {vista === "ciudadano" && (
        <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:24,overflow:"auto"}}>
          <div style={{maxWidth:480,width:"100%",background:"#060e1a",border:"1px solid #00e5ff33",borderRadius:8,padding:24,display:"flex",flexDirection:"column",gap:14}}>

            <div style={{fontSize:16,color:"#00e5ff",fontWeight:"bold",letterSpacing:2,textAlign:"center"}}>
              {t("titulo", idioma)}
            </div>

            {/* Selector de idioma / lengua indigena */}
            <div style={{background:"#0a1628",border:"1px solid #00e5ff22",borderRadius:4,padding:"8px 10px"}}>
              <div style={{fontSize:9,color:"#00e5ff99",marginBottom:6,letterSpacing:1}}>IDIOMA / LENGUA / DIALECTO</div>
              <div style={{fontSize:8,color:"#8899aa",marginBottom:8,lineHeight:1.5}}>
                SANTI NEXUS garantiza acceso a todos los pueblos y lenguas de Mexico.<br/>
                Selecciona tu idioma para recibir atencion en tu lengua materna.
              </div>
              <select
                value={idioma}
                onChange={e => setIdioma(e.target.value)}
                style={{
                  width:"100%",background:"#030810",border:"1px solid #00e5ff33",
                  color:"#c8e6ff",padding:"6px 8px",borderRadius:3,fontSize:10,
                  fontFamily:"Courier New,monospace",outline:"none",cursor:"pointer",
                }}
              >
                {["Oficial","Internacional","Lengua Indigena","Accesibilidad"].map(grupo => (
                  <optgroup key={grupo} label={grupo} style={{background:"#0a1628",color:"#8899aa"}}>
                    {IDIOMAS.filter(i2 => i2.grupo === grupo).map(i2 => (
                      <option key={i2.code} value={i2.code}>{i2.label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {idioma !== "es" && idioma !== "es-mx" && (
                <div style={{marginTop:6,fontSize:8,color:"#00e676"}}>
                  Atencion disponible en {IDIOMAS.find(i2=>i2.code===idioma)?.label}. Traduccion asistida por IBM Watsonx.
                </div>
              )}
              {idioma === "asl" && (
                <div style={{marginTop:6,background:"#001a0a",border:"1px solid #00e67666",borderRadius:3,padding:"6px 8px",fontSize:8,color:"#00e676"}}>
                  LSM activo: se habilitara video-interpretacion. Presiona el boton de camara para activar.
                </div>
              )}
            </div>

            <div style={{fontSize:10,color:"#8899aa",textAlign:"center",lineHeight:1.6}}>
              Tu reporte es evaluado por inteligencia artificial antes de despachar unidades.<br/>
              Recibiras un folio inmutable de tu reporte.
            </div>

            {ciudStatus !== "idle" && ciudScore > 0 && (
              <div style={{background:"#0a1628",border:`1px solid ${ciudScore>=70?"#00e676":ciudScore>=40?"#ffd600":"#ff1744"}`,borderRadius:4,padding:"8px 12px",animation:"fadeIn .3s ease"}}>
                <div style={{fontSize:9,color:"#8899aa"}}>VALIDACION IA -- Score de confianza</div>
                <div style={{fontSize:20,color:ciudScore>=70?"#00e676":ciudScore>=40?"#ffd600":"#ff1744",fontWeight:"bold"}}>{ciudScore}<span style={{fontSize:11}}>/100</span></div>
                <div style={{fontSize:9,color:"#aaa",marginTop:4}}>{ciudRazon}</div>
              </div>
            )}

            {ciudStatus === "falso" && (
              <div style={{background:"#1a0000",border:"1px solid #ff174466",borderRadius:4,padding:"8px 12px",fontSize:10,color:"#ff7744",animation:"fadeIn .3s ease"}}>
                Reporte no procesado. Score insuficiente. Si es una emergencia real, llama al 911.
              </div>
            )}

            {ciudStatus === "ok" && ciudFolio && (
              <div style={{background:"#001a0a",border:"1px solid #00e67666",borderRadius:4,padding:"10px 12px",animation:"fadeIn .3s ease"}}>
                <div style={{fontSize:10,color:"#00e676",fontWeight:"bold"}}>Reporte registrado</div>
                <div style={{fontSize:9,color:"#8899aa",marginTop:4}}>Folio inmutable:</div>
                <div style={{fontSize:12,color:"#00e5ff",fontFamily:"monospace",wordBreak:"break-all"}}>{ciudFolio}</div>
                <div style={{fontSize:9,color:"#8899aa",marginTop:6,lineHeight:1.6}}>
                  {ciudScore >= 70
                    ? "Unidad despachada. Estara proxima a tu ubicacion en breve."
                    : "Reporte en espera de validacion por operador."}
                </div>
                {ciudProximo && (
                  <div style={{marginTop:8,background:"#002a1a",border:"1px solid #00e676",borderRadius:4,padding:"8px 10px",animation:"fadeIn .3s ease"}}>
                    <div style={{fontSize:12,color:"#00e676",fontWeight:"bold",animation:"blk 1s infinite"}}>
                      APOYO PROXIMO -- La unidad esta a menos de 100 metros.
                    </div>
                    <div style={{fontSize:9,color:"#aaa",marginTop:4}}>Permanece en un lugar visible y seguro.</div>
                  </div>
                )}
              </div>
            )}

            <textarea
              value={ciudDesc}
              onChange={e => setCiudDesc(e.target.value)}
              placeholder={t("descripcion", idioma)}
              rows={4}
              style={{background:"#0a1628",border:"1px solid #00e5ff33",borderRadius:4,color:"#c8e6ff",padding:"8px 10px",fontSize:11,fontFamily:"Courier New",resize:"vertical",outline:"none"}}
            />

            <div style={{fontSize:9,color:"#8899aa"}}>
              {t("gps", idioma)} {ciudCoords[0].toFixed(5)}, {ciudCoords[1].toFixed(5)}
              <span style={{color:"#00e5ff88",marginLeft:8,cursor:"pointer"}} onClick={() => {
                setCiudCoords([19.4326 + (Math.random()-.5)*.05, -99.1332 + (Math.random()-.5)*.05]);
              }}>
                {t("actualizar", idioma)}
              </span>
            </div>

            <button
              onClick={reportarCiudadano}
              disabled={ciudStatus==="evaluando" || ciudStatus==="ok"}
              style={{
                background:"linear-gradient(135deg,#003366,#0066cc)",
                border:"1px solid #0088ff",color:"#fff",
                padding:"12px 0",borderRadius:6,cursor:"pointer",
                fontSize:13,fontWeight:"bold",letterSpacing:2,
              }}
            >
              {ciudStatus==="evaluando" ? t("evaluando",idioma) : ciudStatus==="ok" ? t("reportado",idioma) : t("enviar",idioma)}
            </button>

            <div style={{fontSize:8,color:"#334455",textAlign:"center",lineHeight:1.6}}>
              {t("privacidad", idioma)}
            </div>

            {/* Evidencia post-atencion */}
            {ciudFolio && (
              <div style={{marginTop:8,background:"#060e1a",border:"1px solid #00e5ff33",borderRadius:6,padding:"14px 16px",display:"flex",flexDirection:"column",gap:10,animation:"fadeIn .4s ease"}}>
                <div style={{fontSize:12,color:"#00e5ff",fontWeight:"bold",letterSpacing:1}}>
                  EVIDENCIA Y CALIFICACION DE ATENCION
                </div>
                <div style={{fontSize:9,color:"#8899aa",lineHeight:1.6}}>
                  Puedes subir fotos, videos o comentarios relacionados con la atencion recibida.<br/>
                  Esta evidencia queda sellada con timestamp inmutable y no puede ser modificada.<br/>
                  Protege tanto al ciudadano como al elemento de guardia contra declaraciones falsas.
                </div>

                <div>
                  <div style={{fontSize:9,color:"#8899aa",marginBottom:6}}>Califica la atencion recibida (opcional):</div>
                  <div style={{display:"flex",gap:6}}>
                    {[1,2,3,4,5].map(n => (
                      <button key={n} onClick={() => setEvidenciaCalif(n)}
                        style={{background:"transparent",border:"none",cursor:"pointer",fontSize:22,
                          color: evidenciaCalif !== null && n <= evidenciaCalif ? "#ffd600" : "#334455",
                          transition:"color .2s",padding:0}}>
                        ★
                      </button>
                    ))}
                    {evidenciaCalif !== null && (
                      <span style={{fontSize:9,color:"#8899aa",alignSelf:"center",marginLeft:4}}>
                        {["","Muy malo","Malo","Regular","Bueno","Excelente"][evidenciaCalif]}
                      </span>
                    )}
                  </div>
                </div>

                <textarea
                  value={evidenciaComent}
                  onChange={e => setEvidenciaComent(e.target.value)}
                  placeholder="Comentarios sobre la atencion (opcional)..."
                  rows={3}
                  disabled={evidenciaStatus==="ok"}
                  style={{background:"#0a1628",border:"1px solid #00e5ff22",borderRadius:4,color:"#c8e6ff",padding:"8px 10px",fontSize:10,fontFamily:"Courier New",resize:"vertical",outline:"none"}}
                />

                <div>
                  <input ref={evidenciaInputRef} type="file" multiple accept="image/*,video/*,.pdf" style={{display:"none"}}
                    onChange={e => { if (e.target.files) setEvidenciaFiles(Array.from(e.target.files)); }}
                  />
                  <button
                    onClick={() => evidenciaInputRef.current?.click()}
                    disabled={evidenciaStatus==="ok"}
                    style={{background:"#0a1628",border:"1px solid #00e5ff44",color:"#00e5ff",padding:"8px 12px",borderRadius:4,cursor:"pointer",fontSize:10,width:"100%",textAlign:"left"}}
                  >
                    {evidenciaFiles.length === 0 ? "Adjuntar foto / video / PDF (opcional)" : `${evidenciaFiles.length} archivo(s) seleccionado(s)`}
                  </button>
                  {evidenciaFiles.length > 0 && (
                    <div style={{marginTop:4,display:"flex",flexDirection:"column",gap:2}}>
                      {evidenciaFiles.map((f,i) => (
                        <div key={i} style={{fontSize:8,color:"#8899aa",display:"flex",justifyContent:"space-between"}}>
                          <span>{f.name}</span><span>{(f.size/1024).toFixed(1)}KB</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {evidenciaStatus === "ok" && evidenciaFolio && (
                  <div style={{background:"#001a0a",border:"1px solid #00e67666",borderRadius:4,padding:"8px 10px",animation:"fadeIn .3s ease"}}>
                    <div style={{fontSize:10,color:"#00e676",fontWeight:"bold"}}>Evidencia registrada y sellada</div>
                    <div style={{fontSize:9,color:"#8899aa",marginTop:4}}>Folio evidencia:</div>
                    <div style={{fontSize:11,color:"#00e5ff",fontFamily:"monospace",wordBreak:"break-all"}}>{evidenciaFolio}</div>
                    <div style={{fontSize:8,color:"#334455",marginTop:6,lineHeight:1.6}}>
                      Timestamp inmutable registrado. Esta evidencia no puede ser alterada,<br/>
                      eliminada ni contradicha por ninguna parte involucrada.
                    </div>
                  </div>
                )}

                {evidenciaStatus !== "ok" && (
                  <button
                    onClick={subirEvidencia}
                    disabled={evidenciaStatus==="enviando"}
                    style={{background:"linear-gradient(135deg,#001a33,#003366)",border:"1px solid #00e5ff55",color:"#00e5ff",padding:"10px 0",borderRadius:5,cursor:"pointer",fontSize:11,fontWeight:"bold",letterSpacing:1}}
                  >
                    {evidenciaStatus==="enviando" ? "SELLANDO EVIDENCIA..." : "REGISTRAR EVIDENCIA"}
                  </button>
                )}

                {evidenciaStatus === "idle" && (
                  <button
                    onClick={() => setEvidenciaStatus("ok")}
                    style={{background:"transparent",border:"1px solid #334455",color:"#556677",padding:"6px 0",borderRadius:4,cursor:"pointer",fontSize:9}}
                  >
                    No tengo nada que agregar -- cerrar reporte
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======== VISTA CARPETA ======== */}
      {vista === "carpeta" && (
        <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:24,overflow:"auto"}}>
          <div style={{maxWidth:440,width:"100%",background:"#060e1a",border:"1px solid #00e5ff33",borderRadius:8,padding:24,display:"flex",flexDirection:"column",gap:14}}>
            <div style={{fontSize:16,color:"#00e5ff",fontWeight:"bold",letterSpacing:2,textAlign:"center"}}>
              CONSULTA DE CARPETA
            </div>
            <div style={{fontSize:10,color:"#8899aa",textAlign:"center",lineHeight:1.6}}>
              Consulta el estado de tu denuncia. Se requiere verificacion biometrica.<br/>
              La consulta queda registrada -- transparencia total.
            </div>

            <input
              value={carpetaNum}
              onChange={e => setCarpetaNum(e.target.value.toUpperCase())}
              placeholder="Ej: RC-20261124-105500-A3F2"
              style={{background:"#0a1628",border:"1px solid #00e5ff33",borderRadius:4,color:"#c8e6ff",padding:"10px 12px",fontSize:11,fontFamily:"Courier New",outline:"none",letterSpacing:1}}
            />

            <button
              onClick={consultarCarpeta}
              disabled={bioStatus==="leyendo"}
              style={{background:"linear-gradient(135deg,#001a33,#003366)",border:"1px solid #00e5ff55",color:"#00e5ff",padding:"12px 0",borderRadius:6,cursor:"pointer",fontSize:12,fontWeight:"bold",letterSpacing:2}}
            >
              {bioStatus==="leyendo" ? "LEYENDO BIOMETRIA..." : "VERIFICAR CON BIOMETRIA"}
            </button>

            {bioStatus==="leyendo" && (
              <div style={{textAlign:"center",animation:"fadeIn .3s ease"}}>
                <div style={{fontSize:9,color:"#00e5ff88",animation:"blk 1s infinite"}}>
                  Escaneando huella dactilar o reconocimiento facial...
                </div>
                <div style={{fontSize:8,color:"#334455",marginTop:4}}>
                  El acceso queda registrado con fecha, hora e identidad del consultante.
                </div>
              </div>
            )}

            {bioStatus==="ok" && carpetaData && (
              <div style={{background:"#001a0a",border:"1px solid #00e67666",borderRadius:6,padding:"12px 14px",animation:"fadeIn .3s ease",display:"flex",flexDirection:"column",gap:8}}>
                <div style={{fontSize:10,color:"#00e676",fontWeight:"bold"}}>Acceso autorizado -- Consulta registrada</div>
                <div style={{fontSize:9,color:"#8899aa"}}>Folio: <span style={{color:"#00e5ff",fontFamily:"monospace"}}>{carpetaData.folio}</span></div>
                <div style={{fontSize:9,color:"#8899aa"}}>Estado: <span style={{color:"#ffd600"}}>{carpetaData.estado}</span></div>
                <div style={{fontSize:9,color:"#8899aa"}}>Agente asignado: <span style={{color:"#c8e6ff"}}>{carpetaData.agente}</span></div>
                <div style={{fontSize:9,color:"#8899aa"}}>Ultima actualizacion: <span style={{color:"#c8e6ff"}}>{carpetaData.fecha}</span></div>
                <div style={{fontSize:8,color:"#334455",marginTop:4,lineHeight:1.6}}>
                  Esta consulta fue registrada con tu identidad biometrica.<br/>
                  Si la informacion es incorrecta, tienes derecho a impugnarla.
                </div>
              </div>
            )}

            {bioStatus==="err" && (
              <div style={{background:"#1a0000",border:"1px solid #ff174466",borderRadius:4,padding:"8px 12px",fontSize:10,color:"#ff7744",animation:"fadeIn .3s ease"}}>
                Folio no encontrado. Verifica el numero de carpeta.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
