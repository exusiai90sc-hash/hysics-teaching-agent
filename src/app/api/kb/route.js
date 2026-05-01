import { NextResponse } from 'next/server';
import { addDocument, listDocuments, getStats, searchKnowledge, listCategories, KB_NAMES, KB_CATEGORIES } from '@/lib/knowledge';
import { deleteKBDocument, togglePinDocument } from '@/lib/db';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const kbName = searchParams.get('kb');
  const query = searchParams.get('q');
  const category = searchParams.get('category');

  if (!kbName) {
    const stats = getStats();
    return NextResponse.json({ stats, categoryOptions: KB_CATEGORIES });
  }

  if (!Object.values(KB_NAMES).includes(kbName)) {
    return NextResponse.json({ error: '无效的知识库名称' }, { status: 400 });
  }

  const categories = listCategories(kbName);

  if (query) {
    const results = searchKnowledge(kbName, query);
    return NextResponse.json({ results, categories });
  } else {
    const docs = listDocuments(kbName, category);
    return NextResponse.json({ documents: docs, categories });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { kbName, content, source, category } = body;

    if (!kbName || !content) {
      return NextResponse.json({ error: '缺少知识库名称或内容' }, { status: 400 });
    }

    const id = addDocument(kbName, content, source || '用户手动输入', category || '其他资料');
    const stats = getStats();
    return NextResponse.json({ success: true, id, stats });
  } catch (error) {
    return NextResponse.json({ error: '添加失败: ' + error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const { id, pinned } = body;
    if (id === undefined) {
      return NextResponse.json({ error: '缺少ID' }, { status: 400 });
    }
    togglePinDocument(id, pinned);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const clear = searchParams.get('clear');
    const kbName = searchParams.get('kb');
    const category = searchParams.get('category');

    if (clear === 'true' && kbName) {
      import('@/lib/db').then(({ clearKBDocuments }) => clearKBDocuments(kbName, category));
      return NextResponse.json({ success: true, message: '已清空完毕' });
    }

    if (!id) {
      return NextResponse.json({ error: '缺少文档ID 或 未指定清空目标' }, { status: 400 });
    }
    deleteKBDocument(parseInt(id));
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: '删除失败' }, { status: 500 });
  }
}
