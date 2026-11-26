// server.js - Express API + serves the front end from /public
require('dotenv').config();
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const pool = require('./db');

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET in .env');
  process.exit(1);
}

const app = express();
app.use(express.json());                                   // read JSON request bodies
app.use(express.static(path.join(__dirname, 'public')));   // serve the website

// ---------- helpers ----------
const makeToken = (user) =>
  jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '30d' });

// Middleware: runs BEFORE protected routes and checks the login token
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in' });
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired, please log in again' });
  }
}

// Wrap async routes so errors reach our error handler
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// ---------- auth routes ----------
app.post('/api/register', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!name || !email.includes('@')) return res.status(400).json({ error: 'Enter a name and a valid email' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

  const hash = await bcrypt.hash(password, 10);            // never store plain passwords!
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, daily_goal',
      [name, email, hash]
    );
    res.status(201).json({ token: makeToken(rows[0]), user: rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'That email is already registered' });
    throw err;
  }
}));

app.post('/api/login', wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) return res.status(401).json({ error: 'Wrong email or password' });

  res.json({
    token: makeToken(user),
    user: { id: user.id, name: user.name, email: user.email, daily_goal: user.daily_goal },
  });
}));

// ---------- protected routes (each user only sees their own rows) ----------
app.get('/api/me', requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, email, daily_goal FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) return res.status(401).json({ error: 'Account not found' });
  res.json(rows[0]);
}));

app.put('/api/goal', requireAuth, wrap(async (req, res) => {
  const goal = Math.round(Number(req.body.daily_goal));
  if (!(goal > 0 && goal < 20000)) return res.status(400).json({ error: 'Enter a sensible goal' });
  await pool.query('UPDATE users SET daily_goal = $1 WHERE id = $2', [goal, req.userId]);
  res.json({ daily_goal: goal });
}));

app.get('/api/meals', requireAuth, wrap(async (req, res) => {
  const date = isDate(req.query.date) ? req.query.date : new Date().toISOString().slice(0, 10);
  const { rows } = await pool.query(
    `SELECT id, name, calories FROM meals
     WHERE user_id = $1 AND eaten_on = $2 ORDER BY created_at`,
    [req.userId, date]
  );
  const total = rows.reduce((sum, m) => sum + m.calories, 0);
  res.json({ date, meals: rows, total });
}));

app.post('/api/meals', requireAuth, wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  const calories = Math.round(Number(req.body.calories));
  const date = isDate(req.body.date) ? req.body.date : new Date().toISOString().slice(0, 10);
  if (!name || !(calories >= 0 && calories < 10000)) return res.status(400).json({ error: 'Enter a food name and calories' });

  const { rows } = await pool.query(
    'INSERT INTO meals (user_id, name, calories, eaten_on) VALUES ($1, $2, $3, $4) RETURNING id, name, calories',
    [req.userId, name, calories, date]
  );
  res.status(201).json(rows[0]);
}));

app.delete('/api/meals/:id', requireAuth, wrap(async (req, res) => {
  // user_id in the WHERE stops people deleting other people's meals
  const result = await pool.query('DELETE FROM meals WHERE id = $1 AND user_id = $2', [req.params.id, req.userId]);
  if (!result.rowCount) return res.status(404).json({ error: 'Meal not found' });
  res.status(204).end();
}));

// ---------- error handler ----------
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Running at http://localhost:${port}`));
