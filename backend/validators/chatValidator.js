import { z } from "zod";

export const sendMessageSchema = z
  .object({
    prompt: z
      .string({ required_error: "Prompt is required" })
      .trim()
      .min(1, "Prompt cannot be empty"),
    chatId: z.string().trim().optional(),
    model: z.string().trim().min(1).optional(),
  })
  .refine((data) => data.chatId || data.model, {
    message: "Model is required when starting a new chat",
    path: ["model"],
  });