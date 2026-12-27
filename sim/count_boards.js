// 盤が何通りあるかを数える（全部の置き方を作り、9手以内の必勝がある盤を除く）。使い方：node count_boards.js（約1分）
const R=require("./core.js");
const cells=[];for(let i=7;i<24;i++)cells.push(i);
let raw=0,ok=0,okKeys=new Set();
const mir=p=>Math.floor(p/7)*7+6-p%7;
for(let a=0;a<17;a++)for(let b=a+1;b<17;b++)for(let c=b+1;c<17;c++)for(let d=c+1;d<17;d++)for(let f=0;f<17;f++){
 if([a,b,c,d].includes(f))continue;raw++;
 const h=Array(24).fill(0);[a,b,c,d].forEach(x=>h[cells[x]]=1);h[cells[f]]=2;
 const B=h.concat([2],h.slice().reverse());
 if(R.forced(B,9))continue;ok++;
 const k1=B.join(''),k2=B.map((_,i)=>B[mir(i)]).join('');okKeys.add(k1<k2?k1:k2);
}
console.log({raw,ok,uniqueIgnoringMirror:okKeys.size});
