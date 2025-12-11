const express = require('express');
const db = require('../db/sqlite');
const requireAuth = require('../middleware/requireAuth');
const { calculatePercentComplete, calculateReadingRate } = require('../services/readingMetrics');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const user = db
      .prepare('SELECT id, username, email, favorite_genre FROM users WHERE id = ?')
      .get(req.user.id);

    const currentBooksRaw = db
      .prepare(
        `SELECT b.*,
                (SELECT rating
                 FROM reviews r
                 WHERE r.book_id = b.id
                 ORDER BY datetime(r.created_at) DESC
                 LIMIT 1) AS rating
         FROM books b
         WHERE b.user_id = ? AND b.status = 'reading'`
      )
      .all(req.user.id);

    const finishedBooksRaw = db
      .prepare(
        `SELECT b.*,
                (SELECT rating
                 FROM reviews r
                 WHERE r.book_id = b.id
                 ORDER BY datetime(r.created_at) DESC
                 LIMIT 1) AS rating
         FROM books b
         WHERE b.user_id = ? AND b.status = 'finished'`
      )
      .all(req.user.id);

    const currentBooks = currentBooksRaw.map((book) => ({
      ...book,
      percentComplete: calculatePercentComplete(book.current_page, book.total_pages),
      readingRate: calculateReadingRate(book.start_page, book.current_page, book.start_date),
    }));

    const finishedBooks = finishedBooksRaw.map((book) => ({
      ...book,
      percentComplete: calculatePercentComplete(book.current_page, book.total_pages),
      readingRate: calculateReadingRate(book.start_page, book.current_page, book.start_date),
    }));

    res.json({ user, currentBooks, finishedBooks });
  } catch (err) {
    next(err);
  }
});

module.exports = router;


