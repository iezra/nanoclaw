# Akamai Connector (white-label)

Camada de conexão **white-label** para Akamai Bot Manager. É um pacote
TypeScript autocontido: a sua aplicação importa só o `AkamaiConnector`, e o
provedor por baixo (hoje a API da Hyper Solutions, via `hyper-sdk-js`) fica
escondido. Para trocar de provedor ou renomear a marca, você mexe só aqui
dentro — os chamadores não mudam.

> Este diretório foi pensado para ser **copiado para dentro do seu outro
> repositório** (ou publicado como pacote interno). Ele não depende de nada do
> projeto onde está agora.

## Instalação

```bash
cd akamai-connector
npm install
npm run build
```

Dentro do seu projeto, depois de copiar a pasta (ou publicar o pacote):

```bash
npm install ./akamai-connector        # ou o nome do pacote publicado
```

Requisitos: **Node >= 20.18.1** (o SDK usa `undici` 7).

## Configuração

A key é passada no construtor ou lida do ambiente. Veja `.env.example`:

```
AKAMAI_CONNECTOR_API_KEY=sua-api-key
```

Para renomear as variáveis (white-label), troque a constante `ENV_PREFIX` em
`src/config.ts`.

## Rede / firewall

O conector fala com estes hosts (libere-os no firewall / allowlist de saída do
ambiente onde ele roda):

| Uso | Host |
|-----|------|
| Sensor / pixel / sbsd / telemetry | `akm.hypersolutions.co` |
| Saldo e quota (`getUsage`) | `api.hypersolutions.co` |

### Ambientes com proxy / sandbox

O SDK usa `undici` e **não** lê `HTTPS_PROXY` do ambiente sozinho. Se o seu
ambiente força saída via proxy (ex.: sessões cloud), configure:

```
AKAMAI_CONNECTOR_PROXY=http://host:porta
```

Se o proxy re-termina TLS (MITM), aponte o Node para a CA dele com
`NODE_EXTRA_CA_CERTS=/caminho/ca.crt`. Em ambiente sem proxy, deixe
`AKAMAI_CONNECTOR_PROXY` vazio.

## Uso

### Verificar a conexão (não consome créditos)

```bash
cp .env.example .env     # preencha AKAMAI_CONNECTOR_API_KEY
npm run smoke
```

Imprime saldo e quota reais da sua key — é a forma de confirmar que a conexão
está de pé antes de gastar requisições.

### Gerar sensor e obter o cookie `_abck`

O conector cuida das chamadas à API (gerar sensor, validar cookie, achar o
script). A ida ao **site alvo** (carregar a página, pegar cookies iniciais,
baixar o script, postar o sensor) é sua, porque é específica de cada site —
você injeta isso via `postSensor`.

```ts
import { AkamaiConnector, configFromEnv } from "@acme/akamai-connector";

const akamai = new AkamaiConnector(configFromEnv());

// 1) Carregue a página alvo com seu HTTP client e extraia:
//    - o HTML, os cookies _abck e bm_sz iniciais, o user-agent usado
// 2) Ache o caminho do script Akamai no HTML:
const scriptPath = akamai.parseScriptPath(pageHtml);
if (!scriptPath) throw new Error("Script Akamai não encontrado na página.");
const scriptUrl = new URL(scriptPath, pageUrl).toString();

// 3) Baixe o conteúdo do script (scriptText) do scriptUrl.

// 4) Rode o loop até o cookie ficar válido:
const result = await akamai.acquireAbck({
  seed: {
    abck: initialAbck,
    bmsz: initialBmSz,
    version: "3",              // versão do web SDK da Akamai no site
    pageUrl,
    userAgent,
    ip: "SEU_IP_PUBLICO_OU_DO_PROXY",
    acceptLanguage: "en-US,en;q=0.9",
    scriptUrl,
    script: scriptText,        // só a 1ª requisição leva o script
  },
  // Posta UM payload no endpoint Akamai do site e devolve o novo _abck:
  postSensor: async (payload) => {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": userAgent,
        "accept-language": "en-US,en;q=0.9",
        cookie: buildCookieHeader(),  // seus cookies atuais
      },
      body: JSON.stringify({ sensor_data: payload }),
    });
    return readAbckFromSetCookie(res);  // extraia o novo _abck do Set-Cookie
  },
  maxRequests: 5,
});

console.log(result.valid ? "Cookie válido!" : "Não validou", result.abck);
```

### Chamada de baixo nível (um sensor só)

```ts
const sensor = await akamai.generateSensor({
  abck, bmsz, version: "3", pageUrl, userAgent,
  ip, acceptLanguage: "en-US,en;q=0.9", scriptUrl,
  script: scriptText,          // 1ª vez
});
// POST sensor.payload no site -> novo _abck
// nas próximas vezes: passe `context: sensor.context` em vez de `script`
```

## API pública

| Membro | O que faz |
|--------|-----------|
| `new AkamaiConnector(config)` | Cria o conector (`config.apiKey` obrigatório). |
| `generateSensor(params)` | Gera um payload de sensor. |
| `acquireAbck(params)` | Loop completo até `_abck` válido (você injeta `postSensor`). |
| `parseScriptPath(html)` | Acha o caminho do script Akamai no HTML. |
| `isCookieValid(abck, n)` | Diz se o `_abck` já é válido após `n` sensores. |
| `isCookieInvalidated(abck)` | Diz se um endpoint invalidou a sessão. |
| `getUsage()` | Saldo e quota (não consome créditos). |
| `configFromEnv()` | Monta o config a partir das variáveis de ambiente. |

## Arquivos

```
akamai-connector/
├─ src/
│  ├─ index.ts       # exports públicos
│  ├─ connector.ts   # a classe AkamaiConnector (wrapper)
│  ├─ config.ts      # config + leitura de env (ENV_PREFIX)
│  ├─ types.ts       # tipos white-label
│  └─ smoke.ts       # teste de conexão (getUsage)
├─ package.json
├─ tsconfig.json
├─ .env.example
└─ README.md
```

Licença do SDK por baixo: MIT (`hyper-sdk-js`).
