import { NextFunction, Request, Response } from 'express';
import { requireUser } from '../middleware/auth.middleware';
import WalletService from '../services/wallet.service';
import { validateFunding, validateTransfer, validateWithdraw } from '../validators/wallet.validator';

export class WalletController {
  async getBalance(req: Request, res: Response, next: NextFunction) {
    try {
      const wallet = await WalletService.getWallet(requireUser(req).id);
      return res.json({ balance: wallet.balance, currency: wallet.currency });
    } catch (error) {
      return next(error);
    }
  }

  async fundWallet(req: Request, res: Response, next: NextFunction) {
    try {
      const transaction = await WalletService.fundWallet(requireUser(req).id, validateFunding(req.body));
      return res.status(201).json({ message: 'Wallet funded successfully', transaction });
    } catch (error) {
      return next(error);
    }
  }

  async transfer(req: Request, res: Response, next: NextFunction) {
    try {
      const transaction = await WalletService.transfer(requireUser(req).id, validateTransfer(req.body));
      return res.status(201).json({ message: 'Transfer successful', transaction });
    } catch (error) {
      return next(error);
    }
  }

  async withdraw(req: Request, res: Response, next: NextFunction) {
    try {
      const transaction = await WalletService.withdraw(requireUser(req).id, validateWithdraw(req.body));
      return res.status(201).json({ message: 'Withdrawal successful', transaction });
    } catch (error) {
      return next(error);
    }
  }
}

export default new WalletController();
