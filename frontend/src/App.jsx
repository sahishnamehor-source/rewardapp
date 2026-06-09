import React, { useState, useEffect } from 'react';
import Auth from './components/Auth.jsx';
import Dashboard from './components/Dashboard.jsx';
import TransferForm from './components/TransferForm.jsx';
import TransactionsList from './components/TransactionsList.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [loading, setLoading] = useState(true);
  
  // App-wide live states
  const [answers, setAnswers] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Check auth session and fetch profile data
  const loadProfileAndFeed = async (activeToken) => {
    if (!activeToken) {
      setLoading(false);
      return;
    }

    try {
      // 1. Fetch user detailed profile (points, transactions, own answers)
      const profileRes = await fetch('/api/users/profile', {
        headers: {
          'Authorization': `Bearer ${activeToken}`,
        },
      });

      const profileData = await profileRes.json();

      if (!profileRes.ok) {
        // Token might be invalid or expired
        if (profileRes.status === 403 || profileRes.status === 401) {
          handleLogout();
        }
        throw new Error(profileData.message || 'Failed to load profile.');
      }

      setUser(profileData.user);
      setTransactions(profileData.transactions);

      // 2. Fetch all answers for the global Q&A feed
      const answersRes = await fetch('/api/answers', {
        headers: {
          'Authorization': `Bearer ${activeToken}`,
        },
      });
      const answersData = await answersRes.json();
      if (answersRes.ok) {
        setAnswers(answersData.answers);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfileAndFeed(token);
  }, [token]);

  const handleAuthSuccess = (authUser, authToken) => {
    setToken(authToken);
    setUser(authUser);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken('');
    setUser(null);
    setAnswers([]);
    setTransactions([]);
  };

  const refreshData = () => {
    loadProfileAndFeed(token);
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        gap: '20px'
      }}>
        <div style={{
          width: '50px',
          height: '50px',
          border: '3px solid var(--border-light)',
          borderTopColor: 'var(--secondary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <p style={{ 
          fontFamily: 'var(--font-heading)', 
          fontWeight: 600, 
          color: 'var(--text-muted)' 
        }}>Loading Aurora Dashboard...</p>
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}} />
      </div>
    );
  }

  // Not authenticated view
  if (!user || !token) {
    return <Auth onAuthSuccess={handleAuthSuccess} />;
  }

  // Authenticated Dashboard view
  return (
    <div className="dashboard-container">
      {/* Dynamic Navigation Bar */}
      <header className="nav-bar">
        <div className="logo-text">
          <span>✨</span> Aurora Rewards
        </div>
        <div className="user-status">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="user-avatar">{user.username.substring(0, 2).toUpperCase()}</span>
            <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{user.username}</span>
          </div>
          <button 
            onClick={handleLogout} 
            className="btn btn-secondary"
            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Grid: Left is Feed, Right is Transfers & Logs */}
      <main className="main-grid">
        <section>
          <Dashboard 
            user={user} 
            token={token} 
            answers={answers} 
            onAction={refreshData} 
          />
        </section>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          <TransferForm 
            userPoints={user.points} 
            token={token} 
            onTransferSuccess={refreshData} 
          />

          <TransactionsList 
            transactions={transactions} 
          />
        </aside>
      </main>
    </div>
  );
}
