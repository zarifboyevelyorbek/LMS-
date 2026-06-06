const TelegramBot = require('node-telegram-bot-api');
const { read, write } = require('./db');

let bot = null;

function telNormalize(tel) {
  if (!tel) return '';
  return tel.replace(/\D/g, '');
}

function initBot(token) {
  if (!token || token === 'your_bot_token_here') {
    console.log('⚠️  Telegram bot token topilmadi.');
    return null;
  }
  bot = new TelegramBot(token, { polling: true });

  // /start - oddiy yoki TALABA_ parametri bilan
  bot.onText(/\/start(.*)/, (msg, match) => {
    const chatId = msg.chat.id;
    const db = read();
    const param = match[1].trim();

    if (param.startsWith('TALABA_')) {
      const talabId = parseInt(param.replace('TALABA_', ''));
      const talaba = db.talabalar.find(t => t.id === talabId);
      if (talaba) {
        const idx = db.talabalar.findIndex(t => t.id === talabId);
        db.talabalar[idx].ota_ona_chat_id = chatId;
        _chatQosh(db, chatId, msg.from, 'ota_ona', talabId);
        write(db);
        bot.sendMessage(chatId,
          `✅ *${talaba.ism}* ning ota-onasi sifatida ro'yxatdan o'tdingiz!\n\n` +
          `Endi farzandingizning har kunlik davomati haqida avtomatik xabar olasiz. 📲`,
          { parse_mode: 'Markdown' }
        );
        return;
      }
    }

    // Telefon raqam orqali ulanish uchun tugma ko'rsat
    _chatQosh(db, chatId, msg.from, 'ota_ona', null);
    write(db);

    bot.sendMessage(chatId,
      `👋 Salom *${msg.from.first_name}*!\n\n` +
      `📚 *Nobel O'quv Markaz* yoqlama tizimiga xush kelibsiz!\n\n` +
      `Farzandingiz davomatidan xabar olish uchun telefon raqamingizni yuboring:`,
      {
        parse_mode: 'Markdown',
        reply_markup: {
          keyboard: [[{ text: '📱 Telefon raqamimni yuborish', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      }
    );
  });

  // Kontakt (telefon raqam) qabul qilish
  bot.on('contact', (msg) => {
    const chatId = msg.chat.id;
    const tel = telNormalize(msg.contact.phone_number);
    const db = read();

    // Telefon raqam bo'yicha talaba topish
    const talaba = db.talabalar.find(t => telNormalize(t.ota_ona_tel) === tel || telNormalize(t.ota_ona_tel) === tel.replace(/^998/, ''));

    if (!talaba) {
      bot.sendMessage(chatId,
        `❌ Bu telefon raqam tizimda topilmadi.\n\n` +
        `Iltimos, o'quv markaz xodimlariga murojaat qiling.`,
        { reply_markup: { remove_keyboard: true } }
      );
      return;
    }

    const idx = db.talabalar.findIndex(t => t.id === talaba.id);
    db.talabalar[idx].ota_ona_chat_id = chatId;
    _chatQosh(db, chatId, msg.from, 'ota_ona', talaba.id);
    write(db);

    bot.sendMessage(chatId,
      `✅ Muvaffaqiyatli ulandi!\n\n` +
      `👦 Farzandingiz: *${talaba.ism}*\n` +
      `🏫 Guruh: *${talaba.guruh}*\n\n` +
      `Endi har kuni yoqlama olinganda sizga xabar keladi.`,
      { parse_mode: 'Markdown', reply_markup: { remove_keyboard: true } }
    );
  });

  bot.onText(/\/hisobot/, (msg) => {
    const chatId = msg.chat.id;
    const db = read();
    const bugun = new Date().toISOString().split('T')[0];
    const bugunYoq = db.yoqlamalar.filter(y => y.sana === bugun);
    if (bugunYoq.length === 0) {
      bot.sendMessage(chatId, `📅 Bugun (${bugun}) hali yoqlama olinmagan.`); return;
    }
    let xabar = `📊 *Bugungi yoqlama — ${bugun}*\n\n`;
    db.guruhlar.forEach(g => {
      const ids = db.talabalar.filter(t => t.guruh === g.id).map(t => t.id);
      const gYoq = bugunYoq.filter(y => ids.includes(y.talaba_id));
      if (gYoq.length > 0) {
        xabar += `*${g.nomi}:* ✅${gYoq.filter(y => y.holat === 'keldi').length} ⏰${gYoq.filter(y => y.holat === 'kech').length} ❌${gYoq.filter(y => y.holat === 'kelmadi').length}\n`;
      }
    });
    bot.sendMessage(chatId, xabar, { parse_mode: 'Markdown' });
  });

  bot.onText(/\/guruhlar/, (msg) => {
    const chatId = msg.chat.id;
    const db = read();
    let xabar = `👥 *Guruhlar*\n\n`;
    db.guruhlar.forEach(g => {
      xabar += `📌 *${g.nomi}* — ${g.fan} (${db.talabalar.filter(t => t.guruh === g.id).length} ta)\n`;
    });
    bot.sendMessage(chatId, xabar, { parse_mode: 'Markdown' });
  });

  bot.onText(/\/statistika/, (msg) => {
    const chatId = msg.chat.id;
    const db = read();
    const keldi = db.yoqlamalar.filter(y => y.holat === 'keldi').length;
    const total = db.yoqlamalar.length;
    const pct = total > 0 ? Math.round(keldi / total * 100) : 0;
    bot.sendMessage(chatId,
      `📈 *Statistika*\n\n👥 Talabalar: *${db.talabalar.length}*\n✅ Davomat: *${pct}%*\n📝 Jami yozuv: *${total}*`,
      { parse_mode: 'Markdown' }
    );
  });

  console.log('✅ Telegram bot ishga tushdi');
  return bot;
}

function _chatQosh(db, chatId, from, rol, talabId) {
  if (!db.telegram_chats) db.telegram_chats = [];
  const idx = db.telegram_chats.findIndex(c => c.chat_id === chatId);
  const entry = { chat_id: chatId, first_name: from.first_name || '', username: from.username || '', faol: true, rol, talaba_id: talabId };
  if (idx >= 0) db.telegram_chats[idx] = entry;
  else db.telegram_chats.push(entry);
}

// Ota-onaga alohida xabar
async function otaOnagaXabar(talaba, holat, sana, guruhNomi) {
  if (!bot || !talaba.ota_ona_chat_id) return;
  const icon = holat === 'keldi' ? '✅' : holat === 'kech' ? '⏰' : '❌';
  const holatMatn = holat === 'keldi' ? 'darsga *keldi*' : holat === 'kech' ? 'darsga *kech keldi*' : 'darsga *kelmadi*';
  const xabar =
    `${icon} Farzandingiz *${talaba.ism}*\n` +
    `📅 ${sana} kuni ${holatMatn}\n` +
    `🏫 ${guruhNomi}`;
  try {
    await bot.sendMessage(talaba.ota_ona_chat_id, xabar, { parse_mode: 'Markdown' });
  } catch (e) {
    console.error(`Xabar xatosi (${talaba.ism}):`, e.message);
  }
}

async function xabarYuborish(chatIds, matn) {
  if (!bot) return { muvaffaqiyat: 0, xato: chatIds.length };
  let muvaffaqiyat = 0, xato = 0;
  for (const chatId of chatIds) {
    try { await bot.sendMessage(chatId, matn, { parse_mode: 'Markdown' }); muvaffaqiyat++; }
    catch { xato++; }
  }
  return { muvaffaqiyat, xato };
}

async function adminHisobot(sana, guruhId, db) {
  if (!bot || !db) return;
  const adminChats = (db.telegram_chats || []).filter(c => c.faol && c.rol === 'xodim');
  if (adminChats.length === 0) return;
  const guruh = db.guruhlar.find(g => g.id === guruhId);
  const talabalar = db.talabalar.filter(t => t.guruh === guruhId);
  const yoqlamalar = db.yoqlamalar.filter(y => y.sana === sana && talabalar.find(t => t.id === y.talaba_id));
  const keldi = yoqlamalar.filter(y => y.holat === 'keldi').length;
  const kech = yoqlamalar.filter(y => y.holat === 'kech').length;
  const kelmadi = yoqlamalar.filter(y => y.holat === 'kelmadi').length;
  const kelmadilar = yoqlamalar.filter(y => y.holat === 'kelmadi').map(y => talabalar.find(t => t.id === y.talaba_id)?.ism).filter(Boolean);
  let xabar = `📋 *${guruh?.nomi} — Yoqlama natijasi*\n📅 ${sana}\n\n✅ ${keldi} | ⏰ ${kech} | ❌ ${kelmadi}`;
  if (kelmadilar.length > 0) xabar += `\n\n⚠️ *Kelmaganlar:*\n${kelmadilar.map(i => `• ${i}`).join('\n')}`;
  await xabarYuborish(adminChats.map(c => c.chat_id), xabar);
}

module.exports = { initBot, xabarYuborish, otaOnagaXabar, adminHisobot };