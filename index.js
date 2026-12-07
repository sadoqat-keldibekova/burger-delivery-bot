
require("dotenv").config();

const { Telegraf } = require("telegraf");
const { registerBot } = require("./src/bot");

if (!process.env.BOT_TOKEN) {
  console.error("BOT_TOKEN topilmadi! .env faylini tekshiring.");
  process.exit(1);
}

if (!process.env.ADMIN_ID) {
  console.error("ADMIN_ID topilmadi! .env faylini tekshiring.");
  process.exit(1);
}

const bot = new Telegraf(process.env.BOT_TOKEN);

// Bot funksiyalarini ulash
registerBot(bot);

// Xatolarni ushlash
bot.catch((error, ctx) => {
  console.error(
    `Xatolik: ${ctx.updateType}`,
    error
  );
});

// Botni ishga tushirish
bot.launch()
  .then(() => {
    console.log("🍔 BEST BURGER BOT ISHGA TUSHDI!");
  })
  .catch(error => {
    console.error("Botni ishga tushirishda xatolik:", error);
  });

// Botni to'xtatish
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
