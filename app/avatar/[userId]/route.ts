// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 Leviora Studio
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, users } from '@/db';
import { readAvatar } from '@/lib/avatar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const { userId: avatarId } = await params;
  const isJpeg = avatarId.endsWith('.jpg');
  const userId = isJpeg ? avatarId.slice(0, -4) : avatarId;
  // Nicht-UUID würde in Postgres (uuid-Spalte) einen 500 werfen → sauber als 404 abfangen.
  if (!UUID_RE.test(userId)) return new NextResponse(null, { status: 404 });

  const [user] = await db
    .select({ avatarPath: users.avatarPath, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user || !user.isActive || !user.avatarPath) {
    return new NextResponse(null, { status: 404 });
  }

  const format = isJpeg ? 'jpeg' : 'webp';
  const data = await readAvatar(user.avatarPath, format);
  if (!data) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': `image/${format}`,
      'Cache-Control': 'public, max-age=300',
    },
  });
}
