const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  console.log('Seed boshlandi...');

  // Guruhlar
  await prisma.guruh.upsert({ where: { id: 'A' }, update: {}, create: { id: 'A', nomi: 'Guruh A', fan: 'Python' } });
  await prisma.guruh.upsert({ where: { id: 'B' }, update: {}, create: { id: 'B', nomi: 'Guruh B', fan: 'Web' } });
  await prisma.guruh.upsert({ where: { id: 'C' }, update: {}, create: { id: 'C', nomi: 'Guruh C', fan: 'Design' } });

  // Foydalanuvchilar
  await prisma.foydalanuvchi.upsert({
    where: { login: 'admin' }, update: {},
    create: { ism: 'Administrator', login: 'admin', parol: bcrypt.hashSync('admin123', 10), rol: 'admin' }
  });
  await prisma.foydalanuvchi.upsert({
    where: { login: 'sardor' }, update: {},
    create: { ism: 'Abdullayev Sardor', login: 'sardor', parol: bcrypt.hashSync('sardor123', 10), rol: 'oquvchi', guruh: 'A' }
  });
  await prisma.foydalanuvchi.upsert({
    where: { login: 'nilufar' }, update: {},
    create: { ism: 'Hasanova Nilufar', login: 'nilufar', parol: bcrypt.hashSync('nilufar123', 10), rol: 'oquvchi', guruh: 'B' }
  });

  // Talabalar
  const talabalar = [
    { ism: 'Aziz Karimov', guruhId: 'A' },
    { ism: 'Barno Yusupova', guruhId: 'A' },
    { ism: 'Davron Toshmatov', guruhId: 'A' },
    { ism: 'Gulnora Rashidova', guruhId: 'A' },
    { ism: 'Hamid Normatov', guruhId: 'A' },
    { ism: 'Laziz Abdullayev', guruhId: 'B' },
    { ism: 'Malika Hasanova', guruhId: 'B' },
    { ism: 'Nodira Ergasheva', guruhId: 'B' },
    { ism: 'Otabek Qodirov', guruhId: 'B' },
    { ism: 'Umida Nazarova', guruhId: 'C' },
    { ism: 'Vohid Rustamov', guruhId: 'C' },
    { ism: 'Zafar Bobojonov', guruhId: 'C' },
  ];

  for (const t of talabalar) {
    const exists = await prisma.talaba.findFirst({ where: { ism: t.ism, guruhId: t.guruhId } });
    if (!exists) await prisma.talaba.create({ data: t });
  }

  console.log('Seed tugadi!');
}

main().catch(console.error).finally(() => prisma.$disconnect());
