
const { Markup } = require("telegraf");

function mainKeyboard(user) {
  const lang = user.language || "uz";

  return Markup.keyboard([
    [
      lang === "uz" ? "🍔 Menyu" : "🍔 Меню",
      lang === "uz" ? "🛒 Savat" : "🛒 Корзина"
    ],
    [
      lang === "uz" ? "📦 Buyurtmalarim" : "📦 Мои заказы",
      lang === "uz" ? "⚙️ Sozlamalar" : "⚙️ Настройки"
    ]
  ]).resize();
}

function contactKeyboard(lang = "uz") {
  return Markup.keyboard([
    [
      Markup.button.contactRequest(
        lang === "ru" ? "📱 Отправить номер" : "📱 Telefon raqamni yuborish"
      )
    ]
  ]).resize().oneTime();
}

function locationKeyboard(lang = "uz") {
  return Markup.keyboard([
    [
      Markup.button.locationRequest(
        lang === "ru" ? "📍 Отправить геолокацию" : "📍 Lokatsiyani yuborish"
      )
    ],
    [
      lang === "ru" ? "✍️ Ввести адрес вручную" : "✍️ Manzilni qo'lda kiritish"
    ]
  ]).resize().oneTime();
}

module.exports = {
  mainKeyboard,
  contactKeyboard,
  locationKeyboard
};
