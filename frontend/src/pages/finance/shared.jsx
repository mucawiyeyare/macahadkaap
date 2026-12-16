import { useState, useEffect, useCallback, Children, cloneElement } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api';

export const METHODS = ['EVC Plus', 'eDahab', 'Cash', 'Bank Transfer', 'ZAAD'];
export const CATEGORIES = ['Guud', 'Rent', 'Utilities', 'Supplies', 'Maintenance', 'Transport', 'Other'];
export const FREQUENCIES = { monthly: 'Monthly', exam_fee: 'Exam Fee', term: 'Per term', annual: 'Annual', one_time: 'One time' };

export const today = () => new Date().toISOString().slice(0, 10);
export const studentName = (s) => s?.user?.fullName || 'Removed student';
export const teacherName = (t) => t?.user?.fullName || 'Removed teacher';
// Search by name, student ID, student phone or guardian name / phone.
export const matchesStudent = (s, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const text = [studentName(s), s?.studentId, s?.user?.phone, s?.guardianName, s?.guardianPhone].join(' ').toLowerCase();
  const digits = q.replace(/[\s+-]/g, '');
  return text.includes(q) || (/^\d{4,}$/.test(digits) && text.replace(/[\s+-]/g, '').includes(digits));
};

export const errorText = (err, fallback) => err.response?.data?.message || fallback;

export function useFinance() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const res = await api.get('/institute/finance');
      setData(res.data);
    } catch (err) {
      toast.error(errorText(err, 'Failed to load finance data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, reload };
}

export function Table({ columns, rows, empty }) {
  // Label each cell with its column, used by the stacked phone layout.
  const labelled = Children.map(rows, (row) =>
    cloneElement(
      row,
      {},
      Children.map(row.props.children, (cell, i) =>
        cell ? cloneElement(cell, { 'data-label': columns[i] }, <div className="min-w-0">{cell.props.children}</div>) : cell
      )
    )
  );
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="stack-table w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-white text-xs font-semibold uppercase text-slate-500">
            <tr>
              {columns.map((c) => (
                <th key={c} className="px-5 py-3.5">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {labelled}
            {(!rows || rows.length === 0) && (
              <tr>
                <td colSpan={columns.length} className="px-5 py-10 text-center text-slate-400">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FormActions({ onCancel, saving, label = 'Save' }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button type="button" onClick={onCancel} className="btn-secondary">
        Cancel
      </button>
      <button type="submit" disabled={saving} className="btn-primary">
        {saving ? 'Saving...' : label}
      </button>
    </div>
  );
}
