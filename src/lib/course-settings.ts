import { z } from "zod";

export const certificateBackgroundMaxBytes = 400_000;
const certificatePosition = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  size: z.number().min(1).max(10),
});
const certificateBackground = z.object({
  image: z
    .string()
    .max(Math.ceil(certificateBackgroundMaxBytes / 3) * 4 + 23)
    .regex(
      /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/|webp;base64,[A-Za-z0-9+/]{16})[A-Za-z0-9+/]*={0,2}$/,
    )
    .refine((image) => {
      const prefix = "data:image/webp;base64,";
      if (!image.startsWith(prefix)) return true;
      const header = image.slice(prefix.length, prefix.length + 16);
      if (!/^[A-Za-z0-9+/]{16}$/.test(header)) return false;
      const decoded = atob(header);
      return decoded.startsWith("RIFF") && decoded.slice(8) === "WEBP";
    }, "Invalid WebP certificate background."),
  name: certificatePosition,
  date: certificatePosition,
});
export type CertificateBackground = z.infer<typeof certificateBackground>;

export const courseThumbnailSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (
      !value ||
      /^\/course-thumbnails\/[a-z0-9][a-z0-9._-]*\.(?:webp|png|jpe?g)$/i.test(
        value,
      )
    )
      return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Use an HTTPS image URL.");

export const courseSettingsSchema = z.object({
  language: z.string().trim().min(1).max(60).default("English"),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  featured: z.boolean().default(false),
  enrollmentOpen: z.boolean().default(true),
  sequentialRelease: z.boolean().default(false),
  priceCents: z
    .number()
    .int()
    .min(0)
    .max(99999999)
    .refine(
      (price) => price === 0 || price >= 50,
      "Use $0 for free access or set a price of at least $0.50.",
    )
    .default(0),
  thumbnail: courseThumbnailSchema.optional(),
  finalQuizId: z.string().max(100).default(""),
  information: z
    .object({
      fieldOfStudy: z.string().trim().max(120).optional(),
      downloadableMaterials: z.string().trim().max(120).optional(),
      openBook: z.boolean().optional(),
      ceReporting: z.string().trim().max(120).optional(),
    })
    .optional(),
  certificate: z
    .object({
      issuer: z.string().trim().min(1).max(120),
      providerNumber: z.string().trim().max(60),
      programNumber: z.string().trim().max(80),
      creditHours: z.number().positive().max(1000).nullable(),
      background: certificateBackground.optional(),
    })
    .nullable()
    .default(null),
  faqs: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(200),
        answer: z.string().trim().min(1).max(2000),
      }),
    )
    .max(20)
    .default([]),
});
export type CourseSettings = z.infer<typeof courseSettingsSchema>;
export const readCourseSettings = (value?: unknown): CourseSettings =>
  courseSettingsSchema.parse(value ?? {});

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const formatCoursePrice = (cents: number) =>
  cents ? usd.format(cents / 100) : "Free";
