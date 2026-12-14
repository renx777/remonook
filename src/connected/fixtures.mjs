// Synthetic examples for the Connected Projects preview. Invented data only (docs/orchestration/fixtures).
import exampleRepo from '../../docs/orchestration/fixtures/example-repo.json';
import exampleDesk from '../../docs/orchestration/fixtures/rn2-desk.json';

// Each example is reduced at its own observedAt, so warnings read the same on every device and every day.
export const EXAMPLES=[
 {id:'repository',label:'Example repository',raw:exampleRepo,desk:null,observedAt:'2026-01-05T18:00:00Z',adapters:['remonook-1','generic-github','harness-1']},
 {id:'desk',label:'Example Agent desk',raw:null,desk:{plan:exampleDesk.plan,markdown:exampleDesk.markdown},observedAt:'2026-01-05T13:00:00Z',adapters:['rn2']},
];
