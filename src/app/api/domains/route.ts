import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { domainSchema, firstIssue, toDomainData } from "@/lib/domains";

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = domainSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const userId = session.user.id;
  const exists = await db.domain.findUnique({ where: { userId_name: { userId, name: parsed.data.name } } });
  if (exists) return NextResponse.json({ error: "You're already tracking that domain" }, { status: 409 });

  const domain = await db.domain.create({ data: { ...toDomainData(parsed.data, parsed.data.status ?? "NOT_USED"), name: parsed.data.name, userId } });
  return NextResponse.json(domain, { status: 201 });
}
