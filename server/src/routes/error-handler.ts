import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError, type ZodType } from 'zod';
import { DomainError, ValidationError } from '../domain/errors.js';

export function handleAppError(err: unknown, c: Context): Response {
  if (err instanceof DomainError) {
    return c.json(
      {
        error: err.message,
        code: err.code,
      },
      err.statusCode as ContentfulStatusCode,
    );
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const field = firstIssue?.path.join('.') || 'payload';
    return c.json(
      {
        error: `Dados inválidos (${field}): ${firstIssue?.message ?? 'verifique os campos enviados.'}`,
        code: 'VALIDATION_ERROR',
      },
      400,
    );
  }

  console.error('Erro inesperado na API:', err);
  return c.json(
    {
      error: 'Erro interno do servidor.',
      code: 'INTERNAL_ERROR',
    },
    500,
  );
}

export async function parseJsonBody<T>(c: Context, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new ValidationError('Corpo JSON inválido.');
  }
  return schema.parse(raw);
}

export function parseIdParam(rawId: string, label = 'ID'): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError(`${label} inválido.`);
  }
  return id;
}
