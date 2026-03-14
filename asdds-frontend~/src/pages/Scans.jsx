import { useState } from "react";
import api from "../api/api";

export default function Scans() {
  const [target, setTarget] = useState("");
  const [result, setResult] = useState(null);

  const startScan = async () => {
    try {
      const res = await api.post("/scan", { target });
      setResult(res.data);
    } catch (err) {
      console.error(err);
      alert("Scan failed");
    }
  };

  return (
    <div style={{ padding: "30px" }}>
      <h1>Scans</h1>

      <input
        placeholder="Enter domain or IP"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        style={{ padding: "10px", width: "300px", marginRight: "10px" }}
      />

      <button onClick={startScan} style={{ padding: "10px 20px" }}>
        Start Scan
      </button>

      {result && (
        <div style={{ marginTop: "20px" }}>
          <h3>Scan Result</h3>
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}