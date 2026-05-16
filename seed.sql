INSERT INTO users (email)
SELECT 'user' || g || '@test.com'
FROM generate_series(1, 1000) g;

INSERT INTO products (name, price_cents, category_id)
SELECT
  'product' || g,
  (random() * 10000)::int,
  (random() * 10)::int
FROM generate_series(1, 1000) g;

INSERT INTO inventory (product_id, stock)
SELECT id, 100
FROM products;
