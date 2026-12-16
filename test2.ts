import { packPuzzle, currentPack, packStart, packEnd } from './src/packs';
import { hasUniqueSolution, toString } from './src/sudoku';
console.log('pack',currentPack(),packStart(1).toDateString(),packEnd(1).toDateString(),currentPack(new Date(2026,11,28)),currentPack(new Date(2026,11,27)));
for (const d of ['medium','hard','master'] as const){const t=Date.now();let mx=0;
 for(let k=0;k<20;k++){const s=Date.now();const p=packPuzzle(1,d,k);mx=Math.max(mx,Date.now()-s);if(!hasUniqueSolution(p.puzzle))throw 'x';}
 console.log(d,Date.now()-t,'ms max',mx, toString(packPuzzle(1,d,0).puzzle));}
