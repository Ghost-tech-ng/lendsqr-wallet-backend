export interface User {
  id: string;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  created_at?: Date;
  updated_at?: Date;
}

export type PublicUser = Omit<User, 'password'>;

export interface AuthUser {
  id: string;
  email: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  currency: string;
  status: 'active' | 'inactive';
  created_at?: Date;
  updated_at?: Date;
}

export type TransactionMetadata = Record<string, string | number | boolean | null>;

export interface Transaction {
  id: string;
  wallet_id: string;
  type: 'credit' | 'debit';
  amount: number;
  status: 'pending' | 'completed' | 'failed';
  reference: string;
  metadata?: TransactionMetadata;
  created_at?: Date;
  updated_at?: Date;
}

export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TransferRequest {
  recipient_email: string;
  amount: number;
}

export interface WithdrawRequest {
  amount: number;
  bank_account: string;
}

export interface FundWalletRequest {
  amount: number;
  payment_reference: string;
}
