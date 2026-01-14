// lib/storage.ts
import path from "path";
import fs from "fs/promises";
import { randomUUID } from "crypto";

const DEFAULT_ROOT = path.resolve(process.cwd(), "uploads");
export const UPLOAD_ROOT = process.env.UPLOAD_ROOT
  ? path.resolve(process.cwd(), process.env.UPLOAD_ROOT)
  : DEFAULT_ROOT;

async function ensureDir(dir: string) { await fs.mkdir(dir, { recursive: true }); }
function two(n: number) { return String(n).padStart(2, "0"); }
function datedPath() {
  const d = new Date();
  return path.join(String(d.getUTCFullYear()), two(d.getUTCMonth() + 1), two(d.getUTCDate()));
}

/**
 * nameOrExt
 *  - ".webm" 처럼 점부터 시작하면: "확장자만 전달" 모드 (이전과 동일하게 UUID로 파일명 생성)
 *  - 그 외 문자열이면: "완전한 파일명" 모드 (그 이름 그대로 저장)
 */
export async function saveBufferToDisk(
  buf: Buffer,
  nameOrExt: string = ".webm",
  opts?: { subdir?: string } // 필요 시 상위 폴더를 지정하고 싶을 때
) {
  const relDir = opts?.subdir ?? datedPath();
  await ensureDir(path.join(UPLOAD_ROOT, relDir));

  let filename: string;
  if (nameOrExt.startsWith(".")) {
    // ✅ 확장자만 전달된 경우: 기존 방식 유지 (UUID + 확장자)
    filename = `${randomUUID()}${nameOrExt}`;
  } else {
    // ✅ 완전한 파일명 전달된 경우: 그대로 사용하되 안전화
    filename = nameOrExt
      .replace(/[/\\]/g, "_")   // 경로 분리문자 방지
      .replace(/\s+/g, "_");    // 공백 정리
    if (!path.extname(filename)) {
      filename += ".webm";      // 확장자 빠졌다면 기본값 부여(선택사항)
    }
  }

  const rel = path.join(relDir, filename);
  const full = path.join(UPLOAD_ROOT, rel);
  await fs.writeFile(full, buf, { mode: 0o640 });
  return { rel, full };
}

// ✅ 오디오 파일과 같은 이름으로 .json 사이드카 저장
export async function saveSidecarJSON(relAudioPath: string, data: unknown) {
  const fullAudio = path.join(UPLOAD_ROOT, relAudioPath);
  const fullJson  = fullAudio.replace(/\.[^.]+$/, ".json");
  await fs.writeFile(fullJson, JSON.stringify(data, null, 2), { mode: 0o640 });
  return fullJson;
}

// ✅ 전체 제출을 모으는 append-only 인덱스 (jsonl)
export async function appendIndexJSONL(data: unknown) {
  const indexPath = path.join(UPLOAD_ROOT, "index.jsonl");
  await ensureDir(path.dirname(indexPath));
  await fs.appendFile(indexPath, JSON.stringify(data) + "\n", { mode: 0o640 });
  return indexPath;
}
