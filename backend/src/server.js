import mongoose from "mongoose";
import { config, missingConfig, optionalConfig } from "./config.js";
import { createApp } from "./app.js";
import { sweepPending } from "./lib/orders.js";
import { flushMail } from "./lib/mail.js";
import { mainAccountProblem } from "./lib/auth.js";

const miss = missingConfig(), extra = optionalConfig();
if (miss.length) console.warn(`[config] Missing env vars: ${miss.join(", ")} (see backend/.env.example)`);
if (extra.length) console.log(`[config] Optional, not set, the shop works without them: ${extra.join("; ")}`);
if (!config.mongoUrl) { console.error("MONGO_URL is required. Add it to backend/.env"); process.exit(1); }
const weak = mainAccountProblem();
if (config.allowWeakAdmin) console.warn("[admin] ALLOW_WEAK_ADMIN=1: a simple admin password is allowed. Remove it before real customers arrive.");
// The shop keeps running, but nobody can sign in to the admin of a public site with a weak password.
if (weak) console.warn(`[admin] ${config.production ? "Sign-in for the main account is OFF" : "This will block admin sign-in once hosted"}: ${weak} Run "npm run admin:hash" and set ADMIN_PASSWORD_HASH.`);

await mongoose.connect(config.mongoUrl, { maxPoolSize: 10 });
console.log("MongoDB connected");

// On Render's free plan the server sleeps, so this also runs once right after every wake-up.
async function chores() {
  for (const [name, job] of [["pending orders", sweepPending], ["email", flushMail]]) { try { await job(); } catch (e) { console.error(name, e.message); } }
}
setTimeout(chores, 5000).unref();
setInterval(chores, 2 * 60 * 1000).unref();

createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
