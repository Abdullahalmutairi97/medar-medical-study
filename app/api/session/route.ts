import { getIdentity, ensureCurrentUser, parseAccess } from "../_lib/access";

export async function GET() {
  const identity = await getIdentity();
  if (!identity) return Response.json({ authenticated: false }, { status: 401 });
  const { user } = await ensureCurrentUser(identity);
  return Response.json({
    authenticated: true,
    user: { id: user.id, email: user.email, displayName: user.displayName, role: user.role, status: user.status, access: parseAccess(user.accessJson) },
  });
}
