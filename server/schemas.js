import { z } from 'zod';

const text = (min, max) => z.string().trim().min(min).max(max);

export const generateRequestSchema = z.object({
  destination: text(2, 120),
  state: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    text(2, 100).optional()
  ),
  days: z.coerce.number().int().min(1).max(14),
  pace: z.enum(['relaxed', 'balanced', 'packed']).default('balanced'),
  interests: z.array(text(1, 60)).max(10).default([]),
  notes: z.string().trim().max(600).default('')
});

const activitySchema = z.object({
  time: text(1, 24),
  title: text(2, 140),
  description: text(5, 800),
  location: text(1, 180),
  duration: text(1, 60).default('1–2 hours'),
  category: text(1, 40).default('sightseeing')
});

const daySchema = z.object({
  day: z.coerce.number().int().min(1).max(14),
  theme: text(2, 140),
  summary: text(5, 500),
  activities: z.array(activitySchema).min(1).max(10)
});

export const itinerarySchema = z.object({
  title: text(3, 160),
  destination: text(2, 120),
  state: text(2, 100).default('India'),
  summary: text(20, 1000),
  bestTimeToVisit: text(3, 240),
  days: z.array(daySchema).min(1).max(14),
  packing: z.array(text(2, 120)).min(1).max(20),
  travelTips: z.array(text(2, 300)).min(1).max(12)
});

export const saveTripSchema = z.object({
  title: text(1, 160).optional(),
  isPublic: z.boolean().default(false),
  request: generateRequestSchema,
  itinerary: itinerarySchema
});

export const updateTripSchema = z
  .object({
    title: text(1, 160).optional(),
    isPublic: z.boolean().optional()
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update.'
  });

export const placeQuerySchema = z.object({
  q: z.string().trim().min(2, 'Enter at least two characters.').max(80),
  limit: z.coerce.number().int().min(1).max(8).default(6)
});

export const planQuerySchema = z.object({
  fromLat: z.coerce.number().min(6).max(36),
  fromLon: z.coerce.number().min(68).max(98),
  toLat: z.coerce.number().min(6).max(36),
  toLon: z.coerce.number().min(68).max(98),
  fromLabel: text(2, 160),
  toLabel: text(2, 160),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a travel date.'),
  travellers: z.coerce.number().int().min(1).max(12)
});

export const driveQuerySchema = z.object({
  fromLat: z.coerce.number().min(6).max(36),
  fromLon: z.coerce.number().min(68).max(98),
  toLat: z.coerce.number().min(6).max(36),
  toLon: z.coerce.number().min(68).max(98)
});

export const tripIdSchema = z.coerce.number().int().positive();
export const publicIdSchema = z.string().regex(/^[a-f0-9]{32}$/);

export const tripListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12)
});
