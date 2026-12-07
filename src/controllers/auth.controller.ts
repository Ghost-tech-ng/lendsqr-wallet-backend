import { NextFunction, Request, Response } from 'express';
import AuthService from '../services/auth.service';
import { validateLogin, validateRegister } from '../validators/wallet.validator';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.register(validateRegister(req.body));
      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.login(validateLogin(req.body));
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  }
}

export default new AuthController();
