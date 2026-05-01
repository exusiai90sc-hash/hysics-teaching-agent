'use client';

import { useState, useEffect, useRef } from 'react';

const KB_CONFIG = [
  { id: 'subject_matter', short: '教科书', icon: '📚',
    categories: ['教材原文', '教学理论', '问题设计', '课标考纲', '其他资料'] },
  { id: 'teaching_materials', short: '教学素材', icon: '🎓',
    categories: ['素材资源', '习题试卷', '课件设计', '板书设计', '其他资料'] },
  { id: 'student_feedback', short: '学情反馈', icon: '👨‍🎓',
    categories: ['课堂录音转写', '学生反馈', '教学心得', '班级学情', '其他资料'] },
];

const CATEGORY_COLORS = {
  '教材原文': '#4a9eff', '教学理论': '#a78bfa', '问题设计': '#f59e0b',
  '课标考纲': '#10b981', '素材资源': '#4a9eff', '习题试卷': '#ef4444',
  '课件设计': '#f59e0b', '板书设计': '#8b5cf6', '课堂录音转写': '#ec4899',
  '学生反馈': '#06b6d4', '教学心得': '#f97316', '班级学情': '#14b8a6',
  '其他资料': '#6b7280', '未分类': '#6b7280',
};

export default function KnowledgePanel({ onToast }) {
  const [activeKB, setActiveKB] = useState('subject_matter');
  const [activeCategory, setActiveCategory] = useState('全部');
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState({});
  const [categories, setCategories] = useState([]);
  const [newContent, setNewContent] = useState('');
  const [newSource, setNewSource] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedDoc, setExpandedDoc] = useState(null);
  const fileInputRef = useRef(null);

  const currentKB = KB_CONFIG.find(k => k.id === activeKB);

  useEffect(() => { fetchStats(); }, []);
  useEffect(() => { fetchDocuments(activeKB, activeCategory); }, [activeKB, activeCategory]);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/kb');
      const data = await res.json();
      if (data.stats) setStats(data.stats);
    } catch (e) { console.error(e); }
  };

  const fetchDocuments = async (kb, cat) => {
    setLoadingDocs(true);
    try {
      let url = `/api/kb?kb=${kb}`;
      if (cat && cat !== '全部') url += `&category=${encodeURIComponent(cat)}`;
      const res = await fetch(url);
      const data = await res.json();
      setDocuments(data.documents || []);
      setCategories(data.categories || []);
    } catch (e) { setDocuments([]); }
    finally { setLoadingDocs(false); }
  };

  const handleAddDocument = async () => {
    if (!newContent.trim()) return;
    setAdding(true);
    try {
      const res = await fetch('/api/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kbName: activeKB, content: newContent.trim(),
          source: newSource.trim() || '用户手动输入',
          category: newCategory || currentKB.categories[0],
        }),
      });
      const data = await res.json();
      if (data.success) {
        setNewContent(''); setNewSource('');
        fetchDocuments(activeKB, activeCategory);
        if (data.stats) setStats(data.stats);
        onToast?.('已添加', 'success');
      }
    } catch (e) { onToast?.('添加失败', 'error'); }
    finally { setAdding(false); }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kbName', activeKB);
      formData.append('category', newCategory || currentKB.categories[0]);
      formData.append('source', file.name);
      const res = await fetch('/api/kb/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.success) {
        onToast?.(`✅「${data.fileName}」已导入 ${data.chunksInserted} 段`, 'success');
        fetchDocuments(activeKB, activeCategory);
        if (data.stats) setStats(data.stats);
      } else {
        onToast?.('上传失败: ' + data.error, 'error');
      }
    } catch (e) { onToast?.('上传网络错误', 'error'); }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const handleDeleteDoc = async (id) => {
    try {
      await fetch(`/api/kb?id=${id}`, { method: 'DELETE' });
      fetchDocuments(activeKB, activeCategory);
      fetchStats();
      onToast?.('已删除', 'success');
    } catch (e) { onToast?.('删除失败', 'error'); }
  };

  const handleTogglePin = async (id, currentPinned) => {
    try {
      await fetch('/api/kb', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, pinned: !currentPinned }),
      });
      fetchDocuments(activeKB, activeCategory);
      onToast?.(!currentPinned ? '📌 已固定，对话时必定引用' : '已取消固定', 'success');
    } catch (e) { onToast?.('操作失败', 'error'); }
  };

  const handleExport = () => {
    window.open(`/api/kb/export?kb=${activeKB}`, '_blank');
  };

  const handleClearCategory = async () => {
    if (!confirm(`确定要清空「${currentKB?.short}」的「${activeCategory}」所有文档吗？此操作不可恢复。`)) return;
    try {
      let url = `/api/kb?clear=true&kb=${activeKB}`;
      if (activeCategory && activeCategory !== '全部') {
        url += `&category=${encodeURIComponent(activeCategory)}`;
      }
      await fetch(url, { method: 'DELETE' });
      fetchDocuments(activeKB, activeCategory);
      fetchStats();
      onToast?.('已清空', 'success');
    } catch (e) {
      onToast?.('清空失败', 'error');
    }
  };

  return (
    <div className="panel-right">
      <div className="panel-header">
        <h2>📖 知识库</h2>
        <p>勾选 = 对话时必定引用</p>
      </div>

      {/* KB Tabs */}
      <div className="kb-tabs">
        {KB_CONFIG.map(kb => (
          <button key={kb.id}
            className={`kb-tab ${activeKB === kb.id ? 'active' : ''}`}
            onClick={() => { setActiveKB(kb.id); setActiveCategory('全部'); }}
          >
            <span className="kb-tab-count">{stats[kb.id]?.count ?? '—'}</span>
            {kb.icon} {kb.short}
          </button>
        ))}
      </div>

      {/* Category Filter */}
      <div className="kb-category-bar">
        <button className={`kb-cat-tag ${activeCategory === '全部' ? 'active' : ''}`}
          onClick={() => setActiveCategory('全部')}>全部</button>
        {categories.map(cat => (
          <button key={cat.category}
            className={`kb-cat-tag ${activeCategory === cat.category ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat.category)}
            style={{ '--cat-color': CATEGORY_COLORS[cat.category] || '#6b7280' }}
          >
            {cat.category} <span className="kb-cat-count">{cat.count}</span>
          </button>
        ))}
      </div>

      {/* Documents */}
      <div className="kb-content">
        {loadingDocs ? (
          <div className="empty-state"><div className="loading-dots"><span></span><span></span><span></span></div></div>
        ) : documents.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📭</div>
            <p>暂无文档，上传文件或手动输入</p>
          </div>
        ) : (
          documents.map(doc => (
            <div key={doc.id}
              className={`kb-doc-item ${expandedDoc === doc.id ? 'expanded' : ''} ${doc.pinned ? 'pinned' : ''}`}
              onClick={() => setExpandedDoc(expandedDoc === doc.id ? null : doc.id)}
            >
              <div className="kb-doc-header">
                <button className="kb-pin-btn" title={doc.pinned ? '取消固定' : '固定到对话引用'}
                  onClick={(e) => { e.stopPropagation(); handleTogglePin(doc.id, doc.pinned); }}>
                  {doc.pinned ? '📌' : '☐'}
                </button>
                <span className="kb-doc-badge"
                  style={{ background: CATEGORY_COLORS[doc.category] || '#6b7280' }}>
                  {doc.category}
                </span>
                {doc.file_name && <span className="kb-doc-file-badge">📄 {doc.file_name}</span>}
                <button className="kb-doc-delete" title="删除"
                  onClick={(e) => { e.stopPropagation(); handleDeleteDoc(doc.id); }}>✕</button>
              </div>
              <div className={expandedDoc === doc.id ? 'kb-doc-text-full' : 'kb-doc-text'}>
                {doc.content}
              </div>
              {doc.source && <div className="kb-doc-source">📎 {doc.source}</div>}
            </div>
          ))
        )}
      </div>

      {/* Bottom toolbar */}
      <div className="kb-add-area">
        <div className="kb-add-toolbar">
          <button className="kb-toolbar-btn" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
            {uploading ? '⏳ 解析中…' : '📁 上传文件'}
          </button>
          <button className={`kb-toolbar-btn ${showAddForm ? 'active' : ''}`}
            onClick={() => setShowAddForm(!showAddForm)}>✏️ 手动输入</button>
          <button className="kb-toolbar-btn" onClick={handleExport} title="导出该知识库为TXT">
            📥 导出
          </button>
          {documents.length > 0 && (
            <button className="kb-toolbar-btn" onClick={handleClearCategory} title="一键清空当前显示的全部文档" style={{ color: 'var(--danger)' }}>
              🗑️ 批量清空
            </button>
          )}
          <select className="kb-category-select"
            value={newCategory || currentKB?.categories[0]}
            onChange={(e) => setNewCategory(e.target.value)}>
            {currentKB?.categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
          </select>
        </div>

        <input ref={fileInputRef} type="file" accept=".pdf,.docx,.doc,.txt,.md"
          style={{ display: 'none' }} onChange={handleFileUpload} />

        <div className="kb-file-hint">支持 PDF / Word / TXT / MD，自动分段</div>

        {showAddForm && (
          <div className="kb-add-form">
            <textarea placeholder={`向「${currentKB?.short}」添加内容…`}
              value={newContent} onChange={(e) => setNewContent(e.target.value)} />
            <input type="text" placeholder="来源说明（可选）"
              value={newSource} onChange={(e) => setNewSource(e.target.value)} />
            <button className="kb-add-btn" onClick={handleAddDocument}
              disabled={!newContent.trim() || adding}>
              {adding ? '添加中…' : '➕ 添加'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
