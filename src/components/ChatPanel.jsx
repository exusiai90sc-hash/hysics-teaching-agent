'use client';

import { useState, useRef, useEffect } from 'react';
import { WORKFLOW_STEPS } from '@/lib/workflow';

export default function ChatPanel({
  sessionId,
  currentStep,
  messages,
  onSendMessage,
  onAdvancePhase,
  loading,
}) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const stepInfo = WORKFLOW_STEPS[currentStep];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = () => {
    if (!input.trim() || loading) return;
    onSendMessage(input.trim());
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = '44px';
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextareaChange = (e) => {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = '44px';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  };

  if (!sessionId) {
    return (
      <div className="panel-center">
        <div className="welcome-screen">
          <div className="welcome-icon">🧪</div>
          <h2>课堂提问设计工作流</h2>
          <p>点击左侧「新建备课会话」开始。粘贴教案，AI 帮你出提问选项。</p>
        </div>
      </div>
    );
  }

  const getPlaceholder = () => {
    switch (currentStep) {
      case 'phase1_design':
        return '粘贴教案内容（课题、目标、重难点），或对AI的提问选项说"要第2和第5个""第3个再难点"…';
      case 'phase2_materials':
        return '对板书建议提修改意见，如"把公式区放左边""颜色换一下"…';
      case 'phase3_feedback':
        return '输入课后反馈：学生哪些答对了、哪些卡住了、有什么意外情况…';
      default:
        return '请输入…';
    }
  };

  const getAdvanceLabel = () => {
    switch (currentStep) {
      case 'phase1_design': return '✅ 确认提问方案，进入素材生成';
      case 'phase2_materials': return '✅ 确认素材，进入课后反馈';
      case 'phase3_feedback': return '📦 保存反馈并归档';
      default: return null;
    }
  };

  const advanceLabel = getAdvanceLabel();

  return (
    <div className="panel-center">
      <div className="chat-header">
        <div className="chat-header-info">
          <h3>{stepInfo?.icon} {stepInfo?.label}</h3>
        </div>
        <div className="chat-step-badge">
          阶段 {stepInfo?.phaseNumber || '—'} / 3
        </div>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">{stepInfo?.icon || '💬'}</div>
            <p>{stepInfo?.description}</p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {currentStep === 'phase1_design' && '粘贴教案后，AI 会给出 5-6 个候选提问供你挑选'}
              {currentStep === 'phase2_materials' && 'AI 会根据确认的提问给出板书建议'}
              {currentStep === 'phase3_feedback' && '输入课后反馈后，系统自动归档'}
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`message ${msg.role}`}>
            <div className="message-avatar">
              {msg.role === 'user' ? '👨‍🏫' : '🤖'}
            </div>
            <div className="message-content">{msg.content}</div>
          </div>
        ))}

        {loading && (
          <div className="message assistant">
            <div className="message-avatar">🤖</div>
            <div className="message-content">
              <div className="loading-dots"><span></span><span></span><span></span></div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {currentStep !== 'finished' ? (
        <div className="chat-input-area">
          {advanceLabel && messages.length > 0 && (
            <div className="action-buttons">
              <button className="action-btn success" onClick={onAdvancePhase}>
                {advanceLabel}
              </button>
            </div>
          )}
          <div className="chat-input-wrapper" style={{ marginTop: messages.length > 0 ? '8px' : '0' }}>
            <textarea
              ref={textareaRef}
              className="chat-textarea"
              placeholder={getPlaceholder()}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              rows={1}
            />
            <button className="send-btn" onClick={handleSend} disabled={!input.trim() || loading}>
              ▶
            </button>
          </div>
        </div>
      ) : (
        <div className="chat-input-area" style={{ textAlign: 'center', padding: '24px' }}>
          <p style={{ color: 'var(--success)', fontSize: '0.9rem' }}>
            ✅ 本次工作流已完成，提问+反馈已归档到知识库
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: 8 }}>
            下次备课请点左侧「新建备课会话」
          </p>
        </div>
      )}
    </div>
  );
}
