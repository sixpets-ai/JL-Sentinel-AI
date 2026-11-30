const fs=require('fs');
let c=fs.readFileSync('App.tsx','utf8');
console.log('ORIGINAL chars:',c.length);
const lines=c.split('\n');
const out=[];
let i=0;
while(i<lines.length){
  if(lines[i].includes('view === "agentes"')&&lines[i].includes('Canvas')){
    out.push('        {!isAuth && view === "agentes" && <AgenteAvatar />}');
    i+=2;
  }else{
    out.push(lines[i]);
    i++;
  }
}
let r=out.join('\n');
if(!r.includes('import AgenteAvatar')){
  r=r.replace('import HolographicAvatar from "./HolographicAvatar";','import HolographicAvatar from "./HolographicAvatar";\nimport AgenteAvatar from "./AgenteAvatar";');
}
fs.writeFileSync('App.tsx',r,'utf8');
console.log('NUEVO chars:',r.length,'Canvas:',(r.match(/Canvas/g)||[]).length);
