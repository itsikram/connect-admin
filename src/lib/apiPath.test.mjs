import test from 'node:test';
import assert from 'node:assert/strict';
import { leavesItsPath, safeId } from './apiPath.mjs';

test('ids from a crafted link are not used', () => {
  assert.equal(safeId('65f0c2a1b3d4e5f601234567'), '65f0c2a1b3d4e5f601234567');
  assert.equal(safeId('a'.repeat(64)), 'a'.repeat(64));
  assert.equal(safeId(''), '');
  assert.equal(safeId(undefined), '');
  for (const bad of ['../profile/1', '..%2Fprofile%2F1', '1?x=2', '1/approve', '..', 'a'.repeat(129)]) {
    assert.equal(safeId(bad), 'not-found', bad);
  }
});

test('a request never climbs out of its path', () => {
  for (const bad of ['/posts/../profile/1', '/posts/..', '/posts/%2e%2e/profile/1', '/posts/..%2fprofile', '/posts/..\\profile\\1', '/posts/.%2E/x']) {
    assert.equal(leavesItsPath(bad), true, bad);
  }
  for (const good of ['/posts/65f0', '/apk/versions/connect-2.4.36.apk', '/gdrive/accounts/a..b', '/posts?q=../x', '', undefined]) {
    assert.equal(leavesItsPath(good), false, String(good));
  }
});
