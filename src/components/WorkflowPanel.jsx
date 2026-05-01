import { useState } from 'react';
import { WORKFLOW_STEPS, PHASE_ORDER } from '@/lib/workflow';

export default function WorkflowPanel({
  currentStep,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onRenameSession,
}) {
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const currentIdx = PHASE_ORDER.indexOf(currentStep);

  const handleNewSessionClick = () => {
    const title = prompt('请输入新备课会话的名称：', `备课会话 ${new Date().toLocaleDateString()}`);
    if (title !== null) {
      onNewSession(title.trim() || '未命名备课');
    }
  };

  const startRename = (e, session) => {
    e.stopPropagation();
    setEditingSessionId(session.id);
    setEditTitle(session.title);
  };

  const handleRenameSubmit = (id) => {
    if (editTitle.trim()) {
      onRenameSession(id, editTitle.trim());
    }
    setEditingSessionId(null);
  };

  return (
    <div className="panel-left">
      <div className="panel-header">
        <h2>⚛️ 物理备课助教</h2>
        <p>课堂提问设计工作流</p>
      </div>

      <button className="new-session-btn" onClick={handleNewSessionClick}>
        ＋ 新建备课会话
      </button>

      <div className="workflow-steps">
        {PHASE_ORDER.filter(id => id !== 'finished').map((stepId, index) => {
          const step = WORKFLOW_STEPS[stepId];
          if (!step) return null;

          const isActive = stepId === currentStep;
          const isCompleted = currentIdx > index;
          const isFinished = currentStep === 'finished';

          let className = 'step-item';
          if (isActive) className += ' active';
          if (isCompleted || isFinished) className += ' completed';

          return (
            <div key={stepId}>
              {index > 0 && (
                <div className={`step-connector ${isCompleted || isActive || isFinished ? 'active' : ''}`} />
              )}
              <div className={className}>
                <div className="step-number">{isCompleted || isFinished ? '✓' : step.phaseNumber}</div>
                <div className="step-info">
                  <div className="step-label">{step.label}</div>
                  <div className="step-desc">{step.description}</div>
                </div>
              </div>
            </div>
          );
        })}

        {currentStep === 'finished' && (
          <>
            <div className="step-connector active" />
            <div className="step-item completed">
              <div className="step-number">✓</div>
              <div className="step-info">
                <div className="step-label">已完成</div>
                <div className="step-desc">提问+反馈已归档到知识库</div>
              </div>
            </div>
          </>
        )}
      </div>

      {sessions && sessions.length > 0 && (
        <div className="session-list">
          <div className="session-list-title">历史会话</div>
          {sessions.map((s) => (
            <div
              key={s.id}
              className={`session-item ${s.id === activeSessionId ? 'active' : ''}`}
              onClick={() => onSelectSession(s.id)}
            >
              {editingSessionId === s.id ? (
                <input
                  autoFocus
                  className="session-rename-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onBlur={() => handleRenameSubmit(s.id)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit(s.id)}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                    {s.title}
                  </span>
                  <div className="session-actions">
                    <button
                      className="session-action-btn"
                      title="重命名"
                      onClick={(e) => startRename(e, s)}
                    >
                      ✎
                    </button>
                    <button
                      className="session-action-btn delete"
                      title="删除"
                      onClick={(e) => { e.stopPropagation(); onDeleteSession(s.id); }}
                    >
                      ✕
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

