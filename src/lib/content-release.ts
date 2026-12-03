import type { Item } from "./curriculum";

export function lockedActivityIds(
  items: Item[],
  progress: readonly { itemId: string }[],
  attempts: readonly { itemId: string; passed: boolean; submittedAt: Date | null }[],
) {
  const completed = new Set(progress.map(({ itemId }) => itemId));
  for (const attempt of attempts) {
    if (attempt.passed && attempt.submittedAt) completed.add(attempt.itemId);
  }

  const locked = new Set<string>();
  let prerequisiteIncomplete = false;
  for (const item of items) {
    if (prerequisiteIncomplete) locked.add(item.id);
    if (item.required && !completed.has(item.id)) prerequisiteIncomplete = true;
  }
  return locked;
}
