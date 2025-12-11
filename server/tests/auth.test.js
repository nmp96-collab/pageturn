const request = require('supertest');
const app = require('../app');

describe('Auth routes smoke test', () => {
  it('health endpoint works', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });
});


