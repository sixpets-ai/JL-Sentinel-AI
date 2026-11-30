const fs = require('fs');
let c = fs.readFileSync('App.tsx','utf8');
const before = c.length;
const idx = c.indexOf('{!isAuth && view === "agentes" && <div');
const end = c.indexOf('</Canvas></div></div>}', idx) + '</Canvas></div></div>}'.length;
if(idx === -1){ console.log('NO ENCONTRADO'); process.exit(1); }
c = c.substring(0,idx) + '{!isAuth && view === "agentes" && <AgenteAvatar />}' + c.substring(end);
fs.writeFileSync('App.tsx',c,'utf8');
console.log('OK antes:'+before+' despues:'+c.length);
