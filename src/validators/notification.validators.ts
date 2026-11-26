import { z } from "zod";

// GET /api/notifications?page=&limit=&unread=
export const listNotificationsQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    unread: z.enum(["true", "false"]).optional(),
  })
  .strict();
