// node --test src/lib
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  addAdmin, currentAdmin, expireAdmin, isTokenUsable, listAdmins, rememberCurrentAdmin,
  removeAdmin, removeAllAdmins, switchAdmin,
} from './adminAccounts.js';

const token = (id, days = 30) => {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'HS256' })}.${part({ admin_id: id, exp: Math.floor(Date.now() / 1000) + days * 86400 })}.x`;
};
const admin = (id) => ({ admin_id: id, fullName: `Admin ${id}`, email: `${id}@example.com`, role: 'admin' });
const ids = () => listAdmins().map((a) => `${a.admin_id}${a.inUse ? '*' : ''}${a.expired ? '!' : ''}`).join(' ');

beforeEach(() => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
});

test('keeps an admin who was signed in before there was a list', () => {
  localStorage.setItem('adminToken', token('a'));
  localStorage.setItem('adminData', JSON.stringify(admin('a')));
  rememberCurrentAdmin();
  assert.equal(ids(), 'a*');
});

test('adds, switches and never shows tokens', () => {
  addAdmin(admin('a'), token('a'));
  addAdmin(admin('b'), token('b'));
  assert.equal(ids(), 'a b*');
  assert.equal(switchAdmin('a'), true);
  assert.equal(ids(), 'a* b');
  assert.equal(localStorage.getItem('adminToken'), token('a'));
  assert.equal(JSON.stringify(listAdmins()).includes('token'), false);
});

test('a second sign-in replaces the first', () => {
  addAdmin(admin('a'), token('a', 1));
  addAdmin(admin('a'), token('a', 9));
  assert.equal(ids(), 'a*');
  assert.equal(localStorage.getItem('adminToken'), token('a', 9));
});

test('does not switch to a session that is over', () => {
  addAdmin(admin('b'), token('b', -1));
  addAdmin(admin('a'), token('a'));
  assert.equal(ids(), 'b! a*');
  assert.equal(switchAdmin('b'), false);
  assert.equal(currentAdmin().admin_id, 'a');
});

test('five at most; one that is over makes room', () => {
  for (const id of 'abcde') assert.equal(addAdmin(admin(id), token(id)), true);
  assert.equal(addAdmin(admin('f'), token('f')), false);
  assert.equal(currentAdmin().admin_id, 'e');
  expireAdmin(token('b'));
  assert.equal(addAdmin(admin('f'), token('f')), true);
  assert.equal(ids(), 'a c d e f*');
});

test('a refused token signs out only its own admin', () => {
  addAdmin(admin('a'), token('a'));
  addAdmin(admin('b'), token('b'));
  assert.equal(expireAdmin(token('a')), false);
  assert.equal(ids(), 'a! b*');
  assert.equal(expireAdmin(token('b')), true);
  assert.equal(ids(), 'a! b!');
  assert.equal(currentAdmin(), null);
  assert.equal(expireAdmin(''), false);
});

test('signs out one or all', () => {
  addAdmin(admin('a'), token('a'));
  addAdmin(admin('b'), token('b'));
  removeAdmin('a');
  assert.equal(ids(), 'b*');
  removeAdmin('b');
  assert.equal(currentAdmin(), null);
  addAdmin(admin('a'), token('a'));
  removeAllAdmins();
  assert.equal(ids(), '');
  assert.equal(localStorage.getItem('adminToken'), null);
});

test('survives broken storage', () => {
  localStorage.setItem('adminAccounts', '{"oops"');
  localStorage.setItem('adminData', 'nonsense');
  localStorage.setItem('adminToken', 'x');
  rememberCurrentAdmin();
  assert.equal(currentAdmin(), null);
  assert.equal(ids(), '');
  assert.equal(isTokenUsable('not a token'), false);
  assert.equal(isTokenUsable(null), false);
});
