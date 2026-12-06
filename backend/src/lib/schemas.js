import { z } from 'zod'
import {
  isValidEmail,
  isValidHttpUrl,
  normalizeUrl,
  isPrivateHost,
  SHORT_CODE_RE,
  RESERVED_CODES,
} from './validation.js'

export const registerSchema = z.object({
  name: z
    .string({ message: 'Name is required.' })
    .trim()
    .min(2, 'Name must be 2–60 characters.')
    .max(60, 'Name must be 2–60 characters.'),
  email: z
    .string({ message: 'Email is required.' })
    .trim()
    .toLowerCase()
    .refine(isValidEmail, 'Enter a valid email address.'),
  password: z
    .string({ message: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be 72 characters or fewer.'),
})

export const loginSchema = z.object({
  email: z
    .string({ message: 'Email is required.' })
    .trim()
    .toLowerCase()
    .refine(isValidEmail, 'Enter a valid email address.'),
  password: z.string({ message: 'Password is required.' }).min(1, 'Password is required.'),
})

export const createLinkSchema = z.object({
  original_url: z
    .string({ message: 'A URL is required.' })
    .trim()
    .min(1, 'A URL is required.')
    .max(2048, 'URL must be 2048 characters or fewer.')
    .refine((v) => isValidHttpUrl(normalizeUrl(v)), 'Enter a valid http(s) URL.')
    .refine(
      (v) => !isPrivateHost(normalizeUrl(v)),
      'Links to private or local addresses are not allowed.'
    )
    .transform(normalizeUrl),
  title: z
    .string()
    .trim()
    .max(120, 'Title must be 120 characters or fewer.')
    .nullish()
    .transform((v) => (v ? v : null)),
  short_code: z
    .string()
    .trim()
    .max(20, 'Short code must be at most 20 characters.')
    .regex(SHORT_CODE_RE, 'Use letters, numbers and hyphens only.')
    .refine((v) => !RESERVED_CODES.has(v.toLowerCase()), 'That short code is reserved.')
    .nullish()
    .transform((v) => (v ? v : null)),
})

export const updateLinkSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(120, 'Title must be 120 characters or fewer.')
      .nullable()
      .optional(),
    is_active: z.boolean({ message: 'is_active must be a boolean.' }).optional(),
  })
  .refine((v) => v.title !== undefined || v.is_active !== undefined, {
    message: 'Nothing to update. Send `title` and/or `is_active`.',
    path: ['form'],
  })

export const forgotPasswordSchema = z.object({
  email: z
    .string({ message: 'Email is required.' })
    .trim()
    .toLowerCase()
    .refine(isValidEmail, 'Enter a valid email address.'),
})

export const resetPasswordSchema = z.object({
  token: z.string({ message: 'Reset token is required.' }).trim().min(1, 'Reset token is required.'),
  password: z
    .string({ message: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(72, 'Password must be 72 characters or fewer.'),
})
