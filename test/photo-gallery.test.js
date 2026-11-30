'use strict';
/**
 * Several pictures per professional.
 *
 * The owner asked for about five each, plus a picture of the location. There
 * was one field, `photoFileId`, and the upload endpoint wrote straight to it -
 * so a second upload silently threw the first picture away.
 *
 * The constraint that shaped this: a sheet cell holds a string, and rows
 * already in the client's sheet have a single `photoFileId`. So the gallery is
 * comma-joined, `photoFileId` stays as the first of them, and every reader
 * written before today - the bot's tools, the status page, the dashboard -
 * keeps finding the main picture exactly where it always was.
 */
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert');
const db = require('../src/store/db');
const { createMemoryBackend } = require('../src/store/backend-memory');
const directory = require('../src/studio/directory');

let sofia;

beforeEach(async () => {
  await db.init(createMemoryBackend());
  sofia = (await directory.createProfessional({ name: 'Sofia' })).professional;
});

const gallery = (id) => db.photoList(directory.getProfessional(id));

describe('reading whatever is in the sheet', () => {
  test('a row saved before galleries reads back as a gallery of one', () => {
    assert.deepStrictEqual(db.photoList({ photoFileId: 'abc' }), ['abc']);
  });

  test('a comma-joined gallery reads back in order', () => {
    assert.deepStrictEqual(db.photoList({ photoFileIds: 'a,b,c' }), ['a', 'b', 'c']);
  });

  test('an array from the HTTP layer reads back too', () => {
    assert.deepStrictEqual(db.photoList({ photoFileIds: ['a', 'b'] }), ['a', 'b']);
  });

  test('blanks and spaces do not become pictures', () => {
    assert.deepStrictEqual(db.photoList({ photoFileIds: 'a, ,b,,  ' }), ['a', 'b']);
    assert.deepStrictEqual(db.photoList({}), []);
  });

  test('the same picture twice is one picture', () => {
    // Otherwise a customer gets the same photo sent to him twice.
    assert.deepStrictEqual(db.photoList({ photoFileIds: 'a,b,a' }), ['a', 'b']);
  });
});

describe('adding pictures', () => {
  test('a gallery survives being saved and read back', async () => {
    await directory.updateProfessional(sofia.id, { photoFileIds: ['p1', 'p2', 'p3'] });
    assert.deepStrictEqual(gallery(sofia.id), ['p1', 'p2', 'p3']);
  });

  test('the first one is the main picture, where old readers look for it', async () => {
    await directory.updateProfessional(sofia.id, { photoFileIds: ['p1', 'p2'] });
    assert.strictEqual(directory.getProfessional(sofia.id).photoFileId, 'p1');
  });

  test('it is written as a string, because a sheet cell cannot hold an array', async () => {
    await directory.updateProfessional(sofia.id, { photoFileIds: ['p1', 'p2'] });
    await db.flush();
    assert.strictEqual(typeof db.get('professionals', sofia.id).photoFileIds, 'string');
  });

  test('a gallery survives a restart', async () => {
    const backend = createMemoryBackend();
    await db.init(backend);
    const her = (await directory.createProfessional({ name: 'Sofia' })).professional;
    await directory.updateProfessional(her.id, { photoFileIds: ['p1', 'p2', 'p3'] });
    await db.flush();
    await db.init(backend); // reload, as a restart would
    assert.deepStrictEqual(gallery(her.id), ['p1', 'p2', 'p3']);
  });
});

describe('the old single-photo path still works', () => {
  test('setting one photo on a professional who has none', async () => {
    await directory.updateProfessional(sofia.id, { photoFileId: 'solo' });
    assert.deepStrictEqual(gallery(sofia.id), ['solo']);
  });

  test('setting one photo makes it the main and KEEPS the rest', async () => {
    // Reading photoFileIds first without handling this would have made the old
    // path a silent no-op - the change accepted and quietly discarded.
    await directory.updateProfessional(sofia.id, { photoFileIds: ['a', 'b', 'c'] });
    await directory.updateProfessional(sofia.id, { photoFileId: 'c' });
    assert.deepStrictEqual(gallery(sofia.id), ['c', 'a', 'b'], 'c moves to the front, nothing is lost');
  });

  test('clearing the main picture drops it and promotes the next', async () => {
    await directory.updateProfessional(sofia.id, { photoFileIds: ['a', 'b'] });
    await directory.updateProfessional(sofia.id, { photoFileId: '' });
    assert.deepStrictEqual(gallery(sofia.id), ['b']);
  });

  test('an edit that does not mention pictures leaves them alone', async () => {
    await directory.updateProfessional(sofia.id, { photoFileIds: ['a', 'b'] });
    await directory.updateProfessional(sofia.id, { languages: 'Deutsch, Englisch' });
    assert.deepStrictEqual(gallery(sofia.id), ['a', 'b']);
  });
});

describe('services have their own pictures the same way', () => {
  test('a service gallery saves and reads back', async () => {
    const svc = (await directory.createService({
      name: 'Massage 60', durationMin: 60, priceChf: 180,
    })).service;
    await directory.updateService(svc.id, { photoFileIds: ['s1', 's2'] });
    assert.deepStrictEqual(db.photoList(directory.getService(svc.id)), ['s1', 's2']);
    assert.strictEqual(directory.getService(svc.id).photoFileId, 's1');
  });
});

describe('a location can have a picture', () => {
  test('it saves and reads back', async () => {
    const loc = (await directory.createLocation({ name: 'Studio Zürich', address: 'Hardstrasse 219' })).location;
    await directory.updateLocation(loc.id, { photoFileId: 'l1' });
    assert.strictEqual(directory.getLocation(loc.id).photoFileId, 'l1');
  });

  test('a location without one is not broken by it', async () => {
    const loc = (await directory.createLocation({ name: 'Studio Oerlikon', address: 'Bahnhofstrasse 1' })).location;
    assert.strictEqual(directory.getLocation(loc.id).photoFileId, '');
  });
});
