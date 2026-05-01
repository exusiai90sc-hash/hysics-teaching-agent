/**
 * 工作流：严格三阶段，不可回退
 */

export const WORKFLOW_STEPS = {
  phase1_design: {
    id: 'phase1_design',
    label: '设计提问',
    description: '输入教案 → AI 出 5-6 个候选提问 → 教师挑选/微调',
    icon: '💡',
    phaseNumber: 1,
  },
  phase2_materials: {
    id: 'phase2_materials',
    label: '生成素材',
    description: '根据确认的提问 → AI 给板书结构和书写建议',
    icon: '📋',
    phaseNumber: 2,
  },
  phase3_feedback: {
    id: 'phase3_feedback',
    label: '课后反馈',
    description: '输入课堂反馈 → 自动归档到知识库',
    icon: '📝',
    phaseNumber: 3,
  },
  finished: {
    id: 'finished',
    label: '已完成',
    description: '本次工作流结束',
    icon: '✅',
    phaseNumber: 4,
  },
};

export const PHASE_ORDER = ['phase1_design', 'phase2_materials', 'phase3_feedback', 'finished'];

/**
 * 只能向前，不能回退
 */
export function getNextPhase(current) {
  const idx = PHASE_ORDER.indexOf(current);
  if (idx < 0 || idx >= PHASE_ORDER.length - 1) return null;
  return PHASE_ORDER[idx + 1];
}

export function getStepInfo(stepId) {
  return WORKFLOW_STEPS[stepId] || null;
}

export function getPhaseNumber(stepId) {
  return WORKFLOW_STEPS[stepId]?.phaseNumber || 0;
}
