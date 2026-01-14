// app/api/audio/[filename]/route.ts
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteParams = { filename: string };

function mustEnv(key: string) {
  const v = process.env[key];
  if (!v || v.trim() === "") throw new Error(`ENV ${key} is missing`);
  return v;
}

function isSafeMp3Filename(filename: string) {
  // 보안: 숫자.mp3 형식만 허용 (예: 1.mp3, 23.mp3)
  return /^[0-9]+\.mp3$/.test(filename);
}

/**
 * Vercel은 서버리스 파일시스템이 영구적이지 않아서, 로컬 디스크에서 mp3를 읽는 방식은 배포에서 깨짐.
 * 대신 GitHub Release(assets) 같은 외부 정적 호스팅 URL로 redirect 해서 브라우저가 직접 스트리밍/Range 처리하게 한다.
 *
 * 예: AUDIO_BASE_URL = "https://github.com/<owner>/<repo>/releases/download/<tag>"
 * 요청: /api/audio/12.mp3 -> 302 -> `${AUDIO_BASE_URL}/12.mp3`
 */
export async function GET(
  _req: Request,
  context: { params: Promise<RouteParams> },
) {
  const { filename } = await context.params;
  if (!isSafeMp3Filename(filename)) {
    return new NextResponse("Invalid filename", { status: 400 });
  }

  const base = mustEnv("AUDIO_BASE_URL").replace(/\/+$/, "");
  const target = `${base}/${filename}`;
  return NextResponse.redirect(target, 302);
}
