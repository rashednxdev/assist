import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const MIME: Record<string, string> = {
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.cur': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
};

function sdkDistDir() {
  const candidates = [
    path.join(process.cwd(), 'node_modules', '@zoom', 'meetingsdk', 'dist'),
    path.join(process.cwd(), '..', '..', 'node_modules', '@zoom', 'meetingsdk', 'dist'),
    path.join(process.cwd(), '..', 'node_modules', '@zoom', 'meetingsdk', 'dist'),
  ];
  const found = candidates.find((dir) => existsSync(dir));
  if (!found) throw new Error('Meeting SDK files are missing');
  return found;
}

function safeFile(parts: string[]) {
  const dist = sdkDistDir();
  const resolved = path.resolve(dist, ...parts);
  const relative = path.relative(dist, resolved);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  return resolved;
}

/** Serves the Meeting SDK files to the isolated React 18 classroom page. */
export async function GET(_req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await context.params;
  let file: string | null = null;
  try {
    file = safeFile(parts ?? []);
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
  if (!file) return new NextResponse('Not found', { status: 404 });

  try {
    const info = await stat(file);
    if (!info.isFile()) return new NextResponse('Not found', { status: 404 });
    const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
    const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    return new NextResponse(stream, {
      headers: {
        'Content-Type': type,
        'Content-Length': String(info.size),
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
