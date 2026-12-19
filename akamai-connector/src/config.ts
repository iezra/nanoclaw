import type { AkamaiConnectorConfig } from "./types.js";

/**
 * White-label env-var prefix. Change this one constant to rebrand every
 * environment variable the connector reads (e.g. "ACME" -> ACME_API_KEY).
 */
export const ENV_PREFIX = "AKAMAI_CONNECTOR";

/**
 * Builds a config from environment variables:
 *   {PREFIX}_API_KEY      (required)
 *   {PREFIX}_JWT_KEY      (optional)
 *   {PREFIX}_APP_KEY      (optional)
 *   {PREFIX}_APP_SECRET   (optional)
 *   {PREFIX}_TIMEOUT_MS   (optional)
 *   {PREFIX}_PROXY        (optional)
 */
export function configFromEnv(
  env: NodeJS.ProcessEnv = process.env
): AkamaiConnectorConfig {
  const apiKey = env[`${ENV_PREFIX}_API_KEY`];
  if (!apiKey) {
    throw new Error(`Missing ${ENV_PREFIX}_API_KEY in environment.`);
  }

  const config: AkamaiConnectorConfig = { apiKey };

  const jwtKey = env[`${ENV_PREFIX}_JWT_KEY`];
  if (jwtKey) config.jwtKey = jwtKey;

  const appKey = env[`${ENV_PREFIX}_APP_KEY`];
  if (appKey) config.appKey = appKey;

  const appSecret = env[`${ENV_PREFIX}_APP_SECRET`];
  if (appSecret) config.appSecret = appSecret;

  const timeoutMs = env[`${ENV_PREFIX}_TIMEOUT_MS`];
  if (timeoutMs) config.timeoutMs = Number(timeoutMs);

  const proxy = env[`${ENV_PREFIX}_PROXY`];
  if (proxy) config.proxy = proxy;

  return config;
}
