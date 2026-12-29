import * as Joi from 'joi';

export interface EnvConfig {
  PORT: number;
  NODE_ENV: 'development' | 'test' | 'production';
  FRONTEND_URL: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  BREVO_API_KEY: string;
  BREVO_SENDER_EMAIL: string;
  BCRYPT_COST: number;
  TRUST_PROXY: number;
  THROTTLE_LOGIN_LIMIT: number;
  THROTTLE_REGISTER_LIMIT: number;
  THROTTLE_REFRESH_LIMIT: number;
  REFRESH_GRACE_SECONDS: number;
  COOKIE_SECURE: boolean;
}

const schema = Joi.object<EnvConfig>({
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  FRONTEND_URL: Joi.string().uri().required(),
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().integer().min(1).max(65535).default(3306),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),

  BREVO_API_KEY: Joi.string().allow('').default(''),
  BREVO_SENDER_EMAIL: Joi.string().email().required(),

  BCRYPT_COST: Joi.number().integer().min(4).max(15).default(12),
  TRUST_PROXY: Joi.number().integer().min(0).max(10).default(0),
  THROTTLE_LOGIN_LIMIT: Joi.number().integer().min(1).default(10),
  THROTTLE_REGISTER_LIMIT: Joi.number().integer().min(1).default(5),
  THROTTLE_REFRESH_LIMIT: Joi.number().integer().min(1).default(30),
  REFRESH_GRACE_SECONDS: Joi.number().integer().min(0).default(10),

  // Toujours Secure en production ; false toléré seulement en local.
  COOKIE_SECURE: Joi.boolean()
    .default(true)
    .when('NODE_ENV', { is: 'production', then: Joi.valid(true) }),
}).unknown(true);

interface ValidationResult {
  error?: Joi.ValidationError;
  value: unknown;
}

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const result = schema.validate(config, {
    abortEarly: false,
    stripUnknown: false,
  }) as ValidationResult;

  if (result.error) {
    const messages = result.error.details
      .map((d) => `  - ${d.message}`)
      .join('\n');
    throw new Error(`Configuration invalide :\n${messages}`);
  }

  return result.value as EnvConfig;
}
