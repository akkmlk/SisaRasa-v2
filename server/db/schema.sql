-- Skema SisaRasa (MySQL 8+). Aman dijalankan berulang (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS users (
  id            CHAR(36)     NOT NULL PRIMARY KEY,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role          ENUM('Konsumen','Mitra') NOT NULL DEFAULT 'Konsumen',
  phone         VARCHAR(30)  NOT NULL DEFAULT '',
  address       VARCHAR(255) NOT NULL DEFAULT '',
  preferences   JSON NULL,
  balance       INT NOT NULL DEFAULT 0,
  eco_points    INT NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  CONSTRAINT chk_users_balance CHECK (balance >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS partners (
  id             VARCHAR(60)  NOT NULL PRIMARY KEY,
  owner_user_id  CHAR(36) NULL,
  name           VARCHAR(100) NOT NULL,
  full_name      VARCHAR(160) NOT NULL,
  type           ENUM('Restoran','Katering','Ritel','Rumah Tangga','Pasar') NOT NULL,
  type_label     VARCHAR(40)  NOT NULL,
  verified       TINYINT(1) NOT NULL DEFAULT 1,
  rating         DECIMAL(2,1) NOT NULL DEFAULT 0,
  rating_count   INT NOT NULL DEFAULT 0,
  distance_km    DECIMAL(4,1) NOT NULL DEFAULT 0,
  walk_min       INT NOT NULL DEFAULT 0,
  pickup_start   CHAR(5) NOT NULL DEFAULT '17.00',
  pickup_end     CHAR(5) NOT NULL DEFAULT '19.30',
  address        VARCHAR(255) NOT NULL DEFAULT '',
  about          VARCHAR(500) NOT NULL DEFAULT '',
  phone          VARCHAR(30) NOT NULL DEFAULT '',
  image_key      VARCHAR(20) NOT NULL DEFAULT 'nasi',
  lat            DECIMAL(9,6) NOT NULL,
  lng            DECIMAL(9,6) NOT NULL,
  store_open     TINYINT(1) NOT NULL DEFAULT 1,
  settings       JSON NULL,
  balance        INT NOT NULL DEFAULT 0,
  bank_name      VARCHAR(40) NOT NULL DEFAULT '',
  bank_account   VARCHAR(40) NOT NULL DEFAULT '',
  bank_holder    VARCHAR(80) NOT NULL DEFAULT '',
  teaser         JSON NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_partners_owner (owner_user_id),
  KEY ix_partners_geo (lat, lng),
  CONSTRAINT fk_partners_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_partners_balance CHECK (balance >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id             INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  partner_id     VARCHAR(60) NOT NULL,
  name           VARCHAR(160) NOT NULL,
  price          INT NOT NULL,
  normal_price   INT NOT NULL,
  stock          INT NOT NULL DEFAULT 0,
  unit           VARCHAR(20) NOT NULL DEFAULT 'porsi',
  pickup_start   CHAR(5) NOT NULL DEFAULT '17.00',
  pickup_end     CHAR(5) NOT NULL DEFAULT '19.30',
  rating         DECIMAL(2,1) NOT NULL DEFAULT 0,
  rating_count   INT NOT NULL DEFAULT 0,
  saved_count    INT NOT NULL DEFAULT 0,
  menu_category  VARCHAR(40) NOT NULL DEFAULT 'Nasi & Lauk',
  image_key      VARCHAR(20) NULL,
  image_url      VARCHAR(255) NULL,
  description    TEXT NOT NULL,
  active         TINYINT(1) NOT NULL DEFAULT 1,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_products_partner (partner_id, active),
  KEY ix_products_price (price),
  CONSTRAINT fk_products_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  CONSTRAINT chk_products_price CHECK (price > 0 AND price < normal_price),
  CONSTRAINT chk_products_stock CHECK (stock >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
  user_id     CHAR(36) NOT NULL,
  product_id  INT NOT NULL,
  qty         INT NOT NULL DEFAULT 1,
  selected    TINYINT(1) NOT NULL DEFAULT 1,
  added_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT chk_cart_qty CHECK (qty >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Satu checkout bisa mencakup beberapa mitra → satu `orders` (dan satu QR) per mitra.
CREATE TABLE IF NOT EXISTS checkouts (
  id              CHAR(36) NOT NULL PRIMARY KEY,
  user_id         CHAR(36) NOT NULL,
  payment_method  ENUM('qris','saldo','va','tunai') NOT NULL,
  payment_status  ENUM('lunas','bayar_di_mitra') NOT NULL,
  bring_own_bag   TINYINT(1) NOT NULL DEFAULT 0,
  pickup_slot     VARCHAR(20) NOT NULL,
  total           INT NOT NULL,
  normal_total    INT NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_checkouts_user (user_id, created_at),
  CONSTRAINT fk_checkouts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id             CHAR(36) NOT NULL PRIMARY KEY,
  code           VARCHAR(16) NOT NULL,
  checkout_id    CHAR(36) NOT NULL,
  user_id        CHAR(36) NOT NULL,
  partner_id     VARCHAR(60) NOT NULL,
  status         ENUM('baru','siap_diambil','selesai','dibatalkan') NOT NULL,
  pickup_slot    VARCHAR(20) NOT NULL,
  pickup_date    DATE NOT NULL,
  note           VARCHAR(255) NOT NULL DEFAULT '',
  subtotal       INT NOT NULL,
  normal_subtotal INT NOT NULL,
  cancel_reason  VARCHAR(255) NULL,
  refunded       INT NOT NULL DEFAULT 0,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at   DATETIME NULL,
  UNIQUE KEY uq_orders_code (code),
  KEY ix_orders_user (user_id, created_at),
  KEY ix_orders_partner (partner_id, status, created_at),
  KEY ix_orders_checkout (checkout_id),
  CONSTRAINT fk_orders_checkout FOREIGN KEY (checkout_id) REFERENCES checkouts(id) ON DELETE CASCADE,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_orders_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id            INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id      CHAR(36) NOT NULL,
  product_id    INT NULL,
  name          VARCHAR(160) NOT NULL,
  unit          VARCHAR(20) NOT NULL DEFAULT 'porsi',
  qty           INT NOT NULL,
  price         INT NOT NULL,
  normal_price  INT NOT NULL,
  KEY ix_items_order (order_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id          INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id    CHAR(36) NOT NULL,
  user_id     CHAR(36) NOT NULL,
  partner_id  VARCHAR(60) NOT NULL,
  rating      TINYINT NOT NULL,
  comment     VARCHAR(500) NOT NULL DEFAULT '',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reviews_order (order_id),
  KEY ix_reviews_partner (partner_id),
  CONSTRAINT fk_reviews_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS withdrawals (
  id          INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  partner_id  VARCHAR(60) NOT NULL,
  amount      INT NOT NULL,
  status      ENUM('diproses','selesai') NOT NULL DEFAULT 'diproses',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_wd_partner FOREIGN KEY (partner_id) REFERENCES partners(id) ON DELETE CASCADE,
  CONSTRAINT chk_wd_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
