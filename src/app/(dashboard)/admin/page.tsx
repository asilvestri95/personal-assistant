import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { inviteSelect } from "@/lib/invite-codes";
import { AdminTabs } from "@/components/admin/AdminTabs";

export default async function AdminPage() {
  const session = await auth();
  const users = await db.user.findMany({
    select: { id: true, name: true, email: true, isAdmin: true, createdAt: true },
    orderBy: { email: "asc" },
  });

  const invites = await db.inviteCode.findMany({ select: inviteSelect, orderBy: { createdAt: "desc" } });
  // usedBy is a plain user id (no relation), so look the users up
  const byId = new Map(users.map((u) => [u.id, { name: u.name, email: u.email }]));
  const codes = invites.map((c) => ({ ...c, usedByUser: c.usedBy ? byId.get(c.usedBy) ?? null : null }));

  return <AdminTabs users={users} currentUserId={session!.user.id} codes={codes} />;
}
