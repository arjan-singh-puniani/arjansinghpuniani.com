import { z } from "zod";
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  category: z.enum(["Research collaboration", "Medical-device development", "Speaking or teaching", "Neurotechnology", "Motorsport medicine", "Media", "Other"]),
  message: z.string().trim().min(20, "Please provide at least 20 characters.").max(4000),
  website: z.string().optional().default("")
});
export type ContactInput = z.infer<typeof contactSchema>;
