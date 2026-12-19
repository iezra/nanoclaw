/**
 * Connection smoke test. Verifies your API key reaches the service and prints
 * the real plan/quota data. `getUsage` does NOT consume credits.
 *
 * Run:  npm run smoke
 * (requires a .env file with AKAMAI_CONNECTOR_API_KEY and Node >= 20.18.1)
 */
import { AkamaiConnector } from "./connector.js";
import { configFromEnv } from "./config.js";

async function main(): Promise<void> {
  const connector = new AkamaiConnector(configFromEnv());

  console.log("Verificando conexão com a API (getUsage não consome créditos)...\n");
  const usage = await connector.getUsage();

  console.log(`Saldo (pay-as-you-go): €${usage.balanceEuro}`);

  if (usage.plans.length === 0) {
    console.log("Nenhum plano ativo nesta key.");
  } else {
    console.log("Planos:");
    for (const p of usage.plans) {
      console.log(
        `  - ${p.product}: ${p.requestsRemaining}/${p.requestsQuota} restantes ` +
          `(usados ${p.requestsUsed}), expira ${p.expiresAt}`
      );
    }
  }

  const akamai = usage.plans.find((p) => p.product.toLowerCase() === "akamai");
  if (akamai) {
    console.log(
      `\n✓ Conexão OK e plano Akamai ativo (${akamai.requestsRemaining} requisições restantes).`
    );
  } else {
    console.log("\n✓ Conexão OK. Atenção: nenhum plano 'akamai' encontrado nesta key.");
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("✗ Falha ao conectar:", message);
  process.exit(1);
});
