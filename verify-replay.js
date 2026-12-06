"use strict";
const fs=require("fs");
const [a,b]=process.argv.slice(2);
if(!a||!b)throw Error("usage: node verify-replay.js baseline.json replay.json");
const original=JSON.parse(fs.readFileSync(a,"utf8")), replay=JSON.parse(fs.readFileSync(b,"utf8"));
let exact=0,numeric=0,different=0,maxRelative=0,maxAbsolute=0,changes=[];
function compare(x,y,path){
  if(typeof x==="number"){
    if(typeof y!=="number"||!Number.isFinite(x)||!Number.isFinite(y))throw Error("invalid number "+path);
    if(Number.isInteger(x)&&Number.isInteger(y)&&Math.abs(x)<=Number.MAX_SAFE_INTEGER&&Math.abs(y)<=Number.MAX_SAFE_INTEGER){
      if(x!==y)throw Error("integer mismatch "+path);exact++;return;
    }
    numeric++;let d=Math.abs(x-y),s=Math.max(Math.abs(x),Math.abs(y));
    if(d>1e-9*Math.max(1,s))throw Error("outside frozen tolerance "+path+": "+x+" vs "+y);
    if(d!==0){different++;maxRelative=Math.max(maxRelative,s?d/s:0);maxAbsolute=Math.max(maxAbsolute,d);if(changes.length<20)changes.push({path,baseline:x,replay:y,absolute:d});}
    return;
  }
  if(x===null||typeof x!=="object"){if(x!==y)throw Error("literal mismatch "+path);exact++;return;}
  if(y===null||typeof y!=="object"||Array.isArray(x)!==Array.isArray(y))throw Error("shape mismatch "+path);
  const k=Object.keys(x),l=Object.keys(y);if(k.length!==l.length||k.some((v,i)=>v!==l[i]))throw Error("key mismatch "+path);
  for(const v of k)compare(x[v],y[v],path+"."+v);
}
compare(original,replay,"$");
console.log(JSON.stringify({status:"PASS_NUMERICAL_REPLAY",exact,numeric,different,maxRelative,maxAbsolute,changes},null,2));
