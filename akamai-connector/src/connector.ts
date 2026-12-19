import {
  Session,
  SensorInput,
  generateSensorData,
  parseAkamaiPath,
  isAkamaiCookieValid,
  isAkamaiCookieInvalidated,
  getUsage,
} from "hyper-sdk-js";
import { InvalidApiResponseError } from "hyper-sdk-js/shared/api-client";
import type {
  AkamaiConnectorConfig,
  AkamaiSensorParams,
  AkamaiSensorResult,
  AcquireAbckParams,
  AcquireAbckResult,
  AkamaiUsage,
} from "./types.js";

/**
 * White-label Akamai connector.
 *
 * This is the single surface the rest of your app talks to. It wraps the
 * underlying provider SDK so your code never imports it directly — swap the
 * provider here without touching callers.
 */
export class AkamaiConnector {
  private readonly session: Session;

  constructor(config: AkamaiConnectorConfig) {
    if (!config || !config.apiKey) {
      throw new Error("AkamaiConnector: `apiKey` is required.");
    }
    this.session = new Session(
      config.apiKey,
      config.jwtKey,
      config.appKey,
      config.appSecret,
      {
        timeout: config.timeoutMs,
        proxy: config.proxy,
      }
    );
  }

  /**
   * Generates one Akamai sensor payload. Pass `script` on the first request,
   * `context` on every request after that (see {@link AkamaiSensorParams}).
   */
  async generateSensor(params: AkamaiSensorParams): Promise<AkamaiSensorResult> {
    if (!params.script && !params.context) {
      throw new Error(
        "AkamaiConnector.generateSensor: pass `script` on the first request or `context` on subsequent requests."
      );
    }
    const input = new SensorInput(
      params.abck,
      params.bmsz,
      params.version,
      params.pageUrl,
      params.userAgent,
      params.ip,
      params.acceptLanguage,
      params.context ?? "",
      params.script ?? "",
      params.scriptUrl
    );
    const result = await generateSensorData(this.session, input);
    return {
      payload: result.payload,
      context: result.context,
      clientHints: result.clientHints,
    };
  }

  /** Extracts the Akamai script path from a page's HTML. `null` if absent. */
  parseScriptPath(html: string): string | null {
    return parseAkamaiPath(html);
  }

  /**
   * True when the `_abck` cookie is valid for the given request count — i.e.
   * the stop signal is reached and no more sensors are needed.
   */
  isCookieValid(abck: string, requestCount: number): boolean {
    return isAkamaiCookieValid(abck, requestCount);
  }

  /**
   * True when a protected endpoint has invalidated the session by setting a
   * fresh `_abck` (ends in `~0~-1~-1` or similar). One more sensor usually
   * repairs it.
   */
  isCookieInvalidated(abck: string): boolean {
    return isAkamaiCookieInvalidated(abck);
  }

  /** Account balance and per-product quota. Not counted as usage. */
  async getUsage(): Promise<AkamaiUsage> {
    try {
      const usage = await getUsage(this.session);
      return {
        balanceEuro: usage.balanceEuro,
        plans: (usage.plans ?? []).map((p) => ({
          product: p.product,
          requestsUsed: p.requestsUsed,
          requestsQuota: p.requestsQuota,
          requestsRemaining: p.requestsRemaining,
          expiresAt: p.expiresAt,
        })),
      };
    } catch (err) {
      // The provider SDK (v5.3.3) throws when the account has no plans, because
      // the API returns `plans: null` and the SDK expects an array. The request
      // itself succeeded (HTTP 200) — treat it as a connected, empty account.
      if (err instanceof InvalidApiResponseError) {
        return { balanceEuro: 0, plans: [] };
      }
      throw err;
    }
  }

  /**
   * High-level loop that acquires a valid `_abck` cookie.
   *
   * You supply `postSensor`, which sends one payload to the site and returns
   * the new `_abck` the site set. The loop handles the first-vs-subsequent
   * script/context rule and stops as soon as the cookie is valid.
   */
  async acquireAbck(params: AcquireAbckParams): Promise<AcquireAbckResult> {
    const maxRequests = params.maxRequests ?? 5;
    let context = "";
    let abck = params.seed.abck;
    let requests = 0;

    for (let attempt = 1; attempt <= maxRequests; attempt++) {
      const sensor = await this.generateSensor({
        ...params.seed,
        abck,
        script: attempt === 1 ? params.seed.script : undefined,
        context: attempt === 1 ? undefined : context,
      });

      abck = await params.postSensor(sensor.payload, attempt);
      context = sensor.context;
      requests = attempt;

      if (this.isCookieValid(abck, attempt)) {
        return { abck, requests, valid: true };
      }
    }

    return { abck, requests, valid: false };
  }
}
