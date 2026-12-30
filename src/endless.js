// The player's Endless Flood record: their best runs, ranked.
export const KEPT_RUNS = 10;

// Saved with the best score as { score, seconds, runs: [{ id, score, seconds }] },
// where `id` is when the run started. A run saved again (continued after an ad)
// replaces itself. A best from before runs were kept becomes the first entry.
export function addRun(saved, run) {
  const best = { score: saved?.score ?? 0, seconds: saved?.seconds ?? 0 };
  let runs = Array.isArray(saved?.runs) ? saved.runs : best.score > 0 ? [{ id: 0, score: best.score, seconds: 0 }] : [];
  if (run.score > 0) {
    runs = [...runs.filter(r => r.id !== run.id), run]
      .sort((a, b) => b.score - a.score || b.seconds - a.seconds || b.id - a.id)
      .slice(0, KEPT_RUNS);
  }
  return { score: Math.max(best.score, run.score), seconds: Math.max(best.seconds, run.seconds), runs };
}
