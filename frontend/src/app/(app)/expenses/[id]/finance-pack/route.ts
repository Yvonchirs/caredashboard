import { cookies } from "next/headers";
import { API_URL, SESSION_COOKIE } from "@/lib/api";

/** Streams the finance pack PDF from the API, which needs the session token the browser can't send itself. */
export async function GET(_request: Request, ctx: RouteContext<"/expenses/[id]/finance-pack">) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return new Response("Not found", { status: 404 });
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const res = await fetch(`${API_URL}/expense-requests/${id}/finance-pack`, {
    cache: "no-store",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    return new Response(data?.message ?? res.statusText, { status: res.status, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return new Response(res.body, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": res.headers.get("content-disposition") ?? `attachment; filename="expense-${id}-finance-pack.pdf"`,
    },
  });
}
