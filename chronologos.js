"use strict";

// CPU-CL reference semantics. State order is [next instruction, A, B].
(function (root) {
  const words = 8;
  const phases = 3;

  function bounded(value, min, max, name) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new RangeError(name + " must be an integer in [" + min + ", " + max + "]");
    }
  }

  function step(state, direction) {
    if (!Array.isArray(state) || state.length !== 3) throw new RangeError("expected [pc, A, B]");
    const [pc, a, b] = state;
    bounded(pc, 0, phases - 1, "pc");
    bounded(a, 0, words - 1, "A");
    bounded(b, 0, words - 1, "B");
    if (direction !== 1 && direction !== -1) throw new RangeError("direction must be +1 or -1");
    const prior = (pc + phases - 1) % phases;
    const instruction = direction === 1 ? pc : prior;
    const next = direction === 1 ? (pc + 1) % phases : prior;
    switch (instruction) {
      case 0: return [next, a, (b + direction * a + words) % words];
      case 1: return [next, b, a];
      case 2: return [next, a, b ^ a];
    }
  }

  function experiment(pc, a, b, ticks) {
    bounded(pc, 0, phases - 1, "pc");
    bounded(a, 0, words - 1, "A");
    bounded(b, 0, words - 1, "B");
    bounded(ticks, -24, 24, "ticks");
    const start = [pc, a, b];
    let reached = start;
    const direction = Math.sign(ticks);
    for (let i = 0; i < Math.abs(ticks); i++) reached = step(reached, direction);
    let recovered = reached;
    for (let i = 0; i < Math.abs(ticks); i++) recovered = step(recovered, -direction);
    return {start, signedTicks:ticks, reached, recovered,
      exactRecovery:start.every((v, i) => v === recovered[i])};
  }

  const api = {step, experiment};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ChronoLogos = api;
})(globalThis);
