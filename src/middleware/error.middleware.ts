import type { NextFunction, Request, Response } from 'express';

export function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction
){
    console.error('Error no controlado:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
}