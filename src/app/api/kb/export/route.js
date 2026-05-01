import { NextResponse } from 'next/server';
import { getAllKBDocumentsForExport } from '@/lib/db';
import { KB_NAMES, KB_LABELS } from '@/lib/knowledge';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const kbName = searchParams.get('kb');

  if (!kbName || !Object.values(KB_NAMES).includes(kbName)) {
    return NextResponse.json({ error: '无效的知识库名称' }, { status: 400 });
  }

  const docs = getAllKBDocumentsForExport(kbName);
  const label = KB_LABELS[kbName];

  let text = `# ${label} 知识库导出\n`;
  text += `# 导出时间: ${new Date().toLocaleString('zh-CN')}\n`;
  text += `# 共 ${docs.length} 条文档\n\n`;

  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    text += `════════ 第 ${i + 1} 条 ════════\n`;
    text += `分类: ${doc.category}\n`;
    text += `来源: ${doc.source}\n`;
    text += `时间: ${doc.created_at}\n\n`;
    text += `${doc.content}\n\n`;
  }

  return new NextResponse(text, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${kbName}_export.txt"`,
    },
  });
}
