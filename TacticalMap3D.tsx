import { useEffect, useRef, useState, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const DEPENDENCIAS = [
  { id:"SSP",   nombre:"SSP",       color:"#2979ff", tipo:"Policía Municipal"  },
  { id:"SSPC",  nombre:"SSPC",      color:"#00b0ff", tipo:"Policía Estatal"    },
  { id:"GN",    nombre:"GN",        color:"#00e676", tipo:"Guardia Nacional"   },
  { id:"FGR",   nombre:"FGR",       color:"#aa00ff", tipo:"Fiscalía Federal"   },
  { id:"FGJEM", nombre:"FGJEM",     color:"#d500f9", tipo:"Fiscalía Estatal"   },
  { id:"IMSS",  nombre:"IMSS",      color:"#ff1744", tipo:"Ambulancia IMSS"    },
  { id:"CRUM",  nombre:"Cruz Roja", color:"#ff5252", tipo:"Cruz Roja"          },
  { id:"BOMB",  nombre:"Bomberos",  color:"#ff6d00", tipo:"Bomberos"           },
  { id:"PERI",  nombre:"Peritos",   color:"#ffd600", tipo:"Peritos"            },
  { id:"TRAN",  nombre:"Tránsito",  color:"#1de9b6", tipo:"Tránsito Mpal"      },
];

const SECTORES_CDMX = [
  { nombre:"Centro",     lat:19.4326, lon:-99.1332 },
  { nombre:"Norte",      lat:19.5100, lon:-99.1200 },
  { nombre:"Sur",        lat:19.3200, lon:-99.1600 },
  { nombre:"Oriente",    lat:19.4200, lon:-98.9800 },
  { nombre:"Poniente",   lat:19.4100, lon:-99.2800 },
  { nombre:"Naucalpan",  lat:19.4800, lon:-99.2400 },
  { nombre:"Ecatepec",   lat:19.6100, lon:-99.0500 },
  { nombre:"Tlalpan",    lat:19.2900, lon:-99.1700 },
  { nombre:"Iztapalapa", lat:19.3700, lon:-99.0600 },
  { nombre:"Gustavo A",  lat:19.4800, lon:-99.1000 },
];

const INCIDENTES = [
  "Robo a transeúnte","Accidente vial","Violencia familiar","Robo de vehículo",
  "Lesionado","Riña","Incendio","Persona extraviada","Asalto a negocio","Desmayo",
];

const EVIDENCIAS_TIPOS = [
  "?? Foto capturada","?? Video iniciado","?? Reporte levantado",
  "?? Testigos entrevistados","?? Zona asegurada","?? Muestra recolectada",
];
function getVehicleSVG(dep: string, color: string, estado: string, bearing: number): string {
  const isEmergency = estado === "ATENDIENDO" || estado === "TRASLADO";
  const isAmb  = dep === "IMSS" || dep === "CRUM";
  const isFire = dep === "BOMB";
  const isPeri = dep === "PERI";
  const isTran = dep === "TRAN";
  const isGN   = dep === "GN";

  const bodyColor  = isAmb ? "#e8f4fd" : isFire ? "#cc2200" : isPeri ? "#1a1a1a" : isTran ? "#ff9900" : isGN ? "#1a4a1a" : "#0d1f3c";
  const roofColor  = isAmb ? "#ddeeff" : isFire ? "#aa1800" : isPeri ? "#0a0a0a" : isTran ? "#cc7700" : isGN ? "#0f2d0f" : "#0a1628";
  const stripeColor = color;
  const rot = (bearing * 180 / Math.PI) - 90;
  const uid = dep + Math.floor(bearing * 100);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 40 40" style="transform:rotate(${rot}deg);overflow:visible;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.8));">
  <defs>
    <linearGradient id="body${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bodyColor}"/>
      <stop offset="100%" stop-color="${roofColor}"/>
    </linearGradient>
    <linearGradient id="glass${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#c8e8ff" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#6aacd4" stop-opacity="0.6"/>
    </linearGradient>
    ${isEmergency ? `
    <radialGradient id="hL${uid}" cx="30%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#ff1744" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#ff1744" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="hR${uid}" cx="70%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#2979ff" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#2979ff" stop-opacity="0"/>
    </radialGradient>` : ''}
  </defs>
  ${isEmergency ? `
  <ellipse cx="14" cy="12" rx="11" ry="11" fill="url(#hL${uid})" class="siren-l" opacity="0.7"/>
  <ellipse cx="26" cy="12" rx="11" ry="11" fill="url(#hR${uid})" class="siren-r" opacity="0.7"/>` : ''}
  <ellipse cx="20" cy="34" rx="9" ry="3" fill="rgba(0,0,0,0.5)"/>
  <rect x="11" y="7" width="18" height="26" rx="4" fill="url(#body${uid})" stroke="${stripeColor}" stroke-width="1"/>
  <polygon points="13,7 27,7 25,4 15,4" fill="${bodyColor}" stroke="${stripeColor}" stroke-width="0.8"/>
  <rect x="13" y="7" width="14" height="7" rx="2" fill="url(#glass${uid})"/>
  ${isAmb ? `
  <rect x="11" y="18" width="18" height="3" fill="#ff1744" opacity="0.9"/>
  <rect x="11" y="21" width="18" height="1.5" fill="#ffffff" opacity="0.8"/>
  <text x="20" y="20.5" text-anchor="middle" font-size="2.5" fill="white" font-weight="bold">AMBULANCIA</text>` : `
  <rect x="11" y="19" width="18" height="2.5" fill="${stripeColor}" opacity="0.8"/>`}
  <rect x="13" y="26" width="14" height="5" rx="1.5" fill="url(#glass${uid})" opacity="0.6"/>
  <rect x="11" y="30" width="5" height="3" rx="1" fill="#ff2222" opacity="0.95"/>
  <rect x="24" y="30" width="5" height="3" rx="1" fill="#ff2222" opacity="0.95"/>
  <rect x="11" y="4" width="5" height="2.5" rx="0.8" fill="#ffffcc" opacity="0.98"/>
  <rect x="24" y="4" width="5" height="2.5" rx="0.8" fill="#ffffcc" opacity="0.98"/>
  <ellipse cx="13.5" cy="5.3" rx="2" ry="1.2" fill="white" opacity="0.4"/>
  <ellipse cx="26.5" cy="5.3" rx="2" ry="1.2" fill="white" opacity="0.4"/>
  <rect x="7" y="6" width="5" height="8" rx="2.5" fill="#111" stroke="#333" stroke-width="0.5"/>
  <rect x="28" y="6" width="5" height="8" rx="2.5" fill="#111" stroke="#333" stroke-width="0.5"/>
  <circle cx="9.5" cy="10" r="1.5" fill="#444"/>
  <circle cx="30.5" cy="10" r="1.5" fill="#444"/>
  <rect x="7" y="24" width="5" height="8" rx="2.5" fill="#111" stroke="#333" stroke-width="0.5"/>
  <rect x="28" y="24" width="5" height="8" rx="2.5" fill="#111" stroke="#333" stroke-width="0.5"/>
  <circle cx="9.5" cy="28" r="1.5" fill="#444"/>
  <circle cx="30.5" cy="28" r="1.5" fill="#444"/>
  <rect x="14" y="2.5" width="12" height="3.5" rx="1.8" fill="#0a0a0a" stroke="#333" stroke-width="0.5"/>
  ${isEmergency ? `
  <rect x="14" y="2.5" width="5.5" height="3.5" rx="1.5" fill="#ff1744" class="siren-l" opacity="0.95"/>
  <rect x="20.5" y="2.5" width="5.5" height="3.5" rx="1.5" fill="#2979ff" class="siren-r" opacity="0.95"/>
  <rect x="18.5" y="3" width="3" height="2.5" rx="1" fill="white" class="siren-l" opacity="0.6"/>` : `
  <rect x="14" y="2.5" width="5.5" height="3.5" rx="1.5" fill="#440011" opacity="0.7"/>
  <rect x="20.5" y="2.5" width="5.5" height="3.5" rx="1.5" fill="#001144" opacity="0.7"/>`}
  <text x="20" y="14" text-anchor="middle" font-size="6" fill="white" font-family="'Arial Narrow',monospace" font-weight="bold" opacity="0.95" stroke="rgba(0,0,0,0.9)" stroke-width="0.8">${dep.substring(0,4)}</text>
</svg>`;
}

function generarUnidades() {
  const unidades: any[] = [];
  let id = 1;
  SECTORES_CDMX.forEach(sector => {
    DEPENDENCIAS.forEach(dep => {
      const count = dep.id === "SSP" ? 8 : dep.id === "SSPC" ? 6 : dep.id === "GN" ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const spread = 0.04 + Math.random() * 0.06;
        const angle = Math.random() * Math.PI * 2;
        const estados = ["DISPONIBLE","DISPONIBLE","DISPONIBLE","ATENDIENDO","TRASLADO"];
        unidades.push({
          id: `${dep.id}-${id++}`,
          dep: dep.id,
          color: dep.color,
          tipo: dep.tipo,
          sector: sector.nombre,
          lat: sector.lat + Math.sin(angle) * spread,
          lon: sector.lon + Math.cos(angle) * spread,
          bearing: Math.random() * Math.PI * 2,
          speed: 0.00008 + Math.random() * 0.00015,
          turnRate: (Math.random() - 0.5) * 0.03,
          estado: estados[Math.floor(Math.random() * estados.length)],
          incidente: INCIDENTES[Math.floor(Math.random() * INCIDENTES.length)],
          unidad: `${dep.id}-${String(Math.floor(Math.random()*900)+100)}`,
          folio: `911-${String(Math.floor(Math.random()*90000)+10000)}`,
          evidencias: [] as string[],
          oficial: `OF-${String(Math.floor(Math.random()*9000)+1000)}`,
          horaDespacho: null as string|null,
        });
      }
    });
  });
  return unidades;
}

function distanciaMetros(lat1:number,lon1:number,lat2:number,lon2:number): number {
  const R = 6371000;
  const dLat = (lat2-lat1)*Math.PI/180;
  const dLon = (lon2-lon1)*Math.PI/180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function horaActual(): string {
  return new Date().toLocaleTimeString("es-MX", { hour:"2-digit", minute:"2-digit", second:"2-digit" });
}
export const TacticalMap3D = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<maplibregl.Map|null>(null);
  const intervalRef  = useRef<any>(null);
  const unitsRef     = useRef<any[]>([]);
  const markersRef   = useRef<maplibregl.Marker[]>([]);

  const [selected,   setSelected]   = useState<any>(null);
  const [filtro,     setFiltro]     = useState<string>("TODOS");
  const [stats,      setStats]      = useState({ total:0, atendiendo:0, disponible:0, traslado:0 });
  const [proximidad, setProximidad] = useState<string|null>(null);
  const [accionMsg,  setAccionMsg]  = useState<{txt:string,color:string}|null>(null);
  const [reloj,      setReloj]      = useState(horaActual());

  useEffect(() => {
    const t = setInterval(() => setReloj(horaActual()), 1000);
    return () => clearInterval(t);
  }, []);

  const flash = (txt: string, color: string) => {
    setAccionMsg({ txt, color });
    setTimeout(() => setAccionMsg(null), 3500);
  };

  useEffect(() => {
    if (!containerRef.current) return;
    let destroyed = false;

    const map = new maplibregl.Map({
      container: containerRef.current!,
      style: {
        version: 8,
        sources: {
          "esri-sat": {
            type: "raster",
            tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
            tileSize: 256,
            attribution: "ESRI World Imagery"
          }
        },
        layers: [{ id:"esri-sat", type:"raster", source:"esri-sat" }]
      },
      center: [-99.1332, 19.4326],
      zoom: 11,
      pitch: 55,
      bearing: -20, maxCanvasSize: [4096, 4096],
    });

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch:true }), "top-right");

    map.on("load", () => {
      if (destroyed) return;
      unitsRef.current = generarUnidades();

      const updateStats = () => {
        const u = unitsRef.current;
        setStats({
          total:      u.length,
          atendiendo: u.filter(x=>x.estado==="ATENDIENDO").length,
          disponible: u.filter(x=>x.estado==="DISPONIBLE").length,
          traslado:   u.filter(x=>x.estado==="TRASLADO").length,
        });
      };
      updateStats();

      const createMarkerEl = (u: any) => {
        const el = document.createElement("div");
        el.style.cssText = "cursor:pointer;width:28px;height:28px;position:relative;z-index:2;";
        el.innerHTML = getVehicleSVG(u.dep, u.color, u.estado, u.bearing);
        el.onclick = (e) => { e.stopPropagation(); setSelected({...u}); document.querySelectorAll(".maplibregl-marker").forEach((m:any)=>m.style.zIndex="1"); (e.currentTarget as HTMLElement).style.zIndex="5"; };
        return el;
      };

      unitsRef.current.forEach(u => {
        const el = createMarkerEl(u);
        el.style.display = (filtro !== "TODOS" && u.dep !== filtro) ? "none" : "block";
        const marker = new maplibregl.Marker({ element:el })
          .setLngLat([u.lon, u.lat])
          .addTo(map);
        markersRef.current.push(marker);
      });

      intervalRef.current = setInterval(() => {
        if (destroyed || !mapRef.current) return;
        unitsRef.current.forEach((u, i) => {
          u.bearing += u.turnRate;
          u.lon += Math.cos(u.bearing) * u.speed;
          u.lat += Math.sin(u.bearing) * u.speed;
          const sector = SECTORES_CDMX.find(s=>s.nombre===u.sector)!;
          const dx = u.lon - sector.lon;
          const dy = u.lat - sector.lat;
          if (Math.sqrt(dx*dx+dy*dy) > 0.12) u.bearing += Math.PI + (Math.random()-0.5)*0.5;
          if (markersRef.current[i]) {
            markersRef.current[i].setLngLat([u.lon, u.lat]);
            const el = markersRef.current[i].getElement();
            if (el) {
              el.innerHTML = getVehicleSVG(u.dep, u.color, u.estado, u.bearing);
              el.style.display = (filtro !== "TODOS" && u.dep !== filtro) ? "none" : "block";
            }
          }
        });
        updateStats();
      }, 120);
    });

    return () => {
      destroyed = true;
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
      markersRef.current.forEach(m=>{try{m.remove()}catch(e){}});
      markersRef.current = [];
      if (mapRef.current) { try{mapRef.current.remove();}catch(e){} mapRef.current = null; }
    };
  }, []);

  useEffect(() => {
    unitsRef.current.forEach((u,i) => {
      if (markersRef.current[i]) {
        const el = markersRef.current[i].getElement();
        if (el) el.style.display = (filtro !== "TODOS" && u.dep !== filtro) ? "none" : "block";
      }
    });
  }, [filtro]);

  useEffect(() => {
    if (!selected) { setProximidad(null); return; }
    const cercanas = unitsRef.current.filter(u =>
      u.id !== selected.id &&
      u.estado !== "DISPONIBLE" &&
      distanciaMetros(u.lat, u.lon, selected.lat, selected.lon) < 200
    );
    if (cercanas.length > 0) {
      const c = cercanas[0];
      const dist = Math.round(distanciaMetros(c.lat, c.lon, selected.lat, selected.lon));
      setProximidad(`?? ALERTA: ${c.unidad} (${c.dep}) a ${dist}m — ${c.incidente}`);
    } else {
      setProximidad(null);
    }
  }, [selected, stats]);

  const despacharUnidad = () => {
    if (!selected) return;
    const unit = unitsRef.current.find(u => u.id === selected.id);
    if (unit && unit.estado === "DISPONIBLE") {
      unit.estado = "ATENDIENDO";
      unit.folio = `911-${String(Math.floor(Math.random()*90000)+10000)}`;
      unit.incidente = INCIDENTES[Math.floor(Math.random() * INCIDENTES.length)];
      unit.horaDespacho = horaActual();
      setSelected({...unit});
      flash(`?? ${unit.unidad} DESPACHADA\nFolio: ${unit.folio}\nIncidente: ${unit.incidente}\n? ${unit.horaDespacho}`, "#ff1744");
    }
  };

  const agregarEvidencia = () => {
    if (!selected) return;
    const ev = EVIDENCIAS_TIPOS[Math.floor(Math.random() * EVIDENCIAS_TIPOS.length)];
    const hora = horaActual();
    const unit = unitsRef.current.find(u => u.id === selected.id);
    if (unit) {
      unit.evidencias = [...(unit.evidencias||[]), `${ev} — ${hora}`];
      setSelected({...unit});
      flash(`${ev}\nFolio: ${unit.folio}\nRegistrado: ${hora}`, "#00e676");
    }
  };

  const cerrarFolio = () => {
    if (!selected) return;
    const unit = unitsRef.current.find(u => u.id === selected.id);
    if (unit) {
      const folioAnterior = unit.folio;
      const evCount = (unit.evidencias||[]).length;
      unit.estado = "DISPONIBLE";
      unit.evidencias = [];
      unit.horaDespacho = null;
      setSelected({...unit});
      flash(`? FOLIO ${folioAnterior} CERRADO\nEvidencias archivadas: ${evCount}\n${unit.unidad} disponible`, "#00b0ff");
    }
  };

  const estadoColor = (e: string) =>
    e === "ATENDIENDO" ? "#ff1744" : e === "TRASLADO" ? "#ff9100" : "#00e676";

  return (
    <div style={{ width:"100%", height:"100%", position:"relative", overflow:"hidden", fontFamily:"'Courier New',monospace" }}>
      <style>{`
        @keyframes sirenL { 0%,49%{opacity:1} 50%,100%{opacity:0.08} }
        @keyframes sirenR { 0%,49%{opacity:0.08} 50%,100%{opacity:1} }
        .siren-l { animation: sirenL 0.7s infinite; }
        .siren-r { animation: sirenR 0.7s infinite; }
        @keyframes flashIn { 0%{opacity:0;transform:translateY(-8px) scale(0.95)} 100%{opacity:1;transform:translateY(0) scale(1)} }
        ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-thumb{background:#00ffcc33}
      `}</style>

      <div ref={containerRef} style={{ position:"absolute", top:0, left:0, right:0, bottom:0 }}/>
      <div style={{ position:"absolute", inset:0, background:"rgba(0,6,14,0.08)", pointerEvents:"none" }}/>
      <div style={{ position:"absolute", inset:0, background:"repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,255,180,0.012) 2px,rgba(0,255,180,0.012) 4px)", pointerEvents:"none" }}/>

      {/* HUD */}
      <div style={{ position:"absolute", top:12, left:12, background:"rgba(0,4,12,0.92)", border:"1px solid #00ffcc", borderRadius:8, padding:"10px 16px", color:"#00ffcc", fontSize:11, minWidth:230, backdropFilter:"blur(6px)", boxShadow:"0 0 20px rgba(0,255,200,0.15)" }}>
        <div style={{ fontSize:12, fontWeight:"bold", marginBottom:2, letterSpacing:2, color:"#00ffee" }}>? SANTI NEXUS</div>
        <div style={{ fontSize:9, color:"#00ffcc88", marginBottom:8, letterSpacing:3 }}>VISTA DE MANDO OPERATIVO</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"3px 10px" }}>
          <div style={{color:"#aaa"}}>?? Total: <b style={{color:"#fff"}}>{stats.total}</b></div>
          <div style={{color:"#aaa"}}>?? Servicio: <b style={{color:"#ff1744"}}>{stats.atendiendo}</b></div>
          <div style={{color:"#aaa"}}>?? Traslado: <b style={{color:"#ff9100"}}>{stats.traslado}</b></div>
          <div style={{color:"#aaa"}}>?? Libre: <b style={{color:"#00e676"}}>{stats.disponible}</b></div>
        </div>
        <div style={{ marginTop:8, fontSize:9, color:"#00ffcc66", borderTop:"1px solid #00ffcc22", paddingTop:6 }}>?? {reloj} · CDMX</div>
      </div>

      {/* Leyenda */}
      <div style={{ position:"absolute", top:12, right:60, background:"rgba(0,4,12,0.92)", border:"1px solid #1a3a4a", borderRadius:8, padding:"8px 10px", fontSize:10, maxHeight:320, overflowY:"auto", backdropFilter:"blur(6px)" }}>
        <div style={{ color:"#00ffcc", fontSize:9, letterSpacing:2, marginBottom:5 }}>DEPENDENCIAS</div>
        {DEPENDENCIAS.map(d => (
          <div key={d.id} onClick={() => setFiltro(filtro===d.id?"TODOS":d.id)}
            style={{ display:"flex", alignItems:"center", gap:6, padding:"4px 8px", cursor:"pointer", borderRadius:4, marginBottom:2,
              background: filtro===d.id ? `${d.color}22` : "transparent",
              border: filtro===d.id ? `1px solid ${d.color}` : "1px solid transparent" }}>
            <div style={{ width:9, height:9, borderRadius:"50%", background:d.color, flexShrink:0, boxShadow:`0 0 ${filtro===d.id?8:3}px ${d.color}` }}/>
            <span style={{ color: filtro===d.id?"#fff":"#777", fontSize:9, fontWeight: filtro===d.id?"bold":"normal" }}>{d.id}</span>
            <span style={{ color:"#444", fontSize:8, marginLeft:"auto" }}>{d.tipo}</span>
          </div>
        ))}
        {filtro!=="TODOS" && <div onClick={()=>setFiltro("TODOS")} style={{color:"#ff5252",cursor:"pointer",marginTop:5,fontSize:9,textAlign:"center"}}>? Mostrar todas</div>}
      </div>

      {/* Botones vista */}
      <div style={{ position:"absolute", bottom:40, left:12, display:"flex", flexDirection:"column", gap:6 }}>
        {([["2D",0,0],["3D",55,-20],["N",0,0]] as [string,number,number][]).map(([l,p,b])=>(
          <button key={l} onClick={()=>mapRef.current?.easeTo({pitch:p,bearing:b,duration:1200})}
            style={{ padding:"6px 14px", background:"rgba(0,4,12,0.90)", color:"#00ffcc", border:"1px solid #00ffcc44", borderRadius:4, cursor:"pointer", fontSize:11, backdropFilter:"blur(4px)" }}>
            {l}
          </button>
        ))}
      </div>

      {/* Flash confirmación */}
      {accionMsg && (
        <div style={{ position:"absolute", top:"50%", left:"50%", transform:"translate(-50%,-50%)",
          background:"rgba(0,4,12,0.97)", border:`2px solid ${accionMsg.color}`,
          borderRadius:12, padding:"18px 28px", color:"#fff", fontSize:13,
          textAlign:"center", animation:"flashIn 0.3s ease-out",
          boxShadow:`0 0 40px ${accionMsg.color}66`, whiteSpace:"pre-line",
          lineHeight:1.8, zIndex:200, backdropFilter:"blur(10px)", minWidth:280 }}>
          <div style={{ color:accionMsg.color, fontWeight:"bold", letterSpacing:1, marginBottom:4, fontSize:11 }}>? CONFIRMACIÓN DEL SISTEMA</div>
          {accionMsg.txt}
        </div>
      )}

      {/* Panel unidad */}
      {selected && (
        <div style={{ position:"absolute", bottom:20, left:"50%", transform:"translateX(-50%)",
          background:"rgba(0,4,12,0.97)", border:`1px solid ${selected.color}`,
          borderRadius:12, padding:"16px 20px", color:"#fff", fontSize:11,
          minWidth:320, maxWidth:400, backdropFilter:"blur(10px)",
          boxShadow:`0 0 30px ${selected.color}44`, animation:"flashIn 0.2s ease-out" }}>

          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div>
              <div style={{ color:selected.color, fontWeight:"bold", fontSize:15, letterSpacing:2 }}>{selected.unidad}</div>
              <div style={{ color:"#555", fontSize:9 }}>{selected.tipo}</div>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ padding:"3px 10px", borderRadius:12, fontSize:9, fontWeight:"bold",
                background:`${estadoColor(selected.estado)}22`, border:`1px solid ${estadoColor(selected.estado)}`,
                color:estadoColor(selected.estado), letterSpacing:1 }}>{selected.estado}</div>
              <span onClick={()=>{ setSelected(null); document.querySelectorAll(".maplibregl-marker").forEach((m:any)=>m.style.zIndex="2"); }} style={{ cursor:"pointer", color:"#444", fontSize:18 }}>?</span>
            </div>
          </div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"5px 16px", marginBottom:10,
            padding:"10px", background:"rgba(255,255,255,0.03)", borderRadius:6 }}>
            <div><span style={{color:"#555",fontSize:9}}>OFICIAL</span><div style={{color:"#fff",fontWeight:"bold"}}>{selected.oficial}</div></div>
            <div><span style={{color:"#555",fontSize:9}}>SECTOR</span><div style={{color:"#fff",fontWeight:"bold"}}>{selected.sector}</div></div>
            <div><span style={{color:"#555",fontSize:9}}>DEPENDENCIA</span><div style={{color:selected.color,fontWeight:"bold"}}>{selected.dep}</div></div>
            {selected.horaDespacho && <div><span style={{color:"#555",fontSize:9}}>DESPACHADO</span><div style={{color:"#ff9100",fontWeight:"bold"}}>{selected.horaDespacho}</div></div>}
          </div>

          {selected.estado !== "DISPONIBLE" && (
            <div style={{ background:"rgba(255,23,68,0.07)", border:"1px solid #ff174222", borderRadius:8, padding:"8px 12px", marginBottom:10 }}>
              <div style={{ color:"#555", fontSize:9, marginBottom:3 }}>? INCIDENTE ACTIVO</div>
              <div style={{ color:"#ffcc00", fontWeight:"bold", fontSize:12 }}>{selected.incidente}</div>
              <div style={{ color:"#00ffcc", fontSize:10, marginTop:2 }}>Folio: <b>{selected.folio}</b></div>
            </div>
          )}

          <div style={{ fontSize:9, color:"#333", marginBottom:10, fontFamily:"monospace", padding:"4px 8px", background:"rgba(0,255,200,0.03)", borderRadius:4, border:"1px solid #00ffcc11" }}>
            ?? {selected.lat.toFixed(6)}°N &nbsp; {Math.abs(selected.lon).toFixed(6)}°W
          </div>

          {proximidad && (
            <div style={{ background:"rgba(255,152,0,0.12)", border:"1px solid #ff9800", borderRadius:6, padding:"6px 10px", marginBottom:10, fontSize:10, color:"#ff9800" }}>
              {proximidad}
            </div>
          )}

          {selected.evidencias && selected.evidencias.length > 0 && (
            <div style={{ marginBottom:10, maxHeight:90, overflowY:"auto", background:"rgba(0,230,118,0.04)", border:"1px solid #00e67622", borderRadius:6, padding:"6px 10px" }}>
              <div style={{ color:"#00e676", fontSize:9, letterSpacing:1, marginBottom:4 }}>?? EVIDENCIAS ({selected.evidencias.length})</div>
              {selected.evidencias.map((ev:string, i:number) => (
                <div key={i} style={{ color:"#aaa", fontSize:9, padding:"1px 0", borderBottom:"1px solid #ffffff08" }}>
                  <span style={{color:"#555",marginRight:4}}>{i+1}.</span>{ev}
                </div>
              ))}
            </div>
          )}

          <div style={{ display:"flex", gap:8 }}>
            {selected.estado === "DISPONIBLE" ? (
              <button onClick={despacharUnidad}
                style={{ flex:1, padding:"9px", background:"linear-gradient(135deg,#cc0033,#ff1744)", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:11, fontWeight:"bold", letterSpacing:1, boxShadow:"0 0 16px rgba(255,23,68,0.5)" }}>
                ?? DESPACHAR UNIDAD
              </button>
            ) : (
              <>
                <button onClick={agregarEvidencia}
                  style={{ flex:1, padding:"9px", background:"linear-gradient(135deg,rgba(0,100,50,0.4),rgba(0,230,118,0.15))", color:"#00e676", border:"1px solid #00e676", borderRadius:6, cursor:"pointer", fontSize:10, fontWeight:"bold", boxShadow:"0 0 10px rgba(0,230,118,0.2)" }}>
                  ?? CAPTURAR EVIDENCIA
                </button>
                <button onClick={cerrarFolio}
                  style={{ flex:1, padding:"9px", background:"linear-gradient(135deg,rgba(0,50,100,0.4),rgba(41,121,255,0.15))", color:"#2979ff", border:"1px solid #2979ff", borderRadius:6, cursor:"pointer", fontSize:10, fontWeight:"bold", boxShadow:"0 0 10px rgba(41,121,255,0.2)" }}>
                  ? CERRAR FOLIO
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TacticalMap3D;





















