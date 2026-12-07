import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Knex } from 'knex';
import db from '../config/database';
import { conflict, unauthorized } from '../errors/app-error';
import { LoginRequest, PublicUser, RegisterRequest, User } from '../types';
import walletService, { WalletService } from './wallet.service';

interface AuthResult {
  user: PublicUser;
  token: string;
}

const signToken = (user: Pick<User, 'id' | 'email'>): string =>
  jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET as string, { expiresIn: '24h' });

export class AuthService {
  constructor(private readonly db: Knex, private readonly wallets: WalletService) {}

  async register(data: RegisterRequest): Promise<AuthResult> {
    const existing = await this.db('users').where({ email: data.email }).first('id');
    if (existing) {
      throw conflict('Email is already registered');
    }

    const user: User = {
      id: randomUUID(),
      email: data.email,
      password: await bcrypt.hash(data.password, 10),
      first_name: data.first_name,
      last_name: data.last_name,
    };

    // User and wallet are created atomically: no account can exist without a wallet.
    await this.db.transaction(async (trx) => {
      await trx('users').insert(user);
      await this.wallets.createWallet(user.id, trx);
    });

    const { password: _password, ...publicUser } = user;
    return { user: publicUser, token: signToken(user) };
  }

  async login({ email, password }: LoginRequest): Promise<AuthResult> {
    const user: User | undefined = await this.db('users').where({ email }).first();
    // Same message for unknown email and wrong password so the endpoint cannot be used to enumerate accounts.
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw unauthorized('Invalid email or password');
    }

    const { password: _password, ...publicUser } = user;
    return { user: publicUser, token: signToken(user) };
  }
}

export default new AuthService(db, walletService);
