"use strict";
const fs=require("node:fs");
const {assemble,disassemble,Machine}=require("./cpu-cl");

function view(s) {
  return {pc:s.pc,registers:Array.from(s.r),
    nonzeroMemory:Array.from(s.mem.entries()).filter(([,v])=>v!==0),
    amplitudes:Array.from({length:8},(_,i)=>[s.amp[2*i],s.amp[2*i+1]])};
}

function main([command,file,arg,...extra]) {
  if (!file || extra.length) throw new Error("usage: node isa/cli.js asm source.cl image.bin | dis image.bin | run|roundtrip source.cl signedSteps");
  if (command==="asm" && arg) {
    fs.writeFileSync(arg,assemble(fs.readFileSync(file,"utf8")));
    return;
  }
  if (command==="dis" && !arg) {
    process.stdout.write(disassemble(fs.readFileSync(file)));
    return;
  }
  if (!["run","roundtrip"].includes(command) || !/^-?\d+$/.test(arg??"")) throw new Error("expected run or roundtrip and a signed instruction count");
  const machine=new Machine(assemble(fs.readFileSync(file,"utf8")));
  const steps=Number(arg), initial=view(machine);
  machine.walk(steps);
  const result={steps, reached:view(machine)};
  if (command==="roundtrip") {
    machine.walk(-steps);
    const returned=view(machine);
    result.recovered=returned;
    result.classicalExact=returned.pc===initial.pc &&
      returned.registers.every((v,i)=>v===initial.registers[i]) && returned.nonzeroMemory.length===0;
    result.maxAmplitudeError=Math.max(...Array.from(machine.amp,(v,i)=>Math.abs(v-(i===0?1:0))));
    result.pass=result.classicalExact && result.maxAmplitudeError<=1e-12;
    if (!result.pass) process.exitCode=1;
  }
  console.log(JSON.stringify(result,null,2));
}
try {main(process.argv.slice(2));}
catch (e) {console.error(e.message);process.exitCode=1;}
