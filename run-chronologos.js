"use strict";

const assert = require("node:assert/strict");
const {step, experiment} = require("./chronologos.js");

const ids = [];
function check(id, body) {
  body();
  ids.push(id);
}

const states = [];
for (let pc = 0; pc < 3; pc++) {
  for (let a = 0; a < 8; a++) {
    for (let b = 0; b < 8; b++) states.push([pc, a, b]);
  }
}
const index = ([pc, a, b]) => 64 * pc + 8 * a + b;
const permutation = states.map(s => index(step(s, 1)));

check("forward instruction semantics", () => {
  for (const [pc, a, b] of states) {
    const expected = [[1, a, (a + b) % 8], [2, b, a], [0, a, a ^ b]];
    assert.deepEqual(step([pc, a, b], 1), expected[pc]);
  }
});
check("permutation of all 192 states", () => {
  assert.deepEqual([...permutation].sort((a,b) => a-b), states.map(index));
});
check("both inverse compositions", () => {
  for (const s of states) {
    assert.deepEqual(step(step(s, 1), -1), s);
    assert.deepEqual(step(step(s, -1), 1), s);
  }
});
check("signed walks against independently tabulated orbits", () => {
  // Walk each forward orbit; use modular indexing for negative as well as positive ticks.
  for (const s of states) {
    const orbit = [index(s)];
    for (let k = permutation[orbit[0]]; k !== orbit[0]; k = permutation[k]) orbit.push(k);
    for (let n = -24; n <= 24; n++) {
      const result = experiment(...s, n);
      const offset = (n % orbit.length + orbit.length) % orbit.length;
      assert.equal(index(result.reached), orbit[offset]);
      assert.deepEqual(result.recovered, s);
    }
  }
});
check("Toffoli and Fredkin truth tables and inverse", () => {
  const toffoli = (a,b,c) => [a,b,c ^ (a & b)];
  const fredkin = (a,b,c) => a === 1 ? [a,c,b] : [a,b,c];
  for (const [gate, table] of [[toffoli,[0,1,2,3,4,5,7,6]], [fredkin,[0,1,2,3,4,6,5,7]]]) {
    for (let i = 0; i < 8; i++) {
      const bits = [i >> 2, (i >> 1) & 1, i & 1];
      const y = gate(...bits);
      assert.equal(4*y[0]+2*y[1]+y[2],table[i]);
      assert.deepEqual(gate(...y),bits);
    }
  }
});
check("compute, copy, uncompute for two-input AND with arbitrary output bit", () => {
  for (let i=0; i<8; i++) {
    const [a,b,y] = [i >> 2, (i >> 1) & 1, i & 1];
    let work = 0;
    work ^= a & b;
    const output = y ^ work;
    work ^= a & b;
    assert.deepEqual([a,b,work,output],[a,b,0,y ^ (a & b)]);
  }
});
check("permutation-unitary columns have the identity Gram matrix", () => {
  for (let j=0; j<192; j++) for (let k=0; k<192; k++) {
    assert.equal(permutation[j] === permutation[k], j === k);
  }
});
check("reversal is distinct from equal forward and backward dynamics", () => {
  assert.deepEqual(step([0,1,2],1), [1,1,3]);
  assert.deepEqual(step([0,1,2],-1), [2,1,3]);
});
check("erasure collision", () => {
  const erase = ([a]) => [a,0];
  assert.deepEqual(erase([1,2]),erase([1,3]));
});
check("range and shape rejection", () => {
  for (const args of [[0,8,0,1],[3,0,0,1],[0,0,-1,1],[0,0,0,25],[0,0,0,-25],[0,0,0,1.5]]) {
    assert.throws(() => experiment(...args), RangeError);
  }
  assert.throws(() => step([0,0],1), RangeError);
  assert.throws(() => step([0,1,2],0), RangeError);
});
console.log(JSON.stringify({id:"CHR-007", status:"PASS", invariantGroups:ids.length,
  states:states.length, signedWalkCases:states.length*49, checks:ids,
  trace:experiment(0,1,2,3), hardwareEnergy:"UNMEASURED"}, null, 2));
