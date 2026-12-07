import type {
  SavingsBoxMovementRecord,
  SavingsBoxRecord,
  SavingsMovementType,
} from '../../domain/types.js';

export interface CreateSavingsBoxInput {
  name: string;
  targetAmountCents: number;
  currentAmountCents: number;
  targetMonth: string | null;
  color: string;
  notes: string | null;
}

export interface UpdateSavingsBoxInput {
  name?: string;
  targetAmountCents?: number;
  targetMonth?: string | null;
  color?: string;
  notes?: string | null;
  isArchived?: boolean;
}

export interface CreateSavingsMovementInput {
  type: SavingsMovementType;
  amountCents: number;
  movementDate: string;
  notes: string | null;
}

export interface SavingsBoxRepository {
  list(includeArchived?: boolean): SavingsBoxRecord[];
  findById(id: number): SavingsBoxRecord | null;
  listMovements(boxId: number): SavingsBoxMovementRecord[];
  create(input: CreateSavingsBoxInput, initialMovement?: CreateSavingsMovementInput): SavingsBoxRecord;
  update(id: number, input: UpdateSavingsBoxInput): SavingsBoxRecord | null;
  recordMovementAtomic(
    boxId: number,
    movement: CreateSavingsMovementInput,
    nextBalanceCents: number,
  ): { box: SavingsBoxRecord; movement: SavingsBoxMovementRecord };
  delete(id: number): boolean;
}
