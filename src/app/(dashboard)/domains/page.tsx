import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { domainAccessWhere } from "@/lib/domains";
import { DomainsClient } from "@/components/domains/DomainsClient";
import { toDomainInfo } from "@/components/domains/types";

export default async function DomainsPage() {
  const session = await auth();
  const userId = session!.user.id;

  const domains = await db.domain.findMany({
    where: domainAccessWhere(userId),
    include: { user: { select: { name: true, email: true } } },
    orderBy: { name: "asc" },
  });

  return <DomainsClient domains={domains.map((d) => toDomainInfo(d, userId))} />;
}
