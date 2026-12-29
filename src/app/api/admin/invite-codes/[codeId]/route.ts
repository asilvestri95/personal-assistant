import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { codeSchema, expirySchema, inviteSelect, toExpiry } from "@/lib/invite-codes";
import { z } from "zod";

const schema = z.object({
  code: codeSchema.optional(),
  expiresAt: expirySchema.optional(),
});

type Params = { params: Promise<{ codeId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const check = await requireAdmin();
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const { codeId } = await params;
  const invite = await db.inviteCode.findUnique({ where: { id: codeId } });
  if (!invite) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  // A used code is history: it can't be renamed or re-dated
  if (invite.usedBy) return NextResponse.json({ error: "This code has already been used." }, { status: 400 });

  const { code, expiresAt } = parsed.data;
  if (code && code !== invite.code && (await db.inviteCode.findUnique({ where: { code } }))) {
    return NextResponse.json({ error: "That code already exists." }, { status: 409 });
  }

  const updated = await db.inviteCode.update({
    where: { id: codeId },
    data: { ...(code && { code }), ...(expiresAt !== undefined && { expiresAt: toExpiry(expiresAt) }) },
    select: inviteSelect,
  });
  return NextResponse.json({ ...updated, usedByUser: null });
}

export async function DELETE(_req: Request, { params }: Params) {
  const check = await requireAdmin();
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const { codeId } = await params;
  const { count } = await db.inviteCode.deleteMany({ where: { id: codeId } });
  if (count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
