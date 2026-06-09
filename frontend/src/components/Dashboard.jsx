import React, { useState, useEffect } from 'react';

export default function Dashboard({ user, token, answers, onAction }) {
  const [questionTitle, setQuestionTitle] = useState('');
  const [answerContent, setAnswerContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handlePostAnswer = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!questionTitle.trim() || !answerContent.trim()) {
      setError('Please fill in both the question and answer.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/answers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          question_title: questionTitle.trim(),
          content: answerContent.trim()
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to post answer.');
      }

      setSuccess(`Answer posted successfully! Earned 5 points.`);
      setQuestionTitle('');
      setAnswerContent('');
      onAction(); // Trigger central state refresh
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpvote = async (answerId) => {
    try {
      const response = await fetch(`/api/answers/${answerId}/upvote`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message);
      }
      onAction(); // Refresh state
    } catch (err) {
      alert(err.message || 'Error processing upvote.');
    }
  };

  const handleDownvote = async (answerId) => {
    try {
      const response = await fetch(`/api/answers/${answerId}/downvote`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message);
      }
      onAction(); // Refresh state
    } catch (err) {
      alert(err.message || 'Error processing downvote.');
    }
  };

  const handleDeleteAnswer = async (answerId) => {
    if (!confirm('Are you sure you want to delete your answer? This will deduct the points originally earned from this answer.')) {
      return;
    }

    try {
      const response = await fetch(`/api/answers/${answerId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message);
      }
      onAction(); // Refresh state
    } catch (err) {
      alert(err.message || 'Error deleting answer.');
    }
  };

  // Dynamic calculations display helper
  const renderFormulaExplanation = (answer) => {
    const base = 5;
    const bonus = answer.upvotes >= 5 ? 5 : 0;
    const downvotes = answer.downvotes;
    const rawSum = base + bonus - downvotes;
    
    let explanation = `+${base} Base`;
    if (bonus > 0) explanation += ` + ${bonus} Upvote Bonus (>=5 upvotes)`;
    if (downvotes > 0) explanation += ` - ${downvotes} Downvote${downvotes > 1 ? 's' : ''}`;
    
    if (rawSum < 0) {
      explanation += ` = Clamped to 0 min`;
    } else {
      explanation += ` = ${answer.points_contributed} Pts`;
    }

    return explanation;
  };

  return (
    <div>
      {/* 1. Stat Cards Dashboard Summary */}
      <div className="stats-grid">
        <div className="glass-card stat-card glow-cyan">
          <div className="stat-icon">💰</div>
          <div className="stat-label">Total Point Balance</div>
          <div className="stat-value points-glow">{user.points} XP</div>
        </div>

        <div className="glass-card stat-card">
          <div className="stat-icon">✍️</div>
          <div className="stat-label">Answers Contributed</div>
          <div className="stat-value">
            {answers.filter(a => a.user_id === user.id).length}
          </div>
        </div>

        <div className="glass-card stat-card">
          <div className="stat-icon">🔥</div>
          <div className="stat-label">Global Questions Answered</div>
          <div className="stat-value">{answers.length}</div>
        </div>
      </div>

      {/* 2. Post an Answer Form */}
      <div className="glass-card glow-indigo" style={{ padding: '28px', marginBottom: '40px' }}>
        <h2 className="section-title">
          <span>📝</span> Answer a Question (Earn +5 Points)
        </h2>

        {error && (
          <div className="alert-error" style={{ marginBottom: '15px' }}>
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="transfer-status-box" style={{ marginBottom: '15px' }}>
            <span>🎉</span>
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handlePostAnswer}>
          <div className="form-group">
            <label className="form-label" htmlFor="q_title">Question Title</label>
            <input
              type="text"
              id="q_title"
              className="form-input"
              placeholder="What is the question? (e.g., How does JWT verify signatures?)"
              value={questionTitle}
              onChange={(e) => setQuestionTitle(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="ans_content">Your Answer</label>
            <textarea
              id="ans_content"
              className="form-input"
              rows="3"
              style={{ resize: 'vertical' }}
              placeholder="Write your explanation here. Providing high-quality answers helps you earn upvotes!"
              value={answerContent}
              onChange={(e) => setAnswerContent(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '5px' }}
            disabled={loading}
          >
            {loading ? 'Submitting Answer...' : 'Publish Answer & Claim 5 XP'}
          </button>
        </form>
      </div>

      {/* 3. Global QA / Answers Feed */}
      <h2 className="section-title">
        <span>🌍</span> Community Q&A Feed (Vote & Test Clamping)
      </h2>

      {answers.length === 0 ? (
        <div className="glass-card empty-state">
          No answers have been published yet. Be the first to answer a question above!
        </div>
      ) : (
        answers.map((ans) => {
          const isOwnAnswer = ans.user_id === user.id;

          return (
            <div key={ans.id} className="glass-card answer-card">
              <div className="answer-header">
                <div>
                  <h3 className="answer-title">{ans.question_title}</h3>
                  <div className="answer-meta" style={{ marginTop: '5px' }}>
                    <span>By <strong className="answer-author">{ans.author_name}</strong></span>
                    <span>•</span>
                    <span>{new Date(ans.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                {isOwnAnswer && (
                  <button
                    className="btn btn-danger"
                    onClick={() => handleDeleteAnswer(ans.id)}
                    style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '4px' }}
                  >
                    Delete
                  </button>
                )}
              </div>

              <div className="answer-body">{ans.content}</div>

              <div className="answer-footer">
                <div className="voting-group">
                  {/* Upvote button */}
                  <button
                    className="vote-btn up"
                    onClick={() => handleUpvote(ans.id)}
                    title="Upvote answer (>= 5 upvotes awards +5 point bonus)"
                  >
                    <span>▲</span> Upvote ({ans.upvotes})
                  </button>

                  {/* Downvote button */}
                  <button
                    className="vote-btn down"
                    onClick={() => handleDownvote(ans.id)}
                    title="Downvote answer (deducts 1 point per downvote, clamped so contribution >= 0)"
                  >
                    <span>▼</span> Downvote ({ans.downvotes})
                  </button>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div className="contribution-badge">
                    Points: {ans.points_contributed} XP
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                    {renderFormulaExplanation(ans)}
                  </div>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
