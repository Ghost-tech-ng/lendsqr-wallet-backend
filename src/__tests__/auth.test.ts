import request from 'supertest';
import app from '../app';
import db from '../config/database';
import { balanceOf, mockKarma, registerUser, uniqueEmail } from './support/helpers';

afterEach(() => jest.restoreAllMocks());
afterAll(() => db.destroy());

describe('POST /api/auth/register', () => {
  it('creates the user with an empty NGN wallet and returns a token', async () => {
    const user = await registerUser('register');

    expect(user.token).toEqual(expect.any(String));
    const res = await request(app).get('/api/wallets/balance').set('Authorization', `Bearer ${user.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ balance: 0, currency: 'NGN' });
  });

  it('never returns the password hash', async () => {
    mockKarma(404);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: uniqueEmail('nopw'), password: 'password123', first_name: 'A', last_name: 'B' });

    expect(res.status).toBe(201);
    expect(res.body.user).not.toHaveProperty('password');
  });

  it('rejects users on the Karma blacklist', async () => {
    mockKarma(200);
    const email = uniqueEmail('blacklisted');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'password123', first_name: 'Bad', last_name: 'Actor' });

    expect(res.status).toBe(403);
    expect(await db('users').where({ email }).first()).toBeUndefined();
  });

  it('fails closed when the Karma API is unavailable', async () => {
    mockKarma(500);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: uniqueEmail('outage'), password: 'password123', first_name: 'A', last_name: 'B' });

    expect(res.status).toBe(503);
  });

  it('rejects a duplicate email', async () => {
    const user = await registerUser('dupe');
    mockKarma(404);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: user.email, password: 'password123', first_name: 'A', last_name: 'B' });

    expect(res.status).toBe(409);
  });

  it('validates the request body', async () => {
    mockKarma(404);
    const res = await request(app).post('/api/auth/register').send({ email: 'not-an-email', password: 'x' });

    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a working token for valid credentials', async () => {
    const user = await registerUser('login');
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'password123' });

    expect(res.status).toBe(200);
    expect(await balanceOf(res.body.token)).toBe(0);
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const user = await registerUser('badlogin');
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: user.email, password: 'nope-nope' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: uniqueEmail('ghost'), password: 'password123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});
