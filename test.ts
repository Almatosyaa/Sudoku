import { generate, solve, hasUniqueSolution, conflicts, toString, Difficulty } from './src/sudoku';
for (const d of ['easy','medium','hard','expert'] as Difficulty[]) {
  const times:number[]=[];
  for (let k=0;k<10;k++){
    const t=Date.now(); const p=generate(d, 1000*k+7); times.push(Date.now()-t);
    if(!hasUniqueSolution(p.puzzle)) throw 'not unique';
    if(conflicts(p.solution).size) throw 'bad sol';
    if(toString(solve(p.puzzle).solution!)!==toString(p.solution)) throw 'mismatch';
    if(p.puzzle.some((v,i)=>v&&v!==p.solution[i])) throw 'clue mismatch';
    if(k==0) console.log(d, p.clues, toString(p.puzzle));
  }
  console.log(d,'ms avg',times.reduce((a,b)=>a+b)/10,'max',Math.max(...times));
}
