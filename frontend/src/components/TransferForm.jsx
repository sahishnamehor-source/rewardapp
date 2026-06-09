import React, { useState, useEffect, useRef } from 'react';

export default function TransferForm({ userPoints, onTransferSuccess, token }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  
  const dropdownRef = useRef(null);

  // Search users whenever searchQuery changes
  useEffect(() => {
    const fetchUsers = async () => {
      if (searchQuery.trim().length === 0) {
        setUsers([]);
        return;
      }

      setSearchLoading(true);
      try {
        const response = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        const data = await response.json();
        if (response.ok) {
          setUsers(data.users);
        }
      } catch (err) {
        console.error('Failed to search users:', err);
      } finally {
        setSearchLoading(false);
      }
    };

    const delayDebounce = setTimeout(() => {
      fetchUsers();
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, token]);

  // Click outside listener to close search dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectUser = (user) => {
    setSelectedUser(user);
    setSearchQuery(user.username);
    setShowDropdown(false);
    setError('');
    setSuccess('');
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!selectedUser) {
      setError('Please search and select a recipient user.');
      return;
    }

    const transferAmount = parseInt(amount, 10);
    if (isNaN(transferAmount) || transferAmount <= 0) {
      setError('Please enter a valid positive transfer amount.');
      return;
    }

    // Validation: Sender point threshold check
    if (userPoints <= 10) {
      setError('You must have more than 10 points to transfer (current balance: ' + userPoints + ').');
      return;
    }

    // Validation: Balance cover check
    if (transferAmount > userPoints) {
      setError(`Insufficient points. You cannot transfer more than your balance of ${userPoints} points.`);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/transfers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipient_id: selectedUser.id,
          amount: transferAmount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Transfer failed.');
      }

      setSuccess(`Successfully transferred ${transferAmount} points to ${selectedUser.username}!`);
      setAmount('');
      setSearchQuery('');
      setSelectedUser(null);
      
      // Refresh points count & dashboard history
      onTransferSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const clearSelection = () => {
    setSelectedUser(null);
    setSearchQuery('');
    setError('');
    setSuccess('');
  };

  return (
    <div className="glass-card glow-cyan" style={{ padding: '24px', position: 'relative' }}>
      <h2 className="section-title">
        <span>💸</span> Transfer Points
      </h2>

      {error && (
        <div className="alert-error" style={{ marginBottom: '15px' }}>
          <span>⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="transfer-status-box" style={{ marginBottom: '15px' }}>
          <span>✅</span>
          <span>{success}</span>
        </div>
      )}

      {/* Warning/Help Notification */}
      {userPoints <= 10 && (
        <div style={{
          background: 'rgba(245, 158, 11, 0.12)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          color: 'var(--warning)',
          padding: '12px',
          borderRadius: 'var(--radius-sm)',
          fontSize: '0.85rem',
          marginBottom: '15px'
        }}>
          💡 <strong>Transfer Locked:</strong> Transfers are only allowed if your balance is above 10 points. Earn some points first!
        </div>
      )}

      <form onSubmit={handleTransfer}>
        {/* Recipient Search Input */}
        <div className="form-group" style={{ position: 'relative' }} ref={dropdownRef}>
          <label className="form-label" htmlFor="recipient">Search Recipient</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              id="recipient"
              className="form-input"
              placeholder="Search by username..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedUser(null);
                setShowDropdown(true);
                setError('');
                setSuccess('');
              }}
              onFocus={() => setShowDropdown(true)}
              disabled={loading || !!selectedUser}
              required
            />
            {selectedUser && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={clearSelection}
                disabled={loading}
                style={{ padding: '0 15px' }}
              >
                Clear
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {showDropdown && searchQuery.trim().length > 0 && !selectedUser && (
            <div className="search-dropdown">
              {searchLoading && <div className="search-empty">Searching users...</div>}
              {!searchLoading && users.length === 0 && (
                <div className="search-empty">No matching users found.</div>
              )}
              {!searchLoading && users.map((user) => (
                <div
                  key={user.id}
                  className="search-item"
                  onClick={() => handleSelectUser(user)}
                >
                  {user.username}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Transfer Amount Input */}
        <div className="form-group">
          <label className="form-label" htmlFor="amount">Points to Transfer</label>
          <input
            type="number"
            id="amount"
            className="form-input"
            placeholder="E.g., 5"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError('');
              setSuccess('');
            }}
            disabled={loading || userPoints <= 10}
            min="1"
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-cyan"
          style={{ width: '100%', marginTop: '10px' }}
          disabled={loading || !selectedUser || userPoints <= 10}
        >
          {loading ? 'Processing Transfer...' : 'Confirm Transfer'}
        </button>
      </form>
    </div>
  );
}
