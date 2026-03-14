import { useEffect, useState } from "react";
import api from "../api/api";

export default function Alerts() {

  const [alerts,setAlerts] = useState([]);

  useEffect(()=>{
    loadAlerts();
  },[])

  async function loadAlerts(){
    try{
      const res = await api.get("/alerts");
      setAlerts(res.data);
    }catch(err){
      console.error(err);
    }
  }

  return (
    <div style={{padding:"30px"}}>

      <h1>Alerts</h1>

      {alerts.length === 0 ? (
        <p>No alerts detected</p>
      ) : (
        alerts.map((a,i)=>(
          <div key={i} style={{
            background:"#fff",
            padding:"15px",
            marginBottom:"10px",
            borderRadius:"8px"
          }}>
            <strong>{a.severity}</strong>
            <p>{a.message}</p>
          </div>
        ))
      )}

    </div>
  );
}