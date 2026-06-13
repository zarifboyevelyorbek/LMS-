require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { tokenYasash, tekshir, rolTekshir } = require('./auth');
const { initBot, xabarYuborish, otaOnagaXabar, adminHisobot } = require('./bot');

const app = express();
app.use(cors());
app.use(express.json());

initBot(process.env.TELEGRAM_BOT_TOKEN);

// ─── AUTH ─────────────────────────────────────────────────
app.post('/api/login', async (req, res) => {
  try {
    const { login, parol } = req.body;
    if (!login || !parol) return res.status(400).json({ xato: 'Login va parol kerak' });
    const user = await prisma.foydalanuvchi.findUnique({ where: { login } });
    if (!user || !bcrypt.compareSync(parol, user.parol))
      return res.status(401).json({ xato: 'Login yoki parol notogri' });
    res.json({ token: tokenYasash(user), rol: user.rol, ism: user.ism, guruh: user.guruh });
  } catch(e) { console.error(e); res.status(500).json({ xato: e.message }); }
});

app.get('/api/me', tekshir, (req, res) => res.json(req.user));

// ─── FOYDALANUVCHILAR ─────────────────────────────────────
app.get('/api/foydalanuvchilar', tekshir, rolTekshir('admin'), async (req, res) => {
  try {
    const list = await prisma.foydalanuvchi.findMany({
      select: { id: true, ism: true, login: true, rol: true, guruh: true }
    });
    res.json(list);
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.post('/api/foydalanuvchilar', tekshir, rolTekshir('admin'), async (req, res) => {
  try {
    const { ism, login, parol, rol, guruh } = req.body;
    if (!ism || !login || !parol || !rol) return res.status(400).json({ xato: 'Barcha maydonlar kerak' });
    const exists = await prisma.foydalanuvchi.findUnique({ where: { login } });
    if (exists) return res.status(400).json({ xato: 'Bu login band' });
    const user = await prisma.foydalanuvchi.create({
      data: { ism, login, parol: bcrypt.hashSync(parol, 10), rol, guruh: guruh || null }
    });
    res.json({ ok: true, id: user.id });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.delete('/api/foydalanuvchilar/:id', tekshir, rolTekshir('admin'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (id === 1) return res.status(400).json({ xato: 'Adminni ochirish mumkin emas' });
    await prisma.foydalanuvchi.delete({ where: { id } });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

// ─── GURUHLAR ─────────────────────────────────────────────
app.get('/api/guruhlar', tekshir, async (req, res) => {
  try {
    const guruhlar = await prisma.guruh.findMany();
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      return res.json(guruhlar.filter(g => g.id === user.guruh));
    }
    res.json(guruhlar);
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.post('/api/guruhlar', tekshir, rolTekshir('admin'), async (req, res) => {
  try {
    const { id, nomi, fan, oquvchi_id, dars_vaqti, dars_kunlari } = req.body;
    if (!id || !nomi) return res.status(400).json({ xato: 'id va nomi kerak' });
    const exists = await prisma.guruh.findUnique({ where: { id } });
    if (exists) return res.status(400).json({ xato: 'Bu ID band' });
    await prisma.guruh.create({
      data: { id, nomi, fan: fan || '', oquvchi_id: oquvchi_id ? parseInt(oquvchi_id) : null, dars_vaqti: dars_vaqti || null, dars_kunlari: dars_kunlari || null }
    });
    if (oquvchi_id) {
      await prisma.foydalanuvchi.update({ where: { id: parseInt(oquvchi_id) }, data: { guruh: id } });
    }
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.delete('/api/guruhlar/:id', tekshir, rolTekshir('admin'), async (req, res) => {
  try {
    await prisma.guruh.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

// ─── TALABALAR ────────────────────────────────────────────
app.get('/api/talabalar', tekshir, async (req, res) => {
  try {
    const { guruh } = req.query;
    const where = {};
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      where.guruhId = user.guruh;
    } else if (guruh) where.guruhId = guruh;
    const list = await prisma.talaba.findMany({ where });
    res.json(list.map(t => ({ ...t, guruh: t.guruhId, ota_ona_chat_id: t.ota_ona_chat_id ? Number(t.ota_ona_chat_id) : null })));
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.post('/api/talabalar', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  try {
    const { ism, guruh, ota_ona_tel } = req.body;
    if (!ism || !guruh) return res.status(400).json({ xato: 'ism va guruh kerak' });
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      if (guruh !== user.guruh) return res.status(403).json({ xato: 'Faqat oz guruhingizga qoshish mumkin' });
    }
    const t = await prisma.talaba.create({ data: { ism, guruhId: guruh, ota_ona_tel: ota_ona_tel || null } });
    res.json({ ok: true, id: t.id });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.put('/api/talabalar/:id', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const t = await prisma.talaba.findUnique({ where: { id } });
    if (!t) return res.status(404).json({ xato: 'Topilmadi' });
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      if (t.guruhId !== user.guruh) return res.status(403).json({ xato: 'Ruxsat yoq' });
    }
    const { ism, ota_ona_tel, ota_ona_chat_id } = req.body;
    await prisma.talaba.update({
      where: { id },
      data: { ism, ota_ona_tel, ota_ona_chat_id: ota_ona_chat_id ? BigInt(ota_ona_chat_id) : null }
    });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.delete('/api/talabalar/:id', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const t = await prisma.talaba.findUnique({ where: { id } });
    if (!t) return res.status(404).json({ xato: 'Topilmadi' });
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      if (t.guruhId !== user.guruh) return res.status(403).json({ xato: 'Ruxsat yoq' });
    }
    await prisma.talaba.delete({ where: { id } });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

// ─── YOQLAMA ──────────────────────────────────────────────
app.get('/api/yoqlama', tekshir, async (req, res) => {
  try {
    const { sana, guruh } = req.query;
    const where = {};
    if (sana) where.sana = sana;
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      const talabalar = await prisma.talaba.findMany({ where: { guruhId: user.guruh }, select: { id: true } });
      where.talaba_id = { in: talabalar.map(t => t.id) };
    } else if (guruh) {
      const talabalar = await prisma.talaba.findMany({ where: { guruhId: guruh }, select: { id: true } });
      where.talaba_id = { in: talabalar.map(t => t.id) };
    }
    const list = await prisma.yoqlama.findMany({ where });
    res.json(list);
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.post('/api/yoqlama', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  try {
    const { sana, guruh, yoqlamalar } = req.body;
    if (!sana || !yoqlamalar) return res.status(400).json({ xato: 'sana va yoqlamalar kerak' });
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      if (guruh !== user.guruh) return res.status(403).json({ xato: 'Faqat oz guruhingiz uchun' });
    }
    const guruhMa = await prisma.guruh.findUnique({ where: { id: guruh } });
    const guruhNomi = guruhMa ? `${guruhMa.nomi} (${guruhMa.fan})` : guruh;
    for (const { talaba_id, holat } of yoqlamalar) {
      await prisma.yoqlama.upsert({
        where: { sana_talaba_id: { sana, talaba_id } },
        update: { holat },
        create: { sana, talaba_id, holat }
      });
      const talaba = await prisma.talaba.findUnique({ where: { id: talaba_id } });
      if (talaba) {
        const t = { ...talaba, ota_ona_chat_id: talaba.ota_ona_chat_id ? Number(talaba.ota_ona_chat_id) : null };
        otaOnagaXabar(t, holat, sana, guruhNomi).catch(console.error);
      }
    }
    adminHisobot(sana, guruh).catch(console.error);
    res.json({ ok: true, saqlandi: yoqlamalar.length });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

// ─── HISOBOT ──────────────────────────────────────────────
app.get('/api/hisobot', tekshir, async (req, res) => {
  try {
    const { oydan, oygacha } = req.query;
    let { guruh } = req.query;
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      guruh = user.guruh;
    }
    const where = {};
    if (guruh) where.guruhId = guruh;
    const talabalar = await prisma.talaba.findMany({ where });
    const hisobot = await Promise.all(talabalar.map(async t => {
      const yoqWhere = { talaba_id: t.id };
      if (oydan) yoqWhere.sana = { gte: oydan };
      if (oygacha) yoqWhere.sana = { ...yoqWhere.sana, lte: oygacha };
      const yoqlamalar = await prisma.yoqlama.findMany({ where: yoqWhere });
      const keldi = yoqlamalar.filter(y => y.holat === 'keldi').length;
      const kech = yoqlamalar.filter(y => y.holat === 'kech').length;
      const kelmadi = yoqlamalar.filter(y => y.holat === 'kelmadi').length;
      const jami = yoqlamalar.length;
      return { ...t, guruh: t.guruhId, keldi, kech, kelmadi, jami, davomat_pct: jami > 0 ? Math.round((keldi + kech) / jami * 100) : 0 };
    }));
    res.json(hisobot);
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

// ─── TELEGRAM ─────────────────────────────────────────────
app.get('/api/telegram/chats', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  try {
    const chats = await prisma.telegramChat.findMany();
    const talabalar = await prisma.talaba.findMany();
    let filteredChats = chats;
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      const guruhChatIds = talabalar.filter(t => t.guruhId === user.guruh && t.ota_ona_chat_id).map(t => t.ota_ona_chat_id);
      filteredChats = chats.filter(c => guruhChatIds.some(id => id == c.chat_id));
    }
    res.json(filteredChats.map(c => {
      const talaba = talabalar.find(t => t.ota_ona_chat_id && t.ota_ona_chat_id == c.chat_id);
      return { ...c, chat_id: Number(c.chat_id), talaba_ism: talaba?.ism || null, talaba_guruh: talaba?.guruhId || null };
    }));
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

app.post('/api/telegram/xabar', tekshir, rolTekshir('admin', 'oquvchi'), async (req, res) => {
  try {
    const { matn, chat_id } = req.body;
    if (!matn) return res.status(400).json({ xato: 'Matn kerak' });
    let chats = await prisma.telegramChat.findMany({ where: { faol: true } });
    if (req.user.rol === 'oquvchi') {
      const user = await prisma.foydalanuvchi.findUnique({ where: { id: req.user.id } });
      const talabalar = await prisma.talaba.findMany({ where: { guruhId: user.guruh } });
      const ruxsatliIds = talabalar.filter(t => t.ota_ona_chat_id).map(t => Number(t.ota_ona_chat_id));
      chats = chats.filter(c => ruxsatliIds.includes(Number(c.chat_id)));
    }
    if (chat_id) {
      const target = chats.find(c => Number(c.chat_id) === Number(chat_id));
      if (!target) return res.status(403).json({ xato: 'Ruxsat yoq' });
      const natija = await xabarYuborish([Number(chat_id)], matn);
      return res.json({ ok: true, ...natija });
    }
    if (chats.length === 0) return res.json({ ok: false, xabar: 'Hech kim botga ulanmagan' });
    const natija = await xabarYuborish(chats.map(c => Number(c.chat_id)), matn);
    res.json({ ok: true, ...natija });
  } catch(e) { res.status(500).json({ xato: e.message }); }
});

// ─── SERVER ───────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server ishga tushdi: http://localhost:${PORT}`);
  console.log(`Default loginlar:`);
  console.log(`  Admin      → login: admin   | parol: admin123`);
  console.log(`  Oquvchi    → login: sardor  | parol: sardor123`);
});