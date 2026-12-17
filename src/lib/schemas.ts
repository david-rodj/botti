import { z } from "zod";

const isoUtcSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value).toISOString().replace(".000Z", "Z"));

export const filterPatchSchema = z
  .object({
    from: isoUtcSchema.nullable(),
    to: isoUtcSchema.nullable(),
    hours: z.array(z.number().int().min(0).max(23)).max(24),
    weekdays: z.array(z.number().int().min(1).max(7)).max(7),
    dayType: z.enum(["all", "weekday", "weekend"]),
  })
  .partial()
  .strict();

export const filterStateSchema = z
  .object({
    from: isoUtcSchema.nullable(),
    to: isoUtcSchema.nullable(),
    hours: z.array(z.number().int().min(0).max(23)).max(24),
    weekdays: z.array(z.number().int().min(1).max(7)).max(7),
    dayType: z.enum(["all", "weekday", "weekend"]),
  })
  .strict();

export const chatRequestSchema = z
  .object({
    messages: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(1200),
          })
          .strict(),
      )
      .min(1)
      .max(4)
      .refine((messages) => messages[messages.length - 1]?.role === "user", {
        message: "El último mensaje debe ser del usuario",
      })
      .refine(
        (messages) =>
          messages.every(
            (message, index) =>
              index === 0 || message.role !== messages[index - 1]?.role,
          ),
        { message: "Los roles del historial deben alternarse" },
      )
      .refine(
        (messages) =>
          messages.reduce(
            (total, message) => total + message.content.length,
            0,
          ) <= 4000,
        { message: "El historial supera el máximo de caracteres" },
      ),
    filters: filterStateSchema,
  })
  .strict();

const withOptionalFilters = {
  filters: filterPatchSchema.optional(),
};

export const kpiArgsSchema = z.object(withOptionalFilters).strict();

export const timeseriesArgsSchema = z
  .object({
    ...withOptionalFilters,
    maxPoints: z.number().int().min(8).max(96).optional(),
  })
  .strict();

export const patternsArgsSchema = z
  .object({
    ...withOptionalFilters,
    dimension: z.enum(["hour", "weekday", "day_type"]).optional(),
  })
  .strict();

export const anomaliesArgsSchema = z
  .object({
    ...withOptionalFilters,
    kind: z.enum(["drop_rebound", "single"]).optional(),
    limit: z.number().int().min(1).max(5).optional(),
  })
  .strict();

export const qualityArgsSchema = z
  .object({
    section: z.enum(["summary", "gaps", "conflicts", "files"]).optional(),
  })
  .strict();
