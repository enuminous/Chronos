"use strict";

// CPU-CL/1: every word is [opcode, operand A, operand B, operand C].
const definitions = [
  [0x00,"NOP",""],
  [0x01,"NOT","r"], [0x02,"NEG","r"], [0x03,"SWAP","rr"],
  [0x04,"XOR","rr"], [0x05,"XORI","ri"],
  [0x06,"ADD","rr","SUB"], [0x07,"SUB","rr","ADD"],
  [0x08,"ADDI","ri","SUBI"], [0x09,"SUBI","ri","ADDI"],
  [0x0a,"ROL","rk","ROR"], [0x0b,"ROR","rk","ROL"],
  [0x0c,"ANDX","rrr"], [0x0d,"ORX","rrr"],
  [0x0e,"MADD","rrr","MSUB"], [0x0f,"MSUB","rrr","MADD"],
  [0x10,"EQX","rrr"], [0x11,"LTX","rrr"],
  [0x20,"BX","b"], [0x21,"BCX","bb"], [0x22,"BCCX","bbb"], [0x23,"BCSWAP","bbb"],
  [0x30,"LDX","rri"], [0x31,"STX","rri"], [0x32,"MEX","rri"],
  [0x40,"BRA","p"], [0x41,"BRZ","rp"], [0x42,"BRNZ","rp"],
  [0x80,"QX","q"], [0x81,"QY","q"], [0x82,"QZ","q"], [0x83,"QH","q"],
  [0x84,"QS","q","QSDG"], [0x85,"QSDG","q","QS"],
  [0x86,"QT","q","QTDG"], [0x87,"QTDG","q","QT"],
  [0x88,"QCX","qq"], [0x89,"QCCX","qqq"], [0x8a,"QSWAP","qq"], [0x8b,"QCSWAP","qqq"]
];
const isa = Object.freeze(definitions.map(([code,name,args,inverse=name]) =>
  Object.freeze({code,name,args,inverse})));
const byCode = new Map(isa.map(op=>[op.code,op]));
const byName = new Map(isa.map(op=>[op.name,op]));
const limits = {r:7,i:255,k:7,b:63,q:2,p:255};
const branches = new Set(["BRA","BRZ","BRNZ"]);

function validate(op, args, pc) {
  const seen = new Set();
  for (let i=0; i<3; i++) {
    const type = op.args[i], v = args[i];
    if (type === undefined) {
      if (v !== 0) throw new Error("nonzero padding at slot "+pc);
      continue;
    }
    if (!Number.isInteger(v) || v < 0 || v > limits[type]) throw new Error("invalid operand at slot "+pc);
    if ("rbq".includes(type)) {
      if (seen.has(v)) throw new Error("aliased wires or registers at slot "+pc);
      seen.add(v);
    }
  }
}

function decode(bytes) {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length>1024 || bytes.length%4)
    throw new Error("expected 1..256 complete four-byte instructions");
  const program=[];
  for (let i=0; i<bytes.length; i+=4) {
    const op=byCode.get(bytes[i]), pc=i/4;
    if (!op) throw new Error("reserved opcode at slot "+pc);
    const args=Array.from(bytes.slice(i+1,i+4));
    validate(op,args,pc);
    program.push(Object.freeze({op, args:Object.freeze(args)}));
  }
  for (const [pc,{op,args}] of program.entries()) {
    if (!branches.has(op.name)) continue;
    const last=op.args.length-1, target=args[last], mate=program[target];
    if (!mate || target===pc || mate.op!==op || mate.args[last]!==pc ||
        (last===1 && mate.args[0]!==args[0])) throw new Error("unmatched branch at slot "+pc);
  }
  return Object.freeze(program);
}

function operand(token, type, labels) {
  if (type==="p" && labels.has(token)) return labels.get(token);
  if (type==="r" && /^r[0-7]$/i.test(token)) return Number(token[1]);
  if (type==="q" && /^q[0-2]$/i.test(token)) return Number(token[1]);
  if (type==="b" && /^r[0-7]\.[0-7]$/i.test(token)) return Number(token[1])*8+Number(token[3]);
  if ("ikp".includes(type) && /^(?:[0-9]+|0x[0-9a-f]+)$/i.test(token)) return Number(token);
  throw new Error("invalid "+type+" operand "+token);
}

function assemble(source) {
  const labels=new Map(), lines=[];
  for (const raw of source.split(/\r?\n/)) {
    let line=raw.split("#")[0].trim();
    const m=/^([A-Za-z_]\w*):/.exec(line);
    if (m) {
      if (labels.has(m[1])) throw new Error("duplicate label "+m[1]);
      labels.set(m[1],lines.length);
      line=line.slice(m[0].length).trim();
    }
    if (line) lines.push(line);
  }
  const bytes=[];
  for (const [pc,line] of lines.entries()) {
    const [,mnemonic,tail]=/^(\S+)\s*(.*)$/.exec(line);
    const op=byName.get(mnemonic.toUpperCase());
    if (!op) throw new Error("unknown mnemonic "+mnemonic);
    const tokens=tail ? tail.split(",").map(x=>x.trim()) : [];
    if (tokens.length!==op.args.length) throw new Error("wrong operand count at slot "+pc);
    const args=[0,0,0];
    tokens.forEach((v,i)=>{args[i]=operand(v,op.args[i],labels);});
    validate(op,args,pc);
    bytes.push(op.code,...args);
  }
  const result=Uint8Array.from(bytes);
  decode(result);
  return result;
}

function disassemble(bytes) {
  return decode(bytes).map(({op,args})=>{
    const operands=Array.from(op.args,(type,i)=>{
      const n=args[i];
      if (type==="b") return "r"+(n>>3)+"."+(n&7);
      if (type==="r"||type==="q") return type+n;
      return String(n);
    });
    return [op.name,operands.join(", ")].filter(Boolean).join(" ");
  }).join("\n")+"\n";
}

// Interleaved real/imaginary amplitudes. Apply 2x2 gates on disjoint pairs.
function quantum(name,[a,b,c],amp) {
  if (name==="QSWAP" || name==="QCSWAP") {
    const conditional=name==="QCSWAP", u=conditional?b:a, v=conditional?c:b;
    for (let k=0;k<8;k++) {
      if ((conditional && !(k & (1<<a))) || (k & (1<<u)) || !(k & (1<<v))) continue;
      const l=k^(1<<u)^(1<<v);
      for (let j=0;j<2;j++) [amp[2*k+j],amp[2*l+j]]=[amp[2*l+j],amp[2*k+j]];
    }
    return;
  }
  const target=name==="QCX"?b:name==="QCCX"?c:a;
  for (let k=0;k<8;k++) {
    if (k & (1<<target)) continue;
    if ((name==="QCX"||name==="QCCX") && !(k & (1<<a))) continue;
    if (name==="QCCX" && !(k & (1<<b))) continue;
    const i=2*k, j=2*(k|(1<<target));
    const x=amp[i], y=amp[i+1], z=amp[j], w=amp[j+1];
    switch (name) {
      case "QX": case "QCX": case "QCCX":
        amp[i]=z; amp[i+1]=w; amp[j]=x; amp[j+1]=y; break;
      case "QY":
        amp[i]=w; amp[i+1]=-z; amp[j]=-y; amp[j+1]=x; break;
      case "QH":
        amp[i]=(x+z)*Math.SQRT1_2; amp[i+1]=(y+w)*Math.SQRT1_2;
        amp[j]=(x-z)*Math.SQRT1_2; amp[j+1]=(y-w)*Math.SQRT1_2; break;
      case "QZ": amp[j]=-z; amp[j+1]=-w; break;
      case "QS": amp[j]=-w; amp[j+1]=z; break;
      case "QSDG": amp[j]=w; amp[j+1]=-z; break;
      case "QT": case "QTDG": {
        const sign=name==="QT"?1:-1;
        amp[j]=(z-sign*w)*Math.SQRT1_2; amp[j+1]=(sign*z+w)*Math.SQRT1_2; break;
      }
      default: throw new Error("unknown quantum opcode "+name);
    }
  }
}

function apply(name,args,s) {
  const [a,b,c]=args, r=s.r, m=s.mem;
  if (name[0]==="Q") return quantum(name,args,s.amp);
  const bit=id=>(r[id>>3]>>(id&7))&1;
  const flip=id=>{r[id>>3]^=1<<(id&7);};
  switch (name) {
    case "NOP": return;
    case "NOT": r[a]=~r[a]; return;
    case "NEG": r[a]=-r[a]; return;
    case "SWAP": [r[a],r[b]]=[r[b],r[a]]; return;
    case "XOR": r[a]^=r[b]; return;
    case "XORI": r[a]^=b; return;
    case "ADD": r[a]+=r[b]; return;
    case "SUB": r[a]-=r[b]; return;
    case "ADDI": r[a]+=b; return;
    case "SUBI": r[a]-=b; return;
    case "ROL": r[a]=(r[a]<<b)|(r[a]>>>(8-b)); return;
    case "ROR": r[a]=(r[a]>>>b)|(r[a]<<(8-b)); return;
    case "ANDX": r[a]^=r[b]&r[c]; return;
    case "ORX": r[a]^=r[b]|r[c]; return;
    case "MADD": r[a]+=r[b]*r[c]; return;
    case "MSUB": r[a]-=r[b]*r[c]; return;
    case "EQX": r[a]^=Number(r[b]===r[c]); return;
    case "LTX": r[a]^=Number(r[b]<r[c]); return;
    case "BX": flip(a); return;
    case "BCX": if (bit(a)) flip(b); return;
    case "BCCX": if (bit(a)&&bit(b)) flip(c); return;
    case "BCSWAP": if (bit(a)&&bit(b)!==bit(c)) {flip(b);flip(c);} return;
    case "LDX": r[a]^=m[(r[b]+c)&255]; return;
    case "STX": m[(r[b]+c)&255]^=r[a]; return;
    case "MEX": {
      const addr=(r[b]+c)&255;
      [r[a],m[addr]]=[m[addr],r[a]]; return;
    }
    default: throw new Error("unknown data opcode "+name);
  }
}

class Machine {
  #program;
  constructor(bytes) {
    this.#program=decode(bytes);
    this.pc=0;
    this.r=new Uint8Array(8);
    this.mem=new Uint8Array(256);
    this.amp=new Float64Array(16);
    this.amp[0]=1;
  }
  step(direction=1) {
    if (direction!==1 && direction!==-1) throw new RangeError("direction must be +1 or -1");
    const n=this.#program.length;
    if (!Number.isInteger(this.pc)||this.pc<0||this.pc>=n) throw new RangeError("invalid pc");
    const slot=direction===1?this.pc:(this.pc+n-1)%n;
    const {op,args}=this.#program[slot];
    let origin=slot;
    if (branches.has(op.name)) {
      const taken=op.name==="BRA" || (op.name==="BRZ" ? this.r[args[0]]===0 : this.r[args[0]]!==0);
      if (taken) origin=args[op.args.length-1];
    } else apply(direction===1?op.name:op.inverse,args,this);
    this.pc=direction===1?(origin+1)%n:origin;
  }
  walk(ticks) {
    if (!Number.isSafeInteger(ticks)) throw new RangeError("expected a signed safe integer step count");
    for (let i=0;i<Math.abs(ticks);i++) this.step(Math.sign(ticks));
  }
}

const cpuCL=Object.freeze({isa,assemble,disassemble,decode,Machine});
if (typeof module!=="undefined" && module.exports) module.exports=cpuCL;
else globalThis.ChronoLogosISA=cpuCL;
