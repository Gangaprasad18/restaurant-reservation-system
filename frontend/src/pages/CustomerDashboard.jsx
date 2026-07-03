import { useEffect, useState } from 'react';
import api from '../api/api';

const todayStr = () => new Date().toISOString().split('T')[0];

export default function CustomerDashboard() {
  const [timeSlots, setTimeSlots] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [availableTables, setAvailableTables] = useState([]);
  const [form, setForm] = useState({ date: todayStr(), timeSlot: '', guests: 2, tableId: '' });
  const [message, setMessage] = useState({ type: '', text: '' });
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadReservations = async () => {
    const res = await api.get('/reservations/my');
    setReservations(res.data.reservations);
  };

  useEffect(() => {
    api.get('/meta').then((res) => setTimeSlots(res.data.timeSlots));
    loadReservations();
  }, []);

  // Whenever date/timeSlot/guests change, re-check which tables are available
  useEffect(() => {
    setForm((f) => ({ ...f, tableId: '' }));
    setAvailableTables([]);
    if (!form.date || !form.timeSlot || !form.guests) return;

    setCheckingAvailability(true);
    api
      .get('/tables/available', {
        params: { date: form.date, timeSlot: form.timeSlot, guests: form.guests },
      })
      .then((res) => setAvailableTables(res.data.availableTables))
      .catch(() => setAvailableTables([]))
      .finally(() => setCheckingAvailability(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.date, form.timeSlot, form.guests]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    if (!form.tableId) {
      setMessage({ type: 'error', text: 'Please select an available table.' });
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/reservations', {
        date: form.date,
        timeSlot: form.timeSlot,
        guests: Number(form.guests),
        tableId: form.tableId,
      });
      setMessage({ type: 'success', text: 'Reservation created successfully!' });
      setForm((f) => ({ ...f, timeSlot: '', tableId: '' }));
      setAvailableTables([]);
      loadReservations();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Booking failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this reservation?')) return;
    try {
      await api.delete(`/reservations/${id}`);
      loadReservations();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Cancel failed.' });
    }
  };

  const activeReservations = reservations.filter((r) => r.status === 'active');
  const pastReservations = reservations.filter((r) => r.status === 'cancelled');

  return (
    <div className="page">
      <h1>My Reservations</h1>

      <section className="card">
        <h2>New Reservation</h2>
        {message.text && (
          <div className={`alert alert-${message.type === 'error' ? 'error' : 'success'}`}>
            {message.text}
          </div>
        )}
        <form className="reservation-form" onSubmit={handleSubmit}>
          <label>
            Date
            <input
              type="date"
              name="date"
              min={todayStr()}
              value={form.date}
              onChange={handleChange}
              required
            />
          </label>
          <label>
            Time Slot
            <select name="timeSlot" value={form.timeSlot} onChange={handleChange} required>
              <option value="">Select a slot</option>
              {timeSlots.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>
          <label>
            Guests
            <input
              type="number"
              name="guests"
              min={1}
              max={20}
              value={form.guests}
              onChange={handleChange}
              required
            />
          </label>
          <label>
            Table
            <select
              name="tableId"
              value={form.tableId}
              onChange={handleChange}
              required
              disabled={!form.timeSlot || checkingAvailability}
            >
              <option value="">
                {checkingAvailability
                  ? 'Checking availability...'
                  : !form.timeSlot
                  ? 'Select a time slot first'
                  : availableTables.length === 0
                  ? 'No tables available'
                  : 'Select a table'}
              </option>
              {availableTables.map((t) => (
                <option key={t._id} value={t._id}>
                  Table {t.tableNumber} (seats {t.capacity})
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={submitting || !form.tableId}>
            {submitting ? 'Booking...' : 'Book Table'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Upcoming / Active Reservations</h2>
        {activeReservations.length === 0 ? (
          <p className="empty-state">No active reservations.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Time Slot</th>
                <th>Guests</th>
                <th>Table</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {activeReservations.map((r) => (
                <tr key={r._id}>
                  <td>{r.date}</td>
                  <td>{r.timeSlot}</td>
                  <td>{r.guests}</td>
                  <td>
                    Table {r.table?.tableNumber} (seats {r.table?.capacity})
                  </td>
                  <td>
                    <button className="btn-danger" onClick={() => handleCancel(r._id)}>
                      Cancel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {pastReservations.length > 0 && (
        <section className="card">
          <h2>Cancelled</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Time Slot</th>
                <th>Guests</th>
                <th>Table</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {pastReservations.map((r) => (
                <tr key={r._id} className="row-muted">
                  <td>{r.date}</td>
                  <td>{r.timeSlot}</td>
                  <td>{r.guests}</td>
                  <td>Table {r.table?.tableNumber}</td>
                  <td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
