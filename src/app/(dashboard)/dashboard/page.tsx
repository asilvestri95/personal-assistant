import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { domainAccessWhere } from "@/lib/domains";
import { DashboardClient, type DashboardData } from "@/components/dashboard/DashboardClient";

// Highlights from every app. The server only narrows the data; anything that depends on
// "today" (days until, current benefit period) is computed in the browser, because the
// server runs in UTC and would be a day ahead for US evenings.
export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user.id;
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 2 * 86_400_000);
  const y = now.getUTCFullYear();

  const [lists, cards, domains, readLater] = await Promise.all([
    // Trips that aren't over: own lists plus invite-only lists shared with me
    db.packingList.findMany({
      where: {
        status: { not: "COMPLETED" },
        OR: [{ userId }, { shareType: "INVITE_ONLY", shareToken: { not: null }, shares: { some: { userId } } }],
        AND: [{ OR: [{ status: "TRAVELING" }, { endDate: { gte: dayAgo } }, { endDate: null, startDate: { gte: dayAgo } }] }],
      },
      select: {
        id: true, name: true, destination: true, startDate: true, endDate: true, status: true, userId: true, shareToken: true,
        user: { select: { name: true, email: true } },
        items: { select: { gathered: true, packed: true } },
      },
      orderBy: { startDate: { sort: "asc", nulls: "last" } },
    }),
    // Cards I own or that are shared with me, with the years around today
    db.creditCard.findMany({
      where: { OR: [{ userId }, { shares: { some: { userId } } }] },
      select: {
        id: true, name: true, userId: true,
        years: {
          where: { year: { gte: y - 1, lte: y + 1 } },
          select: {
            year: true,
            benefits: {
              select: { id: true, name: true, frequency: true, amountCents: true, notExpected: true, usages: { select: { period: true, amountCents: true } } },
              orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            },
            offers: {
              where: { status: "ACTIVE", expiresAt: { not: null } },
              select: { id: true, description: true, rewardType: true, amount: true, expiresAt: true },
            },
          },
        },
      },
    }),
    db.domain.findMany({
      where: { ...domainAccessWhere(userId), status: { in: ["NOT_USED", "IN_USE"] }, renewalDate: { not: null } },
      select: { id: true, name: true, registrar: true, renewalDate: true, yearlyPriceCents: true },
      orderBy: { renewalDate: "asc" },
    }),
    db.bookmark.findMany({
      where: {
        tags: { has: "Read later" },
        folder: { OR: [{ userId }, { shares: { some: { userId } } }] },
      },
      select: { id: true, title: true, url: true, folderId: true, createdAt: true, folder: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

  const data: DashboardData = {
    trips: lists.map((l) => ({
      id: l.id,
      name: l.name,
      destination: l.destination,
      startDate: ymd(l.startDate),
      endDate: ymd(l.endDate),
      status: l.status,
      gathered: l.items.filter((i) => i.gathered).length,
      packed: l.items.filter((i) => i.packed).length,
      total: l.items.length,
      // Shared lists open read-only on their share page
      href: l.userId === userId ? `/packing/${l.id}` : `/share/${l.shareToken}`,
      sharedBy: l.userId === userId ? null : l.user.name || l.user.email,
    })),
    cards: cards.map((c) => ({
      id: c.id,
      name: c.name,
      shared: c.userId !== userId,
      years: c.years.map((yr) => ({
        year: yr.year,
        benefits: yr.benefits,
        offers: yr.offers.map((o) => ({ ...o, expiresAt: ymd(o.expiresAt)! })),
      })),
    })),
    domains: domains.map((d) => ({ ...d, renewalDate: ymd(d.renewalDate)! })),
    readLater: readLater.map((b) => ({ id: b.id, title: b.title, url: b.url, folderId: b.folderId, folder: b.folder.name })),
  };

  return <DashboardClient data={data} />;
}
