import { revalidateTag } from "next/cache";
import { API } from "../../../lib/api";

// The admin calls this after saving, so a change is on the website at the next page load.
export const dynamic = "force-dynamic";
export async function POST(req) {
  if (req.headers.get("x-oorvani-admin") !== "1") return Response.json({ error: "Not allowed" }, { status: 403 });
  const ok = await fetch(API + "/api/admin/ping", { headers: { cookie: req.headers.get("cookie") || "" }, cache: "no-store" }).then((r) => r.ok).catch(() => false);
  if (!ok) return Response.json({ error: "Please sign in again." }, { status: 401 });
  revalidateTag("store"); // every page that reads the backend carries this tag
  return Response.json({ ok: true });
}
