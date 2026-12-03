import { z } from 'zod';

// Lives here, not in board.ts, so board.ts can import this file without a cycle.
export const BoardRoleSchema = z.enum(['OWNER', 'EDITOR']);

export type BoardRole = z.infer<typeof BoardRoleSchema>;

/** One Board Member of a Board, with their role on it. */
export const BoardMemberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.email(),
  role: BoardRoleSchema,
});

export type BoardMember = z.infer<typeof BoardMemberSchema>;

export const BoardMemberListSchema = z.array(BoardMemberSchema);

/** Body of Add Board Member: the email of an existing User. */
export const AddBoardMemberInputSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
});

export type AddBoardMemberInput = z.infer<typeof AddBoardMemberInputSchema>;
