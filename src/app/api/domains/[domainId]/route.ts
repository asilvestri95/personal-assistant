import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { domainPatchSchema, firstIssue, requireDomain, toDomainData } from "@/lib/domains";

type Params = { params: Promise<{ domainId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { domainId } = await params;
  const guard = await requireDomain(domainId, "edit");
  if (guard.error) return guard.error;

  const parsed = domainPatchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const current = await db.domain.findUniqueOrThrow({ where: { id: domainId }, select: { userId: true, status: true } });
  if (parsed.data.name) {
    // Names are unique per owner
    const { userId } = current;
    const clash = await db.domain.findFirst({ where: { userId, name: parsed.data.name, id: { not: domainId } } });
    if (clash) return NextResponse.json({ error: "That domain is already tracked" }, { status: 409 });
  }

  const domain = await db.domain.update({ where: { id: domainId }, data: toDomainData(parsed.data, parsed.data.status ?? current.status) });
  return NextResponse.json(domain);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { domainId } = await params;
  const guard = await requireDomain(domainId, "owner");
  if (guard.error) return guard.error;

  await db.domain.delete({ where: { id: domainId } });
  return NextResponse.json({ ok: true });
}
