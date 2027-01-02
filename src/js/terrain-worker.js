// One isolated deterministic build, stored in IndexedDB from here (terrain-cache.js's `write`), then stop. The page
// receives the snapshot only when a cold WebGL hub boot is actively waiting for it; otherwise it gets a few bytes
// back. This worker never receives code or URLs.
(() => {
  "use strict";
  let activeKey = null, deliverSnapshot = false;
  // The build throws away many times what it keeps, and Safari's engine lets that pile up: 455 MB at its highest. It
  // counts a new ArrayBuffer towards its next collection, and one never written to takes no memory (build-tasks.js), so
  // one a slice has it collect as it goes: 370 MB, for a twentieth more time.
  const TIDY_MS = 25, TIDY_BYTES = 256 << 20;
  // Every buffer under the snapshot, once: handed over, none of it is copied.
  const buffersOf = (value, found = new Set()) => {
    if (ArrayBuffer.isView(value)) found.add(value.buffer);
    else if (value && typeof value === "object") for (const part of Object.values(value)) buffersOf(part, found);
    return found;
  };
  self.onmessage = async event => {
    const { key, build, options, deliver, handOver, tidy, cancelDelivery } = event.data || {};
    if (cancelDelivery) {
      if (cancelDelivery === activeKey) deliverSnapshot = false;
      return;
    }
    activeKey = key; deliverSnapshot = deliver === true;
    if (handOver === true) self.postMessage({ type: "started", key });
    try {
      if (typeof key !== "string" || typeof build !== "string" || !/^[0-9a-f]{64}$/.test(build) || key !== `${build}:${JSON.stringify(options)}`
        || !Number.isSafeInteger(options?.seed) || options.seed < 0 || options.seed > 0xffffffff) throw new Error("Invalid terrain request");
      const roof = options.roofHole;
      if (roof && (!/^c(?:11|10|9|730|1|2|3|5)$/.test(roof.id) || ![roof.x, roof.z, roof.radius].every(Number.isFinite)
        || Math.abs(roof.x) > 100 || Math.abs(roof.z) > 100 || roof.radius <= 0 || roof.radius > 16)) throw new Error("Invalid terrain roof");
      // The build's own CPU on this device, stored beside the snapshot for the `bootCPU` of a later restore.
      const start = performance.now(), slice = tidy === true ? { until: start + TIDY_MS, budget: TIDY_MS, work: 0 } : null;
      const steps = window.BL.terrain.islandSnapshotSteps(options, slice);
      let result;
      do {
        result = window.BL.models.withScope("terrain-worker", () => steps.next());
        if (slice) { try { new ArrayBuffer(TIDY_BYTES); } catch { /* Too little room even to ask. */ } }
      } while (!result.done);
      const cpu = performance.now() - start, snapshot = window.BL.terrainPack.pack(result.value);
      result = null;
      // A boot that is waiting gets the finished island before it is saved, so slow or refused storage never holds it.
      // The build took this thread whole, so first let in a boot that has stopped waiting.
      if (deliverSnapshot) await new Promise(resolve => setTimeout(resolve));
      // A phone has no room for a second island: the waiting page takes this one whole and stores it itself, and this
      // thread's memory goes with it.
      if (deliverSnapshot && handOver === true) { self.postMessage({ type: "built", key, cpu, snapshot, handedOver: true }, [...buffersOf(snapshot)]); return; }
      if (deliverSnapshot) self.postMessage({ type: "built", key, cpu, snapshot });
      await window.BL.terrainCache.write(key, build, cpu, snapshot);
      self.postMessage({ type: "stored", key });
    } catch {
      self.postMessage({ type: "error", key });
    } finally {
      self.close();
    }
  };
})();
