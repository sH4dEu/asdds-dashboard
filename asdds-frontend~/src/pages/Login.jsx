import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

export default function Login() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = (e) => {
    e.preventDefault();

    // temporary login (until backend connected)
    if (username && password) {
      localStorage.setItem("token", "demo-token");
      navigate("/dashboard");
    }
  };

  return (
    <div style={container}>
      <form onSubmit={handleLogin} style={card}>
        <h2>ASDDS Security Platform</h2>

        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={input}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={input}
        />

        <button style={button}>Login</button>

        <p style={{marginTop:"10px"}}>
          No account? <Link to="/register">Register</Link>
        </p>
      </form>
    </div>
  );
}

const container = {
  height: "100vh",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  background: "#0f172a"
};

const card = {
  background: "white",
  padding: "40px",
  borderRadius: "10px",
  width: "320px",
  display: "flex",
  flexDirection: "column",
  gap: "15px"
};

const input = {
  padding: "10px",
  fontSize: "16px"
};

const button = {
  padding: "10px",
  background: "#2563eb",
  color: "white",
  border: "none",
  cursor: "pointer"
};