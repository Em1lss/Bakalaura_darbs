const express = require("express");
const { Pool } = require("pg");
const { MongoClient } = require("mongodb");

const app = express();
app.use(express.json());

const dbType = process.env.DB_TYPE || "postgres";

let pgPool = null;
let mongoClient = null;
let mongoDb = null;

async function initDb() {
  if (dbType === "postgres") {
    pgPool = new Pool({
      host: "localhost",
      port: 5432,
      user: "app",
      password: "app",
      database: "appdb",
    });
  } else if (dbType === "cockroach") {
    pgPool = new Pool({
      host: "localhost",
      port: 26257,
      user: "root",
      password: "",
      database: "defaultdb",
      ssl: false,
    });
  } else if (dbType === "yugabyte") {
    pgPool = new Pool({
      host: "localhost",
      port: 5433,
      user: "yugabyte",
      password: "",
      database: "appdb",
      ssl: false,
    });
  } else if (dbType === "mongo") {
    mongoClient = new MongoClient("mongodb://app:app@localhost:27017/admin");
    await mongoClient.connect();
    mongoDb = mongoClient.db("appdb");
  } else {
    throw new Error("Unknown DB_TYPE");
  }
}

app.get("/health", async (_req, res) => {
  try {
    if (dbType === "mongo") {
      await mongoDb.command({ ping: 1 });
      return res.json({ ok: true, db: "mongo" });
    }
    const r = await pgPool.query("SELECT 1 AS ok");
    return res.json({ ok: true, db: r.rows[0].ok });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

app.get("/products", async (req, res) => {
  const category = Number(req.query.category || 1);
  const limit = Math.min(Number(req.query.limit || 20), 100);

  try {
    if (dbType === "mongo") {
      const docs = await mongoDb
        .collection("products")
        .find({ category_id: category })
        .sort({ _id: 1 })
        .limit(limit)
        .project({ _id: 1, name: 1, price_cents: 1 })
        .toArray();

      return res.json(
        docs.map((d) => ({
          id: d._id,
          name: d.name,
          price_cents: d.price_cents,
        }))
      );
    }

    const r = await pgPool.query(
      "SELECT id, name, price_cents FROM products WHERE category_id = $1 ORDER BY id LIMIT $2",
      [category, limit]
    );
    return res.json(r.rows);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

app.post("/checkout", async (req, res) => {
  const userId = req.body.userId ?? "1";
  const productId = req.body.productId ?? "1";
  const qty = Number(req.body.qty || 1);

  try {
    if (dbType === "mongo") {
      const inv = await mongoDb.collection("inventory").findOne({ product_id: productId });
      if (!inv) throw new Error("product not found");
      if (inv.stock < qty) throw new Error("out of stock");

      const upd = await mongoDb.collection("inventory").findOneAndUpdate(
        { product_id: productId, stock: { $gte: qty } },
        { $inc: { stock: -qty }, $set: { updated_at: new Date() } },
        { returnDocument: "after" }
      );

      if (!upd.value && !upd) throw new Error("out of stock");

      const product = await mongoDb.collection("products").findOne({ _id: productId });
      const total = product.price_cents * qty;

      const ins = await mongoDb.collection("orders").insertOne({
  user_id: userId,
  total_cents: total,
  created_at: new Date(),
  items: [
    {
      product_id: productId,
      qty,
      price_cents: product.price_cents,
    },
  ],
});

return res.json({ ok: true, orderId: ins.insertedId });
    }

    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");

      const inv = await client.query(
        "SELECT stock FROM inventory WHERE product_id = $1 FOR UPDATE",
        [productId]
      );
      if (inv.rowCount === 0) throw new Error("product not found");
      if (inv.rows[0].stock < qty) throw new Error("out of stock");

      await client.query(
        "UPDATE inventory SET stock = stock - $1, updated_at = now() WHERE product_id = $2",
        [qty, productId]
      );

      const priceRow = await client.query(
        "SELECT price_cents FROM products WHERE id = $1",
        [productId]
      );
      const price = priceRow.rows[0].price_cents;
      const total = price * qty;

      const order = await client.query(
        "INSERT INTO orders (user_id, total_cents) VALUES ($1, $2) RETURNING id",
        [userId, total]
      );

      await client.query(
        "INSERT INTO order_items (order_id, product_id, qty, price_cents) VALUES ($1, $2, $3, $4)",
        [order.rows[0].id, productId, qty, price]
      );

      await client.query("COMMIT");
      return res.json({ ok: true, orderId: order.rows[0].id });
    } catch (e) {
      await client.query("ROLLBACK");
      return res.status(400).json({ ok: false, error: e.message });
    } finally {
      client.release();
    }
  } catch (e) {
    return res.status(400).json({ ok: false, error: e.message });
  }
});

initDb()
  .then(() => {
    app.listen(3001, () => console.log(`API listening on http://localhost:3001 (${dbType})`));
  })
  .catch((e) => {
    console.error("DB init failed:", e);
    process.exit(1);
  });
app.get("/users", async (_req, res) => {
  try {
    if (dbType === "mongo") {
      const docs = await mongoDb
        .collection("users")
        .find({})
        .sort({ _id: 1 })
        .limit(5)
        .project({ _id: 1, email: 1 })
        .toArray();

      return res.json(docs.map((d) => ({ id: d._id, email: d.email })));
    }

    const r = await pgPool.query(
      "SELECT id, email FROM users ORDER BY id LIMIT 5"
    );
    return res.json(r.rows);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});