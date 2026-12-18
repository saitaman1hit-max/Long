// Compatibility entry point: local preparation first; AI only when explicitly requested.
await import('./prepare-vnhsge-local.mjs');
if (process.argv.includes('--run') && !process.argv.includes('--report-only')) await import('./process-vnhsge-ai.mjs');
