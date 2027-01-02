import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Regressão 02/01/2027: a migração 06 criava a policy "Usuário lê apenas
// próprio perfil" sem drop antes; rodar de novo falhava com
// "policy already exists". E o passo a passo do gate não listava a 06.
const root = path.resolve(__dirname, '../../..');

describe('migração 06 — idempotência e gate SQL', () => {
  const sql = readFileSync(path.join(root, 'supabase/migrations/20261231_06_audit_rls_and_leaderboard.sql'), 'utf8');

  it('toda policy criada tem drop policy if exists antes', () => {
    const creates = [...sql.matchAll(/create policy "([^"]+)"\s+on\s+([\w.]+)/gi)];
    expect(creates.length).toBeGreaterThan(0);
    for (const m of creates) {
      const before = sql.slice(0, m.index);
      const drop = 'drop policy if exists "' + m[1] + '" on ' + m[2];
      expect(before.toLowerCase(), m[1]).toContain(drop.toLowerCase());
    }
  });

  it('docs/gate-sql-davi.md lista a migração 06 depois da 05', () => {
    const doc = readFileSync(path.join(root, 'docs/gate-sql-davi.md'), 'utf8');
    const i5 = doc.indexOf('20261224_05_gate_final_rls_pro.sql');
    const i6 = doc.indexOf('20261231_06_audit_rls_and_leaderboard.sql');
    expect(i6).toBeGreaterThan(i5);
  });
});
