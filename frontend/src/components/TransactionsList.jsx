import React from 'react';

export default function TransactionsList({ transactions = [] }) {
  
  // Format Date beautifully
  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper to resolve transaction badge styles
  const getBadgeDetails = (type) => {
    switch (type) {
      case 'answer_created':
        return { text: 'Answered', className: 'earned' };
      case 'upvote_bonus':
        return { text: 'Upvote Bonus', className: 'earned' };
      case 'upvote_bonus_revoked':
        return { text: 'Bonus Revoked', className: 'deducted' };
      case 'downvote_deduction':
        return { text: 'Downvote Penalty', className: 'deducted' };
      case 'downvote_refund':
        return { text: 'Refund', className: 'earned' };
      case 'answer_removed':
        return { text: 'Answer Removed', className: 'deducted' };
      case 'transfer_sent':
        return { text: 'Transfer Sent', className: 'deducted' };
      case 'transfer_received':
        return { text: 'Transfer Received', className: 'received' };
      default:
        return { text: 'System', className: 'received' };
    }
  };

  return (
    <div className="glass-card" style={{ padding: '24px' }}>
      <h2 className="section-title">
        <span>📜</span> Transaction Log
      </h2>

      {transactions.length === 0 ? (
        <div className="empty-state">
          No point changes recorded yet. Write an answer or receive points to see your audit history!
        </div>
      ) : (
        <div className="tx-list">
          {transactions.map((tx) => {
            const badge = getBadgeDetails(tx.type);
            const isPositive = tx.points_changed > 0;
            const pointsDisplay = isPositive ? `+${tx.points_changed}` : tx.points_changed;

            return (
              <div key={tx.id} className="tx-item">
                <div className="tx-details">
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={`tx-badge ${badge.className}`}>{badge.text}</span>
                    <span className="tx-time">{formatDate(tx.created_at)}</span>
                  </div>
                  <div className="tx-desc" style={{ marginTop: '6px' }}>{tx.description}</div>
                </div>
                <div className={`tx-amount ${isPositive ? 'plus' : 'minus'}`}>
                  {pointsDisplay}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
