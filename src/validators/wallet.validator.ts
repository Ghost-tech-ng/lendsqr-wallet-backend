import Joi from 'joi';
import { badRequest } from '../errors/app-error';
import {
  FundWalletRequest,
  LoginRequest,
  RegisterRequest,
  TransferRequest,
  WithdrawRequest,
} from '../types';

const amount = Joi.number().positive().precision(2).max(10_000_000).required();

const parse = <T>(schema: Joi.ObjectSchema<T>, data: unknown): T => {
  const { error, value } = schema.validate(data, { stripUnknown: true });
  if (error) {
    throw badRequest(error.details[0].message);
  }
  return value;
};

export const validateRegister = (data: unknown) =>
  parse<RegisterRequest>(
    Joi.object({
      email: Joi.string().email().lowercase().trim().required(),
      password: Joi.string().min(8).required(),
      first_name: Joi.string().trim().required(),
      last_name: Joi.string().trim().required(),
    }),
    data,
  );

export const validateLogin = (data: unknown) =>
  parse<LoginRequest>(
    Joi.object({
      email: Joi.string().email().lowercase().trim().required(),
      password: Joi.string().required(),
    }),
    data,
  );

export const validateFunding = (data: unknown) =>
  parse<FundWalletRequest>(
    Joi.object({ amount, payment_reference: Joi.string().trim().max(100).required() }),
    data,
  );

export const validateTransfer = (data: unknown) =>
  parse<TransferRequest>(
    Joi.object({ recipient_email: Joi.string().email().lowercase().trim().required(), amount }),
    data,
  );

export const validateWithdraw = (data: unknown) =>
  parse<WithdrawRequest>(
    Joi.object({ amount, bank_account: Joi.string().trim().required() }),
    data,
  );
