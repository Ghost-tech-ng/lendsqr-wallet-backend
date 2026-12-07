import { randomUUID } from 'crypto';
import request from 'supertest';
import app from '../../app';

export const uniqueEmail = (label: string) => `${label}-${randomUUID()}@example.com`;

// Stand-in for the Adjutor Karma API: 404 means "not blacklisted".
export const mockKarma = (status: number) =>
  jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null, { status }));

export const registerUser = async (label: string) => {
  mockKarma(404);
  const email = uniqueEmail(label);
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'password123', first_name: 'Test', last_name: label });
  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { email, id: res.body.user.id as string, token: res.body.token as string };
};

export const fund = (token: string, amount: number, payment_reference: string = randomUUID()) =>
  request(app)
    .post('/api/wallets/fund')
    .set('Authorization', `Bearer ${token}`)
    .send({ amount, payment_reference });

export const balanceOf = async (token: string) => {
  const res = await request(app).get('/api/wallets/balance').set('Authorization', `Bearer ${token}`);
  return res.body.balance as number;
};
