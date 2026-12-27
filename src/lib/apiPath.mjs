// Ids in page addresses and in answers of the server are not always ours: a
// crafted link such as ?id=../profile/<id> would turn "delete this post" into
// "delete this account". Ids are plain letters, digits, - and _.
const ID = /^[\w-]{1,128}$/;
const CLIMBS = /(?:^|[/\\]|%2f|%5c)(?:\.|%2e){2}(?:$|[/\\]|%2f|%5c)/i;

/** The id, or one that no row has, so that the page says "not found". */
export const safeId = (value) => (ID.test(value || '') ? value : value ? 'not-found' : '');

/** Does this request path leave the place it was written for? */
export const leavesItsPath = (url) => CLIMBS.test(String(url || '').split(/[?#]/)[0]);
