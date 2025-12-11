# PageTurn

PageTurn is a full-stack reading companion that stores book logs, tracks progress, and calculates reading rates so readers stay motivated.

## Stack

- Node.js + Express API
- SQLite database (local file)
- Vanilla HTML/CSS/JS dashboard

## Getting Started

```bash
cd pageturn
npm install
cp .env.example .env
npm run dev
```

## Environment Variables

Create a `.env` file if you want to override defaults (e.g. `PORT`, `JWT_SECRET`). The app will create a local `pageturn.db` SQLite file automatically on first run.

## Tests

```bash
npm test
```


