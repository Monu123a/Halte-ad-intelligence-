import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { MetaAdsConnector } from "@/lib/connector/meta";
import { validateAndSaveMetaToken } from "@/lib/metaTokenSync";

export const maxDuration = 60;

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || (session.role !== "ADMIN" && session.role !== "MASTER")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  if (error) {
    console.error("Meta OAuth error:", error, errorDescription);
    return NextResponse.redirect(new URL(`/connections?error=${encodeURIComponent(errorDescription || error)}`, req.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/connections?error=NoCode", req.url));
  }

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
  const protocol = host.includes("localhost") ? "http" : "https";
  const dynamicRedirectUri = `${protocol}://${host}/api/auth/meta/callback`;

  const connector = new MetaAdsConnector(dynamicRedirectUri);
  try {
    const { accessToken, expiresAt } = await connector.connect(code);
    const result = await validateAndSaveMetaToken(accessToken, {
      syncNow: true,
      defaultExpiresAt: expiresAt,
    });
    revalidatePath("/connections");
    revalidatePath("/");

    return NextResponse.redirect(
      new URL(`/connections?success=meta_connected&count=${result.connectedCount}`, req.url)
    );
  } catch (error) {
    console.error(error);
    return NextResponse.redirect(new URL("/connections?error=AuthFailed", req.url));
  }
}
