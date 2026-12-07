export interface Clock {
  todayDateKey(): string;
  currentMonthKey(): string;
  nowIso(): string;
}

export const systemClock: Clock = {
  todayDateKey(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },
  currentMonthKey(): string {
    return this.todayDateKey().slice(0, 7);
  },
  nowIso(): string {
    return new Date().toISOString();
  },
};
