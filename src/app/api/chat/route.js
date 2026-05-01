import { NextResponse } from 'next/server';
import { addMessage, getRecentContext, getSession, updateSessionStep, getSessionMessages } from '@/lib/db';
import { chatWithGemini } from '@/lib/gemini';
import { getContextForStep, addDocument, KB_NAMES } from '@/lib/knowledge';
import { getNextPhase } from '@/lib/workflow';

export async function POST(request) {
  try {
    const body = await request.json();
    const { sessionId, message, step, action } = body;

    if (!sessionId || !message) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    const session = getSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: '会话不存在' }, { status: 404 });
    }

    const currentStep = step || session.current_step;
    let targetStep = currentStep;
    let nextStep = null;

    if (action === 'advance') {
      nextStep = getNextPhase(currentStep);
      if (nextStep) {
        targetStep = nextStep;
        
        const phaseNames = {
          phase2_materials: '素材生成',
          phase3_feedback: '课后反馈',
          finished: '已归档完成',
        };
        const name = phaseNames[targetStep];
        if (name) {
          addMessage(sessionId, 'assistant', `───── 🔄 进入：${name} ─────`, targetStep);
        }

        updateSessionStep(sessionId, targetStep);
        if (targetStep === 'finished') {
          archiveSessionToKB3(sessionId);
        }
      }
    }

    // 保存用户消息 (标记为触发这个最新阶段的起点)
    addMessage(sessionId, 'user', message, targetStep);

    // 获取对话上下文
    const recentContext = getRecentContext(sessionId, 10);

    // 获取知识库上下文（pinned 优先）使用 targetStep
    const knowledgeContext = getContextForStep(targetStep, message);

    // 构建消息列表
    const chatMessages = recentContext.map(m => ({
      role: m.role, content: m.content,
    }));
    if (chatMessages.length === 0 || chatMessages[chatMessages.length - 1].content !== message) {
      chatMessages.push({ role: 'user', content: message });
    }

    if (targetStep === 'finished') {
      let aiResponse = "本次备课提问和反馈已成功结构化归档入库。";
      addMessage(sessionId, 'assistant', aiResponse, targetStep);
    } else if (action === 'advance' && targetStep === 'phase3_feedback') {
      let aiResponse = "✅ 素材已就绪！\n\n课后请在这里随便聊两句这节课的实际情况，我将为您总结成《学情档案》并打包装入知识库。";
      addMessage(sessionId, 'assistant', aiResponse, targetStep);
    } else {
      let aiResponse = await chatWithGemini(chatMessages, targetStep, knowledgeContext);
      addMessage(sessionId, 'assistant', aiResponse, targetStep);
    }

    const sessionMessages = getSessionMessages(sessionId);

    return NextResponse.json({
      response: aiResponse,
      currentStep: targetStep,
      knowledgeUsed: !!knowledgeContext,
      advanced: !!nextStep,
      messages: sessionMessages,
    });

  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: '处理请求时出错: ' + error.message },
      { status: 500 }
    );
  }
}

/**
 * 把整个会话的提问设计+反馈打包存入 KB3
 */
function archiveSessionToKB3(sessionId) {
  try {
    const allMessages = getSessionMessages(sessionId);
    const session = getSession(sessionId);

    // 按阶段分组
    const phase1Msgs = allMessages.filter(m => m.step === 'phase1_design');
    const phase3Msgs = allMessages.filter(m => m.step === 'phase3_feedback');

    // 提取关键内容
    const designSummary = phase1Msgs
      .filter(m => m.role === 'assistant')
      .map(m => m.content)
      .slice(-2) // 最后两条AI回复（最终确认的版本）
      .join('\n');

    const feedbackSummary = phase3Msgs
      .filter(m => m.role === 'user')
      .map(m => m.content)
      .join('\n');

    if (designSummary || feedbackSummary) {
      const archiveContent = `【课堂提问归档】${session?.title || ''}
日期：${new Date().toLocaleDateString('zh-CN')}

── 确认的提问设计 ──
${designSummary || '（无）'}

── 课后教师反馈 ──
${feedbackSummary || '（无）'}`;

      addDocument(KB_NAMES.STUDENT_FEEDBACK, archiveContent, '系统自动归档', '教学心得');
    }
  } catch (e) {
    console.error('归档失败:', e);
  }
}
