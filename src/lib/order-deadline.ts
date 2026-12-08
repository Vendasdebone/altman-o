/** Settings are opt-in; a null timeout never expires an order. */
export function orderDeadline(createdAt: string, hours: number | null | undefined): Date | null {
  const created = Date.parse(createdAt);
  if (!hours || !Number.isFinite(created)) return null;
  return new Date(created + hours * 3_600_000);
}
