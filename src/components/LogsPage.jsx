import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  LogOut,
  RefreshCw,
  Download,
  Search,
  Trash2,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from 'lucide-react';
import { isSupabaseConfigured } from '../services/supabase';
import {
  getAuthSession,
  subscribeAuthState,
  signInAdmin,
  signOutAdmin,
  fetchVisitLogs,
  deleteVisitLog,
  exportLogsToCsv,
} from '../services/visitLogs';

const EVENT_META = {
  site_open: { label: 'Site Open', tone: 'emerald' },
  estate_view: { label: 'Estate View', tone: 'sky' },
  estate_add: { label: 'Estate Added', tone: 'amber' },
  estate_update: { label: 'Estate Updated', tone: 'indigo' },
  estate_delete: { label: 'Estate Deleted', tone: 'danger' },
};

function formatLogTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { full: '—', relative: '' };

  const full = date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  let relative = '';
  if (diffSec < 60) relative = 'Just now';
  else if (diffSec < 3600) relative = `${Math.floor(diffSec / 60)}m ago`;
  else if (diffSec < 86400) relative = `${Math.floor(diffSec / 3600)}h ago`;
  else relative = `${Math.floor(diffSec / 86400)}d ago`;

  return { full, relative };
}

function formatLocation(row) {
  const parts = [row.city, row.region, row.country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  return row.timezone || '—';
}

function formatReferrer(referrer) {
  if (!referrer) return 'Direct';
  try {
    return new URL(referrer).hostname || referrer;
  } catch {
    return referrer;
  }
}

function DeviceIcon({ deviceType }) {
  if (deviceType === 'Mobile') return <Smartphone size={14} className="text-sky" />;
  if (deviceType === 'Tablet') return <Tablet size={14} className="text-indigo" />;
  return <Monitor size={14} className="text-emerald" />;
}

export default function LogsPage({ onBack }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [logs, setLogs] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState('');
  const [todayPrefix, setTodayPrefix] = useState(() => new Date().toLocaleDateString('en-CA'));

  const [eventFilter, setEventFilter] = useState('all');
  const [limit, setLimit] = useState(250);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;
    getAuthSession()
      .then((sess) => {
        if (!active) return;
        setSession(sess);
        if (sess) setLoadingLogs(true);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const unsubscribe = subscribeAuthState((nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
      if (!nextSession) {
        setLogs([]);
        setTotalCount(0);
        setLoadingLogs(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loadLogs = useCallback(async () => {
    if (!session) return;
    setLoadingLogs(true);
    setLogsError('');
    setTodayPrefix(new Date().toLocaleDateString('en-CA'));
    try {
      const result = await fetchVisitLogs({ limit, eventType: eventFilter });
      setLogs(result.rows);
      setTotalCount(result.totalCount);
    } catch (err) {
      setLogsError(err.message || 'Unable to load visitor logs from Supabase.');
    } finally {
      setLoadingLogs(false);
    }
  }, [session, limit, eventFilter]);

  useEffect(() => {
    if (!session) return;
    let active = true;

    fetchVisitLogs({ limit, eventType: eventFilter })
      .then((result) => {
        if (!active) return;
        setLogsError('');
        setLogs(result.rows);
        setTotalCount(result.totalCount);
        setTodayPrefix(new Date().toLocaleDateString('en-CA'));
      })
      .catch((err) => {
        if (!active) return;
        setLogsError(err.message || 'Unable to load visitor logs from Supabase.');
      })
      .finally(() => {
        if (active) setLoadingLogs(false);
      });

    return () => {
      active = false;
    };
  }, [session, limit, eventFilter]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setAuthError('Enter both admin email and password.');
      return;
    }
    setSigningIn(true);
    setAuthError('');
    try {
      const nextSession = await signInAdmin(email, password);
      if (nextSession) setLoadingLogs(true);
      setSession(nextSession);
      setPassword('');
    } catch (err) {
      setAuthError(err.message || 'Invalid admin credentials.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutAdmin();
      setSession(null);
      setLogs([]);
      setTotalCount(0);
      setExpandedId(null);
    } catch (err) {
      setLogsError(err.message || 'Unable to sign out.');
    }
  };

  const handleDeleteRow = async (id) => {
    try {
      await deleteVisitLog(id);
      setLogs((prev) => prev.filter((row) => row.id !== id));
      setTotalCount((prev) => Math.max(0, prev - 1));
      setConfirmDeleteId(null);
      if (expandedId === id) setExpandedId(null);
    } catch (err) {
      setLogsError(err.message || 'Failed to delete log entry.');
    }
  };

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((row) => {
      const fields = [
        row.event_type,
        row.estate_name,
        row.ip_address,
        row.city,
        row.region,
        row.country,
        row.timezone,
        row.device_type,
        row.os,
        row.browser,
        row.referrer,
        row.visitor_id,
        row.session_id,
      ];
      return fields.some((val) => val && String(val).toLowerCase().includes(q));
    });
  }, [logs, search]);

  const stats = useMemo(() => {
    const uniqueVisitors = new Set();
    let opensToday = 0;
    let hasServerIp = false;

    for (const row of logs) {
      if (row.visitor_id) uniqueVisitors.add(row.visitor_id);
      else if (row.ip_address) uniqueVisitors.add(row.ip_address);

      if (row.ip_address) hasServerIp = true;

      if (row.event_type === 'site_open') {
        const localDay = new Date(row.created_at).toLocaleDateString('en-CA');
        if (localDay === todayPrefix) opensToday += 1;
      }
    }

    return {
      uniqueVisitors: uniqueVisitors.size,
      opensToday,
      hasServerIp,
    };
  }, [logs, todayPrefix]);

  const isMissingTableError =
    logsError.toLowerCase().includes('visit_logs') &&
    (logsError.toLowerCase().includes('does not exist') ||
      logsError.toLowerCase().includes('schema cache') ||
      logsError.toLowerCase().includes('permission denied'));

  return (
    <div className="logs-page animate-in">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1>Visitor &amp; Access Logs</h1>
            <p>Protected telemetry for Tea Gardens Weather</p>
          </div>
        </div>

        <div className="topbar-controls">
          {session?.user?.email && (
            <span className="live-pill" title="Signed in via Supabase Auth">
              <ShieldCheck size={14} />
              <span>{session.user.email}</span>
            </span>
          )}

          {session && (
            <button type="button" className="btn-secondary" onClick={handleSignOut}>
              <LogOut size={15} />
              Sign Out
            </button>
          )}

          <button type="button" className="btn-secondary" onClick={onBack}>
            <ArrowLeft size={15} />
            Back to Weather
          </button>
        </div>
      </header>

      {!isSupabaseConfigured ? (
        <div className="state-box">
          <AlertTriangle size={28} className="text-amber" />
          <p>
            Supabase is not configured. Set <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code> (or GitHub Actions
            Secrets) to enable visitor logs.
          </p>
        </div>
      ) : authLoading ? (
        <div className="state-box">
          <RefreshCw size={28} className="spin text-emerald" />
          <p>Checking admin session...</p>
        </div>
      ) : !session ? (
        <div className="logs-auth-wrap">
          <div className="card logs-auth-card">
            <div className="logs-auth-head">
              <div className="logs-lock-icon">
                <Lock size={20} className="text-emerald" />
              </div>
              <div>
                <h2>Admin Sign In</h2>
                <p>Visitor logs are write-only for public visitors. Sign in to inspect logs.</p>
              </div>
            </div>

            <form onSubmit={handleSignIn} className="modal-form">
              <label>
                <span>Admin Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label>
                <span>Password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>

              {authError && <p className="form-error">{authError}</p>}

              <button type="submit" className="btn-primary logs-submit-btn" disabled={signingIn}>
                {signingIn ? (
                  <>
                    <RefreshCw size={15} className="spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    Sign In to View Logs
                  </>
                )}
              </button>
            </form>

            <p className="logs-auth-hint">
              Create admin users in Supabase Dashboard → Authentication → Users, and disable public
              sign-ups.
            </p>
          </div>
        </div>
      ) : (
        <>
          <section className="logs-kpi-grid">
            <div className="card logs-kpi-card">
              <span className="logs-kpi-label">Loaded / Total Logs</span>
              <strong className="logs-kpi-value">
                {filteredLogs.length} <span className="logs-kpi-sub">/ {totalCount}</span>
              </strong>
            </div>
            <div className="card logs-kpi-card">
              <span className="logs-kpi-label">Unique Visitors</span>
              <strong className="logs-kpi-value text-emerald">{stats.uniqueVisitors}</strong>
            </div>
            <div className="card logs-kpi-card">
              <span className="logs-kpi-label">Today&apos;s Site Opens</span>
              <strong className="logs-kpi-value text-sky">{stats.opensToday}</strong>
            </div>
            <div className="card logs-kpi-card">
              <span className="logs-kpi-label">IP &amp; Geo Capture</span>
              <strong className={`logs-kpi-value ${stats.hasServerIp ? 'text-emerald' : 'text-amber'}`}>
                {stats.hasServerIp ? 'Edge Active' : 'Client Only'}
              </strong>
            </div>
          </section>

          {logsError && (
            <div className="alert-banner warning" style={{ marginBottom: 12 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>
                  {isMissingTableError ? 'Supabase Visit Logs Setup Needed' : 'Error Loading Logs'}
                </strong>
                <p>
                  {logsError}
                  {isMissingTableError &&
                    ' — Run supabase/migrations/20261214_visit_logs.sql in the Supabase SQL Editor (see docs/VISIT_LOGS_SETUP.md).'}
                </p>
              </div>
            </div>
          )}

          <section className="card">
            <div className="logs-toolbar">
              <div className="logs-search-wrap">
                <Search size={15} className="logs-search-icon" />
                <input
                  type="search"
                  className="logs-search-input"
                  placeholder="Search IP, city, country, estate, browser, OS, ID..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search logs"
                />
              </div>

              <div className="logs-toolbar-actions">
                <select
                  className="estate-select"
                  value={eventFilter}
                  onChange={(e) => {
                    setLoadingLogs(true);
                    setEventFilter(e.target.value);
                  }}
                  aria-label="Filter by event type"
                >
                  <option value="all">All Events</option>
                  <option value="site_open">Site Open</option>
                  <option value="estate_view">Estate View</option>
                  <option value="estate_add">Estate Added</option>
                  <option value="estate_update">Estate Updated</option>
                  <option value="estate_delete">Estate Deleted</option>
                </select>

                <select
                  className="estate-select"
                  value={limit}
                  onChange={(e) => {
                    setLoadingLogs(true);
                    setLimit(Number(e.target.value));
                  }}
                  aria-label="Row limit"
                >
                  <option value={100}>Last 100</option>
                  <option value={250}>Last 250</option>
                  <option value={500}>Last 500</option>
                  <option value={1000}>Last 1000</option>
                </select>

                <button
                  type="button"
                  className="btn-secondary"
                  onClick={loadLogs}
                  disabled={loadingLogs}
                >
                  <RefreshCw size={15} className={loadingLogs ? 'spin' : ''} />
                  Refresh
                </button>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => exportLogsToCsv(filteredLogs)}
                  disabled={filteredLogs.length === 0}
                >
                  <Download size={15} />
                  Export CSV
                </button>
              </div>
            </div>

            {loadingLogs && logs.length === 0 ? (
              <div className="logs-empty">
                <RefreshCw size={24} className="spin text-emerald" />
                <p>Loading visitor logs...</p>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="logs-empty">
                <Globe size={24} className="text-muted" />
                <p>No matching logs found yet.</p>
              </div>
            ) : (
              <div className="logs-table-wrap">
                <table className="logs-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Event</th>
                      <th>Estate</th>
                      <th>IP &amp; Location</th>
                      <th>Device &amp; Browser</th>
                      <th>Source</th>
                      <th style={{ textAlign: 'right' }}>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((row) => {
                      const timeInfo = formatLogTime(row.created_at);
                      const meta = EVENT_META[row.event_type] || {
                        label: row.event_type,
                        tone: 'sky',
                      };
                      const isExpanded = expandedId === row.id;
                      const isConfirmingDelete = confirmDeleteId === row.id;

                      return (
                        <Fragment key={row.id}>
                          <tr
                            className={`logs-row ${isExpanded ? 'expanded' : ''}`}
                            onClick={() => setExpandedId(isExpanded ? null : row.id)}
                          >
                            <td>
                              <div className="logs-cell-main">
                                <Clock size={12} className="text-muted" />
                                <span>{timeInfo.relative || timeInfo.full}</span>
                              </div>
                              <div className="logs-cell-sub">{timeInfo.full}</div>
                            </td>

                            <td>
                              <span className={`logs-event-badge ${meta.tone}`}>{meta.label}</span>
                            </td>

                            <td>
                              <div className="logs-cell-main">{row.estate_name || '—'}</div>
                              {row.estate_id && <div className="logs-cell-sub">{row.estate_id}</div>}
                            </td>

                            <td>
                              <div className="logs-cell-main">
                                {row.ip_address || <span className="text-muted">No server IP</span>}
                              </div>
                              <div className="logs-cell-sub">{formatLocation(row)}</div>
                            </td>

                            <td>
                              <div className="logs-cell-main">
                                <DeviceIcon deviceType={row.device_type} />
                                <span>
                                  {row.browser || 'Unknown'} • {row.os || 'Unknown'}
                                </span>
                              </div>
                              <div className="logs-cell-sub">
                                {row.device_type || 'Unknown'}
                                {row.screen_resolution ? ` • ${row.screen_resolution}` : ''}
                              </div>
                            </td>

                            <td>
                              <div className="logs-cell-main">{formatReferrer(row.referrer)}</div>
                              {row.visitor_id && (
                                <div className="logs-cell-sub">
                                  ID: {row.visitor_id.slice(0, 8)}
                                </div>
                              )}
                            </td>

                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label="Toggle row details"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedId(isExpanded ? null : row.id);
                                }}
                              >
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="logs-detail-row">
                              <td colSpan={7}>
                                <div className="logs-detail-grid">
                                  <div>
                                    <span>Visitor ID</span>
                                    <code>{row.visitor_id || '—'}</code>
                                  </div>
                                  <div>
                                    <span>Session ID</span>
                                    <code>{row.session_id || '—'}</code>
                                  </div>
                                  <div>
                                    <span>Timezone / Language</span>
                                    <code>
                                      {row.timezone || '—'} • {row.language || '—'}
                                    </code>
                                  </div>
                                  <div>
                                    <span>Page URL</span>
                                    <code>{row.page_url || '—'}</code>
                                  </div>
                                  <div>
                                    <span>Full Referrer</span>
                                    <code>{row.referrer || 'Direct'}</code>
                                  </div>
                                  <div>
                                    <span>User-Agent</span>
                                    <code>{row.user_agent || '—'}</code>
                                  </div>
                                </div>

                                <div className="logs-detail-footer">
                                  {isConfirmingDelete ? (
                                    <div className="logs-delete-confirm">
                                      <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={() => setConfirmDeleteId(null)}
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-danger-sm"
                                        onClick={() => handleDeleteRow(row.id)}
                                      >
                                        Confirm Delete
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn-danger-sm"
                                      onClick={() => setConfirmDeleteId(row.id)}
                                    >
                                      <Trash2 size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                      Delete Entry
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
