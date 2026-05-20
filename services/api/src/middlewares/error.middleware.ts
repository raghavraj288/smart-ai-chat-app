import { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { ENV } from '../config/env';

export const globalErrorHandler: ErrorRequestHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const statusCode = error.statusCode || 500;
  const message = error.message || 'An unexpected operational failure occurred.';

  console.error(`🚨 [SYSTEM ERROR EVENT]: ${error.stack || error}`);

  res.status(statusCode).json({
    status: 'error',
    error: {
      message,
      ...(ENV.NODE_ENV === 'development' && { stack: error.stack })
    }
  });
};