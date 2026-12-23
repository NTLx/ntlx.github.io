#!/usr/bin/env node
// Offline only: JSONL, one non-cumulative usage record per model response.
// Optional phase labels must come from observed workflow boundaries.
import { readFileSync } from "node:fs";
const file=process.argv[2];
if(!file)throw Error("usage: node analyze-run.mjs <normalized-usage.jsonl>");
const rows=readFileSync(file,"utf8").split(/\r?\n/u).filter(line=>line.trim()).map((line,i)=>{
  const r=JSON.parse(line);
  for(const k of ["input","cached","output"]){
    if(!Number.isSafeInteger(r[k])||r[k]<0)throw Error("invalid "+k+" at record "+(i+1));
  }
  if(r.cached>r.input)throw Error("cached exceeds input at record "+(i+1));
  if(r.phase!==undefined&&(typeof r.phase!=="string"||!r.phase.trim()))throw Error("invalid phase at record "+(i+1));
  return r;
});
function summarize(records){
  const inputs=records.map(r=>r.input).sort((a,b)=>a-b);
  const percentile=p=>inputs.length?inputs[Math.ceil(p*inputs.length)-1]:null;
  const input=records.reduce((n,r)=>n+r.input,0);
  const cached=records.reduce((n,r)=>n+r.cached,0);
  return {requests:records.length,input,cached,uncached:input-cached,output:records.reduce((n,r)=>n+r.output,0),input_p50:percentile(.5),input_p90:percentile(.9),input_max:inputs.at(-1)??null};
}
const phases=[...new Set(rows.map(r=>r.phase??"unknown"))];
console.log(JSON.stringify({total:summarize(rows),phases:Object.fromEntries(phases.map(p=>[p,summarize(rows.filter(r=>(r.phase??"unknown")===p))]))},null,2));
