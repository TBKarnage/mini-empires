export const APP_NAME = 'Mini Empires';
export const APP_SLUG = 'mini-empires';
export const APP_VERSION = '1.1.0';

export interface AppSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  showGrid: boolean;
  sandboxRevealFog: boolean;
  parentWebhookUrl: string;
  parentEmail: string;
  parentPin: string;
}

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const APP_DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  musicEnabled: true,
  showGrid: false,
  sandboxRevealFog: false,
  parentWebhookUrl: env.VITE_PARENT_WEBHOOK_URL ?? '',
  parentEmail: env.VITE_PARENT_EMAIL ?? '',
  parentPin: env.VITE_PARENT_PIN && env.VITE_PARENT_PIN.trim().length >= 4 ? env.VITE_PARENT_PIN.trim() : '1234',
};
