import React from "react";
import { useState } from "react";
import { Radio, Card } from "antd";
import StatsPage from "../employe/StatsPage";
import StatsPageAdmin from "./StatsPage";
const DashboardAdmin = () => {
  const [dashboardType, setDashboardType] = useState("admin");

  return (
    <div className="manager-dashboard-container">

      {dashboardType === "admin" ? (
        <StatsPageAdmin />
      ) : (
        <StatsPage employeeId={JSON.parse(localStorage.getItem("user"))?._id} />
      )}
    </div>
  );
};

export default DashboardAdmin;
