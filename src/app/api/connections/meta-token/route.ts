import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { validateAndSaveMetaToken } from "@/lib/metaTokenSync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "MASTER")) {
    return NextResponse.json({ error: "Unauthorized. Admin access required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    const syncNow = body?.syncNow !== false;

    if (!token || token.length < 30) {
      return NextResponse.json(
        { error: "Please paste a valid Meta Graph API or System User access token." },
        { status: 400 }
      );
    }

    const result = await validateAndSaveMetaToken(token, { syncNow });
    revalidatePath("/connections");
    revalidatePath("/");

    return NextResponse.json({
      success: true,
      message: `Reconnected ${result.connectedCount} Meta ad account(s)${
        result.syncedCount > 0 ? ` and synced ${result.syncedCount} account(s) through today` : ""
      }.`,
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to validate Meta access token." },
      { status: 400 }
    );
  }
}
