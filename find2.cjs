const fs=require('fs');
let c=fs.readFileSync('AgenteAvatar.tsx','utf8');
const idx=c.indexOf('IDIOMAS = [');
if(idx===-1){console.log('NO - buscar idiomas');
  const idx2=c.indexOf('es-MX');
  console.log('es-MX at:',idx2);
  if(idx2>-1)console.log('CTX:',JSON.stringify(c.substring(idx2-50,idx2+300)));
  process.exit(0);
}
console.log('found at:',idx);
const end=c.indexOf('];',idx)+2;
console.log('block:',JSON.stringify(c.substring(idx,end)));
