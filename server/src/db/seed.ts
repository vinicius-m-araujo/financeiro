import { count } from 'drizzle-orm';
import { db } from './index.js';
import { categories } from './schema.js';

const DEFAULT_CATEGORIES: Array<{
  name: string;
  type: 'income' | 'expense' | 'both';
  color: string;
}> = [
  { name: 'Salário', type: 'income', color: '#10b981' },
  { name: 'Renda Extra', type: 'income', color: '#14b8a6' },
  { name: 'Moradia', type: 'expense', color: '#6366f1' },
  { name: 'Alimentação', type: 'expense', color: '#f59e0b' },
  { name: 'Transporte', type: 'expense', color: '#3b82f6' },
  { name: 'Saúde', type: 'expense', color: '#ef4444' },
  { name: 'Assinaturas', type: 'expense', color: '#8b5cf6' },
  { name: 'Lazer', type: 'expense', color: '#ec4899' },
  { name: 'Compras', type: 'expense', color: '#f97316' },
  { name: 'Outros', type: 'both', color: '#64748b' },
];

export function seedDefaultCategories(): void {
  const [{ total }] = db.select({ total: count() }).from(categories).all();
  if (total > 0) {
    return;
  }

  db.insert(categories)
    .values(
      DEFAULT_CATEGORIES.map((category) => ({
        ...category,
        isDefault: true,
      })),
    )
    .run();
}
