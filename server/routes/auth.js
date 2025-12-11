const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const db = require('../db/sqlite');
const { signAccessToken, signRefreshToken, verifyToken } = require('../utils/tokens');

const router = express.Router();

const signupValidators = [
  body('username').isLength({ min: 3 }),
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  body('favoriteGenre').optional().isLength({ max: 80 }),
];

router.post('/register', signupValidators, async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }

  const { username, email, password, favoriteGenre } = req.body;

  try {
    const existing = db.prepare('SELECT id FROM users WHERE email = ? OR username = ?').get(email, username);
    if (existing) {
      return res.status(409).json({ error: 'User already exists' });
    }

    const hash = await bcrypt.hash(password, 10);
    const id = crypto.randomUUID();

    db.prepare(
      `INSERT INTO users (id, username, email, password_hash, favorite_genre)
       VALUES (?,?,?,?,?)`
    ).run(id, username, email, hash, favoriteGenre || null);

    const user = db
      .prepare('SELECT id, username, email, favorite_genre FROM users WHERE id = ?')
      .get(id);
    const accessToken = signAccessToken({ id: user.id, username });
    const refreshToken = signRefreshToken({ id: user.id });

    const sessionId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO sessions (id, user_id, refresh_token, user_agent)
       VALUES (?,?,?,?)`
    ).run(sessionId, user.id, refreshToken, req.get('user-agent'));

    res
      .cookie('accessToken', accessToken, { httpOnly: true, sameSite: 'lax' })
      .cookie('refreshToken', refreshToken, { httpOnly: true, sameSite: 'lax' })
      .status(201)
      .json({ user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', [body('email').isEmail(), body('password').notEmpty()], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }

  const { email, password } = req.body;

  try {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const accessToken = signAccessToken({ id: user.id, username: user.username });
    const refreshToken = signRefreshToken({ id: user.id });

    const sessionId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO sessions (id, user_id, refresh_token, user_agent) VALUES (?,?,?,?)'
    ).run(sessionId, user.id, refreshToken, req.get('user-agent'));

    res
      .cookie('accessToken', accessToken, { httpOnly: true, sameSite: 'lax' })
      .cookie('refreshToken', refreshToken, { httpOnly: true, sameSite: 'lax' })
      .json({ user: { id: user.id, username: user.username, email: user.email, favorite_genre: user.favorite_genre } });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  const refreshToken = req.cookies?.refreshToken || req.body.refreshToken;
  if (!refreshToken) {
    return res.status(401).json({ error: 'Missing refresh token' });
  }
  try {
    const decoded = verifyToken(refreshToken);
    const accessToken = signAccessToken({ id: decoded.id });
    res.cookie('accessToken', accessToken, { httpOnly: true, sameSite: 'lax' }).json({ accessToken });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  const refreshToken = req.cookies?.refreshToken;
  try {
    if (refreshToken) {
      db.prepare('DELETE FROM sessions WHERE refresh_token = ?').run(refreshToken);
    }
    res.clearCookie('accessToken').clearCookie('refreshToken').json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;


