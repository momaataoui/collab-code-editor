import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateRoomId } from '../src/utils/generateRoomId.js';

const ALLOWED_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

describe('generateRoomId', () => {
  it('génère un identifiant de 6 caractères sans 0/O/1/I', () => {
    for (let i = 0; i < 50; i++) {
      const id = generateRoomId();
      assert.match(id, ALLOWED_REGEX);
    }
  });

  it('génère des identifiants variés', () => {
    const ids = new Set(Array.from({ length: 20 }, () => generateRoomId()));
    assert.ok(ids.size > 1);
  });
});
