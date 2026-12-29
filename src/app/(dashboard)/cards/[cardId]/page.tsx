import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { cardInclude, toCardInfo } from "@/lib/cards";
import { CardDetail } from "@/components/cards/CardDetail";

export default async function CardPage({
  params,
  searchParams,
}: {
  params: Promise<{ cardId: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const session = await auth();
  const userId = session!.user.id;
  const { cardId } = await params;
  const { year } = await searchParams;

  const card = await db.creditCard.findFirst({
    where: { id: cardId, OR: [{ userId }, { shares: { some: { userId } } }] },
    include: cardInclude(userId),
  });
  if (!card) notFound();

  const info = toCardInfo(card, userId);

  // Only the owner manages sharing
  const shares =
    info.role === "OWNER"
      ? await db.creditCardShare.findMany({
          where: { cardId },
          orderBy: { createdAt: "asc" },
          select: { id: true, permission: true, user: { select: { id: true, name: true, email: true } } },
        })
      : [];

  const wanted = year && /^\d{4}$/.test(year) ? Number(year) : null;

  return <CardDetail card={info} shares={shares} initialYear={wanted} />;
}
