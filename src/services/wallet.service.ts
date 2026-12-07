import { randomUUID } from 'crypto';
import { Knex } from 'knex';
import db from '../config/database';
import { badRequest, conflict, notFound } from '../errors/app-error';
import {
  FundWalletRequest,
  Transaction,
  TransactionMetadata,
  TransferRequest,
  Wallet,
  WithdrawRequest,
} from '../types';

interface WalletRow extends Omit<Wallet, 'balance'> {
  balance: string | number;
}

const toWallet = (row: WalletRow): Wallet => ({ ...row, balance: Number(row.balance) });

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: string }).code === 'ER_DUP_ENTRY';

export class WalletService {
  constructor(private readonly db: Knex) {}

  async createWallet(userId: string, trx: Knex.Transaction): Promise<Wallet> {
    const wallet: Wallet = {
      id: randomUUID(),
      user_id: userId,
      balance: 0,
      currency: 'NGN',
      status: 'active',
    };
    await trx('wallets').insert(wallet);
    return wallet;
  }

  async getWallet(userId: string): Promise<Wallet> {
    const row = await this.db<WalletRow>('wallets').where({ user_id: userId }).first();
    if (!row) {
      throw notFound('Wallet not found');
    }
    return toWallet(row);
  }

  async fundWallet(userId: string, { amount, payment_reference }: FundWalletRequest): Promise<Transaction> {
    try {
      return await this.db.transaction(async (trx) => {
        const wallet = await this.lockWallet(trx, userId);
        await this.adjustBalance(trx, wallet.id, amount);
        return this.record(trx, wallet.id, 'credit', amount, `FUND-${payment_reference}`, {
          source: 'wallet_funding',
          payment_reference,
        });
      });
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw conflict('Payment reference has already been used');
      }
      throw error;
    }
  }

  async transfer(userId: string, { recipient_email, amount }: TransferRequest): Promise<Transaction> {
    return this.db.transaction(async (trx) => {
      const recipient = await trx('users').where({ email: recipient_email }).first('id');
      if (!recipient) {
        throw notFound('Recipient not found');
      }
      if (recipient.id === userId) {
        throw badRequest('Cannot transfer to your own wallet');
      }

      // Lock both wallets in a fixed order so concurrent opposite transfers cannot deadlock.
      const [first, second] = [userId, recipient.id as string].sort();
      const locked = new Map<string, Wallet>();
      for (const id of [first, second]) {
        locked.set(id, await this.lockWallet(trx, id));
      }
      const sender = locked.get(userId) as Wallet;
      const receiver = locked.get(recipient.id) as Wallet;

      if (sender.balance < amount) {
        throw badRequest('Insufficient funds');
      }

      const reference = `TRF-${randomUUID()}`;
      await this.adjustBalance(trx, sender.id, -amount);
      await this.adjustBalance(trx, receiver.id, amount);
      await this.record(trx, receiver.id, 'credit', amount, `${reference}-CR`, {
        sender_wallet_id: sender.id,
      });
      return this.record(trx, sender.id, 'debit', amount, reference, {
        recipient_wallet_id: receiver.id,
        recipient_email,
      });
    });
  }

  async withdraw(userId: string, { amount, bank_account }: WithdrawRequest): Promise<Transaction> {
    return this.db.transaction(async (trx) => {
      const wallet = await this.lockWallet(trx, userId);
      if (wallet.balance < amount) {
        throw badRequest('Insufficient funds');
      }
      await this.adjustBalance(trx, wallet.id, -amount);
      return this.record(trx, wallet.id, 'debit', amount, `WTH-${randomUUID()}`, {
        bank_account,
        withdrawal_type: 'bank_transfer',
      });
    });
  }

  private async lockWallet(trx: Knex.Transaction, userId: string): Promise<Wallet> {
    const row = await trx<WalletRow>('wallets').where({ user_id: userId }).forUpdate().first();
    if (!row) {
      throw notFound('Wallet not found');
    }
    return toWallet(row);
  }

  private async adjustBalance(trx: Knex.Transaction, walletId: string, delta: number): Promise<void> {
    await trx('wallets')
      .where({ id: walletId })
      .update({ balance: trx.raw('balance + ?', [delta]), updated_at: trx.fn.now() });
  }

  private async record(
    trx: Knex.Transaction,
    walletId: string,
    type: Transaction['type'],
    amount: number,
    reference: string,
    metadata: TransactionMetadata,
  ): Promise<Transaction> {
    const transaction: Transaction = {
      id: randomUUID(),
      wallet_id: walletId,
      type,
      amount,
      status: 'completed',
      reference,
      metadata,
    };
    await trx('transactions').insert({ ...transaction, metadata: JSON.stringify(metadata) });
    return transaction;
  }
}

export default new WalletService(db);
