import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { executeCode } from '../src/utils/codeRunner.js';

describe('codeRunner', () => {
  it('exécute du code JavaScript dans un dossier temporaire isolé', async () => {
    const res = await executeCode('javascript', 'console.log(21 * 2);');
    assert.equal(res.exitCode, 0);
    assert.equal(res.stdout.trim(), '42');
    assert.equal(res.timedOut, false);
  });

  it('retourne une erreur pour un langage non supporté', async () => {
    const res = await executeCode('ruby', 'puts 1');
    assert.equal(res.exitCode, 1);
    assert.match(res.stderr, /Langage non supporté/);
  });
});
