import { z } from "zod";

export const contentKinds = ["section", "message", "letter", "memory", "photo", "video", "song", "playlist", "surprise", "timeline", "timeCapsule", "dailyMessage", "wish"] as const;
export type ContentKind = (typeof contentKinds)[number];

export const contentLabels: Record<ContentKind, string> = {
  section: "الأقسام",
  message: "الرسائل اليومية",
  letter: "جوابات سوما",
  memory: "حائط الذكريات",
  photo: "الصور",
  video: "الفيديوهات",
  song: "الأغاني",
  playlist: "قوائم التشغيل",
  surprise: "المفاجآت",
  timeline: "الخط الزمني",
  timeCapsule: "كبسولة الزمن",
  dailyMessage: "رسائل كل يوم",
  wish: "الأمنيات",
};

export const contentInputSchema = z.object({
  title: z.string().trim().min(1).max(160),
  body: z.string().max(20_000).default(""),
  payload: z.record(z.string(), z.unknown()).default({}),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  isPublished: z.boolean().default(false),
  sortOrder: z.number().int().min(-100_000).max(100_000).default(0),
});

export function isContentKind(value: string): value is ContentKind {
  return contentKinds.includes(value as ContentKind);
}
