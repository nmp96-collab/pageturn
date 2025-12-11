function calculatePercentComplete(currentPage, totalPages) {
  if (!totalPages || totalPages === 0) return 0;
  return Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100)));
}

function calculateReadingRate(startPage, currentPage, startDate, currentDate = new Date()) {
  const start = new Date(startDate);
  const now = new Date(currentDate);
  if (Number.isNaN(start.getTime())) return 0;

  const elapsedMs = now - start;
  // Treat anything under a day as one day so new books don't show 0 forever.
  const days = Math.max(1, elapsedMs / (1000 * 60 * 60 * 24));
  if (currentPage <= startPage) return 0;
  return Number(((currentPage - startPage) / days).toFixed(2));
}

module.exports = { calculatePercentComplete, calculateReadingRate };


