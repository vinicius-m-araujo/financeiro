import path from 'node:path';

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databasePath: path.resolve(
    process.env.DATABASE_PATH ?? path.resolve(import.meta.dirname, '../../../data/financeiro.db'),
  ),
  clientDistPath: path.resolve(
    process.env.CLIENT_DIST_PATH ?? path.resolve(import.meta.dirname, '../../client/dist'),
  ),
};
