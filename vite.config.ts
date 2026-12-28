import { defineConfig } from "vite";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import contactHandler from "./api/contact";
import paymentCheckoutHandler from "./api/payment/checkout";
import paymentCouponHandler from "./api/payment/coupon";
import paymentStatusHandler from "./api/payment/status";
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

function localApiMiddleware() {
  return {
    name: "local-api-contact",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (request, response, next) => {
        if (request.url?.split("?")[0] !== "/api/contact") {
          next();
          return;
        }

        if (request.method !== "POST") {
          response.statusCode = 405;
          response.setHeader("Allow", "POST");
          response.end(JSON.stringify({ error: "Method not allowed." }));
          return;
        }

        try {
          const body = await readRequestBody(request);

          await contactHandler(
            { method: request.method, body },
            {
              setHeader: (name: string, value: string) => response.setHeader(name, value),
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
          console.error("Local contact API failed:", error);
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
export default defineConfig({
  define: {
    // Whether api/payment can take payments, so that the popup knows. Only a yes or no: the key itself stays on the server.
    __STRIPE_READY__: JSON.stringify(Boolean(process.env.STRIPE_SECRET_KEY?.trim())),
  },
  plugins: [localApiMiddleware(), localPaymentApi(), reactRouter(), tailwindcss()],
});
