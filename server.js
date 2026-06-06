require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { read, write } = require('./db');
const { tokenYasash, tekshir, rolTekshir } = require('./auth');
const { initBot, xabarYuborish, otaOnagaXabar, adminHisobot } = require('./bot');

const app = express();
app.use(cors());
app.use(express.json());

initBot(process.env.TELEGRAM_BOT_TOKEN);

// ─── AUTH ─────────────────────────────────────────────────
app.post('/api/login', (req, res) => {
  const { login, parol } = req.body;
  if (!login || !parol) return res.status(400).json({ xato: 'Login va parol kerak' });
  const db = read();
  const user = db.foydalanuvchilar.find(u => u.login === login);
  if (!user) return res.status(401).json({ xato: "Login yoki parol noto'g'ri" });
  if (!bcrypt.compareSync(parol, user.parol)) return res.status(401).json({ xato: "Login yoki parol noto'g'ri" });
  const token = tokenYasash(user);
  res.json({ token, rol: user.rol, ism: user.ism, guruh: user.guruh });
});

app.get('/api/me', tekshir, (req, res) => res.json(req.user));

// ─── FOYDALANUVCHILAR ─────────────────────────────────────
app.get('/api/foydalanuvchilar', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  res.json(db.foydalanuvchilar.map(({ parol, ...u }) => u));
});

app.post('/api/foydalanuvchilar', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  const { ism, login, parol, rol, guruh } = req.body;
  if (!ism || !login || !parol || !rol) return res.status(400).json({ xato: 'Barcha maydonlar kerak' });
  if (db.foydalanuvchilar.find(u => u.login === login)) return res.status(400).json({ xato: 'Bu login band' });
  const newId = Math.max(0, ...db.foydalanuvchilar.map(u => u.id)) + 1;
  db.foydalanuvchilar.push({ id: newId, ism, login, parol: bcrypt.hashSync(parol, 10), rol, guruh: guruh || null });
  write(db);
  res.json({ ok: true, id: newId });
});

app.put('/api/foydalanuvchilar/:id', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  const id = parseInt(req.params.id);
  const idx = db.foydalanuvchilar.findIndex(u => u.id === id);
  if (idx === -1) return res.status(404).json({ xato: 'Topilmadi' });
  const { parol, ...rest } = req.body;
  db.foydalanuvchilar[idx] = { ...db.foydalanuvchilar[idx], ...rest };
  if (parol) db.foydalanuvchilar[idx].parol = bcrypt.hashSync(parol, 10);
  write(db);
  res.json({ ok: true });
});

app.delete('/api/foydalanuvchilar/:id', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  const id = parseInt(req.params.id);
  if (id === 1) return res.status(400).json({ xato: "Adminni o'chirish mumkin emas" });
  db.foydalanuvchilar = db.foydalanuvchilar.filter(u => u.id !== id);
  write(db);
  res.json({ ok: true });
});

// ─── GURUHLAR ─────────────────────────────────────────────
app.get('/api/guruhlar', tekshir, (req, res) => {
  const db = read();
  if (req.user.rol === 'oquvchi') return res.json(db.guruhlar.filter(g => g.id === req.user.guruh));
  res.json(db.guruhlar);
});

app.post('/api/guruhlar', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  const { id, nomi, fan, oquvchi_id } = req.body;
  if (!id || !nomi) return res.status(400).json({ xato: 'id va nomi kerak' });
  if (db.guruhlar.find(g => g.id === id)) return res.status(400).json({ xato: 'Bu ID band' });
  db.guruhlar.push({ id, nomi, fan: fan || '', oquvchi_id: oquvchi_id || null });
  write(db);
  res.json({ ok: true });
});

app.delete('/api/guruhlar/:id', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  db.guruhlar = db.guruhlar.filter(g => g.id !== req.params.id);
  write(db);
  res.json({ ok: true });
});

// ─── TALABALAR ────────────────────────────────────────────
app.get('/api/talabalar', tekshir, (req, res) => {
  const db = read();
  let list = db.talabalar;
  if (req.user.rol === 'oquvchi') list = list.filter(t => t.guruh === req.user.guruh);
  const { guruh } = req.query;
  if (guruh) list = list.filter(t => t.guruh === guruh);
  res.json(list);
});

app.post('/api/talabalar', tekshir, rolTekshir('admin', 'oquvchi'), (req, res) => {
  const db = read();
  const { ism, guruh, ota_ona_chat_id } = req.body;
  if (!ism || !guruh) return res.status(400).json({ xato: 'ism va guruh kerak' });
  if (req.user.rol === 'oquvchi' && guruh !== req.user.guruh)
    return res.status(403).json({ xato: "Faqat o'z guruhingizga qo'sha olasiz" });
  const newId = Math.max(0, ...db.talabalar.map(t => t.id)) + 1;
  db.talabalar.push({ id: newId, ism, guruh, ota_ona_chat_id: ota_ona_chat_id || null });
  write(db);
  res.json({ ok: true, id: newId });
});

app.put('/api/talabalar/:id', tekshir, rolTekshir('admin', 'oquvchi'), (req, res) => {
  const db = read();
  const id = parseInt(req.params.id);
  const idx = db.talabalar.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ xato: 'Topilmadi' });
  if (req.user.rol === 'oquvchi' && db.talabalar[idx].guruh !== req.user.guruh)
    return res.status(403).json({ xato: "Ruxsat yo'q" });
  db.talabalar[idx] = { ...db.talabalar[idx], ...req.body, id };
  write(db);
  res.json({ ok: true });
});

app.delete('/api/talabalar/:id', tekshir, rolTekshir('admin', 'oquvchi'), (req, res) => {
  const db = read();
  const id = parseInt(req.params.id);
  const talaba = db.talabalar.find(t => t.id === id);
  if (!talaba) return res.status(404).json({ xato: 'Topilmadi' });
  if (req.user.rol === 'oquvchi' && talaba.guruh !== req.user.guruh)
    return res.status(403).json({ xato: "Ruxsat yo'q" });
  db.talabalar = db.talabalar.filter(t => t.id !== id);
  db.yoqlamalar = db.yoqlamalar.filter(y => y.talaba_id !== id);
  write(db);
  res.json({ ok: true });
});

// ─── YOQLAMA ──────────────────────────────────────────────
app.get('/api/yoqlama', tekshir, (req, res) => {
  const db = read();
  const { sana, guruh } = req.query;
  let list = db.yoqlamalar;
  if (sana) list = list.filter(y => y.sana === sana);
  if (guruh) {
    const ids = db.talabalar.filter(t => t.guruh === guruh).map(t => t.id);
    list = list.filter(y => ids.includes(y.talaba_id));
  }
  if (req.user.rol === 'oquvchi') {
    const ids = db.talabalar.filter(t => t.guruh === req.user.guruh).map(t => t.id);
    list = list.filter(y => ids.includes(y.talaba_id));
  }
  res.json(list);
});

app.post('/api/yoqlama', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  const db = read();
  const { sana, guruh, yoqlamalar } = req.body;
  if (!sana || !yoqlamalar) return res.status(400).json({ xato: 'sana va yoqlamalar kerak' });
  if (req.user.rol === 'oquvchi' && guruh !== req.user.guruh)
    return res.status(403).json({ xato: "Faqat o'z guruhingiz uchun yoqlama ola olasiz" });

  const guruhMa = db.guruhlar.find(g => g.id === guruh);
  const guruhNomi = guruhMa ? `${guruhMa.nomi} (${guruhMa.fan})` : guruh;

  // Saqlash va har bir talabaga xabar yuborish
  for (const { talaba_id, holat } of yoqlamalar) {
    const idx = db.yoqlamalar.findIndex(y => y.sana === sana && y.talaba_id === talaba_id);
    if (idx >= 0) {
      db.yoqlamalar[idx].holat = holat;
    } else {
      db.yoqlamalar.push({ sana, talaba_id, holat, vaqt: new Date().toISOString() });
    }

    // Ota-onaga darhol xabar
    const talaba = db.talabalar.find(t => t.id === talaba_id);
    if (talaba) {
      otaOnagaXabar(talaba, holat, sana, guruhNomi).catch(console.error);
    }
  }

  write(db);

  // Adminlarga umumiy hisobot
  adminHisobot(sana, guruh, db).catch(console.error);

  res.json({ ok: true, saqlandi: yoqlamalar.length });
});

// ─── HISOBOT ──────────────────────────────────────────────
app.get('/api/hisobot', tekshir, (req, res) => {
  const db = read();
  const { oydan, oygacha } = req.query;
  let { guruh } = req.query;
  if (req.user.rol === 'oquvchi') guruh = req.user.guruh;
  let talabalar = guruh ? db.talabalar.filter(t => t.guruh === guruh) : db.talabalar;
  const hisobot = talabalar.map(t => {
    let yoq = db.yoqlamalar.filter(y => y.talaba_id === t.id);
    if (oydan) yoq = yoq.filter(y => y.sana >= oydan);
    if (oygacha) yoq = yoq.filter(y => y.sana <= oygacha);
    const keldi = yoq.filter(y => y.holat === 'keldi').length;
    const kech = yoq.filter(y => y.holat === 'kech').length;
    const kelmadi = yoq.filter(y => y.holat === 'kelmadi').length;
    const jami = yoq.length;
    return { ...t, keldi, kech, kelmadi, jami, davomat_pct: jami > 0 ? Math.round((keldi + kech) / jami * 100) : 0 };
  });
  res.json(hisobot);
});

// ─── TELEGRAM ─────────────────────────────────────────────
app.get('/api/telegram/chats', tekshir, rolTekshir('admin'), (req, res) => {
  const db = read();
  res.json(db.telegram_chats || []);
});

app.post('/api/telegram/xabar', tekshir, rolTekshir('admin'), async (req, res) => {
  const db = read();
  const { matn } = req.body;
  const chats = (db.telegram_chats || []).filter(c => c.faol);
  if (chats.length === 0) return res.json({ ok: false, xabar: 'Hech kim botga ulanmagan' });
  const natija = await xabarYuborish(chats.map(c => c.chat_id), matn || 'Salom!');
  res.json({ ok: true, ...natija });
});

// ─── SERVER ───────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Server ishga tushdi: http://localhost:${PORT}`);
  console.log(`\n👤 Default loginlar:`);
  console.log(`   Admin      → login: admin   | parol: admin123`);
  console.log(`   O'qituvchi → login: sardor  | parol: sardor123`);
  console.log(`   O'qituvchi → login: nilufar | parol: nilufar123`);
});