// modules required //
const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcrypt');

// Initialize express app //
const app = express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Session setup //
app.use(session({
  secret: 'mysecretkey',
  resave: false,
  saveUninitialized: true
}));

// Debug logger
app.use((req, res, next) => {
  console.log("👉", req.method, req.url);
  next();
});

// MySQL connection
const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT
});


db.connect(err => {
  if (err) throw err;
  console.log("✅ Mysql is Connected...");
});

// =======================
// 🔹 Login route
// =======================
// Login route (plain password, not secure)
app.post('/login', (req, res) => {
  const { email, password } = req.body;
  console.log("👉 Login attempt:", email, password);

  db.query(
    "SELECT * FROM users WHERE email = ? AND password = ?",
    [email, password],
    (err, results) => {
      if (err) {
        console.error("❌ DB Error:", err);
        return res.send("Database error");
      }

      if (results.length > 0) {
        req.session.user = results[0];
        console.log("✅ Login success for:", email);
        res.redirect('/dashboard.html');
      } else {
        console.log("❌ Invalid credentials");
        res.send("<h2>Invalid credentials</h2><a href='/login.html'>Try again</a>");
      }
    }
  );
});
// =======================
// 🔹 Signup route
// =======================
// Signup route (plain password, not secure)
app.post('/signup', (req, res) => {
  const { name, email, password } = req.body;
  console.log("👉 Signup Data:", name, email, password);

  // Check if email already exists
  db.query("SELECT * FROM users WHERE email = ?", [email], (err, results) => {
    if (err) {
      console.error("❌ DB Error:", err);
      return res.send("Database error");
    }

    if (results.length > 0) {
      return res.send("<h2>❌ Email already registered</h2><a href='/signup.html'>Try again</a>");
    }

    // Insert directly without hashing
    db.query(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [name, email, password],
      (err) => {
        if (err) {
          console.error("❌ Insert Error:", err.sqlMessage);
          return res.send("Error creating user");
        }
        console.log("✅ User created:", email);
        res.redirect('/login.html');
      }
    );
  });
});

// =======================
// 🔹 Logout route
// =======================
app.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.error("❌ Logout error:", err);
      return res.send("Error logging out");
    }
    res.redirect('/login.html');
  });
});

// Protect dashboard route
app.get('/dashboard.html', (req, res, next) => {
  if (!req.session.user) {
    return res.redirect('/login.html');
  }
  next();
});

// Home route
app.get("/", (req, res) => {
  res.redirect("/login.html");
});

// =======================
// 🔹 Expense routes
// =======================

// Add Expense
app.post('/add-expense', (req, res) => {
  if (!req.session.user) return res.redirect('/login.html');
  const { category, amount, expense_date, notes } = req.body;
  const userId = req.session.user.id;

  db.query(
    "INSERT INTO expenses (user_id, category, amount, expense_date, notes) VALUES (?, ?, ?, ?, ?)",
    [userId, category, amount, expense_date, notes],
    (err) => {
      if (err) {
        console.error("❌ Error adding expense:", err);
        return res.send("Error adding expense");
      }
      console.log("✅ Expense added for user:", userId);
      res.redirect('/dashboard.html');
    }
  );
});

// Fetch Expenses
app.get('/expenses', (req, res) => {
  if (!req.session.user) return res.redirect('/login.html');
  const userId = req.session.user.id;

  db.query(
    "SELECT * FROM expenses WHERE user_id = ? ORDER BY expense_date DESC",
    [userId],
    (err, results) => {
      if (err) {
        console.error("❌ Error fetching expenses:", err);
        return res.send("Error fetching expenses");
      }
      res.json(results);
    }
  );
});

// Get Summary
app.get('/summary', (req, res) => {
  if (!req.session.user) return res.redirect('/login.html');
  const userId = req.session.user.id;

  db.query(
    "SELECT SUM(amount) AS total_expenses FROM expenses WHERE user_id = ?",
    [userId],
    (err, results) => {
      if (err) {
        console.error("❌ Error fetching summary:", err);
        return res.send("Error fetching summary");
      }

      const totalExpenses = results[0].total_expenses || 0;
      const totalIncome = 6000; // later replace with real income
      const balance = totalIncome - totalExpenses;

      res.json({
        balance,
        totalIncome,
        totalExpenses
      });
    }
  );
});

// Delete Expense
app.post('/delete-expense/:id', (req, res) => {
  if (!req.session.user) return res.redirect('/login.html');
  const expenseId = req.params.id;
  const userId = req.session.user.id;

  db.query(
    "DELETE FROM expenses WHERE id = ? AND user_id = ?",
    [expenseId, userId],
    (err) => {
      if (err) {
        console.error("❌ Error deleting expense:", err);
        return res.send("Error deleting expense");
      }
      console.log("🗑️ Expense deleted:", expenseId);
      res.redirect('/dashboard.html');
    }
  );
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));



                 // Start server //
 const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(` Server running on http://localhost:${PORT}`));