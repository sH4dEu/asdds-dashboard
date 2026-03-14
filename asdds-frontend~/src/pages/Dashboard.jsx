import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../api/api";

export default function Dashboard() {

  const [stats, setStats] = useState({
    risk: 0,
    vulns: 0,
    ports: 0,
    alerts: 0
  });

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    try {

      const alertsRes = await api.get("/alerts");

      setStats({
        risk: 0,
        vulns: 0,
        ports: 0,
        alerts: alertsRes.data.length || 0
      });

    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      
      {/* Sidebar */}
      <aside
        style={{
          width: "220px",
          background: "#0f172a",
          color: "white",
          padding: "20px"
        }}
      >
        <h2 style={{ marginBottom: "30px" }}>ASDDS</h2>

        <nav style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
          <NavLink to="/dashboard" style={linkStyle}>Dashboard</NavLink>
          <NavLink to="/scans" style={linkStyle}>Scans</NavLink>
          <NavLink to="/alerts" style={linkStyle}>Alerts</NavLink>
        </nav>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, padding: "30px", background: "#f1f5f9" }}>
        
        <h1>Dashboard</h1>

        {/* Stats cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "20px",
            marginTop: "20px"
          }}
        >
          <div style={cardStyle}>
            <h3>Risk Score</h3>
            <p style={valueStyle}>{stats.risk}%</p>
          </div>

          <div style={cardStyle}>
            <h3>Vulnerabilities</h3>
            <p style={valueStyle}>{stats.vulns}</p>
          </div>

          <div style={cardStyle}>
            <h3>Open Ports</h3>
            <p style={valueStyle}>{stats.ports}</p>
          </div>

          <div style={cardStyle}>
            <h3>Alerts</h3>
            <p style={valueStyle}>{stats.alerts}</p>
          </div>
        </div>

      </main>
    </div>
  );
}

const linkStyle = {
  color: "white",
  textDecoration: "none",
  fontSize: "16px"
};

const cardStyle = {
  background: "white",
  padding: "20px",
  borderRadius: "10px",
  boxShadow: "0 2px 10px rgba(0,0,0,0.1)"
};

const valueStyle = {
  fontSize: "28px",
  fontWeight: "bold"
};