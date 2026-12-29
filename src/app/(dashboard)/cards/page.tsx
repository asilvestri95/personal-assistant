import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { cardInclude, toCardInfo } from "@/lib/cards";
import { CardsClient } from "@/components/cards/CardsClient";

export default async function CardsPage() {
  const session = await auth();
  const userId = session!.user.id;

  // Own cards plus cards other users shared with me
  const cards = await db.creditCard.findMany({
    where: { OR: [{ userId }, { shares: { some: { userId } } }] },
    include: cardInclude(userId),
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
  });

  return <CardsClient cards={cards.map((c) => toCardInfo(c, userId))} />;
}
