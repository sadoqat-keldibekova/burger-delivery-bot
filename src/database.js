
const fs = require("fs");
const path = require("path");

const DATA = path.join(__dirname, "../data");

function read(file) {
  const filePath = path.join(DATA, file);

  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, "[]");
  }

  const content = fs.readFileSync(filePath, "utf8").trim();

  if (!content) {
    const emptyData = file === "menu.json" ? { categories: [], items: [] } : [];
    fs.writeFileSync(filePath, JSON.stringify(emptyData, null, 2), "utf8");
    return emptyData;
  }

  try {
    return JSON.parse(content);
  } catch (error) {
    console.error(`${file} fayli noto'g'ri JSON formatda:`, error.message);
    throw error;
  }
}

function write(file, data) {
  const filePath = path.join(DATA, file);
  const tempPath = filePath + ".tmp";

  fs.writeFileSync(
    tempPath,
    JSON.stringify(data, null, 2),
    "utf8"
  );

  fs.renameSync(tempPath, filePath);
}

function getUser(id) {
  return read("users.json").find(
    user => user.id === Number(id)
  );
}

function saveUser(user) {
  const users = read("users.json");

  const index = users.findIndex(
    item => item.id === Number(user.id)
  );

  if (index === -1) {
    users.push(user);
  } else {
    users[index] = user;
  }

  write("users.json", users);
}

function getProduct(id) {
  const menu = read("menu.json");

  const products = menu.items
    ? menu.items
    : menu.categories.flatMap(category => category.products || []);

  return products
    .find(product => product.id === Number(id));
}

module.exports = {
  read,
  write,
  getUser,
  saveUser,
  getProduct
};
