const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'users.json');

function load() {
  if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, JSON.stringify({}));
  return JSON.parse(fs.readFileSync(FILE));
}
function save(data) { fs.writeFileSync(FILE, JSON.stringify(data, null, 2)); }

module.exports = {
  getUser(uid) {
    const data = load();
    return data[uid] || null;
  },
  createUser(uid, email) {
    const data = load();
    if (!data[uid]) {
      data[uid] = { uid, email, credits: 2, plan: 'free', createdAt: new Date().toISOString() };
      save(data);
    }
    return data[uid];
  },
  consumeCredit(uid) {
    const data = load();
    if (!data[uid]) return false;
    if ((data[uid].credits || 0) > 0) {
      data[uid].credits -= 1;
      save(data);
      return true;
    }
    return false;
  },
  addCredits(uid, n) {
    const data = load();
    if (!data[uid]) return false;
    data[uid].credits = (data[uid].credits || 0) + n;
    save(data);
    return true;
  }
};