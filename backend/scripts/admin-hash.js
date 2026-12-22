// npm run admin:hash   Asks for a password (nothing is shown or stored) and prints the line for ADMIN_PASSWORD_HASH.
import { createInterface } from "node:readline";
import { hashPassword, weakReason } from "../src/lib/passwords.js";

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
let quiet = false;
const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = (s) => write(quiet && !/[\r\n]/.test(s) ? "*".repeat([...s].length ? 1 : 0) : s);
const it = rl[Symbol.asyncIterator]();
const ask = async (q) => { process.stdout.write(q); quiet = true; const { value } = await it.next(); quiet = false; process.stdout.write("\n"); return String(value ?? ""); };
const pw = await ask("New admin password (16 characters or more): "), weak = weakReason(pw, 16);
if (weak) { console.error(weak); process.exit(1); }
if ((await ask("Type it again: ")) !== pw) { console.error("The two passwords are different. Nothing was changed."); process.exit(1); }
console.log("\nPut this line in backend/.env and in Render > oorvani-api > Environment, and remove ADMIN_PASSWORD:\n\nADMIN_PASSWORD_HASH=" + hashPassword(pw) + "\n");
process.exit(0);
