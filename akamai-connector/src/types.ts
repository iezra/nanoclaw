/**
 * Public, white-label types. None of these mention the underlying vendor —
 * rename freely to match your product. The connector maps them onto the
 * Hyper Solutions SDK internally.
 */

/** How to authenticate and tune the connector. */
export interface AkamaiConnectorConfig {
  /** Your API key. Required. */
  apiKey: string;
  /** Optional JWT key — only needed to sign requests (anti-replay). */
  jwtKey?: string;
  /** Optional application key. */
  appKey?: string;
  /** Optional application secret. */
  appSecret?: string;
  /** Request timeout in milliseconds. Defaults to the SDK default (30000). */
  timeoutMs?: number;
  /** Optional outbound HTTP(S) proxy, e.g. http://user:pass@host:port. */
  proxy?: string;
}

/**
 * Everything needed to generate one Akamai sensor payload.
 *
 * On the FIRST request pass `script` (the challenge script the site served)
 * and leave `context` out. On EVERY subsequent request pass `context` (the
 * value returned by the previous sensor result) and leave `script` out.
 * The two are mutually exclusive.
 */
export interface AkamaiSensorParams {
  /** Current `_abck` cookie value. */
  abck: string;
  /** Current `bm_sz` cookie value. */
  bmsz: string;
  /** The Akamai web SDK version. */
  version: string;
  /** The URL of the protected page. */
  pageUrl: string;
  /** The user agent to impersonate. */
  userAgent: string;
  /** The IPv4 address of your network or proxy. */
  ip: string;
  /** The `accept-language` header you will send. */
  acceptLanguage: string;
  /** The full URL of the Akamai script on the site. */
  scriptUrl: string;
  /** First request only: the challenge script contents. */
  script?: string;
  /** Subsequent requests only: the `context` from the previous result. */
  context?: string;
}

/** The result of generating a sensor payload. */
export interface AkamaiSensorResult {
  /** The sensor data to POST to the site's Akamai endpoint. */
  payload: string;
  /** Feed this back as `context` on the next sensor request. */
  context: string;
  /** Accept-CH client hint headers for the device, if the API returned any. */
  clientHints?: Record<string, string>;
}

/** Input to the high-level {@link AkamaiConnector.acquireAbck} loop. */
export interface AcquireAbckParams {
  /**
   * The seed for the first sensor request. Includes `script` because the
   * first request must carry the challenge script.
   */
  seed: Omit<AkamaiSensorParams, "context"> & { script: string };
  /**
   * Posts one sensor payload to the site and returns the NEW `_abck` cookie
   * value the site set in response. You implement this with your own HTTP
   * client, because it is site-specific. `attempt` starts at 1.
   */
  postSensor: (payload: string, attempt: number) => Promise<string>;
  /** Max sensor submissions before giving up. Defaults to 5. */
  maxRequests?: number;
}

/** The result of the {@link AkamaiConnector.acquireAbck} loop. */
export interface AcquireAbckResult {
  /** The latest `_abck` cookie value. */
  abck: string;
  /** How many sensor submissions were made. */
  requests: number;
  /** Whether the cookie is now valid (stop signal reached). */
  valid: boolean;
}

/** Account balance and per-product quota. */
export interface AkamaiUsage {
  /** Pay-as-you-go balance in euros. */
  balanceEuro: number;
  plans: Array<{
    product: string;
    requestsUsed: number;
    requestsQuota: number;
    requestsRemaining: number;
    /** ISO 8601 date-time. */
    expiresAt: string;
  }>;
}
