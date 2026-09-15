import { headers } from "next/headers";
import { deleteSession, readCookie, sessionCookie, SESSION_COOKIE } from "../../_lib/auth";

export async function GET(request: Request) {
  const requestHeaders = await headers();
  const token = readCookie(requestHeaders.get("cookie"), SESSION_COOKIE);
  await deleteSession(token);
  const response = Response.redirect(new URL("/", request.url), 303);
  response.headers.set("Set-Cookie", sessionCookie("", 0));
  return response;
}

