import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { StaffUser, UserRole } from '@/types';

interface AuditEntry {
  _id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  createdAt: string;
}

export function AdminStaffPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'manager' | 'kitchen' | 'waiter'>('waiter');
  const [error, setError] = useState<string | null>(null);

  const { data: staff = [] } = useQuery({
    queryKey: ['admin-staff'],
    queryFn: () => api.get<StaffUser[]>('/admin/staff'),
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => api.get<AuditEntry[]>('/admin/audit-logs'),
  });

  const createMut = useMutation({
    mutationFn: () => api.post('/admin/staff', { name, email, password, role }),
    onSuccess: () => {
      setName('');
      setEmail('');
      setPassword('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to create staff'),
  });

  const toggleActiveMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/admin/staff/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
  });

  const changeRoleMut = useMutation({
    mutationFn: ({ id, role: nextRole }: { id: string; role: UserRole }) =>
      api.patch(`/admin/staff/${id}`, { role: nextRole }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-staff'] }),
  });

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl font-bold text-ink">Staff &amp; Security Audit Logs</h1>

      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">Provision Staff Account</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate();
          }}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (8+ chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          />
          <select
            value={role}
            onChange={(e) =>
              setRole(e.target.value as 'admin' | 'manager' | 'kitchen' | 'waiter')
            }
            className="rounded-md border border-earth/25 bg-ivory px-3 py-2 text-sm"
          >
            <option value="waiter">Waiter</option>
            <option value="kitchen">Kitchen Staff</option>
            <option value="manager">Restaurant Manager</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="submit"
            className="rounded-md bg-earth px-4 py-2 text-sm font-semibold text-ivory hover:bg-earth-dark"
          >
            Create Account
          </button>
        </form>
        {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
      </section>

      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">Team Roster</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-earth/15 text-xs uppercase text-ink-subtle">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-earth/10">
              {staff.map((u) => {
                const uid = u._id || u.id || '';
                return (
                  <tr key={uid}>
                    <td className="py-3 pr-4 font-semibold">{u.name}</td>
                    <td className="py-3 pr-4 text-xs text-ink-muted">{u.email}</td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          changeRoleMut.mutate({ id: uid, role: e.target.value as UserRole })
                        }
                        className="rounded border border-earth/20 bg-ivory px-2 py-1 text-xs"
                      >
                        <option value="waiter">waiter</option>
                        <option value="kitchen">kitchen</option>
                        <option value="manager">manager</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() =>
                          toggleActiveMut.mutate({ id: uid, isActive: !u.isActive })
                        }
                        className={`rounded px-2.5 py-1 text-xs font-semibold ${
                          u.isActive ? 'bg-sage-light text-sage-dark' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-earth/15 bg-ivory-50 p-6 shadow-card">
        <h2 className="font-serif text-xl font-semibold text-ink">Recent Security Audit Logs</h2>
        <div className="mt-4 max-h-80 overflow-y-auto space-y-2 text-xs">
          {logs.map((log) => (
            <div
              key={log._id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-earth/10 bg-ivory p-2.5"
            >
              <span>
                <strong className="font-mono text-earth">{log.action}</strong> by {log.actorEmail}{' '}
                ({log.actorRole}) on {log.resourceType}
              </span>
              <span className="font-mono text-ink-subtle">
                {new Date(log.createdAt).toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
