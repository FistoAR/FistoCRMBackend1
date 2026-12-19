import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Others from "../MasterResource/Others";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function PasswordManagement() {
  const navigate = useNavigate();
  const [status, setStatus] = useState("loading"); // "loading" | "allowed" | "denied"

  useEffect(() => {
    let cancelled = false;
    const rawUser =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    const user = rawUser ? JSON.parse(rawUser) : null;

    if (!user) {
      setStatus("denied");
      return;
    }

    const designation = user.designation || user.role || "";
    const employee_id = user.userName || user.employee_id || user.id || "";

    axios
      .get(`${API_BASE_URL}/role-access/my-permissions`, {
        params: { designation, employee_id },
      })
      .then((res) => {
        if (cancelled) return;
        const allowedPaths = res.data?.allowedPaths;
        if (
          Array.isArray(allowedPaths) &&
          allowedPaths.includes("/passwordManagement")
        ) {
          setStatus("allowed");
        } else {
          setStatus("denied");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("denied");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return (
      <div className="h-[94vh] p-6 font-[DM_Sans,sans-serif] flex flex-col gap-4">
        <div className="h-10 w-64 bg-gray-200 rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-40 bg-gray-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="h-[94vh] font-[DM_Sans,sans-serif] flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white border border-red-200 rounded-xl shadow-sm p-8 max-w-md w-full">
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Access Denied
          </h2>
          <p className="text-sm text-gray-600 mb-6">
            You do not have permission to view Password Management. Please
            contact your administrator if you need access.
          </p>
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white text-sm font-medium rounded-lg cursor-pointer transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[94vh] p-0 font-[DM_Sans,sans-serif] flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 overflow-hidden">
        <Others />
      </div>
    </div>
  );
}

