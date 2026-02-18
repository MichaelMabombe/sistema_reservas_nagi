const path = require("path");
const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "nagi_super_secret_key_change_me";
const DB_FILE = path.join(__dirname, "database.sqlite");

const db = new sqlite3.Database(DB_FILE);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

function generateReceiptCode() {
  const random = Math.floor(Math.random() * 900000) + 100000;
  return `NAGI-${Date.now()}-${random}`;
}

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Token ausente ou invalido." });
    return;
  }

  const token = authHeader.replace("Bearer ", "");
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ message: "Token invalido ou expirado." });
  }
}

function authorizeRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: "Acesso negado." });
      return;
    }
    next();
  };
}

async function seedDatabase() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'client')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      price REAL NOT NULL,
      total_seats INTEGER NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      trip_id INTEGER NOT NULL,
      seat_number INTEGER NOT NULL,
      status TEXT DEFAULT 'confirmed',
      receipt_code TEXT UNIQUE NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id),
      FOREIGN KEY(trip_id) REFERENCES trips(id),
      UNIQUE(trip_id, seat_number)
    )
  `);

  const admin = await get("SELECT id FROM users WHERE email = ?", ["admin@nagi.com"]);
  if (!admin) {
    const passwordHash = await bcrypt.hash("admin123", 10);
    await run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ["Administrador Nagi", "admin@nagi.com", passwordHash, "admin"]
    );
  }

  const client = await get("SELECT id FROM users WHERE email = ?", ["cliente@nagi.com"]);
  if (!client) {
    const passwordHash = await bcrypt.hash("cliente123", 10);
    await run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ["Cliente Demo", "cliente@nagi.com", passwordHash, "client"]
    );
  }

  const tripsCount = await get("SELECT COUNT(*) as count FROM trips");
  if (!tripsCount || tripsCount.count === 0) {
    await run(
      `INSERT INTO trips (origin, destination, departure_time, price, total_seats)
       VALUES
       ('Maputo', 'Beira', '2026-02-25T07:30:00', 1800, 40),
       ('Maputo', 'Nampula', '2026-02-26T06:00:00', 2900, 40),
       ('Beira', 'Tete', '2026-02-27T09:15:00', 1400, 32),
       ('Nampula', 'Maputo', '2026-03-01T08:00:00', 3000, 40)`
    );
  }
}

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ message: "Preencha nome, email e senha." });
      return;
    }

    const existing = await get("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) {
      res.status(409).json({ message: "Este email ja esta em uso." });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'client')",
      [name, email, passwordHash]
    );

    const user = await get("SELECT id, name, email, role FROM users WHERE id = ?", [result.id]);
    const token = jwt.sign(user, JWT_SECRET, { expiresIn: "12h" });
    res.status(201).json({ token, user });
  } catch (error) {
    res.status(500).json({ message: "Erro ao registrar usuario.", detail: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: "Informe email e senha." });
      return;
    }

    const user = await get("SELECT * FROM users WHERE email = ?", [email]);
    if (!user) {
      res.status(401).json({ message: "Credenciais invalidas." });
      return;
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      res.status(401).json({ message: "Credenciais invalidas." });
      return;
    }

    const payload = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "12h" });
    res.json({ token, user: payload });
  } catch (error) {
    res.status(500).json({ message: "Erro ao fazer login.", detail: error.message });
  }
});

app.get("/api/me", authenticate, async (req, res) => {
  const user = await get("SELECT id, name, email, role FROM users WHERE id = ?", [req.user.id]);
  res.json(user);
});

app.get("/api/trips", authenticate, async (req, res) => {
  try {
    const trips = await all(
      `
      SELECT
        t.id,
        t.origin,
        t.destination,
        t.departure_time,
        t.price,
        t.total_seats,
        COUNT(r.id) as reserved_seats
      FROM trips t
      LEFT JOIN reservations r ON r.trip_id = t.id
      GROUP BY t.id
      ORDER BY t.departure_time ASC
    `
    );
    res.json(trips);
  } catch (error) {
    res.status(500).json({ message: "Erro ao listar viagens.", detail: error.message });
  }
});

app.get("/api/trips/:tripId/seats", authenticate, async (req, res) => {
  try {
    const tripId = Number(req.params.tripId);
    const trip = await get("SELECT id, total_seats FROM trips WHERE id = ?", [tripId]);
    if (!trip) {
      res.status(404).json({ message: "Viagem nao encontrada." });
      return;
    }

    const reserved = await all("SELECT seat_number FROM reservations WHERE trip_id = ?", [tripId]);
    res.json({
      tripId,
      totalSeats: trip.total_seats,
      reservedSeats: reserved.map((item) => item.seat_number)
    });
  } catch (error) {
    res.status(500).json({ message: "Erro ao listar assentos.", detail: error.message });
  }
});

app.post("/api/reservations", authenticate, authorizeRole("client"), async (req, res) => {
  try {
    const { tripId, seatNumber } = req.body;
    if (!tripId || !seatNumber) {
      res.status(400).json({ message: "Informe viagem e assento." });
      return;
    }

    const trip = await get("SELECT * FROM trips WHERE id = ?", [tripId]);
    if (!trip) {
      res.status(404).json({ message: "Viagem nao encontrada." });
      return;
    }

    if (seatNumber < 1 || seatNumber > trip.total_seats) {
      res.status(400).json({ message: "Numero de assento invalido para esta viagem." });
      return;
    }

    const seatExists = await get(
      "SELECT id FROM reservations WHERE trip_id = ? AND seat_number = ?",
      [tripId, seatNumber]
    );
    if (seatExists) {
      res.status(409).json({ message: "Este assento ja foi reservado." });
      return;
    }

    const receiptCode = generateReceiptCode();
    const result = await run(
      "INSERT INTO reservations (user_id, trip_id, seat_number, receipt_code) VALUES (?, ?, ?, ?)",
      [req.user.id, tripId, seatNumber, receiptCode]
    );

    const reservation = await get(
      `
      SELECT
        r.id,
        r.seat_number,
        r.status,
        r.receipt_code,
        r.created_at,
        t.origin,
        t.destination,
        t.departure_time,
        t.price,
        u.name as client_name,
        u.email as client_email
      FROM reservations r
      JOIN trips t ON t.id = r.trip_id
      JOIN users u ON u.id = r.user_id
      WHERE r.id = ?
    `,
      [result.id]
    );

    res.status(201).json(reservation);
  } catch (error) {
    if (String(error.message).includes("UNIQUE constraint failed")) {
      res.status(409).json({ message: "Este assento ja foi reservado." });
      return;
    }
    res.status(500).json({ message: "Erro ao criar reserva.", detail: error.message });
  }
});

app.get("/api/reservations/my", authenticate, authorizeRole("client"), async (req, res) => {
  try {
    const reservations = await all(
      `
      SELECT
        r.id,
        r.seat_number,
        r.status,
        r.receipt_code,
        r.created_at,
        t.origin,
        t.destination,
        t.departure_time,
        t.price
      FROM reservations r
      JOIN trips t ON t.id = r.trip_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `,
      [req.user.id]
    );
    res.json(reservations);
  } catch (error) {
    res.status(500).json({ message: "Erro ao listar reservas.", detail: error.message });
  }
});

app.get("/api/reservations/:id/receipt", authenticate, async (req, res) => {
  try {
    const reservationId = Number(req.params.id);
    const reservation = await get(
      `
      SELECT
        r.id,
        r.user_id,
        r.seat_number,
        r.status,
        r.receipt_code,
        r.created_at,
        t.origin,
        t.destination,
        t.departure_time,
        t.price,
        u.name as client_name,
        u.email as client_email
      FROM reservations r
      JOIN trips t ON t.id = r.trip_id
      JOIN users u ON u.id = r.user_id
      WHERE r.id = ?
    `,
      [reservationId]
    );

    if (!reservation) {
      res.status(404).json({ message: "Reserva nao encontrada." });
      return;
    }

    if (req.user.role !== "admin" && reservation.user_id !== req.user.id) {
      res.status(403).json({ message: "Acesso negado ao recibo." });
      return;
    }

    res.json(reservation);
  } catch (error) {
    res.status(500).json({ message: "Erro ao obter recibo.", detail: error.message });
  }
});

app.get("/api/admin/stats", authenticate, authorizeRole("admin"), async (req, res) => {
  try {
    const users = await get("SELECT COUNT(*) as total_users FROM users WHERE role = 'client'");
    const trips = await get("SELECT COUNT(*) as total_trips FROM trips");
    const reservations = await get("SELECT COUNT(*) as total_reservations FROM reservations");
    const revenue = await get("SELECT COALESCE(SUM(t.price), 0) as total_revenue FROM reservations r JOIN trips t ON t.id = r.trip_id");

    res.json({
      totalUsers: users.total_users,
      totalTrips: trips.total_trips,
      totalReservations: reservations.total_reservations,
      totalRevenue: revenue.total_revenue
    });
  } catch (error) {
    res.status(500).json({ message: "Erro ao carregar estatisticas.", detail: error.message });
  }
});

app.post("/api/admin/trips", authenticate, authorizeRole("admin"), async (req, res) => {
  try {
    const { origin, destination, departureTime, price, totalSeats } = req.body;
    if (!origin || !destination || !departureTime || !price || !totalSeats) {
      res.status(400).json({ message: "Preencha todos os campos da viagem." });
      return;
    }

    const result = await run(
      "INSERT INTO trips (origin, destination, departure_time, price, total_seats) VALUES (?, ?, ?, ?, ?)",
      [origin, destination, departureTime, Number(price), Number(totalSeats)]
    );

    const trip = await get("SELECT * FROM trips WHERE id = ?", [result.id]);
    res.status(201).json(trip);
  } catch (error) {
    res.status(500).json({ message: "Erro ao criar viagem.", detail: error.message });
  }
});

app.get("/api/admin/reservations", authenticate, authorizeRole("admin"), async (req, res) => {
  try {
    const reservations = await all(
      `
      SELECT
        r.id,
        r.seat_number,
        r.status,
        r.receipt_code,
        r.created_at,
        t.origin,
        t.destination,
        t.departure_time,
        t.price,
        u.name as client_name,
        u.email as client_email
      FROM reservations r
      JOIN trips t ON t.id = r.trip_id
      JOIN users u ON u.id = r.user_id
      ORDER BY r.created_at DESC
    `
    );
    res.json(reservations);
  } catch (error) {
    res.status(500).json({ message: "Erro ao listar reservas (admin).", detail: error.message });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

seedDatabase()
  .then(() => {
    app.listen(PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`Servidor Nagi ativo em http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error("Erro ao iniciar banco de dados:", error);
    process.exit(1);
  });
