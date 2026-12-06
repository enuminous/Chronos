# CHRONOS — Temporal Mechanics and Chronology Protection
**Monolithic LLC / EFMW · December 6, 2026 · AI-assisted.** Seven indexed labs covering temporal mechanics and reversible computation. No demonstrated past-directed time travel.

[Interactive laboratory](index.html) (clone/download and open locally, or GitHub Pages if enabled) · [Frozen protocol](research/PROTOCOL.json) committed at `3297bdf6f753e36fde81a3b4a898e5715cbde990` · [Results](results/baseline.json) · [Literature](research/SOURCES.md) · [Next gates](research/NEXT.md).

| Experiment | Classification | Checks | Disposition |
|---|---|---:|---|
| [CHR-001 — The clock divide](research/CHR-001.md) | Established SR/GR | 12 | Bounded reproduction PASS |
| [CHR-002 — When a circle becomes time](research/CHR-002.md) | Idealized exact geometries | 84 | Bounded reproduction PASS |
| [CHR-003 — The cost of a throat](research/CHR-003.md) | Classical stress-energy | 22 | Stress control PASS; physical source NOT ESTABLISHED |
| [CHR-004 — The consistency loop](research/CHR-004.md) | Finite logical surrogate | 6 | Bounded reproduction PASS |
| [CHR-005 — The approaching horizon](research/CHR-005.md) | Restricted image-sum proxy | 49 | Proxy PASS; stress/backreaction NOT RUN |
| [CHR-006 — Can a coherent deformation change causality?](research/CHR-006.md) | Restricted conformal no-go | 190 | Conformal-only creation of CTCs FAIL; general EFMW unresolved |
| [CHR-007 — ChronoLogos reversible computing](research/CHR-007.md) | Exact finite register machine | 10 invariant groups | All 192 machine states and 9,408 signed trajectories checked. Hardware energy unmeasured. |

**363 deterministic checks passed for the frozen six-lab baseline.** CHR-007 has its own [exact replay ledger](results/CHR-007.json). Its [mathematical companion](research/CHR-007.md) incorporates the January 2025 paper by Matthew Chenoweth Wright and MillieComplex, proves the machine inverse, and derives its information and quantum properties. The analytic results have stated assumptions. CI independently executes the same source, not external replication or peer review.

## ChronoLogos instruction set

[CPU-CL/1 reference and opcode tables](isa/README.md) · [Interactive assembler](isa/index.html) · [Example program](isa/example.cl) · [Conformance ledger](results/CPU-CL-1.json). The versioned 40-opcode profile covers reversible word and bit operations, RAM, paired branches and a three-qubit unitary simulator. Run `node isa/test.js` or open the assembler locally.

## Findings
- Relativistic differential aging is established physics.
- Imposed helical quotient and Gödel circular orbits admit mathematical CTCs; no physical creation.
- Zero-redshift wormhole requires negative radial null stress.
- 81 of 256 four-state deterministic maps have no fixed point.
- Positive boost-image proxy scales as τ^-2; stress and backreaction not computed.
- Positive conformal rescaling preserves causal cones and closed causal curves. No specific EFMW mechanism derived.

## Replay
```sh
node --check lab.js
node --check ui.js
node run.js > replay.json
node verify-replay.js results/baseline.json replay.json
node run-chronologos.js > chronologos-replay.json
diff -u results/CHR-007.json chronologos-replay.json
```
Open index.html from the checkout. No dependencies or network calls in lab; sliders, plots, JSON export and derivation links share the calculation engine. Separate mathematical identity, numerical reproduction, physical source and speculative mechanism.

### Replay portability note
The initial Actions replay [47677016212](https://github.com/enuminous/Chronos/actions/runs/47677016212) ran all assertions but failed byte comparison at line 2736. The original baseline, frozen protocol and failed workflow are retained. The revised comparison requires exact integer counts, keys, array order and all categorical outputs; floating-point outputs use the frozen 1e-9 relative/absolute numerical tolerance. The verifier emits every comparison count and a sample of numerical differences. No scientific acceptance gate was removed. Numerical replay is not byte-identical replay.
