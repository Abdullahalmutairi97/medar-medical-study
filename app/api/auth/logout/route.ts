import { headers } from "next/headers";
import { deleteSession, readCookie, sessionCookie, SESSION_COOKIE } from "../../_lib/auth";

export async function GET(request: Request) {
  const requestHeaders = await headers();
  const token = readCookie(requestHeaders.get("cookie"), SESSION_COOKIE);
  await deleteSession(token);
  return new Response(null, {
    status: 303,
    headers: {
      Location: new URL("/", request.url).toString(),
      "Set-Cookie": sessionCookie("", 0),
    },
  });
}
