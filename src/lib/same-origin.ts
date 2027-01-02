/** 다른 사이트에서 보낸 요청을 막는다. */
export function rejectCrossOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  if (origin !== null && origin !== new URL(req.url).origin) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }
  return null;
}
