
const texts = {
  uz: {
    welcome: "🍔 BEST BURGER ga xush kelibsiz!",
    register: "Buyurtma berish uchun telefon raqamingizni yuboring.",
    sharePhone: "📱 Telefon raqamni yuborish",
    main: "Asosiy menyu",
    menu: "🍔 Menyu",
    cart: "🛒 Savat",
    settings: "⚙️ Sozlamalar",
    orders: "📦 Buyurtmalarim",
    chooseCategory: "Kategoriyani tanlang:",
    chooseProduct: "Mahsulotni tanlang:",
    add: "➕ Savatga qo'shish",
    added: "Mahsulot savatga qo'shildi!",
    empty: "Savatingiz bo'sh.",
    total: "Jami",
    checkout: "📦 Buyurtmani rasmiylashtirish",
    location: "📍 Yetkazib berish manzilini tanlang.",
    gps: "📍 Lokatsiyani yuborish",
    manual: "✍️ Manzilni qo'lda kiritish",
    enterAddress: "Manzilingizni yozib yuboring:",
    payment: "💳 To'lov turini tanlang:",
    cash: "💵 Naqd pul",
    card: "💳 Karta orqali",
    accepted: "✅ Buyurtmangiz qabul qilindi!",
    settingsTitle: "⚙️ SOZLAMALAR",
    language: "🌐 Tilni o'zgartirish",
    phone: "📱 Telefon raqamini o'zgartirish",
    back: "⬅️ Orqaga",
    emptyOrders: "Sizda hali buyurtmalar mavjud emas."
  },

  ru: {
    welcome: "🍔 Добро пожаловать в BEST BURGER!",
    register: "Отправьте номер телефона для оформления заказа.",
    sharePhone: "📱 Отправить номер",
    main: "Главное меню",
    menu: "🍔 Меню",
    cart: "🛒 Корзина",
    settings: "⚙️ Настройки",
    orders: "📦 Мои заказы",
    chooseCategory: "Выберите категорию:",
    chooseProduct: "Выберите продукт:",
    add: "➕ Добавить в корзину",
    added: "Товар добавлен в корзину!",
    empty: "Ваша корзина пуста.",
    total: "Итого",
    checkout: "📦 Оформить заказ",
    location: "📍 Выберите адрес доставки.",
    gps: "📍 Отправить геолокацию",
    manual: "✍️ Ввести адрес вручную",
    enterAddress: "Введите адрес доставки:",
    payment: "💳 Выберите способ оплаты:",
    cash: "💵 Наличными",
    card: "💳 Картой",
    accepted: "✅ Ваш заказ принят!",
    settingsTitle: "⚙️ НАСТРОЙКИ",
    language: "🌐 Изменить язык",
    phone: "📱 Изменить номер телефона",
    back: "⬅️ Назад",
    emptyOrders: "У вас пока нет заказов."
  }
};

function t(user, key) {
  const lang = user?.language || "uz";
  return texts[lang]?.[key] || texts.uz[key] || key;
}

module.exports = { t };
