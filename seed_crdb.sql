INSERT INTO users (email)
SELECT 'user' || generate_series || '@test.com'
FROM generate_series(1, 1000);

INSERT INTO products (name, price_cents, category_id)
SELECT
  'product' || generate_series,
  (random() * 10000)::INT,
  (random() * 10)::INT
FROM generate_series(1, 1000);

INSERT INTO inventory (product_id, stock)
SELECT id, 100 FROM products;