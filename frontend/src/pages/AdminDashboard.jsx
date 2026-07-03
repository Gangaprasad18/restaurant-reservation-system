import { useEffect, useState } from 'react';
import api from '../api/api';

export default function AdminDashboard() {
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [newTable, setNewTable] = useState({ tableNumber: '', capacity: '' });

  const loadReservations = async () => {
    const params = {};
    if (dateFilter) params.date = dateFilter;
    if (statusFilter) params.status = statusFilter;
    const res = await api.get('/reservations', { params });
    setReservations(res.data.reservations);
  };

  const loadTables = async () => {
    const res = await api.get('/tables');
    setTables(res.data.tables);
  };

  useEffect(() => {
    loadReservations();
    loadTables();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFilter, statusFilter]);

  const handleCancelReservation = async (id) => {
    if (!window.confirm('Cancel this reservation?')) return;
    try {
      await api.delete(`/reservations/${id}/admin`);
      loadReservations();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Cancel failed.' });
    }
  };

  const handleAddTable = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      await api.post('/tables', {
        tableNumber: Number(newTable.tableNumber),
        capacity: Number(newTable.capacity),
      });
      setNewTable({ tableNumber: '', capacity: '' });
      setMessage({ type: 'success', text: 'Table added.' });
      loadTables();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to add table.' });
    }
  };

  const handleToggleTable = async (table) => {
    try {
      await api.patch(`/tables/${table._id}`, { isActive: !table.isActive });
      loadTables();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Update failed.' });
    }
  };

  const handleDeleteTable = async (id) => {
    if (!window.confirm('Delete this table? Only possible if it has no active reservations.'))
      return;
    try {
      await api.delete(`/tables/${id}`);
      loadTables();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Delete failed.' });
    }
  };

  return (
    <div className="page">
      <h1>Admin Panel</h1>
      {message.text && (
        <div className={`alert alert-${message.type === 'error' ? 'error' : 'success'}`}>
          {message.text}
        </div>
      )}

      <section className="card">
        <h2>All Reservations</h2>
        <div className="filters">
          <label>
            Filter by date
            <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
          </label>
          <label>
            Filter by status
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <button
            className="btn-link"
            onClick={() => {
              setDateFilter('');
              setStatusFilter('');
            }}
          >
            Clear filters
          </button>
        </div>

        {reservations.length === 0 ? (
          <p className="empty-state">No reservations found.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Date</th>
                <th>Time Slot</th>
                <th>Guests</th>
                <th>Table</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((r) => (
                <tr key={r._id} className={r.status === 'cancelled' ? 'row-muted' : ''}>
                  <td>
                    {r.user?.name}
                    <br />
                    <small>{r.user?.email}</small>
                  </td>
                  <td>{r.date}</td>
                  <td>{r.timeSlot}</td>
                  <td>{r.guests}</td>
                  <td>Table {r.table?.tableNumber}</td>
                  <td>{r.status}</td>
                  <td>
                    {r.status === 'active' && (
                      <button className="btn-danger" onClick={() => handleCancelReservation(r._id)}>
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2>Manage Tables</h2>
        <form className="table-form" onSubmit={handleAddTable}>
          <label>
            Table Number
            <input
              type="number"
              min={1}
              value={newTable.tableNumber}
              onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
              required
            />
          </label>
          <label>
            Capacity
            <input
              type="number"
              min={1}
              value={newTable.capacity}
              onChange={(e) => setNewTable({ ...newTable, capacity: e.target.value })}
              required
            />
          </label>
          <button type="submit">Add Table</button>
        </form>

        <table className="table">
          <thead>
            <tr>
              <th>Table #</th>
              <th>Capacity</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {tables.map((t) => (
              <tr key={t._id}>
                <td>{t.tableNumber}</td>
                <td>{t.capacity}</td>
                <td>{t.isActive ? 'Active' : 'Inactive'}</td>
                <td className="row-actions">
                  <button className="btn-link" onClick={() => handleToggleTable(t)}>
                    {t.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button className="btn-danger" onClick={() => handleDeleteTable(t._id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
