const $ = s => document.querySelector(s);
const say = text => { $('#msg').textContent = text; };
function add(parent, tag, text = '', cls = '') {
  const el = Object.assign(document.createElement(tag), { textContent: text, className: cls });
  parent.append(el);
  return el;
}
// Returns data, or shows the error and returns null
async function run(query) {
  const { data, error } = await query;
  if (error) { say(`Something went wrong: ${error.message}`); return null; }
  return data ?? [];
}
async function requireUser() {
  const { data } = await db.auth.getSession();
  if (data.session) return data.session.user;
  location.href = `login.html?next=${location.pathname.split('/').pop()}`;
  return new Promise(() => {});
}
