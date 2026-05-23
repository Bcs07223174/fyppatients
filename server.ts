import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import path from "path";
import Stripe from "stripe";
import { createServer as createViteServer } from "vite";

dotenv.config();

let stripe: Stripe | null = null;
const getStripe = () => {
  if (!stripe) {
    const key = process.env.STRIPE_SECRET_KEY ;
    if (!key) {
      console.warn("STRIPE_SECRET_KEY is missing. Payment features will be disabled.");
      return null;
    }
    stripe = new Stripe(key);
  }
  return stripe;
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());

  // Stripe Webhook Endpoint (needs raw body parser before express.json)
  app.post("/api/stripe-webhook", express.raw({ type: "application/json" }), async (req: any, res: any) => {
    try {
      const stripeClient = getStripe();
      if (!stripeClient) {
         res.status(500).json({ error: "Stripe is not configured." });
         return;
      }

      const sig = req.headers["stripe-signature"];
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || 'whsec_JhIIRMXllbUaBD1KO4TReGfy8nEM7FpK';

      let event;

      if (sig && webhookSecret) {
        try {
          event = stripeClient.webhooks.constructEvent(req.body, sig, webhookSecret);
        } catch (err: any) {
          console.error("Webhook signature verification failed:", err.message);
          res.status(400).send(`Webhook Error: ${err.message}`);
          return;
        }
      } else {
        // Fallback parsing when webhook secret signature verification is disabled/not configured
        const payloadString = req.body instanceof Buffer ? req.body.toString("utf8") : JSON.stringify(req.body);
        try {
          event = JSON.parse(payloadString);
        } catch (err: any) {
          console.error("Webhook payload JSON parsing failed:", err.message);
          res.status(400).send(`Parser Error: ${err.message}`);
          return;
        }
      }

      console.log(`[Stripe Webhook] Received webhook event: ${event?.type}`);

      // Process specific webhook event types
      if (event && event.type === "payment_intent.succeeded") {
        const paymentIntent = event.data.object;
        console.log(`[Stripe Webhook] PaymentIntent ${paymentIntent.id} succeeded for amount ${paymentIntent.amount}`);
      }

      res.status(200).json({ received: true });
    } catch (err: any) {
      console.error("Stripe Webhook Internal Error:", err);
      res.status(500).send(`Internal Webhook Error: ${err.message}`);
    }
  });

  app.use(express.json());

  // Stripe Payment Intent Endpoint
  app.post("/api/create-payment-intent", async (req, res) => {
    try {
      const { amount, appointmentId } = req.body;
      const stripeClient = getStripe();
      
      if (!stripeClient) {
        return res.status(500).json({ error: "Stripe is not configured." });
      }

      try {
        const paymentIntent = await stripeClient.paymentIntents.create({
          amount: Math.round(amount * 100), // convert to cents
          currency: "pkr",
          metadata: { appointmentId },
        });

        return res.json({ clientSecret: paymentIntent.client_secret });
      } catch (pkrError: any) {
        // If the error is related to unsupported currency, retry with USD as fallback
        const isMinAmountError = pkrError.message?.toLowerCase().includes("amount");
        const isCurrencyError = pkrError.message?.toLowerCase().includes("currency") || 
                                pkrError.message?.toLowerCase().includes("country") || 
                                pkrError.message?.toLowerCase().includes("not supported");
        
        if (isCurrencyError || isMinAmountError) {
          console.warn(`[Stripe] PKR payment failed (${pkrError.message}). Retrying with USD fallback...`);
          // 1 USD approx 280 PKR for testing, minimum $1.00 USD
          const usdAmount = Math.max(1, Math.round(amount / 280));
          const paymentIntent = await stripeClient.paymentIntents.create({
            amount: Math.round(usdAmount * 100), // convert to cents
            currency: "usd",
            metadata: { appointmentId, originalPkrAmount: String(amount) },
          });
          return res.json({ clientSecret: paymentIntent.client_secret });
        }
        
        throw pkrError;
      }
    } catch (error: any) {
      console.error("Stripe Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
