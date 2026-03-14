import { useState, useEffect } from "react";
import api from "../api";

export default function Assets(){

  const [assets,setAssets]=useState([]);
  const [value,setValue]=useState("");

  const loadAssets=()=>{
    api.get("/assets").then(res=>{
      setAssets(res.data);
    });
  }

  useEffect(()=>{
    loadAssets();
  },[]);

  const addAsset=async()=>{

    await api.post("/assets",{
      type:"domain",
      value:value,
      scanIntervalMinutes:5
    });

    setValue("");
    loadAssets();
  }

  return(

    <div>

      <h1>Company Assets</h1>

      <input
        placeholder="example.com"
        value={value}
        onChange={(e)=>setValue(e.target.value)}
      />

      <button onClick={addAsset}>
        Add Asset
      </button>

      <h2>Monitored Assets</h2>

      {assets.map(a=>(
        <div key={a._id}>
          {a.value} — Scan every {a.scanIntervalMinutes} minutes
        </div>
      ))}

    </div>

  )
}