/**
 * 知识库管理：三库隔离 + pinned 优先
 *   KB1 subject_matter - 物理教科书/教学理论
 *   KB2 teaching_materials - 板书设计/教学素材
 *   KB3 student_feedback - 学情反馈/教学心得
 */

import { addKBDocument, searchKBDocuments, getKBDocuments, getKBStats, getKBCategories, getPinnedDocuments } from './db.js';

export const KB_NAMES = {
  SUBJECT_MATTER: 'subject_matter',
  TEACHING_MATERIALS: 'teaching_materials',
  STUDENT_FEEDBACK: 'student_feedback',
};

export const KB_LABELS = {
  subject_matter: '教科书 / 教学理论',
  teaching_materials: '板书设计 / 教学素材',
  student_feedback: '学情反馈 / 教学心得',
};

export const KB_CATEGORIES = {
  subject_matter: ['教材原文', '教学理论', '问题设计', '课标考纲', '其他资料'],
  teaching_materials: ['素材资源', '习题试卷', '课件设计', '板书设计', '其他资料'],
  student_feedback: ['课堂录音转写', '学生反馈', '教学心得', '班级学情', '其他资料'],
};

export function addDocument(kbName, content, source, category, fileName) {
  if (!Object.values(KB_NAMES).includes(kbName)) {
    throw new Error(`无效的知识库名称: ${kbName}`);
  }
  const validCategories = KB_CATEGORIES[kbName] || [];
  const finalCategory = validCategories.includes(category) ? category : (category || '其他资料');
  return addKBDocument(kbName, content, source, finalCategory, fileName);
}

export function searchKnowledge(kbName, query) {
  return searchKBDocuments(kbName, query);
}

export function listDocuments(kbName, category) {
  return getKBDocuments(kbName, category);
}

export function listCategories(kbName) {
  return getKBCategories(kbName);
}

export function getStats() {
  const raw = getKBStats();
  const result = {};
  for (const name of Object.values(KB_NAMES)) {
    const found = raw.find(s => s.kb_name === name);
    result[name] = { label: KB_LABELS[name], count: found ? found.count : 0 };
  }
  return result;
}

/**
 * 根据阶段检索知识库上下文
 * pinned 的文档必定包含，不够再搜索补充
 *
 * 阶段一：KB1(教科书) + KB3(学情)
 * 阶段二：KB2(素材)
 * 阶段三：KB3(学情)
 */
export function getContextForStep(step, query) {
  let kbNames = [];

  switch (step) {
    case 'phase1_design':
      kbNames = [KB_NAMES.SUBJECT_MATTER, KB_NAMES.STUDENT_FEEDBACK];
      break;
    case 'phase2_materials':
      kbNames = [KB_NAMES.TEACHING_MATERIALS];
      break;
    case 'phase3_feedback':
      kbNames = [KB_NAMES.STUDENT_FEEDBACK];
      break;
    default:
      return '';
  }

  if (kbNames.length === 0 || !query) return '';

  const allDocs = [];

  for (const kbName of kbNames) {
    // 1. pinned 文档必定包含
    const pinned = getPinnedDocuments(kbName);
    for (const doc of pinned) {
      allDocs.push({ ...doc, _pinned: true });
    }

    // 2. 搜索补充（排除已 pinned 的）
    const searched = searchKBDocuments(kbName, query);
    const pinnedIds = new Set(pinned.map(d => d.id));
    for (const doc of searched) {
      if (!pinnedIds.has(doc.id)) {
        allDocs.push(doc);
      }
    }
  }

  if (allDocs.length === 0) return '';

  // 限制总量：pinned 全保留，搜索结果最多补到 15 条
  const pinnedDocs = allDocs.filter(d => d._pinned);
  const searchedDocs = allDocs.filter(d => !d._pinned).slice(0, Math.max(0, 15 - pinnedDocs.length));
  const finalDocs = [...pinnedDocs, ...searchedDocs];

  const texts = finalDocs.map((d, i) => {
    const pin = d._pinned ? '📌' : '';
    return `${pin}[${i + 1}] ${d.content}`;
  }).join('\n---\n');

  return `（共 ${finalDocs.length} 条参考资料，其中 ${pinnedDocs.length} 条为手选）\n${texts}`;
}

/**
 * 初始化种子数据
 */
export function seedInitialData() {
  const stats = getStats();

  if (stats.subject_matter.count === 0) {
    addDocument(KB_NAMES.SUBJECT_MATTER,
      '认知负荷理论要点：新概念引入时控制并发信息量（7±2单元），公式推导分步骤，每步只增加一个新变量。',
      'Sweller认知负荷理论', '教学理论');
    addDocument(KB_NAMES.SUBJECT_MATTER,
      '问题化学习五问法：1.是什么 2.为什么 3.怎么样 4.怎么用 5.如果…会怎样。适用于概念课和规律课。',
      '问题化学习理论', '问题设计');
  }

  if (stats.teaching_materials.count === 0) {
    addDocument(KB_NAMES.TEACHING_MATERIALS,
      '板书设计原则：重要公式红色，辅助说明蓝色，强调概念橙色方框。左侧已知条件，中间推导，右侧结论。留白给学生思考。',
      '认知心理学与教学设计', '板书设计');
  }

  if (stats.student_feedback.count === 0) {
    addDocument(KB_NAMES.STUDENT_FEEDBACK,
      '高中生物理认知特点：形象思维占优，向量运算障碍大（60%出错），注意力前15分钟最集中。重点概念放课堂前半段。',
      '中国学生认知研究', '班级学情');
  }
}
