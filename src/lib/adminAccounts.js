// The admins signed in on this browser. The one in use is where it always was
// (adminToken / adminData), so every page keeps reading it from there; this
// list holds all of them, so switching needs no password.
export const MAX_ADMIN_ACCOUNTS = 5;

const LIST_KEY = 'adminAccounts';
const TOKEN_KEY = 'adminToken';
const DATA_KEY = 'adminData';

const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

/** False when the session is missing or over; the server has the last word. */
export const isTokenUsable = (token) => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload));
    return !exp || exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

const readList = () => {
  const list = readJson(LIST_KEY, []);
  return Array.isArray(list) ? list.filter((account) => account?.admin_id) : [];
};

const writeList = (list) => localStorage.setItem(LIST_KEY, JSON.stringify(list));

const pick = ({ admin_id, fullName, email, role }) => ({ admin_id, fullName, email, role });

const putInUse = (account) => {
  localStorage.setItem(TOKEN_KEY, account.token);
  localStorage.setItem(DATA_KEY, JSON.stringify(pick(account)));
};

const clearInUse = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(DATA_KEY);
};

/** The admin in use, or null. */
export const currentAdmin = () => {
  const admin = readJson(DATA_KEY, null);
  return localStorage.getItem(TOKEN_KEY) && admin?.admin_id ? admin : null;
};

/** Every admin signed in here, without their tokens. */
export const listAdmins = () => {
  const inUse = currentAdmin()?.admin_id;
  return readList().map((account) => ({
    ...pick(account),
    inUse: account.admin_id === inUse,
    expired: !isTokenUsable(account.token),
  }));
};

const save = (admin, token) => {
  const list = readList();
  const account = { ...pick(admin), token };
  const at = list.findIndex((item) => item.admin_id === admin.admin_id);
  if (at >= 0) {
    list[at] = account;
  } else {
    if (list.length >= MAX_ADMIN_ACCOUNTS) {
      // One that has to sign in again anyway makes room.
      const old = list.findIndex((item) => !isTokenUsable(item.token));
      if (old < 0) return false;
      list.splice(old, 1);
    }
    list.push(account);
  }
  writeList(list);
  return true;
};

/** Adds someone who was signed in before there was a list. */
export const rememberCurrentAdmin = () => {
  const admin = currentAdmin();
  if (admin) save(admin, localStorage.getItem(TOKEN_KEY));
};

/** Adds an admin who just signed in and puts them in use. False: no room. */
export const addAdmin = (admin, token) => {
  if (!save(admin, token)) return false;
  putInUse({ ...admin, token });
  return true;
};

/** Puts another admin in use. False when they have to sign in again. */
export const switchAdmin = (adminId) => {
  const account = readList().find((item) => item.admin_id === adminId);
  if (!account || !isTokenUsable(account.token)) return false;
  putInUse(account);
  return true;
};

/** Signs an admin out of this browser. */
export const removeAdmin = (adminId) => {
  writeList(readList().filter((account) => account.admin_id !== adminId));
  if (readJson(DATA_KEY, null)?.admin_id === adminId) clearInUse();
};

export const removeAllAdmins = () => {
  localStorage.removeItem(LIST_KEY);
  clearInUse();
};

/**
 * The server refused a token. Its admin stays in the list, to sign in again.
 * True when that was the admin in use: an answer to an older token (after a
 * switch in another tab, say) must not sign the next one out.
 */
export const expireAdmin = (token) => {
  writeList(readList().map((account) => (account.token === token ? { ...account, token: '' } : account)));
  if (!token || localStorage.getItem(TOKEN_KEY) !== token) return false;
  clearInUse();
  return true;
};
