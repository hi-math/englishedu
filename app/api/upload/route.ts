// app/api/upload/route.ts
import { NextResponse } from "next/server";
import { saveBufferToDisk, saveSidecarJSON, appendIndexJSONL } from "../../../lib/storage";
import { isAllowed, MAX_BYTES } from "../../../lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("audio") as File | null;
    const metaRaw = form.get("meta") as string | null;

    if (!file) return NextResponse.json({ error: "audio 파일이 없습니다." }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "파일이 너무 큽니다." }, { status: 413 });
    if (!isAllowed(file.type)) return NextResponse.json({ error: `허용되지 않은 형식: ${file.type}` }, { status: 415 });

    const buf = Buffer.from(await file.arrayBuffer());
    const extRaw = (file.name.split(".").pop() || "webm").toLowerCase();
    const ext = extRaw.replace(/[^a-z0-9]/g, "") || "webm"; // 안전화

    // ✅ 로그인 시 확보한 사용자 ID를 클라이언트가 meta.userId로 보내도록 하자 (가장 단순하고 오류 적음)
    const meta = metaRaw ? JSON.parse(metaRaw) : {};
    let userId: string | undefined = typeof meta?.userId === "string" ? meta.userId : undefined;
    if (!userId) {
      return NextResponse.json({ error: "사용자 ID를 찾을 수 없습니다." }, { status: 400 });
    }
    userId = userId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || "user";

    // ✅ Asia/Seoul 기준 MM-DD-HH-mm-ss
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Seoul",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(new Date()).map(p => [p.type, p.value])
    ) as Record<string, string>;

    const filename = `${userId}-${parts.month}-${parts.day}-${parts.hour}-${parts.minute}-${parts.second}.${ext}`;

    // ✅ 이제 "완전한 파일명"을 그대로 전달
    const { rel } = await saveBufferToDisk(buf, filename);

    const id = crypto.randomUUID();
    const record = {
      id,
      path: rel,
      bytes: buf.length,
      type: file.type,
      meta,
      createdAt: new Date().toISOString(), // 로깅은 UTC 유지
    };

    await saveSidecarJSON(rel, record);
    await appendIndexJSONL(record);

    return NextResponse.json(record, { status: 200 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "서버 오류" }, { status: 500 });
  }
}
