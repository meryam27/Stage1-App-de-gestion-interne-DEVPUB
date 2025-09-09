import React, { use } from "react";
import axios from "axios";
import { useEffect, useState } from "react";
const EmployDetail = () => {
  const [employe, setEmploye] = useState({});
   const API_BASE_URL=import.meta.env.VITE_API_URL;
  useEffect(() => {
    axios
      .get(`${API_BASE_URL}/api/admin/employees`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      })
      .then((res) => {
        setEmploye(res.data);
      })
      .catch((err) => {
        console.log("Error fetching employee data:", err);
      });
  }, []);
  return <div></div>;
};

export default EmployDetail;
