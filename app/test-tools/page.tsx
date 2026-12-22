
'use client';

import { useEffect, useState } from 'react';

export default function TestTools() {
  const [secret, setSecret] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [service, setService] = useState('Service 1');
  const [providerId, setProviderId] = useState('');
  const [status, setStatus] = useState<any>(null);
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function call(
    path: string,
    body?: any,
    method = 'POST'
  ) {
    setBusy(true);
    setError('');
    setOutput('');

    try {
      const r = await fetch(path, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-test-secret': secret
        },
        ...(body ? { body: JSON.stringify(body) } : {})
      });

      const raw = await r.text();
      let d: any = {};

      if (raw.trim()) {
        try {
          d = JSON.parse(raw);
        } catch {
          throw new Error(
            `Invalid server response (${r.status})`
          );
        }
      }

      setOutput(JSON.stringify(d, null, 2));

      if (!r.ok) {
        throw new Error(
          d.error ||
          d.message ||
          `Request failed (${r.status})`
        );
      }

      if (path.includes('/status')) {
        if (Array.isArray(d.providers) &&
            Array.isArray(d.pending)) {
          setStatus(d);
        } else {
          throw new Error('Invalid dashboard status response');
        }
      }

    } catch (e: any) {
      setError(e.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  async function unlock() {
    setUnlocked(true);
    await call('/api/test-tools/status', undefined, 'GET');
  }

  useEffect(() => {
    if (unlocked) {
      const t = setInterval(() => {
        call('/api/test-tools/status', undefined, 'GET');
      }, 12000);

      return () => clearInterval(t);
    }
  }, [unlocked]);

  return (
    <main className="shell">

      <div className="hero">
        <div className="eyebrow">
          QA console · Protected access
        </div>

        <h1 className="h1">Testing tools</h1>

        <p className="muted">
          Run lead allocation, concurrency and payment-webhook
          scenarios without Postman.
        </p>
      </div>

      {!unlocked ? (
        <section
          className="card"
          style={{ maxWidth: 520 }}
        >
          <h3>Testing access</h3>

          <p className="muted">
            Enter the TEST_TOOLS_SECRET configured in your environment.
          </p>

          <div className="field">
            <label>Test access key</label>

            <input
              type="password"
              value={secret}
              onChange={e => setSecret(e.target.value)}
              placeholder="Enter test secret"
            />
          </div>

          <button
            className="btn"
            disabled={!secret || busy}
            onClick={unlock}
          >
            {busy ? 'Unlocking...' : 'Unlock testing panel'}
          </button>

          {error && <p className="error">{error}</p>}
        </section>
      ) : (
        <>
          {/* Lead generation */}

          <div className="card">
            <div className="between">
              <h3>Generate leads</h3>
              <span className="pill green">
                Authenticated
              </span>
            </div>

            <div className="toolbar">
              <select
                className="control"
                value={service}
                onChange={e => setService(e.target.value)}
              >
                <option>Service 1</option>
                <option>Service 2</option>
                <option>Service 3</option>
              </select>

              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/lead', { service })
                }
              >
                Generate one test lead
              </button>

              <button
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/batch', {
                    count: 10,
                    service
                  })
                }
              >
                Generate 10 simultaneously
              </button>

              <button
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/batch', {
                    count: 20,
                    service
                  })
                }
              >
                Generate 20 simultaneously
              </button>
            </div>
          </div>

          {/* Payment webhook simulation */}

          <div
            className="card"
            style={{ marginTop: 16 }}
          >
            <h3>Payment webhook simulation</h3>

            <p className="muted">
              Create a pending payment and send a signed webhook.
              The backend—not the browser—activates the subscription.
            </p>

            <div className="field">
              <label>
                Provider (optional MongoDB ID; defaults to Provider 1)
              </label>

              <input
                value={providerId}
                onChange={e => setProviderId(e.target.value)}
                placeholder="Provider ID"
              />
            </div>

            <div className="row">
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/payment', {
                    providerId: providerId || undefined,
                    status: 'success'
                  })
                }
              >
                Successful payment
              </button>

              <button
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/payment', {
                    providerId: providerId || undefined,
                    status: 'failed'
                  })
                }
              >
                Failed payment
              </button>

              <button
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/payment', {
                    providerId: providerId || undefined,
                    status: 'success',
                    duplicate: true
                  })
                }
              >
                Duplicate webhook
              </button>

              <button
                className="btn dark"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/payment', {
                    providerId: providerId || undefined,
                    status: 'success',
                    invalidSignature: true
                  })
                }
              >
                Invalid signature
              </button>
            </div>
          </div>

          {/* Recovery and status */}

          <div
            className="card"
            style={{ marginTop: 16 }}
          >
            <h3>Recovery & status</h3>

            <div className="row">
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/retry', {
                    kind: 'all'
                  })
                }
              >
                Retry pending allocations & notifications
              </button>

              <button
                className="btn secondary"
                disabled={busy}
                onClick={() =>
                  call('/api/test-tools/status', undefined, 'GET')
                }
              >
                Refresh quotas
              </button>
            </div>

            {status && (
              <>
                <h4>Provider quotas</h4>

                <div className="grid2">
                  {status.providers.map((p: any) => (
                    <div className="stat" key={p.id}>
                      <strong style={{ fontSize: 16 }}>
                        {p.name}
                      </strong>

                      <span className="small">
                        {p.used} used / {p.quota} · {p.remaining} remaining
                      </span>

                      <div
                        className="small"
                        style={{ marginTop: 5 }}
                      >
                        ID: {p.id}
                      </div>
                    </div>
                  ))}
                </div>

                <h4>
                  Pending allocations ({status.pending.length})
                </h4>

                {status.pending.map((l: any) => (
                  <p className="small" key={l.id}>
                    {l.name} · {l.service} — {l.reason}
                  </p>
                ))}
              </>
            )}
          </div>

          {/* Results and errors */}

          {error && (
            <p
              className="error"
              style={{ marginTop: 15 }}
            >
              {error}
            </p>
          )}

          {output && (
            <div
              className="card"
              style={{ marginTop: 16 }}
            >
              <div className="between">
                <h3>Latest operation result</h3>

                <button
                  className="btn secondary"
                  onClick={() =>
                    navigator.clipboard.writeText(output)
                  }
                >
                  Copy JSON
                </button>
              </div>

              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  fontSize: 12,
                  color: '#35415c'
                }}
              >
                {output}
              </pre>
            </div>
          )}
        </>
      )}
    </main>
  );
}
