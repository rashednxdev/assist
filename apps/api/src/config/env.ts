import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

// Always read apps/api/.env, even when the process is started from the repo root.
loadEnv({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('365d'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('365d'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  /** Directory for public content cache JSON files (no user/auth data). */
  CONTENT_CACHE_DIR: z.string().optional(),
  /** Directory for uploaded files (schedule PDFs). Use a persistent disk in production. Defaults to ./storage. */
  UPLOAD_DIR: z.string().optional(),
  SCHEDULE_MAX_FILE_MB: z.coerce.number().min(1).max(50).default(20),
  /** Set to "false" to disable the schedule reminder runner on this instance. */
  SCHEDULE_RUNNER: z.enum(['true', 'false']).default('true'),
  /**
   * Gmail SMTP for outgoing email (password-reset OTP, etc.). Unset in dev logs the code instead
   * of sending. The "from" address is always SMTP_USER itself — Gmail rejects/rewrites mismatched
   * From headers, so there's no separate EMAIL_FROM to configure.
   */
  SMTP_USER: z.string().optional(),
  /** Gmail App Password (not the account password) — Google Account > Security > App passwords. */
  SMTP_PASS: z.string().optional(),
  /** BulkSMS BD API key for the login verification code. Unset means login SMS cannot be sent. */
  SMS_API_KEY: z.string().optional(),
  /** Approved sender id for BulkSMS BD. */
  SMS_SENDER_ID: z.string().default('8809604903051'),
  SMS_API_URL: z.string().url().default('https://isms.bulksmsbd.info/api/sendsms'),
  /** Agora.io App ID for LIVE_STREAM (one-to-many). Required to join a session. */
  AGORA_APP_ID: z.string().optional(),
  /** Agora.io App Certificate — used to mint short-lived RTC tokens server-side. */
  AGORA_APP_CERTIFICATE: z.string().optional(),
  /** Set to "false" only if App Certificate auth is disabled in Agora Console (join with App ID only). */
  AGORA_USE_TOKEN: z.enum(['true', 'false']).optional(),
  /** Zoom Server-to-Server OAuth — create meetings + ZAK (REST API). */
  ZOOM_ACCOUNT_ID: z.string().optional(),
  /** Zoom S2S OAuth client id. */
  ZOOM_CLIENT_ID: z.string().optional(),
  /** Zoom S2S OAuth client secret. */
  ZOOM_CLIENT_SECRET: z.string().optional(),
  /**
   * Meeting SDK Client ID (General App with Meeting SDK enabled — NOT the Server-to-Server OAuth app).
   * Required for in-app (embedded) join; without it clients cannot join without Zoom login.
   */
  ZOOM_SDK_KEY: z.string().optional(),
  /** Meeting SDK Client Secret — signs the join/start JWT. Never the S2S ZOOM_CLIENT_SECRET. */
  ZOOM_SDK_SECRET: z.string().optional(),
  /**
   * Latest mobile app label (e.g. ProAssist.2.1.0.0). First two digits (major.minor)
   * drive force-update; older lines are absolute until the user updates.
   * Overridable via AppSettings.mobile_latest_version.
   */
  MOBILE_LATEST_VERSION: z.string().optional(),
  MOBILE_UPDATE_URL: z.string().url().optional(),
  MOBILE_FORCE_MESSAGE: z.string().optional(),
  /** Google AI Studio key — mock viva board replies and scorecards. */
  GEMINI_API_KEY: z.string().optional(),
  /**
   * gemini-2.5-flash is closed to new API keys, and the newest flash models (3.7/3.8) regularly time out
   * under load; 3.5-flash answers in ~2s with natural Bangla.
   */
  GEMINI_VIVA_MODEL: z.string().default('gemini-3.5-flash'),
  /** Live board turns favour latency over depth; the scorecard keeps GEMINI_VIVA_MODEL. */
  GEMINI_VIVA_TURN_MODEL: z.string().default('gemini-3.5-flash-lite'),
  /** Comma-separated models tried in order when the primary is overloaded (503/429) or times out. */
  GEMINI_VIVA_FALLBACK_MODELS: z.string().default('gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite'),
  /** Lower thinking = faster spoken replies. Some models reject "minimal". */
  GEMINI_VIVA_THINKING: z.enum(['minimal', 'low', 'medium', 'high', 'default']).default('low'),
  /** Groq key — Whisper transcription of viva answers. */
  GROQ_API_KEY: z.string().optional(),
  VIVA_MAX_AUDIO_MB: z.coerce.number().min(1).max(25).default(10),
  /** This API as the payer's browser and SSLCommerz reach it (gateway callbacks are built from it). */
  API_PUBLIC_URL: z.string().url().default('http://localhost:3001'),
  /** Web app origin the payer returns to after the gateway. Defaults to the first CORS origin. */
  WEB_PUBLIC_URL: z.string().url().optional(),
  /** Deep link the mobile app's payment WebView watches for (ibaslearn://payment-result). */
  MOBILE_PAYMENT_RETURN_URL: z.string().default('ibaslearn://payment-result'),
  /** SSLCommerz store credentials. Unset means online payment is unavailable. */
  SSLCOMMERZ_STORE_ID: z.string().optional(),
  SSLCOMMERZ_STORE_PASSWD: z.string().optional(),
  /** "false" = sandbox (sandbox.sslcommerz.com), "true" = live (securepay.sslcommerz.com). */
  SSLCOMMERZ_IS_LIVE: z.enum(['true', 'false']).default('false'),
  /** Optional overrides; default to API_PUBLIC_URL + /api/v1/payments/sslcommerz/{success|fail|cancel|ipn}. */
  SSLCOMMERZ_SUCCESS_URL: z.string().url().optional(),
  SSLCOMMERZ_FAIL_URL: z.string().url().optional(),
  SSLCOMMERZ_CANCEL_URL: z.string().url().optional(),
  SSLCOMMERZ_IPN_URL: z.string().url().optional(),
});

export const env = envSchema.parse(process.env);
