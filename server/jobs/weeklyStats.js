const cron = require('node-cron');
const fetch = require('node-fetch');
const db = require('../db/sqlite');

async function collectWeeklyStats(userId) {
  const logs = db
    .prepare(
      `SELECT l.page, l.logged_at, b.total_pages, b.title
       FROM reading_logs l
       JOIN books b ON b.id = l.book_id
       WHERE b.user_id = ? AND datetime(l.logged_at) >= datetime('now', '-7 day')
       ORDER BY datetime(l.logged_at) ASC`
    )
    .all(userId);

  if (!logs.length) return null;

  const pages = logs.map((row) => row.page);
  const delta = pages[pages.length - 1] - pages[0];
  const rate = Number((delta / 7).toFixed(2));
  return { rate, latestBook: logs[logs.length - 1].title };
}

async function sendEmailNotification({ email, username }, stats) {
  if (!process.env.EMAILJS_ENDPOINT || !process.env.EMAILJS_KEY) return;

  await fetch(process.env.EMAILJS_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.EMAILJS_KEY}`,
    },
    body: JSON.stringify({
      to: email,
      template: 'weekly-stats',
      data: {
        username,
        pagesPerDay: stats.rate,
        featuredBook: stats.latestBook,
      },
    }),
  });
}

async function processUsers() {
  const users = db.prepare('SELECT id, username, email FROM users').all();
  for (const user of users) {
    const stats = await collectWeeklyStats(user.id);
    if (stats) {
      await sendEmailNotification(user, stats);
    }
  }
}

function scheduleWeeklyJob() {
  cron.schedule('0 9 * * MON', () => {
    processUsers().catch((err) => console.error('Weekly stats job failed', err));
  });
}

module.exports = { scheduleWeeklyJob, processUsers };


