import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
export function database() {
  const sql = new DatabaseSync(':memory:');
  const schema = readFileSync(new URL('../cloud/shared-tasks.sql', import.meta.url), 'utf8');
  sql.exec(schema);
  sql.exec(schema);
  return {
    prepare(query) {
      const s = sql.prepare(query);
      return {
        bind: (...args) => ({
          first: () => s.get(...args),
          run: () => ({ meta: s.run(...args) }),
          all: () => ({ results: s.all(...args) }),
        }),
      };
    },
    batch: (queries) => queries.map((q) => q.all()),
  };
}
