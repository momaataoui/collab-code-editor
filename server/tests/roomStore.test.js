import { afterEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import Room from '../src/models/Room.js';
import {
  addParticipant,
  applyYjsUpdate,
  getOrLoadRoom,
  getParticipants,
  getRoom,
  removeParticipant,
  scheduleSave,
} from '../src/socket/roomStore.js';

describe('roomStore', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('retourne null si la salle est introuvable en base', async () => {
    mock.method(Room, 'findOne', async () => null);
    const room = await getOrLoadRoom('NOPE01');
    assert.equal(room, null);
  });

  it('charge la salle, gère les participants et sauvegarde immédiatement au dernier départ', async () => {
    mock.method(Room, 'findOne', async ({ roomId }) => ({
      roomId,
      code: 'const x = 1;',
      language: 'javascript',
    }));
    const updateMock = mock.method(Room, 'updateOne', async () => ({ acknowledged: true }));

    const room = await getOrLoadRoom('TEST01');
    assert.equal(room.code, 'const x = 1;');

    addParticipant('TEST01', 'sock-1', 'Alice');
    addParticipant('TEST01', 'sock-2', 'Bob');
    assert.deepEqual(getParticipants('TEST01'), [
      { id: 'sock-1', username: 'Alice', role: 'editor' },
      { id: 'sock-2', username: 'Bob', role: 'editor' },
    ]);

    // Modification non sauvegardée dans le Y.Doc
    const yText = room.ydoc.getText('file:main.js');
    yText.delete(0, yText.length);
    yText.insert(0, 'const x = 2;');
    room.dirty = true;

    // Départ d'Alice : Bob est encore là, la salle reste en mémoire
    removeParticipant('TEST01', 'sock-1');
    assert.ok(getRoom('TEST01'));
    assert.equal(updateMock.mock.callCount(), 0);

    // Départ de Bob (dernier participant) : sauvegarde immédiate + libération mémoire
    removeParticipant('TEST01', 'sock-2');
    assert.equal(getRoom('TEST01'), undefined);
    assert.equal(updateMock.mock.callCount(), 1);
    assert.equal(updateMock.mock.calls[0].arguments[1].code, 'const x = 2;');
  });

  it('regroupe plusieurs modifications avec un debounce avant de sauvegarder', async () => {
    mock.method(Room, 'findOne', async ({ roomId }) => ({
      roomId,
      code: '',
      language: 'python',
    }));
    const updateMock = mock.method(Room, 'updateOne', async () => ({ acknowledged: true }));

    const room = await getOrLoadRoom('TEST02');
    addParticipant('TEST02', 'sock-1', 'Charlie');

    const statuses = [];
    const yText = room.ydoc.getText('file:main.py');
    yText.insert(0, 'print(1)');
    scheduleSave('TEST02', (s) => statuses.push(s));
    yText.delete(0, yText.length);
    yText.insert(0, 'print(2)');
    scheduleSave('TEST02', (s) => statuses.push(s));

    // Pas encore écrit immédiatement
    assert.equal(updateMock.mock.callCount(), 0);

    // Attend la fin du debounce (1500 ms)
    await new Promise((resolve) => setTimeout(resolve, 1650));

    assert.equal(updateMock.mock.callCount(), 1);
    assert.deepEqual(statuses, ['saved']);
    assert.equal(updateMock.mock.calls[0].arguments[1].code, 'print(2)');
    assert.equal(updateMock.mock.calls[0].arguments[1].language, 'python');

    removeParticipant('TEST02', 'sock-1');
  });

  it('fusionne deux mises à jour Yjs concurrentes sans perte', async () => {
    mock.method(Room, 'findOne', async ({ roomId }) => ({
      roomId,
      code: 'hello',
      language: 'javascript',
    }));
    mock.method(Room, 'updateOne', async () => ({ acknowledged: true }));

    const room = await getOrLoadRoom('TEST03');
    addParticipant('TEST03', 'sock-1', 'Alice');

    const baseState = Y.encodeStateAsUpdate(room.ydoc);

    // Client A ajoute " world" à la fin
    const docA = new Y.Doc();
    Y.applyUpdate(docA, baseState);
    docA.getText('file:main.js').insert(5, ' world');
    const updateA = Y.encodeStateAsUpdate(docA);

    // Client B ajoute "// " au début en parallèle
    const docB = new Y.Doc();
    Y.applyUpdate(docB, baseState);
    docB.getText('file:main.js').insert(0, '// ');
    const updateB = Y.encodeStateAsUpdate(docB);

    applyYjsUpdate('TEST03', updateA);
    applyYjsUpdate('TEST03', updateB);

    assert.equal(room.code, '// hello world');

    docA.destroy();
    docB.destroy();
    removeParticipant('TEST03', 'sock-1');
  });
});
