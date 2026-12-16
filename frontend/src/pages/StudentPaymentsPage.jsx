import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { CreditCard, CheckCircle2, AlertCircle, DollarSign } from 'lucide-react';
import api from '../services/api';
import {
  PageHeader,
  StatCard,
  Badge,
  LoadingSpinner,
  EmptyState,
  formatCurrency,
  formatDate,
} from '../components/UI';

export default function StudentPaymentsPage() {
  const [data, setData] = useState({ payments: [], summary: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/payments')
      .then(({ data: res }) => setData(res))
      .catch(() => toast.error('Failed to load fee & payment records'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader
        title="My Fees & Payment Status"
        subtitle="Review tuition invoices, exam fees, receipts, and any remaining balance."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={DollarSign}
          label="Total Fees Billed"
          value={formatCurrency(data.summary?.totalDue)}
          tone="blue"
        />
        <StatCard
          icon={CheckCircle2}
          label="Total Paid"
          value={formatCurrency(data.summary?.totalPaid)}
          tone="emerald"
        />
        <StatCard
          icon={AlertCircle}
          label="Remaining Balance"
          value={formatCurrency(data.summary?.totalBalance)}
          tone={data.summary?.totalBalance > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading payment history..." />
      ) : data.payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No fee invoices recorded"
          description="Your tuition and examination fee invoices will appear here."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Receipt #</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5">Academic Year</th>
                  <th className="px-5 py-3.5">Amount Due</th>
                  <th className="px-5 py-3.5">Amount Paid</th>
                  <th className="px-5 py-3.5">Balance</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.payments.map((p) => (
                  <tr key={p._id} className="hover:bg-blue-50/20">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-blue-700">
                      {p.receiptNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{p.description}</p>
                      <p className="text-xs text-slate-500">
                        Due: {formatDate(p.dueDate)} · Method: {p.paymentMethod?.replace('_', ' ').toUpperCase()}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{p.academicYear?.name}</td>
                    <td className="px-5 py-3.5 font-medium">{formatCurrency(p.amountDue)}</td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-700">
                      {formatCurrency(p.amountPaid)}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-rose-600">
                      {formatCurrency(p.balance)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        tone={
                          p.status === 'paid'
                            ? 'emerald'
                            : p.status === 'partial'
                            ? 'amber'
                            : 'rose'
                        }
                      >
                        {p.status.toUpperCase()}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
