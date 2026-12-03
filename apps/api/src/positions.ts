import { BadRequestException } from '@nestjs/common';
import { generateKeyBetween } from '@kanban/shared';

type Row = { position: string } | null;

/** Position after `last`, the current last row; for add. */
export function positionAtEnd(last: Row) {
  // shortcut: two concurrent adds can get the same key and tie in order; add a unique index + retry if that matters.
  return generateKeyBetween(last?.position ?? null, null);
}

/**
 * Position between the neighbours `beforeId` and `afterId`; for Move (ADR 0004).
 * `find` returns a neighbour only when it is a valid one; otherwise 400 with `invalid`.
 */
export async function positionBetween(
  find: (id: string) => Promise<Row>,
  input: { beforeId?: string | null; afterId?: string | null },
  invalid: string,
) {
  const neighbour = async (id: string | null | undefined) => {
    if (!id) return null;
    const n = await find(id);
    if (!n) throw new BadRequestException(invalid);
    return n.position;
  };
  const before = await neighbour(input.beforeId);
  const after = await neighbour(input.afterId);
  // fractional-indexing silently swaps out-of-order keys, so check here.
  if (before && after && before >= after)
    throw new BadRequestException('beforeId must come before afterId');
  return generateKeyBetween(before, after);
}
