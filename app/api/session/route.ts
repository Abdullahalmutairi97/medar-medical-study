import { getIdentity, ensureCurrentUser } from "../_lib/access";
import { publicUser } from "../_lib/auth";

export async function GET() {
  const identity = await getIdentity();
  if (!identity) return Response.json({ authenticated: false }, { status: 401 });
  const { user } = await ensureCurrentUser(identity);
  return Response.json({
    authenticated: true,
    user: publicUser(user),
  });
}
