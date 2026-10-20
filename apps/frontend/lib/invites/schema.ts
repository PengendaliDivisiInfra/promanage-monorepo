import { z } from 'zod';

export const ProjectRoleSchema = z.enum(['owner', 'member', 'viewer']);

export const CreateInviteSchema = z.object({
  project_id: z.string().uuid(),
  email: z.string().email().optional().or(z.literal('')),
  role: ProjectRoleSchema.default('member'),
  expires_in_days: z.coerce.number().int().min(1).max(90).default(14),
});

export const AcceptInviteSchema = z.object({
  token: z.string().min(16).max(128),
});

export type ProjectRole = z.infer<typeof ProjectRoleSchema>;
export type CreateInviteInput = z.infer<typeof CreateInviteSchema>;
