import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Clock } from '../../src/domain/clock.js';
import { ValidationError } from '../../src/domain/errors.js';
import type { SavingsBoxMovementRecord, SavingsBoxRecord } from '../../src/domain/types.js';
import type {
  CreateSavingsBoxInput,
  CreateSavingsMovementInput,
  SavingsBoxRepository,
  UpdateSavingsBoxInput,
} from '../../src/repositories/ports/savings-box-repository.js';
import { SavingsBoxService } from '../../src/services/savings-box-service.js';

class FakeSavingsBoxRepo implements SavingsBoxRepository {
  private boxSeq = 1;
  private movSeq = 1;
  readonly boxes: SavingsBoxRecord[] = [];
  readonly movements: SavingsBoxMovementRecord[] = [];

  list = (includeArchived = false) =>
    includeArchived ? this.boxes : this.boxes.filter((b) => !b.isArchived);

  findById = (id: number) => this.boxes.find((b) => b.id === id) ?? null;

  listMovements = (boxId: number) => this.movements.filter((m) => m.boxId === boxId);

  create(
    input: CreateSavingsBoxInput,
    initialMovement?: CreateSavingsMovementInput,
  ): SavingsBoxRecord {
    const box: SavingsBoxRecord = {
      id: this.boxSeq++,
      ...input,
      isArchived: false,
      createdAt: '',
    };
    this.boxes.push(box);
    if (initialMovement) {
      this.movements.push({
        id: this.movSeq++,
        boxId: box.id,
        ...initialMovement,
        createdAt: '',
      });
    }
    return box;
  }

  update(id: number, input: UpdateSavingsBoxInput): SavingsBoxRecord | null {
    const idx = this.boxes.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    this.boxes[idx] = { ...this.boxes[idx], ...input };
    return this.boxes[idx];
  }

  recordMovementAtomic(
    boxId: number,
    movementInput: CreateSavingsMovementInput,
    nextBalanceCents: number,
  ): { box: SavingsBoxRecord; movement: SavingsBoxMovementRecord } {
    const movement: SavingsBoxMovementRecord = {
      id: this.movSeq++,
      boxId,
      ...movementInput,
      createdAt: '',
    };
    this.movements.push(movement);
    const idx = this.boxes.findIndex((b) => b.id === boxId);
    this.boxes[idx] = { ...this.boxes[idx], currentAmountCents: nextBalanceCents };
    return { box: this.boxes[idx], movement };
  }

  delete(id: number): boolean {
    const idx = this.boxes.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    this.boxes.splice(idx, 1);
    return true;
  }
}

const fakeClock: Clock = {
  todayDateKey: () => '2026-12-07',
  currentMonthKey: () => '2026-12',
  nowIso: () => '2026-12-07T00:00:00.000Z',
};

describe('SavingsBoxService', () => {
  it('cria caixinha, calcula progresso e registra aportes e resgates', () => {
    const repo = new FakeSavingsBoxRepo();
    const service = new SavingsBoxService(repo, fakeClock);

    const box = service.create({
      name: 'Reserva de Emergência',
      targetAmountCents: 1000000,
      initialAmountCents: 200000,
      targetMonth: '2027-07',
    });

    assert.equal(box.progressPercent, 20);
    assert.equal(box.remainingCents, 800000);
    assert.equal(box.monthlySuggestedCents, 100000); // 8 meses (Dez..Jul)

    const afterDeposit = service.recordMovement(box.id, {
      type: 'deposit',
      amountCents: 300000,
    });
    assert.equal(afterDeposit.box.currentAmountCents, 500000);
    assert.equal(afterDeposit.box.progressPercent, 50);

    const afterWithdraw = service.recordMovement(box.id, {
      type: 'withdraw',
      amountCents: 100000,
    });
    assert.equal(afterWithdraw.box.currentAmountCents, 400000);

    assert.throws(
      () =>
        service.recordMovement(box.id, {
          type: 'withdraw',
          amountCents: 500000,
        }),
      ValidationError,
    );
  });
});
