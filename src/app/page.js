'use client';

import { useState, useEffect, useCallback } from 'react';
import WorkflowPanel from '@/components/WorkflowPanel';
import ChatPanel from '@/components/ChatPanel';
import KnowledgePanel from '@/components/KnowledgePanel';

export default function Home() {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [currentStep, setCurrentStep] = useState('phase1_design');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => { fetchSessions(); }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sessions');
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch (e) { console.error(e); }
  };

  const loadSession = useCallback(async (sessionId) => {
    try {
      const res = await fetch(`/api/sessions?id=${sessionId}`);
      const data = await res.json();
      if (data.session) {
        setActiveSessionId(sessionId);
        setCurrentStep(data.session.current_step);
        setMessages((data.messages || []).map(m => ({ role: m.role, content: m.content })));
      }
    } catch (e) { showToast('加载失败', 'error'); }
  }, []);

  const createNewSession = async (title) => {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title || '新的备课会话' }),
      });
      const data = await res.json();
      if (data.session) {
        await fetchSessions();
        setActiveSessionId(data.session.id);
        setCurrentStep('phase1_design');
        setMessages([]);
        showToast('已创建，请粘贴教案');
      }
    } catch (e) { showToast('创建失败', 'error'); }
  };

  const deleteSession = async (id) => {
    try {
      await fetch(`/api/sessions?id=${id}`, { method: 'DELETE' });
      await fetchSessions();
      if (activeSessionId === id) {
        setActiveSessionId(null);
        setMessages([]);
        setCurrentStep('phase1_design');
      }
      showToast('已删除');
    } catch (e) { showToast('删除失败', 'error'); }
  };

  const renameSession = async (id, newTitle) => {
    try {
      const res = await fetch('/api/sessions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, title: newTitle }),
      });
      if (res.ok) {
        await fetchSessions();
        showToast('重命名成功');
      }
    } catch (e) { showToast('重命名失败', 'error'); }
  };

  const sendMessage = async (content) => {
    if (!activeSessionId || loading) return;

    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: content,
          step: currentStep,
        }),
      });

      const data = await res.json();
      if (data.error) {
        showToast(data.error, 'error');
        // 出错时最好也重新拉取一次以防本地状态脏掉
        loadSession(activeSessionId);
      } else {
        if (data.messages) {
          setMessages(data.messages.map(m => ({ role: m.role, content: m.content })));
        }
      }
    } catch (e) {
      showToast('发送失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  // 严格前进，不可回退
  const advancePhase = async () => {
    if (!activeSessionId || loading) return;
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: currentStep === 'phase3_feedback'
            ? '请总结本次反馈要点。'
            : '教师已确认，请根据上述内容继续。',
          step: currentStep,
          action: 'advance',
        }),
      });

      const data = await res.json();
      if (data.error) {
        showToast(data.error, 'error');
        loadSession(activeSessionId);
      } else {
        if (data.advanced && data.currentStep) {
          setCurrentStep(data.currentStep);

          const phaseNames = {
            phase2_materials: '素材生成',
            phase3_feedback: '课后反馈',
            finished: '已归档完成',
          };
          const name = phaseNames[data.currentStep];

          if (data.currentStep === 'finished') {
            showToast('✅ 提问+反馈已归档到知识库');
          } else {
            showToast(`已进入: ${name}`);
          }
        }

        // 以数据库返回的真实记录为主
        if (data.messages) {
          setMessages(data.messages.map(m => ({ role: m.role, content: m.content })));
        }
      }
    } catch (e) {
      showToast('操作失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <WorkflowPanel
        currentStep={currentStep}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={loadSession}
        onNewSession={createNewSession}
        onDeleteSession={deleteSession}
        onRenameSession={renameSession}
      />

      <ChatPanel
        sessionId={activeSessionId}
        currentStep={currentStep}
        messages={messages}
        onSendMessage={sendMessage}
        onAdvancePhase={advancePhase}
        loading={loading}
      />

      <KnowledgePanel onToast={showToast} />

      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.type === 'success' ? '✅' : '❌'} {toast.message}
        </div>
      )}
    </div>
  );
}
