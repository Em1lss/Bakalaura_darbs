db = db.getSiblingDB("appdb");

db.users.drop();
db.products.drop();
db.inventory.drop();
db.orders.drop();

const users = [];
for (let i = 1; i <= 1000; i++) {
  users.push({
    _id: i,
    email: `user${i}@test.com`,
    created_at: new Date()
  });
}
db.users.insertMany(users);

const products = [];
const inventory = [];
for (let i = 1; i <= 1000; i++) {
  products.push({
    _id: i,
    name: `product${i}`,
    price_cents: Math.floor(Math.random() * 10000),
    category_id: Math.floor(Math.random() * 10),
    created_at: new Date()
  });
  inventory.push({
    _id: i,
    product_id: i,
    stock: 100,
    updated_at: new Date()
  });
}
db.products.insertMany(products);
db.inventory.insertMany(inventory);

db.products.createIndex({ category_id: 1 });
db.users.createIndex({ email: 1 }, { unique: true });

print("mongo seed done");
printjson({ users: db.users.countDocuments(), products: db.products.countDocuments(), inventory: db.inventory.countDocuments() });