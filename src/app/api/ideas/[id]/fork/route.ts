import { NextResponse } from "next/server";
import { z } from "zod";
import { getSqlite } from "@/db/client";
import { requireActiveUser } from "@/lib/auth";
import { handleApiError, parseJsonBody } from "@/lib/api/helpers";
import { forkIdea } from "@/lib/domain/fork";

const forkSchema = z.object({
  description: z.string().trim().min(1, "Description is required").max(400),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireActiveUser(req.headers);
    const { id } = await context.params;
    const parsed = await parseJsonBody(req, forkSchema);
    if ("response" in parsed) return parsed.response;

    const sqlite = getSqlite();
    const newId = forkIdea(sqlite, {
      sourceIdeaId: id,
      newDescription: parsed.data.description,
      userId: user.id,
    });

    return NextResponse.json({ id: newId }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
