# ChronoLogos instruction set · CPU-CL/1

**Version 1.0 · December 6, 2026 · Monolithic LLC / EFMW.** The January 2025 paper by Matthew Chenoweth Wright and MillieComplex introduced the CPU-CL architecture. This specification supplies a new binary encoding and executable semantics for a finite reference machine. The earlier three-instruction CHR-007 machine has its own three-bit word size and frozen replay. [Original proposal and mathematical derivations](../research/CHR-007.md) · [Interactive assembler](index.html) · [Executable definition](cpu-cl.js) · [Conformance tests](test.js).

## Machine and encoding

There are **40 defined opcodes**. The machine contains eight unsigned eight-bit registers R0–R7, 256 bytes of separate data RAM, a next-instruction counter PC, and a simulated pure state of three qubits. A read-only program has $1\le L\le256$ slots. Reset at the host initializes classical state to zero and the quantum state to $|000\rangle$. Inverse execution uses the current complete state and the same program. Host resets and program replacement start a new experiment.

A CPU-CL/1 binary is exactly $4L$ bytes, without a header. The caller selects the version. Each word is four consecutive unsigned bytes **opcode, A, B, C**, in that order. A branch operand is an absolute **slot index**, starting at zero. Unused trailing bytes must be zero. The decoder rejects every unlisted opcode and validates the entire program before execution. For example, hex bytes **06 01 00 00** encode **ADD r1,r0**. Hex **88 00 01 00** encodes **QCX q0,q1**.

| Operand | Assembly and encoding |
|---|---|
| d, s, t, a | Registers r0–r7, encoded 0–7. In memory instructions a is the address register. |
| i | Unsigned immediate 0–255, decimal or hexadecimal. |
| k | Immediate rotate count 0–7. |
| b, c, u, v in bit instructions | A wire written rN.j, encoded as $8N+j$. Bit 0 is the least significant bit. |
| q, u, v in quantum instructions | q0–q2, encoded 0–2. Basis ordering is $|q_2q_1q_0\rangle$. |
| p | Absolute partner slot or a case-sensitive assembly label. |

Within any one instruction all its **register operands** must be distinct, all its **bit operands** must be distinct, and all its **qubit operands** must be distinct. Distinct bit operands may belong to the same register. Immediate and slot values are independent of these constraints. Assembly accepts one instruction per line, comma-separated operands, case-insensitive mnemonics and register names, optional labels ending in a colon, and comments starting with a hash sign. Binary disassembly uses numeric slots and decimal immediates.

## Classical word instructions

Arithmetic wraps modulo 256. Bitwise operations use eight-bit words. Assignments read all source values before writing. The table names operands in **encoded order**. For ordinary instructions inverse execution first locates the preceding slot, then uses the inverse column with the same operands. A **self** inverse means repeating the data operation undoes it. PC motion is handled separately.

| Hex | Assembly | Forward data effect | Inverse |
|---|---|---|---|
| 00 | NOP | Identity | self |
| 01 | NOT d | Complement every bit of d | self |
| 02 | NEG d | $d\gets-d$ | self |
| 03 | SWAP d,s | Exchange d and s | self |
| 04 | XOR d,s | $d\gets d\oplus s$ | self |
| 05 | XORI d,i | $d\gets d\oplus i$ | self |
| 06 | ADD d,s | $d\gets d+s$ | SUB |
| 07 | SUB d,s | $d\gets d-s$ | ADD |
| 08 | ADDI d,i | $d\gets d+i$ | SUBI |
| 09 | SUBI d,i | $d\gets d-i$ | ADDI |
| 0A | ROL d,k | Rotate d left by k, including wraparound bits | ROR |
| 0B | ROR d,k | Rotate d right by k | ROL |
| 0C | ANDX d,s,t | $d\gets d\oplus(s\land t)$ | self |
| 0D | ORX d,s,t | $d\gets d\oplus(s\lor t)$ | self |
| 0E | MADD d,s,t | $d\gets d+st$ | MSUB |
| 0F | MSUB d,s,t | $d\gets d-st$ | MADD |
| 10 | EQX d,s,t | Toggle bit 0 of d iff $s=t$ | self |
| 11 | LTX d,s,t | Toggle bit 0 of d iff $s<t$ unsigned | self |

ANDX and ORX accumulate into a target while preserving both inputs. Applying them to a known-zero target materializes the Boolean result. Applying the same operation again clears the temporary after use, provided its source values have been restored. Comparison instructions likewise preserve the old target information. CPU-CL/1 has no implicit flag register.

## Classical bit gates and RAM

For the memory rows let $h=(R_a+i)\bmod256$ and let $M_h$ be the addressed byte. Distinct address and data registers keep the effective address available during inverse execution. RAM is ordinary reversible data in the model. Memory-mapped devices with destructive reads would require separate semantics.

| Hex | Assembly | Forward data effect | Inverse |
|---|---|---|---|
| 20 | BX b | Toggle b | self |
| 21 | BCX c,b | Toggle b iff c is 1 (controlled NOT) | self |
| 22 | BCCX c,u,b | Toggle b iff c and u are 1 (Toffoli) | self |
| 23 | BCSWAP c,u,v | Exchange u and v iff c is 1 (Fredkin) | self |
| 30 | LDX d,a,i | $R_d\gets R_d\oplus M_h$ | self |
| 31 | STX s,a,i | $M_h\gets M_h\oplus R_s$ | self |
| 32 | MEX d,a,i | Exchange $R_d$ and $M_h$ | self |

## Control flow with a unique predecessor

| Hex | Assembly | Predicate for exchanging outgoing edges | Inverse |
|---|---|---|---|
| 40 | BRA p | Always | paired edge reversal |
| 41 | BRZ s,p | $R_s=0$ | paired edge reversal |
| 42 | BRNZ s,p | $R_s\ne0$ | paired edge reversal |

Each branch must point to a different slot containing the **same** branch opcode and predicate register (if any), whose target points back. In forward execution a taken branch at slot $j$ resumes at **partner + 1** modulo $L$. A fall-through resumes at $j+1$. An unconditional pair exchanges two outgoing edges. In reverse execution start at $j=(PC-1)\bmod L$. For a branch with a true predicate, set PC to its partner. For a branch with a false predicate, set PC to $j$. Neither path changes the predicate. At a data instruction undo its operation and set PC to $j$.

**Proof.** First apply the data operation at each data slot with PC held fixed, and exchange the two branch slots when their shared predicate holds. The data slots each carry a bijection. Each disjoint branch pair carries a transposition or the identity on PC for every data state. This first map is invertible on the whole machine. The second map increments PC cyclically, another bijection. Reversing the order and inverting both maps yields the backward rule above, including the boundary between the final and first slots.

Example with entry at slot zero:

~~~text
head: BRZ r0, tail
      ADDI r1, 1
tail: BRZ r0, head
      NOP
~~~

With R0 zero, one forward step reaches slot 3 and one backward step restores slot 0. With R0 nonzero, the first branch falls through to the addition. The second branch is executable in both directions. Stopping after a chosen number of ticks is a host operation; PC wraps after the last slot. There is no destructive HALT, one-way jump, hidden return stack, read from the outside world, or implicit execution history in the opcode space.

**Time-indexed access.** A timeline index counts signed host steps. Given complete state at tick $t$, run $k$ inverse steps to recover the state at $t-k$, inspect it, then run $k$ forward steps to return. A saved checkpoint can reduce this work. The wrapped PC alone cannot identify a historical tick. RAM offsets address the current machine state; access to an earlier state uses this replay rule. External inputs must be retained by the host if they are to participate in a reproducible history.

## Unitary simulator instructions

These operations act on the three-qubit amplitude vector and leave R and RAM intact. For a target qubit, the matrix acts on each basis pair differing in that bit in the order bit zero, bit one. Controls precede targets. Let $\omega=e^{i\pi/4}$.

| Hex | Assembly | Gate on the designated qubits | Inverse |
|---|---|---|---|
| 80 | QX q | $X:(a,b)\mapsto(b,a)$ | self |
| 81 | QY q | $Y:(a,b)\mapsto(-ib,ia)$ | self |
| 82 | QZ q | $Z:(a,b)\mapsto(a,-b)$ | self |
| 83 | QH q | $H:(a,b)\mapsto(a+b,a-b)/\sqrt2$ | self |
| 84 | QS q | $\operatorname{diag}(1,i)$ | QSDG |
| 85 | QSDG q | $\operatorname{diag}(1,-i)$ | QS |
| 86 | QT q | $\operatorname{diag}(1,\omega)$ | QTDG |
| 87 | QTDG q | $\operatorname{diag}(1,\bar\omega)$ | QT |
| 88 | QCX u,q | X on q when control u is 1 | self |
| 89 | QCCX u,v,q | X on q when both controls are 1 | self |
| 8A | QSWAP u,v | Swap the two basis wires | self |
| 8B | QCSWAP q,u,v | Swap u,v when control q is 1 | self |

Controlled gates extend linearly to superpositions. Branch predicates use classical registers only. Exact ideal semantics use unitaries and their adjoints. The reference interpreter uses binary64 amplitudes, stores real and imaginary parts separately, and compares individual components to $10^{-12}$ in the conformance run. This is a test tolerance for the reported runs; arbitrary long floating-point executions can accumulate error. Measurement, physical clock design, energy per gate, and hardware certification are outside this profile. [Phase-gate convention](https://quantum.cloud.ibm.com/docs/en/api/qiskit/qiskit.circuit.library.TGate).

## Execute and reproduce

From the repository root with Node.js 22 or later:

~~~sh
node isa/cli.js asm isa/example.cl /tmp/example.clb
node isa/cli.js dis /tmp/example.clb
node isa/cli.js run isa/example.cl 7
node isa/cli.js roundtrip isa/example.cl 7
node isa/test.js
~~~

For another initial classical state, initialize a Machine's byte arrays before stepping, or prepare registers with XORI in the program. The example reaches R1=R3=8, RAM[255]=8 and the Bell state $(|000\rangle+|011\rangle)/\sqrt2$. Seven inverse steps restore PC, registers and memory exactly, and return the state vector to its input within the stated tolerance. The [conformance ledger](../results/CPU-CL-1.json) records opcode coverage, exhaustive branch-predicate bytes and basis-column checks. The [earlier reference machine](../research/CHR-007.md) remains a separate, fully enumerated test.
