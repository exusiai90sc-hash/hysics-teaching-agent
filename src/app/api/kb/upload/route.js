import { NextResponse } from 'next/server';
import { addDocument, getStats, KB_NAMES } from '@/lib/knowledge';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PDFParse } = require('pdf-parse');
import mammoth from 'mammoth';

// Next.js 16 App Router: 读取上传的文件
export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const kbName = formData.get('kbName');
    const category = formData.get('category') || '其他资料';
    const source = formData.get('source') || '';

    if (!file || !kbName) {
      return NextResponse.json({ error: '缺少文件或知识库名称' }, { status: 400 });
    }

    if (!Object.values(KB_NAMES).includes(kbName)) {
      return NextResponse.json({ error: '无效的知识库名称' }, { status: 400 });
    }

    const fileName = file.name;
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    let extractedText = '';

    // 根据文件类型解析内容
    const ext = fileName.toLowerCase().split('.').pop();

    if (ext === 'pdf') {
      const parser = new PDFParse({ verbosity: 0, data: new Uint8Array(fileBuffer) });
      await parser.load();
      const result = await parser.getText();
      extractedText = result.text;

    } else if (ext === 'docx') {
      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      extractedText = result.value;
    } else if (ext === 'doc') {
      // .doc 格式 mammoth 也可以尝试解析
      try {
        const result = await mammoth.extractRawText({ buffer: fileBuffer });
        extractedText = result.value;
      } catch {
        return NextResponse.json({ error: '.doc 文件解析失败，建议转换为 .docx 格式' }, { status: 400 });
      }
    } else if (ext === 'txt' || ext === 'md') {
      extractedText = fileBuffer.toString('utf-8');
    } else {
      return NextResponse.json(
        { error: `不支持的文件格式: .${ext}，支持 PDF / Word(docx) / TXT / MD` },
        { status: 400 }
      );
    }

    if (!extractedText || extractedText.trim().length === 0) {
      return NextResponse.json({ error: '文件内容为空或无法解析' }, { status: 400 });
    }

    // 智能分段：按段落切分，每段控制在 500-1500 字符之间
    const chunks = smartChunk(extractedText, 1000);

    let insertedCount = 0;
    for (const chunk of chunks) {
      if (chunk.trim().length > 10) { // 忽略太短的碎片
        addDocument(kbName, chunk.trim(), source || fileName, category, fileName);
        insertedCount++;
      }
    }

    const stats = getStats();

    return NextResponse.json({
      success: true,
      fileName,
      chunksInserted: insertedCount,
      totalChars: extractedText.length,
      stats,
    });

  } catch (error) {
    console.error('File upload error:', error);
    return NextResponse.json(
      { error: '文件处理失败: ' + error.message },
      { status: 500 }
    );
  }
}

/**
 * 智能分段函数
 * 优先按"双换行"(段落)拆分，再按"单换行"补切，
 * 最后如果单段仍然太长，则按指定长度硬切（不破坏句子边界）
 */
function smartChunk(text, targetSize) {
  // 先按双换行拆分成段落
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);

  const chunks = [];
  let currentChunk = '';

  for (const para of paragraphs) {
    // 如果单个段落太长（超过 targetSize * 2），再进行子切分
    if (para.length > targetSize * 2) {
      // 先把当前累积的存下来
      if (currentChunk.trim()) {
        chunks.push(currentChunk.trim());
        currentChunk = '';
      }
      // 按句号/问号/感叹号/换行切分长段落
      const sentences = para.split(/(?<=[。！？\n])/);
      let subChunk = '';
      for (const sentence of sentences) {
        if ((subChunk + sentence).length > targetSize && subChunk.trim()) {
          chunks.push(subChunk.trim());
          subChunk = sentence;
        } else {
          subChunk += sentence;
        }
      }
      if (subChunk.trim()) {
        currentChunk = subChunk;
      }
    } else if ((currentChunk + '\n\n' + para).length > targetSize && currentChunk.trim()) {
      chunks.push(currentChunk.trim());
      currentChunk = para;
    } else {
      currentChunk = currentChunk ? currentChunk + '\n\n' + para : para;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}
