/**
 * Omega adapter: verifies the Future AGI Omega packages are installed and
 * importable. The crew state machine in crew.mjs is the durable workflow;
 * this adapter is the integration point for running it under Omega
 * (defineCrew / DurableRunWorker) once the official run is configured.
 * It never fabricates an Omega run: availability is reported as-is.
 */
export async function omegaStatus() {
  const packages = ['@future-agi/omega-core', '@future-agi/omega-sdk', '@future-agi/omega-memory'];
  const results = [];
  for (const name of packages) {
    try {
      const mod = await import(name);
      results.push({ name, importable: true, exports: Object.keys(mod).slice(0, 12) });
    } catch (err) {
      results.push({ name, importable: false, error: String(err.message || err).slice(0, 300) });
    }
  }
  return { available: results.every((r) => r.importable), packages: results };
}
