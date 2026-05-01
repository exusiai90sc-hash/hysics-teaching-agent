import { NextResponse } from 'next/server';
import { createSession, getAllSessions, getSession, deleteSession, updateSessionStep, updateSessionTitle, getMessages } from '@/lib/db';
import { seedInitialData } from '@/lib/knowledge';
import { v4 as uuidv4 } from 'uuid';

// Seed knowledge bases on first API call
let seeded = false;
function ensureSeeded() {
  if (!seeded) {
    seedInitialData();
    seeded = true;
  }
}

export async function GET(request) {
  ensureSeeded();
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('id');

  if (sessionId) {
    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: '会话不存在' }, { status: 404 });
    }
    const messages = getMessages(sessionId);
    return NextResponse.json({ session, messages });
  }

  const sessions = getAllSessions();
  return NextResponse.json({ sessions });
}

export async function POST(request) {
  ensureSeeded();
  const body = await request.json();
  const id = uuidv4();
  const title = body.title || '新的备课会话';
  const session = createSession(id, title);
  return NextResponse.json({ session });
}

export async function PUT(request) {
  ensureSeeded();
  const body = await request.json();
  const { id, step, title } = body;

  if (!id) {
    return NextResponse.json({ error: '缺少会话ID' }, { status: 400 });
  }

  if (step) updateSessionStep(id, step);
  if (title) updateSessionTitle(id, title);

  const session = getSession(id);
  return NextResponse.json({ session });
}

export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: '缺少会话ID' }, { status: 400 });
  }
  deleteSession(id);
  return NextResponse.json({ success: true });
}
