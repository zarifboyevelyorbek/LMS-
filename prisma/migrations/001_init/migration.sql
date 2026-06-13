CREATE TABLE IF NOT EXISTS "foydalanuvchilar" (
  "id" SERIAL PRIMARY KEY,
  "ism" TEXT NOT NULL,
  "login" TEXT NOT NULL UNIQUE,
  "parol" TEXT NOT NULL,
  "rol" TEXT NOT NULL,
  "guruh" TEXT
);

CREATE TABLE IF NOT EXISTS "guruhlar" (
  "id" TEXT PRIMARY KEY,
  "nomi" TEXT NOT NULL,
  "fan" TEXT,
  "oquvchi_id" INTEGER
);

CREATE TABLE IF NOT EXISTS "talabalar" (
  "id" SERIAL PRIMARY KEY,
  "ism" TEXT NOT NULL,
  "guruhId" TEXT NOT NULL REFERENCES "guruhlar"("id") ON DELETE CASCADE,
  "ota_ona_tel" TEXT,
  "ota_ona_chat_id" BIGINT
);

CREATE TABLE IF NOT EXISTS "yoqlamalar" (
  "id" SERIAL PRIMARY KEY,
  "sana" TEXT NOT NULL,
  "talaba_id" INTEGER NOT NULL REFERENCES "talabalar"("id") ON DELETE CASCADE,
  "holat" TEXT NOT NULL,
  "vaqt" TIMESTAMP DEFAULT NOW(),
  UNIQUE("sana", "talaba_id")
);

CREATE TABLE IF NOT EXISTS "telegram_chats" (
  "id" SERIAL PRIMARY KEY,
  "chat_id" BIGINT NOT NULL UNIQUE,
  "first_name" TEXT,
  "username" TEXT,
  "faol" BOOLEAN DEFAULT TRUE,
  "rol" TEXT NOT NULL,
  "talaba_id" INTEGER
);
