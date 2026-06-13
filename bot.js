const TelegramBot = require('node-telegram-bot-api');
let prisma;
try { prisma = require('./db'); } catch(e) {}

let bot = null;

function telNormalize(tel) {
  if (!tel) return '';
  return tel.replace(/\D/g, '');
}

function initBot(token) {
  if (!token || token === 'your_bot_token_here') {
    console.log('Telegram bot token topilmadi.');
    return null;
  }
  bot = new TelegramBot(token, { polling: true });

  bot.onText(/\/start(.*)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const param = match[1].trim();

    if (param.startsWith('TALABA_')) {
      const talabId = parseInt(param.replace('TALABA_', ''));
      try {
        const talaba = await prisma.talaba.findUnique({ where: { id: talabId } });
        if (talaba) {
          await prisma.talaba.update({ where: { id: talabId }, data: { ota_ona_chat_id: BigInt(chatId) } });
          await prisma.telegramChat.upsert({
            where: { chat_id: BigInt(chatId) },
            update: { first_name: msg.from.first_name || '', username: msg.from.username || '', faol: true },
            create: { chat_id: BigInt(chatId), first_name: msg.from.first_name || '', username: msg.from.username || '', faol: true, rol: 'ota_ona', talaba_id: talabId }
          });
          bot.sendMessage(chatId, `${talaba.ism} ning ota-onasi sifatida royxatdan otdingiz! Endi davomati haqida xabar olasiz.`, { parse_mode: 'Markdown' });
          return;
        }
      } catch(e) { console.error(e); }
    }

    try {
      await prisma.telegramChat.upsert({
        where: { chat_id: BigInt(chatId) },
        update: { first_name: msg.from.first_name || '', faol: true },
        create: { chat_id: BigInt(chatId), first_name: msg.from.first_name || '', username: msg.from.username || '', faol: true, rol: 'ota_ona', talaba_id: null }
      });
    } catch(e) {}

    bot.sendMessage(chatId,
      `Salom *${msg.from.first_name}*!\n\nNobel Oquv Markaz yoqlama tizimiga xush kelibsiz!\n\nTelefon raqamingizni yuboring:`,
      { parse_mode: 'Markdown', reply_markup: { keyboard: [[{ text: 'Telefon raqamimni yuborish', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true } }
    );
  });

  bot.on('contact', async (msg) => {
    const chatId = msg.chat.id;
    const tel = telNormalize(msg.contact.phone_number);

    try {
      const talabalar = await prisma.talaba.findMany({ where: { ota_ona_tel: { not: null } } });
      const talaba = talabalar.find(t => {
        const tTel = telNormalize(t.ota_ona_tel || '');
        return tTel === tel || tTel === tel.replace(/^998/, '') || ('998' + tTel) === tel;
      });

      if (!talaba) {
        bot.sendMessage(chatId, 'Bu telefon raqam tizimda topilmadi. Markaz xodimlariga murojaat qiling.', { reply_markup: { remove_keyboard: true } });
        return;
      }

      const guruh = await prisma.guruh.findUnique({ where: { id: talaba.guruhId } });
      await prisma.talaba.update({ where: { id: talaba.id }, data: { ota_ona_chat_id: BigInt(chatId) } });
      await prisma.telegramChat.upsert({
        where: { chat_id: BigInt(chatId) },
        update: { first_name: msg.from.first_name || '', faol: true, talaba_id: talaba.id },
        create: { chat_id: BigInt(chatId), first_name: msg.from.first_name || '', username: msg.from.username || '', faol: true, rol: 'ota_ona', talaba_id: talaba.id }
      });

      bot.sendMessage(chatId,
        `Muvaffaqiyatli ulandi!\n\nFarzandingiz: *${talaba.ism}*\nGuruh: *${guruh?.nomi || talaba.guruhId}*\n\nEndi har kuni yoqlama olinganda xabar keladi.`,
        { parse_mode: 'Markdown', reply_markup: { remove_keyboard: true } }
      );
    } catch(e) {
      console.error('Contact xatosi:', e);
      bot.sendMessage(chatId, 'Xato yuz berdi. Qaytadan urining.');
    }
  });

  bot.onText(/\/hisobot/, async (msg) => {
    const chatId = msg.chat.id;
    try {
      const bugun = new Date().toISOString().split('T')[0];
      const yoqlamalar = await prisma.yoqlama.findMany({ where: { sana: bugun }, include: { talaba: { include: { guruh: true } } } });
      if (yoqlamalar.length === 0) { bot.sendMessage(chatId, `Bugun (${bugun}) hali yoqlama olinmagan.`); return; }
      const guruhlar = await prisma.guruh.findMany();
      let xabar = `Bugungi yoqlama - ${bugun}\n\n`;
      guruhlar.forEach(g => {
        const gYoq = yoqlamalar.filter(y => y.talaba.guruhId === g.id);
        if (gYoq.length > 0) {
          xabar += `*${g.nomi}:* keldi:${gYoq.filter(y=>y.holat==='keldi').length} kech:${gYoq.filter(y=>y.holat==='kech').length} kelmadi:${gYoq.filter(y=>y.holat==='kelmadi').length}\n`;
        }
      });
      bot.sendMessage(chatId, xabar, { parse_mode: 'Markdown' });
    } catch(e) { bot.sendMessage(chatId, 'Xato yuz berdi.'); }
  });

  bot.onText(/\/statistika/, async (msg) => {
    const chatId = msg.chat.id;
    try {
      const jami = await prisma.talaba.count();
      const total = await prisma.yoqlama.count();
      const keldi = await prisma.yoqlama.count({ where: { holat: 'keldi' } });
      const pct = total > 0 ? Math.round(keldi / total * 100) : 0;
      bot.sendMessage(chatId, `Statistika\n\nTalabalar: *${jami}*\nDavomat: *${pct}%*\nJami yozuv: *${total}*`, { parse_mode: 'Markdown' });
    } catch(e) { bot.sendMessage(chatId, 'Xato yuz berdi.'); }
  });

  console.log('Telegram bot ishga tushdi');
  return bot;
}

async function otaOnagaXabar(talaba, holat, sana, guruhNomi) {
  if (!bot || !talaba.ota_ona_chat_id) return;
  const icon = holat === 'keldi' ? '' : holat === 'kech' ? '' : '';
  const holatMatn = holat === 'keldi' ? 'darsga *keldi*' : holat === 'kech' ? 'darsga *kech keldi*' : 'darsga *kelmadi*';
  try {
    await bot.sendMessage(Number(talaba.ota_ona_chat_id),
      `${icon} Farzandingiz *${talaba.ism}*\n${sana} kuni ${holatMatn}\n${guruhNomi}`,
      { parse_mode: 'Markdown' }
    );
  } catch(e) { console.error('Xabar xatosi:', e.message); }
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

async function adminHisobot(sana, guruhId) {
  if (!bot || !prisma) return;
  try {
    const adminChats = await prisma.telegramChat.findMany({ where: { faol: true, rol: 'xodim' } });
    if (adminChats.length === 0) return;
    const guruh = await prisma.guruh.findUnique({ where: { id: guruhId } });
    const talabalar = await prisma.talaba.findMany({ where: { guruhId } });
    const yoqlamalar = await prisma.yoqlama.findMany({ where: { sana, talaba_id: { in: talabalar.map(t => t.id) } } });
    const keldi = yoqlamalar.filter(y => y.holat === 'keldi').length;
    const kech = yoqlamalar.filter(y => y.holat === 'kech').length;
    const kelmadi = yoqlamalar.filter(y => y.holat === 'kelmadi').length;
    const kelmadilar = yoqlamalar.filter(y => y.holat === 'kelmadi').map(y => talabalar.find(t => t.id === y.talaba_id)?.ism).filter(Boolean);
    let xabar = `${guruh?.nomi} - Yoqlama natijasi\n${sana}\n\nkeldi:${keldi} kech:${kech} kelmadi:${kelmadi}`;
    if (kelmadilar.length > 0) xabar += `\n\nKelmaganlar:\n${kelmadilar.map(i => `- ${i}`).join('\n')}`;
    await xabarYuborish(adminChats.map(c => Number(c.chat_id)), xabar);
  } catch(e) { console.error('Admin hisobot xatosi:', e); }
}

module.exports = { initBot, xabarYuborish, otaOnagaXabar, adminHisobot };
