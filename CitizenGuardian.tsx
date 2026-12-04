/**
 * SANTI NEXUS -- GUARDIAN CIUDADANO v3.0
 * Modulo de acceso ciudadano -- Vista completamente aislada
 *
 * CAPAS DE ACCESO:
 *   CIUDADANO  -> solo ve su reporte, folio, unidad en camino, carpeta
 *   ELEMENTO   -> solo ve sus ordenes y ruta asignada
 *   MANDO      -> acceso completo (C.M.O. Nacional)
 *
 * SEGURIDAD:
 *   - Biometria simulada (WebAuthn-ready) para identificar al ciudadano
 *   - Folio inmutable generado al instante del reporte
 *   - Ruta de respuesta NUNCA visible al ciudadano (anti-emboscada)
 *   - Cada consulta de carpeta queda registrada con identidad + timestamp
 *   - Score IA anti-llamado-falso antes de despachar unidades
 *   - 25+ idiomas / lenguas indigenas de Mexico
 */

import { useEffect, useRef, useState, useCallback } from "react";

// ---- CONSTANTES -------------------------------------------------------
const TELEGRAM_BOT_TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN || "";
const TELEGRAM_CHAT_ID   = import.meta.env.VITE_TELEGRAM_CHAT_ID   || "";

// Idiomas / lenguas indigenas
const IDIOMAS = [
  {code:"es-mx", label:"Espanol Mexicano",        grupo:"Oficial"},
  {code:"es",    label:"Espanol",                  grupo:"Oficial"},
  {code:"en",    label:"English",                  grupo:"Internacional"},
  {code:"pt",    label:"Portugues",                grupo:"Internacional"},
  {code:"fr",    label:"Francais",                 grupo:"Internacional"},
  {code:"nah",   label:"Nahuatl",                  grupo:"Lengua Indigena"},
  {code:"maz",   label:"Mazahua",                  grupo:"Lengua Indigena"},
  {code:"oto",   label:"Otomi / Hnahnu",           grupo:"Lengua Indigena"},
  {code:"tze",   label:"Tzeltal",                  grupo:"Lengua Indigena"},
  {code:"tzo",   label:"Tzotzil",                  grupo:"Lengua Indigena"},
  {code:"zap",   label:"Zapoteco",                 grupo:"Lengua Indigena"},
  {code:"yuc",   label:"Maya Yucateco",            grupo:"Lengua Indigena"},
  {code:"tara",  label:"Purepecha / Tarasca",      grupo:"Lengua Indigena"},
  {code:"tara2", label:"Tarahumara / Raramuri",    grupo:"Lengua Indigena"},
  {code:"mix",   label:"Mixe / Ayuujk",            grupo:"Lengua Indigena"},
  {code:"chin",  label:"Chinanteco",               grupo:"Lengua Indigena"},
  {code:"toto",  label:"Totonaco",                 grupo:"Lengua Indigena"},
  {code:"huas",  label:"Huasteco / Tenek",         grupo:"Lengua Indigena"},
  {code:"chol",  label:"Chol",                     grupo:"Lengua Indigena"},
  {code:"mame",  label:"Mam (Maya occidental)",    grupo:"Lengua Indigena"},
  {code:"mayo",  label:"Mayo / Yoreme",            grupo:"Lengua Indigena"},
  {code:"seri",  label:"Seri / Comcaac",           grupo:"Lengua Indigena"},
  {code:"popo",  label:"Popoluca",                 grupo:"Lengua Indigena"},
  {code:"kuna",  label:"Kumiai",                   grupo:"Lengua Indigena"},
  {code:"asl",   label:"Lenguaje de Senas LSM",   grupo:"Accesibilidad"},
];

// Textos localizados
const TX: Record<string, Record<string, string>> = {
  bienvenida:   {"es-mx":"Tu seguridad, nuestra prioridad", en:"Your safety, our priority", nah:"Momachtil ipan timotequipanoa"},
  subtitulo:    {"es-mx":"Sistema Nacional de Atencion Ciudadana", en:"National Citizen Response System", nah:"Tlatequipanoli Tlacaiti"},
  acceder:      {"es-mx":"ACCEDER CON BIOMETRIA", en:"BIOMETRIC ACCESS", nah:"TIYAHUI"},
  registrarse:  {"es-mx":"REGISTRARME", en:"REGISTER", nah:"NOTEQUIXTIA"},
  reportar:     {"es-mx":"REPORTAR INCIDENTE", en:"REPORT INCIDENT", nah:"TLAPOHPOLOA"},
  micarpeta:    {"es-mx":"MI CARPETA", en:"MY CASE FILE", nah:"NOTEQUIXTIA"},
  mireporte:    {"es-mx":"MI REPORTE", en:"MY REPORT", nah:"NOTLAHCUILOTZIN"},
  salir:        {"es-mx":"Cerrar sesion", en:"Sign out", nah:"Niquiza"},
  desc_placeholder: {"es-mx":"Describe con detalle lo que esta ocurriendo...", en:"Describe what is happening in detail...", nah:"Quen ticpia..."},
  enviar:       {"es-mx":"ENVIAR REPORTE", en:"SEND REPORT", nah:"TIYAHUI"},
  evaluando:    {"es-mx":"Validando con IA...", en:"AI validation...", nah:"Teyolyeyecoliztli..."},
  gps_label:    {"es-mx":"Ubicacion:", en:"Location:", nah:"Nican timani:"},
  gps_update:   {"es-mx":"Actualizar", en:"Update", nah:"Xitlali"},
  privacidad:   {"es-mx":"Tu ruta de respuesta no es visible para prevenir emboscadas.", en:"Response route is hidden to prevent ambush.", nah:"Ahmo hualita in ohtli."},
  apoyo:        {"es-mx":"APOYO PROXIMO -- Unidad a menos de 100 metros.", en:"SUPPORT NEARBY -- Unit within 100 meters.", nah:"TLATOCA MOTLAN -- Zapa poliztli."},
  carpeta_titulo:{"es-mx":"CONSULTA DE CARPETA", en:"CASE FILE LOOKUP", nah:"TEQUIXTIA AMOXTLE"},
  carpeta_bio:  {"es-mx":"VERIFICAR CON BIOMETRIA", en:"VERIFY WITH BIOMETRICS", nah:"TIYAHUI"},
  carpeta_leyendo:{"es-mx":"Verificando identidad...", en:"Verifying identity...", nah:"Timonotzalo..."},
  califica:     {"es-mx":"Califica la atencion recibida:", en:"Rate the service received:", nah:"Tlayeyecoa:"},
  evidencia:    {"es-mx":"Adjuntar foto / video / PDF", en:"Attach photo / video / PDF", nah:"Tlapoa amoxtle"},
  registrar_ev: {"es-mx":"REGISTRAR EVIDENCIA", en:"REGISTER EVIDENCE", nah:"TLAPOHPOLOA"},
  no_agregar:   {"es-mx":"No tengo nada que agregar -- cerrar reporte", en:"Nothing to add -- close report", nah:"Ahmo nicpia"},
};

function tx(clave: string, idioma: string): string {
  const mapa = TX[clave] || {};
  return mapa[idioma] || mapa["es-mx"] || clave;
}

// ---- FOLIO INMUTABLE --------------------------------------------------
function generarFolio(tipo: string): string {
  const ahora = new Date();
  const fecha = ahora.toISOString().slice(0,10).replace(/-/g,"");
  const hora  = ahora.toTimeString().slice(0,8).replace(/:/g,"");
  const rand  = Math.random().toString(36).substring(2,6).toUpperCase();
  const prefix = tipo === "violeta" ? "CV" : tipo === "ciudadano" ? "RC" : tipo === "evidencia" ? "EV" : "GC";
  return `${prefix}-${fecha}-${hora}-${rand}`;
}

// ---- TELEGRAM ---------------------------------------------------------
async function enviarTelegram(texto: string): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({chat_id:TELEGRAM_CHAT_ID, text:texto, parse_mode:"HTML"}),
    });
    return res.ok;
  } catch { return false; }
}

// ---- SCORE ANTI-FALSO -------------------------------------------------
async function evaluarLlamado(desc: string, coords: [number,number]): Promise<{score:number, razon:string}> {
  const riesgo = ["ayuda","auxilio","robo","violacion","golpe","herido","accidente","fuego","violeta","help","urgente","emergencia","asalto","secuestro","amenaza"];
  const falso  = ["broma","prueba","test","falso","chiste","fake","demo"];
  const d = desc.toLowerCase();
  if (falso.some(p => d.includes(p))) return {score:5, razon:"Palabras asociadas a llamado de prueba detectadas"};
  const hits = riesgo.filter(p => d.includes(p)).length;
  const longitud = desc.length > 20 ? 10 : 0;
  const score = Math.min(95, 35 + hits*15 + longitud + (coords[0] > 0 ? 10 : 0));
  return {
    score,
    razon: score >= 70
      ? "Incidente validado por patr&#243;n ling&#252;&#237;stico y geolocalizaci&#243;n"
      : score >= 40
        ? "Reporte recibido -- operador verificara antes de despachar"
        : "Informacion insuficiente para validar"
  };
}

// ---- TIPOS DE SESION --------------------------------------------------
type Perfil = "ciudadano" | "elemento" | "mando";
type VistaLogin = "inicio" | "bio" | "registrar";
type VistaApp = "reporte" | "estado" | "carpeta" | "evidencia";

interface Sesion {
  perfil: Perfil;
  nombre: string;
  id: string;
  idioma: string;
}

// ======================================================================
//  PANTALLA DE LOGIN -- GUARDIAN CIUDADANO
// ======================================================================
function LoginScreen({onLogin}: {onLogin: (s: Sesion) => void}) {
  const [vista, setVista] = useState<VistaLogin>("inicio");
  const [idioma, setIdioma] = useState("es-mx");
  const [bioStatus, setBioStatus] = useState<"idle"|"leyendo"|"ok"|"err">("idle");
  const [nombre, setNombre] = useState("");
  const [perfil, setPerfil] = useState<Perfil>("ciudadano");

  const activarBio = async () => {
    setBioStatus("leyendo");
    // Simula WebAuthn / huella / rostro
    await new Promise(r => setTimeout(r, 2200));
    setBioStatus("ok");
    setTimeout(() => {
      onLogin({
        perfil,
        nombre: nombre || (perfil === "ciudadano" ? "Ciudadano" : perfil === "elemento" ? "Elemento" : "Director"),
        id: `USR-${Date.now().toString(36).toUpperCase()}`,
        idioma,
      });
    }, 600);
  };

  return (
    <div style={{
      width:"100%", height:"100%",
      background:"linear-gradient(160deg,#030810 0%,#061428 50%,#030810 100%)",
      display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
      fontFamily:"Courier New,monospace", color:"#c8e6ff", position:"relative", overflow:"hidden",
    }}>
      <style>{`
        @keyframes blk{0%,100%{opacity:1}50%{opacity:.2}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
        @keyframes pulse{0%{box-shadow:0 0 0 0 #00e5ff44}70%{box-shadow:0 0 0 18px transparent}100%{box-shadow:0 0 0 0 transparent}}
        @keyframes glow{0%,100%{opacity:.3}50%{opacity:.7}}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:#00e5ff33}
      `}</style>

      {/* Fondo decorativo */}
      <div style={{position:"absolute",top:0,left:0,right:0,bottom:0,overflow:"hidden",pointerEvents:"none"}}>
        {[...Array(6)].map((_,i) => (
          <div key={i} style={{
            position:"absolute",
            left:`${10+i*15}%`, top:`${20+i*10}%`,
            width:200+i*80, height:200+i*80,
            borderRadius:"50%",
            border:"1px solid #00e5ff0a",
            animation:`glow ${3+i}s ease-in-out infinite`,
          }}/>
        ))}
      </div>

      {/* Logo */}
      <div style={{textAlign:"center", marginBottom:32, animation:"fadeIn .5s ease"}}>
        <div style={{fontSize:11, color:"#00e5ff88", letterSpacing:4, marginBottom:8}}>SISTEMA NACIONAL</div>
        <div style={{fontSize:28, fontWeight:"bold", color:"#00e5ff", letterSpacing:3, lineHeight:1}}>
          GUARDIAN
        </div>
        <div style={{fontSize:28, fontWeight:"bold", color:"#ffffff", letterSpacing:3, lineHeight:1}}>
          CIUDADANO
        </div>
        <div style={{fontSize:9, color:"#8899aa", marginTop:8, letterSpacing:2}}>
          SANTI NEXUS · IBM WATSONX
        </div>
        <div style={{fontSize:12, color:"#00e5ff99", marginTop:12, fontStyle:"italic", letterSpacing:1}}>
          {tx("bienvenida", idioma)}
        </div>
      </div>

      {/* Selector idioma */}
      <div style={{marginBottom:20, animation:"fadeIn .6s ease"}}>
        <select
          value={idioma}
          onChange={e => setIdioma(e.target.value)}
          style={{
            background:"#0a1628", border:"1px solid #00e5ff33",
            color:"#c8e6ff", padding:"6px 12px", borderRadius:4,
            fontSize:11, fontFamily:"Courier New,monospace", outline:"none", cursor:"pointer",
          }}
        >
          {["Oficial","Internacional","Lengua Indigena","Accesibilidad"].map(g => (
            <optgroup key={g} label={g} style={{background:"#0a1628"}}>
              {IDIOMAS.filter(i => i.grupo===g).map(i => (
                <option key={i.code} value={i.code}>{i.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Panel principal */}
      <div style={{
        background:"#060e1acc", border:"1px solid #00e5ff22",
        borderRadius:12, padding:"28px 32px", width:340,
        display:"flex", flexDirection:"column", gap:14,
        animation:"fadeIn .7s ease", backdropFilter:"blur(8px)",
      }}>

        {vista === "inicio" && (
          <>
            {/* Selector de perfil */}
            <div style={{display:"flex", gap:6}}>
              {(["ciudadano","elemento","mando"] as Perfil[]).map(p => (
                <button key={p} onClick={() => setPerfil(p)} style={{
                  flex:1, padding:"7px 0",
                  background: perfil===p ? "#00e5ff22" : "transparent",
                  border:`1px solid ${perfil===p?"#00e5ff":"#00e5ff33"}`,
                  color: perfil===p?"#00e5ff":"#8899aa",
                  borderRadius:4, cursor:"pointer", fontSize:9, letterSpacing:1,
                  textTransform:"uppercase" as const,
                }}>
                  {p==="ciudadano"?"Ciudadano":p==="elemento"?"Elemento":"Mando"}
                </button>
              ))}
            </div>

            <div style={{fontSize:9, color:"#8899aa", textAlign:"center", lineHeight:1.6, padding:"4px 0"}}>
              {perfil === "ciudadano" && "Acceso para ciudadanos. Solo veras tu reporte y estado de tu caso."}
              {perfil === "elemento" && "Acceso para elementos policiales. Solo veras tus ordenes y ruta asignada."}
              {perfil === "mando" && "Acceso completo al Centro de Mando y Operaciones Nacional."}
            </div>

            <button
              onClick={() => setVista("bio")}
              style={{
                background:"linear-gradient(135deg,#003366,#0066cc)",
                border:"1px solid #0088ff55",
                color:"#fff", padding:"13px 0", borderRadius:6,
                cursor:"pointer", fontSize:13, fontWeight:"bold", letterSpacing:2,
                animation:"pulse 2.5s infinite",
              }}
            >
              {tx("acceder", idioma)}
            </button>

            <button
              onClick={() => setVista("registrar")}
              style={{
                background:"transparent", border:"1px solid #00e5ff33",
                color:"#00e5ff88", padding:"9px 0", borderRadius:5,
                cursor:"pointer", fontSize:11, letterSpacing:1,
              }}
            >
              {tx("registrarse", idioma)}
            </button>

            <div style={{fontSize:8, color:"#334455", textAlign:"center", lineHeight:1.5}}>
              Sistema protegido. Cada acceso queda registrado.<br/>
              Uso exclusivo para ciudadanos y personal autorizado.
            </div>
          </>
        )}

        {vista === "bio" && (
          <div style={{display:"flex", flexDirection:"column", alignItems:"center", gap:16, padding:"8px 0", animation:"fadeIn .3s ease"}}>

            {/* Icono biometrico */}
            <div style={{
              width:80, height:80, borderRadius:"50%",
              border:`3px solid ${bioStatus==="ok"?"#00e676":bioStatus==="leyendo"?"#00e5ff":"#00e5ff66"}`,
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:32,
              animation: bioStatus==="leyendo" ? "pulse 1s infinite" : bioStatus==="ok" ? "none" : "none",
              background: bioStatus==="ok" ? "#00e67611" : "#00e5ff08",
              transition:"all .4s",
            }}>
              {bioStatus==="ok" ? "✓" : bioStatus==="leyendo" ? "⬡" : perfil==="ciudadano" ? "" : perfil==="elemento" ? "" : "⭐"}
            </div>

            <div style={{textAlign:"center"}}>
              <div style={{fontSize:12, color:"#00e5ff", fontWeight:"bold", letterSpacing:1}}>
                {bioStatus==="idle" && "Coloca tu rostro o huella"}
                {bioStatus==="leyendo" && <span style={{animation:"blk .8s infinite", display:"block"}}>Verificando identidad...</span>}
                {bioStatus==="ok" && <span style={{color:"#00e676"}}>Identidad verificada</span>}
              </div>
              <div style={{fontSize:8, color:"#8899aa", marginTop:6, lineHeight:1.5}}>
                {bioStatus==="idle" && "Esta verificacion garantiza que eres quien dices ser.\nSolo tu podras consultar tu informacion."}
                {bioStatus==="leyendo" && "Escaneando datos biometricos...\nNo retires tu dispositivo."}
                {bioStatus==="ok" && "Acceso autorizado. Redirigiendo..."}
              </div>
            </div>

            {bioStatus==="idle" && (
              <button
                onClick={activarBio}
                style={{
                  background:"linear-gradient(135deg,#003366,#0066cc)",
                  border:"1px solid #0088ff55",
                  color:"#fff", padding:"11px 28px", borderRadius:6,
                  cursor:"pointer", fontSize:12, fontWeight:"bold", letterSpacing:2,
                }}
              >
                INICIAR ESCANEO
              </button>
            )}

            {bioStatus==="leyendo" && (
              <div style={{width:200, height:4, background:"#0a1628", borderRadius:2, overflow:"hidden"}}>
                <div style={{height:"100%", background:"#00e5ff", borderRadius:2, animation:"scan 1.8s ease-in-out infinite"}}
                  className="scan-bar"
                />
              </div>
            )}

            <button onClick={() => { setBioStatus("idle"); setVista("inicio"); }}
              style={{background:"transparent", border:"none", color:"#8899aa", cursor:"pointer", fontSize:9}}>
              Cancelar
            </button>
          </div>
        )}

        {vista === "registrar" && (
          <div style={{display:"flex", flexDirection:"column", gap:12, animation:"fadeIn .3s ease"}}>
            <div style={{fontSize:12, color:"#00e5ff", fontWeight:"bold", textAlign:"center", letterSpacing:1}}>
              NUEVO REGISTRO
            </div>
            <div style={{fontSize:9, color:"#8899aa", lineHeight:1.6, textAlign:"center"}}>
              Registrate para tener acceso a tus reportes y seguimiento de casos.
              Tu identidad biometrica quedara asociada a tu cuenta.
            </div>
            <input
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              placeholder="Nombre completo"
              style={{background:"#0a1628", border:"1px solid #00e5ff33", color:"#c8e6ff", padding:"9px 11px", borderRadius:4, fontSize:11, fontFamily:"Courier New,monospace", outline:"none"}}
            />
            <button
              onClick={() => setVista("bio")}
              disabled={!nombre.trim()}
              style={{
                background: nombre.trim() ? "linear-gradient(135deg,#003366,#0066cc)" : "#0a1628",
                border:"1px solid #0088ff55", color:"#fff", padding:"11px 0",
                borderRadius:5, cursor: nombre.trim() ? "pointer" : "not-allowed",
                fontSize:12, fontWeight:"bold", letterSpacing:2,
              }}
            >
              CONTINUAR CON BIOMETRIA
            </button>
            <button onClick={() => setVista("inicio")}
              style={{background:"transparent", border:"none", color:"#8899aa", cursor:"pointer", fontSize:9}}>
              Volver
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{marginTop:24, fontSize:8, color:"#1a2a3a", textAlign:"center", letterSpacing:1}}>
        SANTI NEXUS · IBM WATSONX · GUARDIÁN CIUDADANO v3.0<br/>
        {tx("subtitulo", idioma)}
      </div>
    </div>
  );
}

// ======================================================================
//  APP PRINCIPAL -- vista segun perfil
// ======================================================================
export function CitizenGuardian() {
  const [sesion, setSesion] = useState<Sesion|null>(null);

  if (!sesion) return <LoginScreen onLogin={setSesion} />;
  if (sesion.perfil === "mando")    return <RedirectMando onSalir={() => setSesion(null)} />;
  if (sesion.perfil === "elemento") return <VistaElemento sesion={sesion} onSalir={() => setSesion(null)} />;
  return <VistaCiudadano sesion={sesion} onSalir={() => setSesion(null)} />;
}

// ======================================================================
//  REDIRECT MANDO
// ======================================================================
function RedirectMando({onSalir}: {onSalir: () => void}) {
  return (
    <div style={{width:"100%",height:"100%",background:"#030810",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:"Courier New,monospace",color:"#c8e6ff",gap:16}}>
      <div style={{fontSize:14,color:"#00e5ff",letterSpacing:2}}>ACCESO DE MANDO DETECTADO</div>
      <div style={{fontSize:10,color:"#8899aa"}}>Redirigiendo al C.M.O. Nacional...</div>
      <div style={{fontSize:10,color:"#00e676"}}>Usa el tab C.M.O. en la barra de navegacion.</div>
      <button onClick={onSalir} style={{marginTop:16,background:"transparent",border:"1px solid #00e5ff33",color:"#8899aa",padding:"8px 20px",borderRadius:4,cursor:"pointer",fontSize:10}}>
        Cambiar perfil
      </button>
    </div>
  );
}

// ======================================================================
//  VISTA ELEMENTO POLICIAL
// ======================================================================
function VistaElemento({sesion, onSalir}: {sesion:Sesion, onSalir:()=>void}) {
  return (
    <div style={{width:"100%",height:"100%",background:"#030810",display:"flex",flexDirection:"column",fontFamily:"Courier New,monospace",color:"#c8e6ff",overflow:"hidden"}}>
      <style>{`@keyframes blk{0%,100%{opacity:1}50%{opacity:.2}}@keyframes fadeIn{from{opacity:0}to{opacity:1}}`}</style>
      <div style={{background:"#060e1a",borderBottom:"1px solid #00e5ff22",padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{fontSize:13,color:"#00e5ff",fontWeight:"bold",letterSpacing:2}}>GUARDIAN CIUDADANO -- ELEMENTO</div>
          <div style={{fontSize:9,color:"#8899aa"}}>{sesion.nombre} · {sesion.id}</div>
        </div>
        <button onClick={onSalir} style={{background:"transparent",border:"1px solid #ff174444",color:"#ff7744",padding:"5px 10px",borderRadius:3,cursor:"pointer",fontSize:9}}>Salir</button>
      </div>

      <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",padding:24}}>
        <div style={{maxWidth:420,width:"100%",background:"#060e1a",border:"1px solid #00e5ff22",borderRadius:8,padding:24,display:"flex",flexDirection:"column",gap:16}}>
          <div style={{fontSize:14,color:"#00e5ff",fontWeight:"bold",letterSpacing:1,textAlign:"center"}}>
            ORDENES DE SERVICIO
          </div>

          {/* Orden activa simulada */}
          <div style={{background:"#0a1628",border:"1px solid #ff174466",borderLeft:"3px solid #ff1744",borderRadius:4,padding:"12px 14px"}}>
            <div style={{fontSize:10,color:"#ff1744",fontWeight:"bold",marginBottom:4}}>DESPACHO ACTIVO</div>
            <div style={{fontSize:12,color:"#e0eeff"}}>Robo a negocio -- Gustavo A. Madero</div>
            <div style={{fontSize:9,color:"#8899aa",marginTop:4}}>Folio: RC-20261124-110500-B2X9</div>
            <div style={{fontSize:9,color:"#8899aa"}}>Prioridad: Alta · Tiempo estimado: 4 min</div>
          </div>

          <div style={{background:"#001a0a",border:"1px solid #00e67633",borderRadius:4,padding:"10px 12px"}}>
            <div style={{fontSize:9,color:"#00e676",marginBottom:6,letterSpacing:1}}>RUTA ASIGNADA</div>
            <div style={{fontSize:10,color:"#8899aa",lineHeight:1.8}}>
              <div>Punto de origen: Tu ubicacion actual</div>
              <div>Destino: Av. Instituto Politecnico 1234</div>
              <div>Distancia: 2.3 km · Tiempo: 4 min</div>
            </div>
            <div style={{fontSize:8,color:"#334455",marginTop:8}}>
              Ruta calculada por Motor Cuantico SANTI NEXUS.<br/>
              La ruta exacta solo es visible para el elemento asignado.
            </div>
          </div>

          <div style={{display:"flex",gap:8}}>
            <button style={{flex:1,background:"#00e67622",border:"1px solid #00e676",color:"#00e676",padding:"10px 0",borderRadius:4,cursor:"pointer",fontSize:11,fontWeight:"bold"}}>
              CONFIRMAR LLEGADA
            </button>
            <button style={{flex:1,background:"#ff174422",border:"1px solid #ff1744",color:"#ff7744",padding:"10px 0",borderRadius:4,cursor:"pointer",fontSize:11}}>
              REPORTAR NOVEDAD
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ======================================================================
//  VISTA CIUDADANO -- acceso aislado
// ======================================================================
function VistaCiudadano({sesion, onSalir}: {sesion:Sesion, onSalir:()=>void}) {
  const idioma = sesion.idioma;
  const [vistaApp, setVistaApp] = useState<VistaApp>("reporte");

  // Estado reporte
  const [desc, setDesc]           = useState("");
  const [coords, setCoords]       = useState<[number,number]>([19.4326,-99.1332]);
  const [status, setStatus]       = useState<"idle"|"evaluando"|"ok"|"falso">("idle");
  const [folio, setFolio]         = useState("");
  const [score, setScore]         = useState(0);
  const [razon, setRazon]         = useState("");
  const [proximo, setProximo]     = useState(false);

  // Evidencia
  const [evFiles, setEvFiles]     = useState<File[]>([]);
  const [evComent, setEvComent]   = useState("");
  const [evCalif, setEvCalif]     = useState<number|null>(null);
  const [evStatus, setEvStatus]   = useState<"idle"|"enviando"|"ok">("idle");
  const [evFolio, setEvFolio]     = useState("");
  const evRef = useRef<HTMLInputElement>(null);

  // Carpeta
  const [carpNum, setCarpNum]     = useState("");
  const [carpBio, setCarpBio]     = useState<"idle"|"leyendo"|"ok"|"err">("idle");
  const [carpData, setCarpData]   = useState<null|{folio:string,estado:string,agente:string,fecha:string}>(null);

  // Simula movimiento de unidad hacia el ciudadano
  useEffect(() => {
    if (status !== "ok" || score < 70) return;
    const t = setTimeout(() => setProximo(true), 7000);
    return () => clearTimeout(t);
  }, [status, score]);

  const reportar = async () => {
    if (!desc.trim()) return;
    setStatus("evaluando");
    const {score:s, razon:r} = await evaluarLlamado(desc, coords);
    setScore(s);
    setRazon(r);
    if (s < 40) { setStatus("falso"); return; }
    const f = generarFolio("ciudadano");
    setFolio(f);
    const msg = [
      `GUARDIAN CIUDADANO -- REPORTE`,
      `Folio: ${f}`,
      `Usuario: ${sesion.nombre} (${sesion.id})`,
      `Idioma: ${IDIOMAS.find(i=>i.code===idioma)?.label||idioma}`,
      `Descripcion: ${desc}`,
      `Score IA: ${s}/100 -- ${r}`,
      `Coordenadas: ${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}`,
      `Hora: ${new Date().toLocaleString("es-MX")}`,
      s>=70 ? `ACCION: Unidades despachadas.` : `ACCION: Pendiente validacion.`,
    ].join("\n");
    await enviarTelegram(msg);
    setStatus("ok");
  };

  const subirEvidencia = async () => {
    if (evStatus === "ok") return;
    setEvStatus("enviando");
    const f = generarFolio("evidencia");
    setEvFolio(f);
    const msg = [
      `GUARDIAN CIUDADANO -- EVIDENCIA`,
      `Folio evidencia: ${f}`,
      `Folio reporte: ${folio}`,
      `Usuario: ${sesion.nombre} (${sesion.id})`,
      `Calificacion: ${evCalif !== null ? evCalif+"/5" : "Sin calificar"}`,
      `Comentarios: ${evComent || "Sin comentarios"}`,
      `Archivos: ${evFiles.map(f=>f.name).join(", ") || "Ninguno"}`,
      `Hora: ${new Date().toLocaleString("es-MX")}`,
      `Evidencia sellada con timestamp inmutable.`,
    ].join("\n");
    await enviarTelegram(msg);
    setEvStatus("ok");
  };

  const consultarCarpeta = async () => {
    if (!carpNum.trim()) return;
    setCarpBio("leyendo");
    // Registra la consulta en Telegram (transparencia)
    const msg = `GUARDIAN CIUDADANO -- CONSULTA CARPETA\nFolio: ${carpNum}\nUsuario: ${sesion.nombre} (${sesion.id})\nHora: ${new Date().toLocaleString("es-MX")}\nAcceso registrado con identidad biometrica.`;
    await enviarTelegram(msg);
    await new Promise(r => setTimeout(r, 2000));
    if (carpNum.startsWith("RC-") || carpNum.startsWith("CV-") || carpNum.startsWith("GC-")) {
      setCarpBio("ok");
      setCarpData({folio:carpNum, estado:"En investigacion -- Ministerio Publico CDMX", agente:"Agente M. Torres", fecha:new Date().toLocaleDateString("es-MX")});
    } else {
      setCarpBio("err");
      setCarpData(null);
    }
  };

  const P: React.CSSProperties = {
    maxWidth:500, width:"100%",
    background:"#060e1a", border:"1px solid #00e5ff22",
    borderRadius:8, padding:24,
    display:"flex", flexDirection:"column", gap:14,
  };

  return (
    <div style={{width:"100%",height:"100%",background:"#030810",display:"flex",flexDirection:"column",fontFamily:"Courier New,monospace",color:"#c8e6ff",overflow:"hidden"}}>
      <style>{`
        @keyframes blk{0%,100%{opacity:1}50%{opacity:.2}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%{box-shadow:0 0 0 0 #00e5ff33}70%{box-shadow:0 0 0 12px transparent}100%{box-shadow:0 0 0 0 transparent}}
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-thumb{background:#00e5ff33}
      `}</style>

      {/* Header */}
      <div style={{background:"#060e1a",borderBottom:"1px solid #00e5ff22",padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
        <div>
          <div style={{fontSize:14,color:"#00e5ff",fontWeight:"bold",letterSpacing:2}}>GUARDIAN CIUDADANO</div>
          <div style={{fontSize:8,color:"#8899aa"}}>
            {sesion.nombre} · {sesion.id} · {IDIOMAS.find(i=>i.code===idioma)?.label}
          </div>
        </div>

        {/* Tabs */}
        <div style={{display:"flex",gap:4}}>
          {([
            {id:"reporte", label:"REPORTAR"},
            {id:"estado",  label:"MI REPORTE"},
            {id:"carpeta", label:"MI CARPETA"},
          ] as {id:VistaApp, label:string}[]).map(tab => (
            <button key={tab.id} onClick={() => setVistaApp(tab.id)} style={{
              background: vistaApp===tab.id ? "#00e5ff22" : "transparent",
              border:`1px solid ${vistaApp===tab.id?"#00e5ff":"#00e5ff33"}`,
              color: vistaApp===tab.id?"#00e5ff":"#8899aa",
              padding:"5px 10px", borderRadius:3, cursor:"pointer", fontSize:9, letterSpacing:1,
            }}>
              {tab.label}
            </button>
          ))}
        </div>

        <button onClick={onSalir} style={{background:"transparent",border:"1px solid #ff174433",color:"#ff7744",padding:"5px 10px",borderRadius:3,cursor:"pointer",fontSize:9}}>
          {tx("salir", idioma)}
        </button>
      </div>

      {/* Contenido */}
      <div style={{flex:1,overflowY:"auto",display:"flex",alignItems:"flex-start",justifyContent:"center",padding:"20px 16px"}}>

        {/* ---- VISTA REPORTAR ---- */}
        {vistaApp === "reporte" && (
          <div style={P}>
            <div style={{fontSize:16,color:"#00e5ff",fontWeight:"bold",letterSpacing:2,textAlign:"center"}}>
              {tx("reportar", idioma)}
            </div>
            <div style={{fontSize:10,color:"#8899aa",textAlign:"center",lineHeight:1.6}}>
              Tu reporte es validado por inteligencia artificial antes de despachar unidades.<br/>
              Recibes un folio inmutable que nadie puede modificar.
            </div>

            {status !== "idle" && score > 0 && (
              <div style={{background:"#0a1628",border:`1px solid ${score>=70?"#00e676":score>=40?"#ffd600":"#ff1744"}`,borderRadius:4,padding:"8px 12px",animation:"fadeIn .3s ease"}}>
                <div style={{fontSize:9,color:"#8899aa"}}>VALIDACION IA</div>
                <div style={{fontSize:22,fontWeight:"bold",color:score>=70?"#00e676":score>=40?"#ffd600":"#ff1744"}}>{score}<span style={{fontSize:11}}>/100</span></div>
                <div style={{fontSize:9,color:"#aaa",marginTop:3}}>{razon}</div>
              </div>
            )}

            {status === "falso" && (
              <div style={{background:"#1a0000",border:"1px solid #ff174444",borderRadius:4,padding:"10px",fontSize:10,color:"#ff7744",animation:"fadeIn .3s ease"}}>
                Reporte no procesado. Si es una emergencia real, llama al 911.
              </div>
            )}

            {status === "ok" && folio && (
              <div style={{background:"#001a0a",border:"1px solid #00e67644",borderRadius:5,padding:"12px",animation:"fadeIn .3s ease"}}>
                <div style={{fontSize:10,color:"#00e676",fontWeight:"bold"}}>Reporte registrado</div>
                <div style={{fontSize:9,color:"#8899aa",marginTop:4}}>Folio inmutable:</div>
                <div style={{fontSize:13,color:"#00e5ff",fontFamily:"monospace",wordBreak:"break-all",letterSpacing:1}}>{folio}</div>
                <div style={{fontSize:9,color:"#8899aa",marginTop:6,lineHeight:1.6}}>
                  {score >= 70 ? "Unidad en camino a tu ubicacion." : "Reporte en espera de validacion por operador."}
                </div>
                {proximo && (
                  <div style={{marginTop:8,background:"#002a1a",border:"1px solid #00e676",borderRadius:4,padding:"10px",animation:"fadeIn .3s ease"}}>
                    <div style={{fontSize:13,color:"#00e676",fontWeight:"bold",animation:"blk 1s infinite"}}>
                      APOYO PROXIMO
                    </div>
                    <div style={{fontSize:10,color:"#aaa",marginTop:3}}>
                      {tx("apoyo", idioma)}
                    </div>
                    <div style={{fontSize:8,color:"#334455",marginTop:4}}>Permanece en un lugar visible y seguro.</div>
                  </div>
                )}
                <button onClick={() => setVistaApp("estado")} style={{marginTop:10,background:"#00e5ff11",border:"1px solid #00e5ff33",color:"#00e5ff",padding:"8px 0",borderRadius:4,cursor:"pointer",fontSize:10,width:"100%"}}>
                  Ver estado de mi reporte
                </button>
              </div>
            )}

            <textarea
              value={desc}
              onChange={e => setDesc(e.target.value)}
              placeholder={tx("desc_placeholder", idioma)}
              rows={4}
              disabled={status==="ok"}
              style={{background:"#0a1628",border:"1px solid #00e5ff33",borderRadius:4,color:"#c8e6ff",padding:"10px",fontSize:11,fontFamily:"Courier New",resize:"vertical",outline:"none"}}
            />

            <div style={{fontSize:9,color:"#8899aa",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span>{tx("gps_label",idioma)} {coords[0].toFixed(4)}, {coords[1].toFixed(4)}</span>
              <span style={{color:"#00e5ff88",cursor:"pointer"}} onClick={() => setCoords([19.4326+(Math.random()-.5)*.05,-99.1332+(Math.random()-.5)*.05])}>
                {tx("gps_update",idioma)}
              </span>
            </div>

            {status !== "ok" && (
              <button
                onClick={reportar}
                disabled={status==="evaluando" || !desc.trim()}
                style={{
                  background:"linear-gradient(135deg,#003366,#0066cc)",
                  border:"1px solid #0088ff55",color:"#fff",
                  padding:"13px 0",borderRadius:6,cursor:"pointer",
                  fontSize:13,fontWeight:"bold",letterSpacing:2,
                  animation:"pulse 2s infinite",
                  opacity: desc.trim() ? 1 : .5,
                }}
              >
                {status==="evaluando" ? tx("evaluando",idioma) : tx("enviar",idioma)}
              </button>
            )}

            <div style={{fontSize:8,color:"#334455",textAlign:"center",lineHeight:1.5}}>
              {tx("privacidad", idioma)}
            </div>
          </div>
        )}

        {/* ---- VISTA MI REPORTE / ESTADO ---- */}
        {vistaApp === "estado" && (
          <div style={P}>
            <div style={{fontSize:15,color:"#00e5ff",fontWeight:"bold",letterSpacing:2,textAlign:"center"}}>
              {tx("mireporte", idioma)}
            </div>

            {!folio ? (
              <div style={{textAlign:"center",padding:"24px 0"}}>
                <div style={{fontSize:10,color:"#8899aa",lineHeight:1.8}}>
                  Aun no has realizado ningun reporte en esta sesion.<br/>
                  Ve a la pestana REPORTAR para iniciar.
                </div>
                <button onClick={() => setVistaApp("reporte")} style={{marginTop:16,background:"#00e5ff11",border:"1px solid #00e5ff33",color:"#00e5ff",padding:"10px 24px",borderRadius:5,cursor:"pointer",fontSize:11}}>
                  Ir a Reportar
                </button>
              </div>
            ) : (
              <>
                {/* Estado del reporte */}
                <div style={{background:"#0a1628",border:"1px solid #00e5ff22",borderRadius:5,padding:"12px 14px",display:"flex",flexDirection:"column",gap:6}}>
                  <div style={{fontSize:9,color:"#00e5ff99",letterSpacing:1}}>FOLIO DE REPORTE</div>
                  <div style={{fontSize:13,color:"#00e5ff",fontFamily:"monospace",wordBreak:"break-all"}}>{folio}</div>
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
                    <span style={{fontSize:9,color:"#8899aa"}}>Estado:</span>
                    <span style={{fontSize:9,color:score>=70?"#00e676":"#ffd600",fontWeight:"bold"}}>
                      {score>=70 ? "Unidad despachada" : "En validacion por operador"}
                    </span>
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between"}}>
                    <span style={{fontSize:9,color:"#8899aa"}}>Score IA:</span>
                    <span style={{fontSize:9,color:score>=70?"#00e676":score>=40?"#ffd600":"#ff7744"}}>{score}/100</span>
                  </div>
                </div>

                {/* Notificacion apoyo proximo */}
                {proximo && (
                  <div style={{background:"#002a1a",border:"2px solid #00e676",borderRadius:6,padding:"14px",animation:"fadeIn .3s ease",textAlign:"center"}}>
                    <div style={{fontSize:16,color:"#00e676",fontWeight:"bold",animation:"blk 1s infinite"}}>
                      APOYO PROXIMO
                    </div>
                    <div style={{fontSize:10,color:"#aaa",marginTop:6}}>{tx("apoyo", idioma)}</div>
                  </div>
                )}

                {/* Evidencia post-atencion */}
                <div style={{background:"#060e1a",border:"1px solid #00e5ff22",borderRadius:6,padding:"14px",display:"flex",flexDirection:"column",gap:10}}>
                  <div style={{fontSize:12,color:"#00e5ff",fontWeight:"bold"}}>EVIDENCIA Y CALIFICACION</div>
                  <div style={{fontSize:9,color:"#8899aa",lineHeight:1.6}}>
                    Puedes subir fotos, videos o comentarios.<br/>
                    Evidencia sellada con timestamp inmutable -- protege a ambas partes.
                  </div>

                  <div>
                    <div style={{fontSize:9,color:"#8899aa",marginBottom:5}}>{tx("califica", idioma)}</div>
                    <div style={{display:"flex",gap:6,alignItems:"center"}}>
                      {[1,2,3,4,5].map(n => (
                        <button key={n} onClick={() => setEvCalif(n)}
                          style={{background:"transparent",border:"none",cursor:"pointer",fontSize:22,
                            color: evCalif!==null && n<=evCalif?"#ffd600":"#334455",padding:0,transition:"color .2s"}}>
                          ★
                        </button>
                      ))}
                      {evCalif && <span style={{fontSize:9,color:"#8899aa"}}>{["","Muy malo","Malo","Regular","Bueno","Excelente"][evCalif]}</span>}
                    </div>
                  </div>

                  <textarea
                    value={evComent}
                    onChange={e => setEvComent(e.target.value)}
                    placeholder="Comentarios sobre la atencion (opcional)..."
                    rows={3}
                    disabled={evStatus==="ok"}
                    style={{background:"#0a1628",border:"1px solid #00e5ff22",borderRadius:4,color:"#c8e6ff",padding:"8px",fontSize:10,fontFamily:"Courier New",resize:"vertical",outline:"none"}}
                  />

                  <input ref={evRef} type="file" multiple accept="image/*,video/*,.pdf" style={{display:"none"}}
                    onChange={e => { if(e.target.files) setEvFiles(Array.from(e.target.files)); }}
                  />
                  <button
                    onClick={() => evRef.current?.click()}
                    disabled={evStatus==="ok"}
                    style={{background:"#0a1628",border:"1px solid #00e5ff33",color:"#00e5ff",padding:"9px",borderRadius:4,cursor:"pointer",fontSize:10,textAlign:"left"}}
                  >
                    {evFiles.length===0 ? tx("evidencia",idioma) : `${evFiles.length} archivo(s) seleccionado(s)`}
                  </button>

                  {evStatus==="ok" && evFolio ? (
                    <div style={{background:"#001a0a",border:"1px solid #00e67633",borderRadius:4,padding:"10px",animation:"fadeIn .3s ease"}}>
                      <div style={{fontSize:10,color:"#00e676",fontWeight:"bold"}}>Evidencia sellada</div>
                      <div style={{fontSize:11,color:"#00e5ff",fontFamily:"monospace",marginTop:4}}>{evFolio}</div>
                      <div style={{fontSize:8,color:"#334455",marginTop:6}}>Timestamp inmutable. No puede alterarse.</div>
                    </div>
                  ) : (
                    <>
                      <button onClick={subirEvidencia} disabled={evStatus==="enviando"}
                        style={{background:"linear-gradient(135deg,#001a33,#003366)",border:"1px solid #00e5ff44",color:"#00e5ff",padding:"10px 0",borderRadius:5,cursor:"pointer",fontSize:11,fontWeight:"bold",letterSpacing:1}}>
                        {evStatus==="enviando" ? "SELLANDO..." : tx("registrar_ev",idioma)}
                      </button>
                      <button onClick={() => setEvStatus("ok")}
                        style={{background:"transparent",border:"1px solid #334455",color:"#556677",padding:"7px 0",borderRadius:4,cursor:"pointer",fontSize:9}}>
                        {tx("no_agregar",idioma)}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ---- VISTA CARPETA ---- */}
        {vistaApp === "carpeta" && (
          <div style={P}>
            <div style={{fontSize:15,color:"#00e5ff",fontWeight:"bold",letterSpacing:2,textAlign:"center"}}>
              {tx("carpeta_titulo", idioma)}
            </div>
            <div style={{fontSize:10,color:"#8899aa",textAlign:"center",lineHeight:1.6}}>
              Consulta el estado de tu denuncia oficial.<br/>
              Requiere verificacion biometrica. La consulta queda registrada.<br/>
              <span style={{color:"#00e5ff88"}}>Transparencia total -- ningun funcionario puede ocultar informacion.</span>
            </div>

            <input
              value={carpNum}
              onChange={e => setCarpNum(e.target.value.toUpperCase())}
              placeholder="Ej: RC-20261124-105500-A3F2"
              style={{background:"#0a1628",border:"1px solid #00e5ff33",borderRadius:4,color:"#c8e6ff",padding:"10px 12px",fontSize:11,fontFamily:"Courier New",outline:"none",letterSpacing:1}}
            />

            <button
              onClick={consultarCarpeta}
              disabled={carpBio==="leyendo" || !carpNum.trim()}
              style={{
                background:"linear-gradient(135deg,#001a33,#003366)",
                border:"1px solid #00e5ff44",color:"#00e5ff",
                padding:"12px 0",borderRadius:6,cursor:"pointer",
                fontSize:12,fontWeight:"bold",letterSpacing:2,
                opacity: carpNum.trim() ? 1 : .5,
              }}
            >
              {carpBio==="leyendo" ? tx("carpeta_leyendo",idioma) : tx("carpeta_bio",idioma)}
            </button>

            {carpBio==="leyendo" && (
              <div style={{textAlign:"center",fontSize:9,color:"#00e5ff88",animation:"blk 1s infinite"}}>
                Verificando identidad biometrica...<br/>
                <span style={{color:"#334455"}}>Esta consulta queda registrada con tu identidad.</span>
              </div>
            )}

            {carpBio==="ok" && carpData && (
              <div style={{background:"#001a0a",border:"1px solid #00e67633",borderRadius:6,padding:"14px",animation:"fadeIn .3s ease",display:"flex",flexDirection:"column",gap:8}}>
                <div style={{fontSize:10,color:"#00e676",fontWeight:"bold"}}>Acceso autorizado -- Consulta registrada</div>
                <div style={{fontSize:9,color:"#8899aa"}}>Folio: <span style={{color:"#00e5ff",fontFamily:"monospace"}}>{carpData.folio}</span></div>
                <div style={{fontSize:9,color:"#8899aa"}}>Estado: <span style={{color:"#ffd600"}}>{carpData.estado}</span></div>
                <div style={{fontSize:9,color:"#8899aa"}}>Agente: <span style={{color:"#c8e6ff"}}>{carpData.agente}</span></div>
                <div style={{fontSize:9,color:"#8899aa"}}>Ultima actualizacion: <span style={{color:"#c8e6ff"}}>{carpData.fecha}</span></div>
                <div style={{fontSize:8,color:"#334455",marginTop:4,lineHeight:1.6}}>
                  Esta consulta fue registrada con tu identidad biometrica.<br/>
                  Tienes derecho a impugnar cualquier informacion incorrecta.
                </div>
              </div>
            )}

            {carpBio==="err" && (
              <div style={{background:"#1a0000",border:"1px solid #ff174433",borderRadius:4,padding:"10px",fontSize:10,color:"#ff7744",animation:"fadeIn .3s ease"}}>
                Folio no encontrado. Verifica el numero de carpeta o consultalo en la fiscalia.
              </div>
            )}
          </div>
        )}

      </div>

      {/* Footer */}
      <div style={{background:"#040c16",borderTop:"1px solid #00e5ff11",padding:"4px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
        <div style={{fontSize:7,color:"#1a2a3a"}}>GUARDIAN CIUDADANO v3.0 · SANTI NEXUS · IBM WATSONX</div>
        <div style={{fontSize:7,color:"#1a2a3a"}}>SISTEMA PROTEGIDO -- INFORMACION CLASIFICADA POR CAPAS</div>
      </div>
    </div>
  );
}

export default CitizenGuardian;
