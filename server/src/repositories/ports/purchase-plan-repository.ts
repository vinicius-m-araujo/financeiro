import type { PlanPriority, PlanStatus, PurchasePlanRecord } from '../../domain/types.js';

export interface CreatePurchasePlanInput {
  name: string;
  estimatedAmountCents: number;
  installmentCount: number;
  creditCardId: number | null;
  categoryId: number | null;
  plannedStartMonth: string;
  priority: PlanPriority;
  isSimulated: boolean;
  notes: string | null;
}

export interface UpdatePurchasePlanInput {
  name?: string;
  estimatedAmountCents?: number;
  installmentCount?: number;
  creditCardId?: number | null;
  categoryId?: number | null;
  plannedStartMonth?: string;
  priority?: PlanPriority;
  isSimulated?: boolean;
  status?: PlanStatus;
  notes?: string | null;
}

export interface PurchasePlanReader {
  list(): PurchasePlanRecord[];
  findById(id: number): PurchasePlanRecord | null;
}

export interface PurchasePlanRepository extends PurchasePlanReader {
  create(input: CreatePurchasePlanInput): PurchasePlanRecord;
  update(id: number, input: UpdatePurchasePlanInput): PurchasePlanRecord | null;
  delete(id: number): boolean;
}
