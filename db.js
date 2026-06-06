const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_FILE = path.join(__dirname, 'data.json');

const DEFAULT_DATA = {
  foydalanuvchilar: [
    { id: 1, ism: 'Administrator', login: 'admin', parol: bcrypt.hashSync('admin123', 10), rol: 'admin', guruh: null },
    { id: 2, ism: 'Abdullayev Sardor', login: 'sardor', parol: bcrypt.hashSync('sardor123', 10), rol: 'oquvchi', guruh: 'A' },
    { id: 3, ism: 'Hasanova Nilufar', login: 'nilufar', parol: bcrypt.hashSync('nilufar123', 10), rol: 'oquvchi', guruh: 'B' }
  ],
  guruhlar: [
    { id: 'A', nomi: 'Guruh A', fan: 'Python', oquvchi_id: 2 },
    { id: 'B', nomi: 'Guruh B', fan: 'Web', oquvchi_id: 3 },
    { id: 'C', nomi: 'Guruh C', fan: 'Design', oquvchi_id: null }
  ],
  talabalar: [
    { id: 1, ism: 'Aziz Karimov',     guruh: 'A', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 2, ism: 'Barno Yusupova',   guruh: 'A', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 3, ism: 'Davron Toshmatov', guruh: 'A', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 4, ism: 'Gulnora Rashidova',guruh: 'A', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 5, ism: 'Hamid Normatov',   guruh: 'A', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 6, ism: 'Laziz Abdullayev', guruh: 'B', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 7, ism: 'Malika Hasanova',  guruh: 'B', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 8, ism: 'Nodira Ergasheva', guruh: 'B', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 9, ism: 'Otabek Qodirov',   guruh: 'B', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 10, ism: 'Umida Nazarova',  guruh: 'C', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 11, ism: 'Vohid Rustamov',  guruh: 'C', ota_ona_tel: '', ota_ona_chat_id: null },
    { id: 12, ism: 'Zafar Bobojonov', guruh: 'C', ota_ona_tel: '', ota_ona_chat_id: null }
  ],
  yoqlamalar: [],
  telegram_chats: []
};

function read() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DATA, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function write(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

module.exports = { read, write };