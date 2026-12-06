"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {isa,assemble,disassemble,decode,Machine}=require("./cpu-cl");
const covered=new Set();
const epsilon=1e-12;
function checkAmp(actual,expected) {
  assert.equal(actual.length,expected.length);
  actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<=epsilon,"amplitude component "+i+": "+v+" vs "+expected[i]));
}
function capture(s) {return {pc:s.pc,r:s.r.slice(),mem:s.mem.slice(),amp:s.amp.slice()};}
function restored(s,original) {
  assert.equal(s.pc,original.pc); assert.deepEqual(s.r,original.r);
  assert.deepEqual(s.mem,original.mem); checkAmp(s.amp,original.amp);
}
function image(source) {
  const bytes=assemble(source);
  assert.deepEqual(assemble(disassemble(bytes)),bytes);
  for (const {op} of decode(bytes)) covered.add(op.name);
  return bytes;
}

// Independent single-step answers. For each named forward operation, also undo
// it from the observed state and compare every byte with the input.
const wordVectors=[
  ["NOP",250],["NOT r0",5],["NEG r0",6],["SWAP r0, r1",11],
  ["XOR r0, r1",241],["XORI r0, 85",175],["ADD r0, r1",5],["SUB r0, r1",239],
  ["ADDI r0, 16",10],["SUBI r0, 251",255],["ROL r0, 3",215],["ROR r0, 3",95],
  ["ANDX r0, r1, r2",249],["ORX r0, r1, r2",245],
  ["MADD r0, r1, r2",71],["MSUB r0, r1, r2",173],
  ["EQX r0, r1, r2",250],["LTX r0, r2, r1",251]
];
for (const [ins,answer] of wordVectors) {
  const s=new Machine(image(ins+"\nNOP"));
  s.r.set([250,11,7]);const orig=capture(s);
  s.step();
  const wanted=orig.r.slice(); wanted[0]=answer;
  if(ins.startsWith("SWAP")) wanted[1]=250;
  assert.deepEqual(s.r,wanted);assert.equal(s.pc,1);
  s.step(-1);restored(s,orig);
}
for (const [cmd,b,c,ans] of [["EQX",7,7,1],["LTX",7,7,0],["LTX",8,7,0]]) {
  const s=new Machine(image(cmd+" r0,r1,r2"));s.r.set([0,b,c]);s.step();assert.equal(s.r[0],ans);
}
for (const [op,truth] of [
  ["BX r0.2",[4,5,6,7,0,1,2,3]],["BCX r0.2,r0.0",[0,1,2,3,5,4,7,6]],
  ["BCCX r0.2,r0.1,r0.0",[0,1,2,3,4,5,7,6]],["BCSWAP r0.2,r0.1,r0.0",[0,1,2,3,4,6,5,7]]
]) {
  const s=new Machine(image(op));
  for(let i=0;i<8;i++){s.r[0]=0xf8+i;s.step();assert.equal(s.r[0],0xf8+truth[i]);s.step(-1);assert.equal(s.r[0],0xf8+i);}
}
for (const [op,reg,mem] of [["LDX",0x99,0xaa],["STX",0x33,0x99],["MEX",0xaa,0x33]]) {
  const s=new Machine(image(op+" r3,r7,10"));s.r[3]=0x33;s.r[7]=250;s.mem[4]=0xaa;
  const orig=capture(s);s.step();assert.equal(s.r[3],reg);assert.equal(s.mem[4],mem);
  s.step(-1);restored(s,orig);
}

// Both predicates, both branch endpoints, forward and backward first; branch
// partners exchange successor edges even if a body changes the predicate.
let branchStates=0;
for(const op of ["BRA","BRZ","BRNZ"]){
  const prefix=op==="BRA"?op+" ":op+" r0, ";
  const bytes=image("left: "+prefix+"right\nADDI r0,1\nright: "+prefix+"left\nXORI r1,1");
  const s=new Machine(bytes);
  for(let pc=0;pc<4;pc++) for(let x=0;x<256;x++){
    s.pc=pc;s.r.set([x,0]);const orig=capture(s);
    const taken=op==="BRA" || (op==="BRZ" ? x===0 : x!==0);
    const next=taken?[3,2,1,0]:[1,2,3,0];
    s.step();assert.equal(s.pc,next[pc]);s.step(-1);restored(s,orig);
    s.step(-1);s.step();restored(s,orig);
    s.walk(13);s.walk(-13);restored(s,orig);branchStates++;
  }
}

// Basis-column oracle: each term is [output index, real weight, imaginary weight].
// Complex linearity then checks every column and its phase for all twelve gates.
const qvectors=[
 ["QX q0",k=>[[k^1,1,0]]],
 ["QY q0",k=>[[k^1,0,k&1?-1:1]]],
 ["QZ q1",k=>[[k,k&2?-1:1,0]]],
 ["QH q1",k=>[[k&~2,Math.SQRT1_2,0],[k|2,k&2?-Math.SQRT1_2:Math.SQRT1_2,0]]],
 ...[["QS",Math.PI/2],["QSDG",-Math.PI/2],["QT",Math.PI/4],["QTDG",-Math.PI/4]]
    .map(([op,angle])=>[op+" q2",k=>[[k,Math.cos(k&4?angle:0),Math.sin(k&4?angle:0)]]]),
 ["QCX q0,q1",k=>[[k&1?k^2:k,1,0]]],
 ["QCCX q0,q2,q1",k=>[[(k&5)===5?k^2:k,1,0]]],
 ["QSWAP q0,q2",k=>[[(k&2)|((k&1)<<2)|((k&4)>>2),1,0]]],
 ["QCSWAP q1,q0,q2",k=>[[k&2?(2|((k&1)<<2)|((k&4)>>2)):k,1,0]]]
];
for(const [instruction,column] of qvectors){
  const s=new Machine(image(instruction));
  for(let k=0;k<8;k++){
    s.amp.fill(0);s.amp[2*k]=0.6;s.amp[2*k+1]=0.8;
    const orig=capture(s),expected=new Float64Array(16);
    for(const [out,re,im] of column(k)){
      expected[2*out]+=0.6*re-0.8*im;expected[2*out+1]+=0.8*re+0.6*im;
    }
    s.step();checkAmp(s.amp,expected);s.step(-1);restored(s,orig);
  }
}
const demo=new Machine(image(fs.readFileSync(__dirname+"/example.cl","utf8")));
const start=capture(demo);demo.walk(7);
assert.deepEqual(Array.from(demo.r),[3,8,0,8,0,0,0,0]);assert.equal(demo.mem[255],8);
const bell=new Float64Array(16);bell[0]=bell[6]=Math.SQRT1_2;checkAmp(demo.amp,bell);
demo.walk(-7);restored(demo,start);

// Binary and assembly validity are part of the ISA contract.
const malformed=[
 "", "ADD r0,r0", "BCCX r0.0,r0.1,r0.0", "QH q3", "QCSWAP q0,q1,q1",
 "LDX r1,r1,0", "MEX r0,r0,1", "XORI r0,256", "ROL r0,8", "XORI r0,-1",
 "NOP 1", "BAD", "BRA nowhere", "BRA 0", "BRA 1\nNOP",
 "BRZ r0,1\nBRZ r1,0","BRA 1\nBRNZ r2,0","here: NOP\nhere: NOP","NOP\n".repeat(257)
];
for(const bad of malformed) assert.throws(()=>assemble(bad));
for(const bad of [[0xff,0,0,0],[0,1,0,0],[0,0,0],[0x30,0,8,0]]) assert.throws(()=>decode(Uint8Array.from(bad)));
const boundary=new Machine(image("NOP\n".repeat(256)));boundary.step(-1);assert.equal(boundary.pc,255);boundary.step();assert.equal(boundary.pc,0);
assert.throws(()=>boundary.step(0));assert.throws(()=>boundary.walk(0.5));
assert.equal(covered.size,isa.length);
assert.equal(new Set(isa.map(x=>x.code)).size,isa.length);
console.log(JSON.stringify({version:"CPU-CL/1",status:"PASS",opcodes:covered.size,
  branchInputStates:branchStates,quantumBasisColumns:qvectors.length*8,invalidImagesOrSources:malformed.length+4,
  example:"Exact classical rollback and Bell-state uncomputation within 1e-12"},null,2));
