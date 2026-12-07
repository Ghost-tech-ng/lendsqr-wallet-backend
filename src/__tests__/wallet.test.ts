import { randomUUID } from 'crypto';
import request from 'supertest';
import app from '../app';
import db from '../config/database';
import { balanceOf, fund, registerUser } from './support/helpers';

afterEach(() => jest.restoreAllMocks());
afterAll(() => db.destroy());

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('authentication guard', () => {
  it('rejects requests without a token', async () => {
    expect((await request(app).get('/api/wallets/balance')).status).toBe(401);
  });

  it('rejects a forged token', async () => {
    const res = await request(app).get('/api/wallets/balance').set(auth('not.a.jwt'));
    expect(res.status).toBe(401);
  });
});

describe('POST /api/wallets/fund', () => {
  it('credits the wallet and records a credit transaction', async () => {
    const user = await registerUser('fund');
    const res = await fund(user.token, 1500.5);

    expect(res.status).toBe(201);
    expect(res.body.transaction).toMatchObject({ type: 'credit', amount: 1500.5, status: 'completed' });
    expect(await balanceOf(user.token)).toBe(1500.5);
  });

  it('is idempotent on payment_reference', async () => {
    const user = await registerUser('idempotent');
    const reference = `PAY-${randomUUID()}`;
    const first = await fund(user.token, 1000, reference);
    const replay = await fund(user.token, 1000, reference);

    expect(first.status).toBe(201);
    expect(replay.status).toBe(409);
    expect(await balanceOf(user.token)).toBe(1000);
  });

  it('rejects non-positive amounts', async () => {
    const user = await registerUser('negative');
    expect((await fund(user.token, -50)).status).toBe(400);
    expect((await fund(user.token, 0)).status).toBe(400);
  });
});

describe('POST /api/wallets/transfer', () => {
  it('moves funds between wallets and writes both ledger entries', async () => {
    const sender = await registerUser('sender');
    const recipient = await registerUser('recipient');
    await fund(sender.token, 2000);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(sender.token))
      .send({ recipient_email: recipient.email, amount: 750 });

    expect(res.status).toBe(201);
    expect(await balanceOf(sender.token)).toBe(1250);
    expect(await balanceOf(recipient.token)).toBe(750);

    const ref = res.body.transaction.reference as string;
    const entries = await db('transactions').whereIn('reference', [ref, `${ref}-CR`]).orderBy('type');
    expect(entries.map((e) => e.type)).toEqual(['credit', 'debit']);
  });

  it('fails with insufficient funds and leaves both balances untouched', async () => {
    const sender = await registerUser('broke');
    const recipient = await registerUser('payee');
    await fund(sender.token, 100);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(sender.token))
      .send({ recipient_email: recipient.email, amount: 1_000_000 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Insufficient funds' });
    expect(await balanceOf(sender.token)).toBe(100);
    expect(await balanceOf(recipient.token)).toBe(0);
  });

  it('rejects an unknown recipient', async () => {
    const sender = await registerUser('lonely');
    await fund(sender.token, 100);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(sender.token))
      .send({ recipient_email: 'nobody-here@example.com', amount: 10 });

    expect(res.status).toBe(404);
  });

  it('rejects a transfer to yourself', async () => {
    const user = await registerUser('self');
    await fund(user.token, 100);

    const res = await request(app)
      .post('/api/wallets/transfer')
      .set(auth(user.token))
      .send({ recipient_email: user.email, amount: 10 });

    expect(res.status).toBe(400);
  });

  it('never overdraws under concurrent transfers', async () => {
    const sender = await registerUser('race');
    const recipient = await registerUser('race-payee');
    await fund(sender.token, 100);

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post('/api/wallets/transfer')
          .set(auth(sender.token))
          .send({ recipient_email: recipient.email, amount: 60 }),
      ),
    );

    expect(attempts.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await balanceOf(sender.token)).toBe(40);
    expect(await balanceOf(recipient.token)).toBe(60);
  });
});

describe('POST /api/wallets/withdraw', () => {
  it('debits the wallet', async () => {
    const user = await registerUser('withdraw');
    await fund(user.token, 1000);

    const res = await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(user.token))
      .send({ amount: 400, bank_account: '0123456789' });

    expect(res.status).toBe(201);
    expect(res.body.transaction.type).toBe('debit');
    expect(await balanceOf(user.token)).toBe(600);
  });

  it('refuses to overdraw', async () => {
    const user = await registerUser('overdraw');
    const res = await request(app)
      .post('/api/wallets/withdraw')
      .set(auth(user.token))
      .send({ amount: 1, bank_account: '0123456789' });

    expect(res.status).toBe(400);
  });
});

describe('GET /health', () => {
  it('reports the database as up', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });
});
