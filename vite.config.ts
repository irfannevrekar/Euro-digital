import { defineConfig, loadEnv } from "vite";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import contactHandler from "./api/contact";
import paymentCheckoutHandler from "./api/payment/checkout";
import paymentCouponHandler from "./api/payment/coupon";
import paymentPlanHandler from "./api/payment/plan";
import paymentPlansHandler from "./api/payment/plans";
import paymentStatusHandler from "./api/payment/status";
import voiceDiagHandler from "./api/voice/diag";
import voiceLabHandler from "./api/voice/lab";
import voiceSpeakHandler from "./api/voice/speak";
import voiceTokenHandler from "./api/voice/token";
import type { ViteDevServer } from "vite";

function readRequestBody(request: NodeJS.ReadableStream) {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];

    request.on("data", (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

// The contact and voice functions in api/, served by the dev server at the same paths as on Vercel.
const localApiRoutes: Record<string, typeof contactHandler | typeof voiceTokenHandler | typeof voiceDiagHandler | typeof voiceSpeakHandler | typeof voiceLabHandler> = {
  "/api/voice/speak": voiceSpeakHandler,
  "/api/voice/diag": voiceDiagHandler,
  "/api/contact": contactHandler,
  "/api/voice/token": voiceTokenHandler,
  "/api/voice/lab": voiceLabHandler,
};

function localApiMiddleware() {
  return {
    name: "local-api",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (request, response, next) => {
        const handler = localApiRoutes[request.url?.split("?")[0] ?? ""];
        if (!handler) {
          next();
          return;
        }

        if (request.method !== "POST" && handler !== voiceLabHandler) {
          response.statusCode = 405;
          response.setHeader("Allow", "POST");
          response.end(JSON.stringify({ error: "Method not allowed." }));
          return;
        }

        try {
          const body = await readRequestBody(request);

          await handler(
            { method: request.method, headers: request.headers, body },
            {
              setHeader: (name: string, value: string | string[]) => response.setHeader(name, value),
              // For the endpoint that streams audio.
              writeHead: (statusCode: number, headers: Record<string, string>) => response.writeHead(statusCode, headers),
              write: (chunk: Uint8Array) => response.write(chunk),
              end: (body?: string) => response.end(body),
              status: (statusCode: number) => ({
                json: (payload: unknown) => {
                  response.statusCode = statusCode;
                  response.setHeader("Content-Type", "application/json");
                  response.end(JSON.stringify(payload));
                },
              }),
            },
          );
        } catch (error) {
          console.error("Local API failed:", error);
          response.statusCode = 500;
          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify({ error: "Internal server error." }));
        }
      });
    },
  };
}

const paymentHandlers = {
  "/api/payment/checkout": paymentCheckoutHandler,
  "/api/payment/coupon": paymentCouponHandler,
  "/api/payment/plan": paymentPlanHandler,
  "/api/payment/plans": paymentPlansHandler,
  "/api/payment/status": paymentStatusHandler,
};

/** Runs the payment endpoints during development, as Vercel does once deployed. */
function localPaymentApi() {
  return {
    name: "local-api-payment",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (request, response, next) => {
        const url = new URL(request.url ?? "/", "http://localhost");
        const handler = paymentHandlers[url.pathname as keyof typeof paymentHandlers];

        if (!handler) {
          next();
          return;
        }

        const { method, headers } = request;
        const query = Object.fromEntries(url.searchParams);

        await handler(
          { method, headers, query, body: await readRequestBody(request) },
          {
            setHeader: (name, value) => response.setHeader(name, value),
            status: (statusCode) => ({
              json: (payload) => {
                response.statusCode = statusCode;
                response.setHeader("Content-Type", "application/json");
                response.end(JSON.stringify(payload));
              },
            }),
          },
        );
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Makes .env.local values (GEMINI_API_KEY, STRIPE_SECRET_KEY) visible to the local api/ handlers. Never sent to the browser.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    define: {
      // Whether api/payment can take payments, so that the popup knows. Only a yes or no: the key itself stays on the server.
      __STRIPE_READY__: JSON.stringify(Boolean(process.env.STRIPE_SECRET_KEY?.trim())),
    },
    plugins: [localApiMiddleware(), localPaymentApi(), reactRouter(), tailwindcss()],
  };
});
