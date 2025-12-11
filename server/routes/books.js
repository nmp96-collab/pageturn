const express = require('express');
const { body, validationResult } = require('express-validator');
const crypto = require('crypto');
const db = require('../db/sqlite');
const requireAuth = require('../middleware/requireAuth');
const { calculatePercentComplete, calculateReadingRate } = require('../services/readingMetrics');

const router = express.Router();

// Require a logged-in user so books are scoped per account.
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const rows = db
      .prepare(
        `SELECT b.*, r.rating AS rating
         FROM books b
         LEFT JOIN reviews r ON r.book_id = b.id
         WHERE b.status = 'reading' AND b.user_id = ?`
      )
      .all(req.user.id);
    res.json({ books: rows });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  [
    body('title').isLength({ min: 1 }),
    body('totalPages').isInt({ min: 1 }),
    body('targetDate').optional().isISO8601(),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }

    const { title, totalPages, startPage = 1, targetDate } = req.body;

    try {
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO books (id, user_id, title, total_pages, start_page, current_page, target_date)
         VALUES (?,?,?,?,?,?,?)`
      ).run(id, req.user.id, title, totalPages, startPage, startPage, targetDate || null);

      const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
      res.status(201).json({ book });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:bookId/progress',
  [body('page').isInt({ min: 1 })],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }
    const { bookId } = req.params;
    const { page } = req.body;
    try {
      const book = db
        .prepare('SELECT * FROM books WHERE id = ? AND user_id = ?')
        .get(bookId, req.user.id);
      if (!book) {
        return res.status(404).json({ error: 'Book not found' });
      }

      db.prepare('UPDATE books SET current_page = ? WHERE id = ?').run(page, bookId);
      db.prepare('INSERT INTO reading_logs (id, book_id, page) VALUES (?,?,?)').run(
        crypto.randomUUID(),
        bookId,
        page
      );

      const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(bookId);
      const percent = calculatePercentComplete(page, book.total_pages);
      const rate = calculateReadingRate(book.start_page, page, book.start_date);
      res.json({ book: updated, stats: { percent, rate } });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:bookId/finish', async (req, res, next) => {
  const { bookId } = req.params;
  try {
    db.prepare(
      `UPDATE books SET status = 'finished', current_page = total_pages
       WHERE id = ? AND user_id = ?`
    ).run(bookId, req.user.id);

    const updated = db
      .prepare('SELECT * FROM books WHERE id = ? AND user_id = ?')
      .get(bookId, req.user.id);
    if (!updated) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.json({ book: updated });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:bookId/review',
  [body('rating').isInt({ min: 1, max: 5 }), body('notes').optional().isLength({ max: 500 })],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ errors: errors.array() });
    }
    const { bookId } = req.params;
    const { rating, notes } = req.body;
    try {
      const book = db
        .prepare('SELECT id FROM books WHERE id = ? AND user_id = ?')
        .get(bookId, req.user.id);
      if (!book) {
        return res.status(404).json({ error: 'Book not found' });
      }

      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO reviews (id, book_id, rating, notes)
         VALUES (?,?,?,?)`
      ).run(id, bookId, rating, notes || null);

      const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
      res.status(201).json({ review });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;


