
const { Markup } = require("telegraf");

const {
  read,
  write,
  getUser,
  saveUser,
  getProduct
} = require("./database");

const {
  mainKeyboard,
  contactKeyboard,
  locationKeyboard
} = require("./keyboards");

const { t } = require("./texts");

const money = value =>
  Number(value).toLocaleString("uz-UZ") + " so'm";

function registerBot(bot) {
  const preparationTimers = new Map();

  function formatDeadline(deadline) {
    return new Date(deadline).toLocaleString("uz-UZ", {
      timeZone: "Asia/Tashkent",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  async function notifyOrderStatus(order, status) {
    try {
      await bot.telegram.sendMessage(
        order.userId,
        `📦 Buyurtma #${order.id}\n\n📌 Yangi holat: ${status}`
      );
    } catch (error) {
      console.error("Mijozga xabar:", error.message);
    }
  }

  function scheduleCourierTransfer(order) {
    if (preparationTimers.has(order.id)) {
      clearTimeout(preparationTimers.get(order.id));
      preparationTimers.delete(order.id);
    }

    const deadline = new Date(order.preparationDeadlineAt).getTime();
    const delay = deadline - Date.now();

    if (delay <= 0) {
      completeCourierTransfer(order);
      return;
    }

    const timer = setTimeout(() => completeCourierTransfer(order), delay);
    preparationTimers.set(order.id, timer);
  }

  async function completeCourierTransfer(order) {
    const orders = read("orders.json");
    const savedOrder = orders.find(item => item.id === order.id);

    if (!savedOrder ||
        savedOrder.status !== "Tayyorlanmoqda" &&
        !String(savedOrder.status).startsWith("Tayyorlanmoqda")) {
      preparationTimers.delete(order.id);
      return;
    }

    savedOrder.status = "Kuryerga berildi";
    savedOrder.preparationCompletedAt = new Date().toISOString();
    write("orders.json", orders);
    preparationTimers.delete(order.id);

    await notifyOrderStatus(savedOrder, "Kuryerga berildi");

    const adminId = process.env.ADMIN_ID;
    if (adminId) {
      try {
        await bot.telegram.sendMessage(
          adminId,
          `⏰ Buyurtma #${savedOrder.id} tayyorlanish vaqti tugadi.\n` +
          `Avtomatik holat: Kuryerga berildi`
        );
      } catch (error) {
        console.error("Admin avtomatik holat xabari:", error.message);
      }
    }
  }

  function restorePreparationTimers() {
    const orders = read("orders.json");

    for (const order of orders) {
      if (order.preparationDeadlineAt &&
          (order.status === "Tayyorlanmoqda" ||
           String(order.status).startsWith("Tayyorlanmoqda"))) {
        scheduleCourierTransfer(order);
      }
    }
  }

  // Foydalanuvchini tekshirish
  function ensureUser(ctx) {
    let user = getUser(ctx.from.id);

    if (!user) {
      user = {
        id: ctx.from.id,
        firstName: ctx.from.first_name || "",
        username: ctx.from.username || "",
        phone: "",
        language: "uz",
        cart: [],
        orders: [],
        address: "",
        state: ""
      };

      saveUser(user);
    }

    return user;
  }

  // Asosiy sahifa
  async function home(ctx, user) {
    await ctx.reply(
      `🍔 BEST BURGER\n\n${t(user, "welcome")}`,
      mainKeyboard(user)
    );
  }

  // Ro'yxatdan o'tish
  bot.start(async ctx => {
    const user = ensureUser(ctx);

    if (!user.phone) {
      await ctx.reply(
        `🍔 BEST BURGER\n\n${t(user, "register")}`,
        contactKeyboard(user.language)
      );
      return;
    }

    await home(ctx, user);
  });

  // Telefon raqamni qabul qilish
  bot.on("contact", async ctx => {
    const user = ensureUser(ctx);
    const contact = ctx.message.contact;

    // Boshqa odamning raqamini qabul qilmaymiz
    if (contact.user_id !== ctx.from.id) {
      return ctx.reply(
        "Iltimos, faqat o'zingizning telefon raqamingizni yuboring."
      );
    }

    user.phone = contact.phone_number;
    user.firstName = ctx.from.first_name || user.firstName;
    user.state = "";

    saveUser(user);

    await ctx.reply(
      "✅ Ro'yxatdan o'tish muvaffaqiyatli yakunlandi!",
      Markup.removeKeyboard()
    );

    await home(ctx, user);
  });

  // Menyu kategoriyalari
  async function showCategories(ctx, user) {
    const categories = read("menu.json").categories;

    const buttons = categories.map(category => [
      Markup.button.callback(
        category.name,
        `category_${category.id}`
      )
    ]);

    await ctx.reply(
      t(user, "chooseCategory"),
      Markup.inlineKeyboard(buttons)
    );
  }

  bot.hears(/^🍔 Menyu$|^🍔 Меню$/, async ctx => {
    const user = ensureUser(ctx);
    if (!user.phone) return ctx.reply(t(user, "register"), contactKeyboard(user.language));
    await showCategories(ctx, user);
  });

  // Kategoriyani tanlash
  bot.action(/^category_(.+)$/, async ctx => {
    const user = ensureUser(ctx);
    const id = ctx.match[1];

    const menu = read("menu.json");
    const category = menu.categories.find(
      item => String(item.id) === String(id)
    );

    if (!category) {
      return ctx.answerCbQuery("Kategoriya topilmadi");
    }

    await ctx.answerCbQuery();

    const products = category.products
      || menu.items.filter(item => item.category === category.id);

    const buttons = products.map(product => [
      Markup.button.callback(
        `${product.name} — ${money(product.price)}`,
        `product_${product.id}`
      )
    ]);

    buttons.push([
      Markup.button.callback("⬅️ Kategoriyalar", "categories")
    ]);

    await ctx.reply(
      `${category.name}\n\n${t(user, "chooseProduct")}`,
      Markup.inlineKeyboard(buttons)
    );
  });

  bot.action("categories", async ctx => {
    await ctx.answerCbQuery();
    await showCategories(ctx, ensureUser(ctx));
  });

  // Mahsulotni ko'rish
  bot.action(/^product_(\d+)$/, async ctx => {
    const user = ensureUser(ctx);
    const product = getProduct(ctx.match[1]);

    if (!product) return ctx.answerCbQuery("Mahsulot topilmadi");

    await ctx.answerCbQuery();

    const caption =
        `🍽 ${product.name}\n\n` +
        `📝 ${product.description}\n\n` +
        `💰 ${money(product.price)}`;

    const options = {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: t(user, "add"),
              callback_data: `add_${product.id}`
            }
          ],
          [
            {
              text: "⬅️ Kategoriyalar",
              callback_data: "categories"
            },
            {
              text: "🛒 Savat",
              callback_data: "open_cart"
            }
          ]
        ]
      }
    };

    if (typeof product.image === "string" && /^https?:\/\//i.test(product.image)) {
      await ctx.replyWithPhoto(product.image, {
        ...options,
        caption
      });
    } else {
      await ctx.reply(caption, options);
    }
  });

  // Savatga mahsulot qo'shish
  bot.action(/^add_(\d+)$/, async ctx => {
    const user = ensureUser(ctx);
    const product = getProduct(ctx.match[1]);

    if (!product) return ctx.answerCbQuery("Mahsulot topilmadi");

    const item = user.cart.find(
      p => p.productId === product.id
    );

    if (item) {
      item.quantity++;
    } else {
      user.cart.push({
        productId: product.id,
        quantity: 1
      });
    }

    saveUser(user);

    await ctx.answerCbQuery(t(user, "added"));
  });

  // Savatni ko'rsatish
  async function showCart(ctx, user) {
    if (!user.cart.length) {
      return ctx.reply(t(user, "empty"), mainKeyboard(user));
    }

    let total = 0;
    let message = "🛒 BEST BURGER — SAVAT\n\n";

    const buttons = [];

    for (const item of user.cart) {
      const product = getProduct(item.productId);
      if (!product) continue;

      const sum = product.price * item.quantity;
      total += sum;

      message +=
        `${product.name}\n` +
        `${item.quantity} x ${money(product.price)}\n` +
        `Jami: ${money(sum)}\n\n`;

      buttons.push([
        Markup.button.callback("➖", `minus_${product.id}`),
        Markup.button.callback(`${item.quantity} dona`, "cart_refresh"),
        Markup.button.callback("➕", `add_${product.id}`),
        Markup.button.callback("❌", `remove_${product.id}`)
      ]);
    }

    message += `💰 ${t(user, "total")}: ${money(total)}`;

    buttons.push([
      Markup.button.callback(
        t(user, "checkout"),
        "checkout"
      )
    ]);

    buttons.push([
      Markup.button.callback("🍔 Menyuga qaytish", "categories")
    ]);

    await ctx.reply(message, Markup.inlineKeyboard(buttons));
  }

  bot.hears(/^🛒 Savat$|^🛒 Корзина$/, async ctx => {
    const user = ensureUser(ctx);
    await showCart(ctx, user);
  });

  bot.action("open_cart", async ctx => {
    await ctx.answerCbQuery();
    await showCart(ctx, ensureUser(ctx));
  });

  bot.action("cart_refresh", async ctx => {
    await ctx.answerCbQuery();
    await showCart(ctx, ensureUser(ctx));
  });

  // Miqdorni kamaytirish
  bot.action(/^minus_(\d+)$/, async ctx => {
    const user = ensureUser(ctx);
    const id = Number(ctx.match[1]);

    const item = user.cart.find(p => p.productId === id);

    if (item) {
      item.quantity--;

      if (item.quantity <= 0) {
        user.cart = user.cart.filter(
          p => p.productId !== id
        );
      }
    }

    saveUser(user);
    await ctx.answerCbQuery();
    await showCart(ctx, user);
  });

  // Mahsulotni o'chirish
  bot.action(/^remove_(\d+)$/, async ctx => {
    const user = ensureUser(ctx);
    const id = Number(ctx.match[1]);

    user.cart = user.cart.filter(
      p => p.productId !== id
    );

    saveUser(user);
    await ctx.answerCbQuery("Mahsulot o'chirildi");
    await showCart(ctx, user);
  });

  // Sozlamalar
  async function showSettings(ctx, user) {
    await ctx.reply(
      `${t(user, "settingsTitle")}\n\n` +
      `📱 ${user.phone}\n` +
      `🌐 ${user.language === "uz" ? "O'zbek tili" : "Русский язык"}`,
      Markup.inlineKeyboard([
        [
          Markup.button.callback(
            t(user, "language"),
            "change_language"
          )
        ],
        [
          Markup.button.callback(
            t(user, "phone"),
            "change_phone"
          )
        ]
      ])
    );
  }

  bot.hears(/^⚙️ Sozlamalar$|^⚙️ Настройки$/, async ctx => {
    const user = ensureUser(ctx);
    await showSettings(ctx, user);
  });

  // Tilni o'zgartirish
  bot.action("change_language", async ctx => {
    await ctx.answerCbQuery();

    await ctx.reply(
      "🌐 Tilni tanlang / Выберите язык:",
      Markup.inlineKeyboard([
        [
          Markup.button.callback("🇺🇿 O'zbekcha", "lang_uz"),
          Markup.button.callback("🇷🇺 Русский", "lang_ru")
        ]
      ])
    );
  });

  bot.action(/^lang_(uz|ru)$/, async ctx => {
    const user = ensureUser(ctx);
    user.language = ctx.match[1];

    saveUser(user);

    await ctx.answerCbQuery("Til o'zgartirildi!");
    await home(ctx, user);
  });

  // Telefon raqamini yangilash
  bot.action("change_phone", async ctx => {
    const user = ensureUser(ctx);
    user.state = "change_phone";

    saveUser(user);

    await ctx.answerCbQuery();

    await ctx.reply(
      t(user, "register"),
      contactKeyboard(user.language)
    );
  });

  // Buyurtmalar tarixi
  bot.hears(/^📦 Buyurtmalarim$|^📦 Мои заказы$/, async ctx => {
    const user = ensureUser(ctx);

    const orders = read("orders.json")
      .filter(order => order.userId === ctx.from.id)
      .slice(-10)
      .reverse();

    if (!orders.length) {
      return ctx.reply(t(user, "emptyOrders"));
    }

    for (const order of orders) {
      await ctx.reply(
        `📦 Buyurtma #${order.id}\n\n` +
        `💰 ${money(order.total)}\n` +
        `💳 ${order.payment}\n` +
        `📍 ${order.address}\n` +
        `📌 Holat: ${order.status}`
      );
    }
  });

  // Buyurtma berishni boshlash
  bot.action("checkout", async ctx => {
    const user = ensureUser(ctx);

    if (!user.cart.length) {
      return ctx.answerCbQuery(t(user, "empty"));
    }

    user.state = "choose_location";
    saveUser(user);

    await ctx.answerCbQuery();

    await ctx.reply(
      t(user, "location"),
      locationKeyboard(user.language)
    );
  });

  // Lokatsiya qabul qilish
  bot.on("location", async ctx => {
    const user = ensureUser(ctx);

    if (user.state !== "choose_location") return;

    const { latitude, longitude } = ctx.message.location;

    user.address = `GPS: ${latitude}, ${longitude}`;
    user.latitude = latitude;
    user.longitude = longitude;
    user.state = "choose_payment";

    saveUser(user);

    await ctx.reply(
      "📍 Lokatsiya qabul qilindi!",
      Markup.removeKeyboard()
    );

    await showPayment(ctx, user);
  });

  // Qo'lda manzil kiritish
  bot.hears(/^✍️ Manzilni qo'lda kiritish$|^✍️ Ввести адрес вручную$/, async ctx => {
    const user = ensureUser(ctx);

    user.state = "manual_address";
    saveUser(user);

    await ctx.reply(t(user, "enterAddress"));
  });

  async function showPayment(ctx, user) {
    await ctx.reply(
      t(user, "payment"),
      Markup.inlineKeyboard([
        [
          Markup.button.callback(t(user, "cash"), "pay_cash")
        ],
        [
          Markup.button.callback(t(user, "card"), "pay_card")
        ]
      ])
    );
  }

  // To'lov turini tanlash va buyurtmani saqlash
  async function createOrder(ctx, payment) {
    const user = ensureUser(ctx);

    if (user.state !== "choose_payment" || !user.cart.length || !user.address) {
      return ctx.answerCbQuery("Buyurtma ma'lumotlari to'liq emas");
    }

    const orders = read("orders.json");
    const items = [];
    let total = 0;

    for (const cartItem of user.cart) {
      const product = getProduct(cartItem.productId);
      if (!product) continue;

      const sum = product.price * cartItem.quantity;
      total += sum;

      items.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: cartItem.quantity
      });
    }

    if (!items.length) {
      return ctx.answerCbQuery("Mahsulotlar topilmadi");
    }

    const order = {
      id: Date.now(),
      userId: ctx.from.id,
      firstName: user.firstName,
      phone: user.phone,
      items,
      total,
      address: user.address,
      latitude: user.latitude || null,
      longitude: user.longitude || null,
      payment,
      status: "Qabul qilindi",
      createdAt: new Date().toISOString()
    };

    orders.push(order);
    write("orders.json", orders);

    user.cart = [];
    user.state = "";
    user.orders = [...(user.orders || []), order.id];

    saveUser(user);

    await ctx.answerCbQuery("Buyurtma qabul qilindi!");

    await ctx.reply(
      `${t(user, "accepted")}\n\n` +
      `🆔 Buyurtma: #${order.id}\n` +
      `💰 Jami: ${money(total)}\n` +
      `📍 Manzil: ${order.address}\n` +
      `💳 To'lov: ${payment}\n` +
      `📌 Holat: ${order.status}`,
      mainKeyboard(user)
    );

    // Adminga buyurtma yuborish
    const adminId = process.env.ADMIN_ID;

    if (adminId) {
      try {
        await bot.telegram.sendMessage(
          adminId,
          `🔔 YANGI BUYURTMA!\n\n` +
          `🆔 #${order.id}\n` +
          `👤 ${order.firstName}\n` +
          `📱 ${order.phone}\n` +
          `📍 ${order.address}\n\n` +
          items.map(item =>
            `${item.name} x ${item.quantity}`
          ).join("\n") +
          `\n\n💰 ${money(total)}\n` +
          `💳 ${payment}`,
          Markup.inlineKeyboard([
            [
              Markup.button.callback(
                "✅ Tasdiqlash",
                `status_${order.id}_Tasdiqlandi`
              )
            ],
            [
              Markup.button.callback(
                "👨‍🍳 Tayyorlanmoqda",
                `prepare_${order.id}`
              )
            ],
            [
              Markup.button.callback(
                "🚴 Kuryer yo'lda",
                `status_${order.id}_Kuryer_yolda`
              )
            ],
            [
              Markup.button.callback(
                "🏁 Yetkazildi",
                `status_${order.id}_Yetkazildi`
              )
            ],
            [
              Markup.button.callback(
                "❌ Bekor qilish",
                `status_${order.id}_Bekor_qilindi`
              )
            ]
          ])
        );

        if (order.latitude && order.longitude) {
          await bot.telegram.sendLocation(
            adminId,
            order.latitude,
            order.longitude
          );
        }
      } catch (error) {
        console.error("Admin xabari:", error.message);
      }
    }
  }

  bot.action("pay_cash", ctx => createOrder(ctx, "Naqd pul"));

  bot.action("pay_card", ctx => createOrder(ctx, "Karta orqali"));

  // Tayyorlanish vaqtini tanlash
  bot.action(/^prepare_(\d+)$/, async ctx => {
    if (String(ctx.from.id) !== String(process.env.ADMIN_ID)) {
      return ctx.answerCbQuery("Siz admin emassiz!");
    }

    const id = Number(ctx.match[1]);
    await ctx.answerCbQuery();
    await ctx.reply(
      `Buyurtma #${id}\n\n⏱ Taxminiy tayyorlanish vaqtini tanlang:`,
      Markup.inlineKeyboard([
        [
          Markup.button.callback("10 daqiqa", `prep_time_${id}_10`),
          Markup.button.callback("15 daqiqa", `prep_time_${id}_15`)
        ],
        [
          Markup.button.callback("20 daqiqa", `prep_time_${id}_20`),
          Markup.button.callback("30 daqiqa", `prep_time_${id}_30`)
        ],
        [
          Markup.button.callback("45 daqiqa", `prep_time_${id}_45`)
        ]
      ])
    );
  });

  bot.action(/^prep_time_(\d+)_(\d+)$/, async ctx => {
    if (String(ctx.from.id) !== String(process.env.ADMIN_ID)) {
      return ctx.answerCbQuery("Siz admin emassiz!");
    }

    const id = Number(ctx.match[1]);
    const minutes = Number(ctx.match[2]);

    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) {
      return ctx.answerCbQuery("Noto'g'ri tayyorlanish vaqti");
    }

    const orders = read("orders.json");
    const order = orders.find(item => item.id === id);

    if (!order) {
      return ctx.answerCbQuery("Buyurtma topilmadi");
    }

    const startedAt = new Date();
    const deadline = new Date(startedAt.getTime() + minutes * 60 * 1000);

    order.status = `Tayyorlanmoqda — ${minutes} daqiqa`;
    order.preparationMinutes = minutes;
    order.preparationStartedAt = startedAt.toISOString();
    order.preparationDeadlineAt = deadline.toISOString();
    write("orders.json", orders);

    scheduleCourierTransfer(order);

    await ctx.answerCbQuery("Tayyorlanish taymeri boshlandi!");
    await ctx.reply(
      `Buyurtma #${id}: Tayyorlanmoqda\n` +
      `⏱ Taxminiy vaqt: ${minutes} daqiqa\n` +
      `🕒 Tugash vaqti: ${formatDeadline(deadline)}`
    );

    await notifyOrderStatus(
      order,
      `Tayyorlanmoqda — taxminiy ${minutes} daqiqa (${formatDeadline(deadline)} gacha)`
    );
  });

  // Admin buyurtma holatini o'zgartiradi
  bot.action(/^status_(\d+)_(.+)$/, async ctx => {
    if (String(ctx.from.id) !== String(process.env.ADMIN_ID)) {
      return ctx.answerCbQuery("Siz admin emassiz!");
    }

    const id = Number(ctx.match[1]);
    const status = ctx.match[2].replace(/_/g, " ");

    const orders = read("orders.json");
    const order = orders.find(item => item.id === id);

    if (!order) {
      return ctx.answerCbQuery("Buyurtma topilmadi");
    }

    order.status = status;
    if (preparationTimers.has(order.id)) {
      clearTimeout(preparationTimers.get(order.id));
      preparationTimers.delete(order.id);
    }
    if (status !== "Tayyorlanmoqda") {
      delete order.preparationDeadlineAt;
      delete order.preparationMinutes;
      delete order.preparationStartedAt;
    }
    write("orders.json", orders);

    await ctx.answerCbQuery("Holat yangilandi!");

    await ctx.reply(
      `Buyurtma #${id}: ${status}`
    );

    await notifyOrderStatus(order, status);
  });

  // Admin buyurtmalarni ko'rishi
  bot.command("orders", async ctx => {
    if (String(ctx.from.id) !== String(process.env.ADMIN_ID)) {
      return ctx.reply("⛔ Ruxsat yo'q!");
    }

    const orders = read("orders.json").slice(-15).reverse();

    if (!orders.length) {
      return ctx.reply("Buyurtmalar mavjud emas.");
    }

    for (const order of orders) {
      await ctx.reply(
        `📦 #${order.id}\n` +
        `👤 ${order.firstName}\n` +
        `💰 ${money(order.total)}\n` +
        `📌 ${order.status}`
      );
    }
  });

  // Matnli xabarlar: manzil va boshqa holatlar
  bot.on("text", async ctx => {
    const user = ensureUser(ctx);
    const message = ctx.message.text.trim();

    if (message.startsWith("/")) return;

    if (user.state === "manual_address") {
      if (message.length < 5 || message.length > 300) {
        return ctx.reply("Iltimos, manzilni to'liq kiriting.");
      }

      user.address = message;
      user.latitude = null;
      user.longitude = null;
      user.state = "choose_payment";

      saveUser(user);

      await ctx.reply("📍 Manzil saqlandi!");
      return showPayment(ctx, user);
    }

    if (user.state === "change_phone") {
      return ctx.reply(
        "Telefon raqamni tugma orqali yuboring.",
        contactKeyboard(user.language)
      );
    }
  });

  restorePreparationTimers();
}

module.exports = { registerBot };
