import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { codeSchema, expirySchema, generateCode, inviteSelect, toExpiry } from "@/lib/invite-codes";
import { z } from "zod";

const schema = z.object({
  code: z.union([codeSchema, z.literal("")]).optional(),
  expiresAt: expirySchema.optional(),
});

export async function POST(req: Request) {
  const check = await requireAdmin();
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  let code = parsed.data.code || "";
  if (code) {
    if (await db.inviteCode.findUnique({ where: { code } })) {
      return NextResponse.json({ error: "That code already exists." }, { status: 409 });
    }
  } else {
    // Retry on the (very unlikely) collision
    do code = generateCode();
    while (await db.inviteCode.findUnique({ where: { code } }));
  }

  const invite = await db.inviteCode.create({
    data: { code, createdBy: check.userId, expiresAt: toExpiry(parsed.data.expiresAt) ?? null },
    select: inviteSelect,
  });
  return NextResponse.json({ ...invite, usedByUser: null }, { status: 201 });
}
