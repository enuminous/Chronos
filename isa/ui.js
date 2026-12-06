"use strict";
(function () {
  const {assemble,Machine}=globalThis.ChronoLogosISA;
  const el=id=>document.getElementById(id);
  const source=el("source");
  let machine;
  function render() {
    for (const id of ["back","next","run"]) el(id).disabled=!machine;
    if (!machine) {
      for (const id of ["pc","registers","memory","quantum","bytes"]) el(id).textContent="—";
      return;
    }
    el("pc").textContent=String(machine.pc);
    el("registers").textContent=Array.from(machine.r,(v,i)=>"R"+i+"="+v).join("  ");
    el("memory").textContent=Array.from(machine.mem.entries()).filter(([,v])=>v!==0)
      .map(([addr,v])=>"["+addr+"]="+v).join("  ") || "All zero";
    const amplitudes=[];
    for(let i=0;i<8;i++){
      const re=machine.amp[2*i], im=machine.amp[2*i+1];
      if(Math.hypot(re,im)>=1e-12) amplitudes.push("|"+i.toString(2).padStart(3,"0")+"⟩  "+
        Number(re.toPrecision(8))+(im<0?" − ":" + ")+Number(Math.abs(im).toPrecision(8))+"i");
    }
    el("quantum").textContent=amplitudes.join("\n");
  }
  function build(){
    try {
      const bytes=assemble(source.value);
      machine=new Machine(bytes);
      el("bytes").textContent=Array.from(bytes,x=>x.toString(16).padStart(2,"0")).join(" ");
      el("status").textContent=(bytes.length/4)+" instructions assembled. State initialized.";
    } catch(e) {machine=null;el("status").textContent=e.message;}
    render();
  }
  function move(n) {
    if (!Number.isInteger(n)||Math.abs(n)>10000) {el("status").textContent="Choose an integer from −10000 to 10000.";return;}
    machine.walk(n);
    render();
    el("status").textContent="Executed "+Math.abs(n)+" step(s) "+(n<0?"backward.":"forward.");
  }
  source.addEventListener("input",()=>{machine=null;el("status").textContent="Assemble the edited source to run it.";render();});
  el("build").addEventListener("click",build);
  el("back").addEventListener("click",()=>move(-1));
  el("next").addEventListener("click",()=>move(1));
  el("run").addEventListener("click",()=>move(el("ticks").valueAsNumber));
  build();
})();
