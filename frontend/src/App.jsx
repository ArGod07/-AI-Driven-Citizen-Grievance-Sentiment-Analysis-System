import { useEffect, useMemo, useState } from "react";

const API = import.meta.env.VITE_API_BASE || "";

function StatCard({ label, value, tone = "default" }) {
  return (
    <div className={`card stat-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Bars({ title, items = [] }) {
  const max = Math.max(...items.map((x) => x.value), 1);
  return (
    <div className="card panel">
      <div className="panel-head">
        <h3>{title}</h3>
      </div>
      {items.length === 0 && <p className="muted">No data available yet.</p>}
      {items.map((item) => (
        <div key={item.label} className="bar-row">
          <div className="bar-label">{item.label}</div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
          <div className="bar-value">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

function Badge({ value, kind = "default" }) {
  return <span className={`badge ${kind}`}>{value}</span>;
}

function priorityTone(score) {
  if (score >= 90) return "critical";
  if (score >= 70) return "high";
  if (score >= 45) return "medium";
  return "low";
}

export default function App() {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [dashboard, setDashboard] = useState({ total: 0, departments: [], sentiments: [], recent: [] });
  const [live, setLive] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");

  const loadDashboard = async () => {
    const res = await fetch(`${API}/api/dashboard`);
    const data = await res.json();
    setDashboard(data);
  };

  const loadLive = async () => {
    const res = await fetch(`${API}/api/live`);
    const data = await res.json();
    setLive(data.items || []);
  };

  useEffect(() => {
    loadDashboard();
    loadLive();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch(`${API}/api/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Prediction failed");
      setResult(data);
      setText("");
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const departmentOptions = useMemo(() => ["All", ...dashboard.departments.map((d) => d.label)], [dashboard.departments]);

  const filteredRecent = useMemo(() => {
    if (activeFilter === "All") return dashboard.recent;
    return dashboard.recent.filter((item) => item.department === activeFilter);
  }, [dashboard.recent, activeFilter]);

  const cityBreakdown = useMemo(() => {
    const counts = {};
    live.forEach((item) => {
      const city = item.city || "Unspecified";
      counts[city] = (counts[city] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [live]);

  const criticalCount = useMemo(() => dashboard.recent.filter((item) => item.priority_score >= 90).length, [dashboard.recent]);
  const avgPriority = useMemo(() => {
    if (!dashboard.recent.length) return 0;
    return Math.round(dashboard.recent.reduce((sum, item) => sum + item.priority_score, 0) / dashboard.recent.length);
  }, [dashboard.recent]);

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Government & Public Sector</p>
          <h1>AI-Driven Citizen Grievance & Sentiment Analysis System</h1>
          <p className="subtitle">
            Citizen submission, official triage dashboard, and policy insight panels in one deployable web app.
          </p>
        </div>
        <div className="hero-note card">
          <h3>Aligned to project goals</h3>
          <ul>
            <li>Department routing from raw complaint text</li>
            <li>Sentiment-based urgency scoring</li>
            <li>Dashboard view for high-priority issue triage</li>
          </ul>
        </div>
      </header>

      <section className="stat-grid">
        <StatCard label="Total submissions" value={dashboard.total} />
        <StatCard label="Critical tickets" value={criticalCount} tone="critical" />
        <StatCard label="Average priority" value={`${avgPriority}/100`} tone="info" />
        <StatCard label="Municipalities in feed" value={cityBreakdown.length || 1} />
      </section>

      <section className="section-grid">
        <div className="card panel citizen-panel">
          <div className="panel-head">
            <div>
              <p className="section-tag">Citizen / User</p>
              <h2>Submit a grievance</h2>
            </div>
            <Badge value="Live inference" kind="info" />
          </div>

          <form onSubmit={submit}>
            <label className="label">Complaint description</label>
            <textarea
              rows="7"
              placeholder="Example: Water pipeline burst near the market and sewage is entering homes."
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
            />
            <div className="form-row">
              <p className="muted helper">The model predicts department, sentiment, and a priority score for routing.</p>
              <button disabled={loading}>{loading ? "Analyzing..." : "Analyze complaint"}</button>
            </div>
          </form>

          {error && <p className="error">{error}</p>}

          {result && (
            <div className="result-grid">
              <div className="result-card">
                <span>Department</span>
                <strong>{result.department}</strong>
              </div>
              <div className="result-card">
                <span>Sentiment</span>
                <strong className="capitalize">{result.sentiment}</strong>
              </div>
              <div className="result-card">
                <span>Priority</span>
                <strong>{result.priority_score}/100</strong>
              </div>
              <div className="result-card cleaned-text">
                <span>Cleaned text</span>
                <strong>{result.cleaned_text}</strong>
              </div>
            </div>
          )}
        </div>

        <div className="side-stack">
          <Bars title="Department distribution" items={dashboard.departments} />
          <Bars title="Sentiment distribution" items={dashboard.sentiments} />
        </div>
      </section>

      <section className="section-grid">
        <div className="card panel">
          <div className="panel-head">
            <div>
              <p className="section-tag">Civic Official</p>
              <h2>Priority triage queue</h2>
            </div>
            <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)}>
              {departmentOptions.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>

          <div className="queue-list">
            {filteredRecent.length === 0 && <p className="muted">Submit a complaint to populate the triage queue.</p>}
            {filteredRecent.map((item, idx) => (
              <div className="queue-item" key={`${item.created_at}-${idx}`}>
                <div className="queue-main">
                  <p>{item.text}</p>
                  <small>{item.created_at}</small>
                </div>
                <div className="queue-meta">
                  <Badge value={item.department} />
                  <Badge value={item.sentiment} kind={priorityTone(item.priority_score)} />
                  <Badge value={`P${item.priority_score}`} kind={priorityTone(item.priority_score)} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card panel">
          <div className="panel-head">
            <div>
              <p className="section-tag">Policy Maker</p>
              <h2>Municipality snapshot</h2>
            </div>
            <Badge value="Sample / API feed" kind="info" />
          </div>
          <p className="muted panel-copy">
            Aggregate feed items help compare complaint volume across municipalities and identify friction around public services.
          </p>
          <div className="city-list">
            {cityBreakdown.length === 0 && <p className="muted">No municipal feed data available.</p>}
            {cityBreakdown.map((city) => (
              <div className="city-row" key={city.label}>
                <span>{city.label}</span>
                <strong>{city.value}</strong>
              </div>
            ))}
          </div>
          <div className="feed-box">
            <h3>Feed preview</h3>
            <div className="feed-list">
              {live.slice(0, 5).map((item, idx) => (
                <div className="feed-item" key={idx}>
                  <p>{item.text || item.description || JSON.stringify(item)}</p>
                  <small>{item.department || item.city || "Unmapped item"}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
