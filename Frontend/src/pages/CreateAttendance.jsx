import React, { useState, useEffect, useRef, useMemo } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { useConfirm } from "../components/ConfirmContext";
import { useNotification } from "../components/NotificationContext";

const isEmployeeActive = (emp) =>
  String(emp?.working_status || "").trim().toLowerCase() === "active";

const CreateAttendance = () => {
  const [employees, setEmployees] = useState([]);
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [empSearch, setEmpSearch] = useState("");
  const empDropdownRef = useRef(null);
  const [formData, setFormData] = useState({
    employee_id: "",
    employee_name: "",
    login_date: "",
    morning_in: "",
    morning_out: "",
    afternoon_in: "",
    afternoon_out: "",
  });
  const [loading, setLoading] = useState(false);
  const confirm = useConfirm();
  const { notify } = useNotification();

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(e.target)) {
        setEmpDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { activeEmployees, otherEmployees } = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    const matches = (emp) => {
      if (!q) return true;
      const name = String(emp.employee_name || emp.name || "").toLowerCase();
      const id = String(emp.employee_id || emp.id || "").toLowerCase();
      return name.includes(q) || id.includes(q);
    };
    const byName = (a, b) =>
      String(a.employee_name || a.name || "").localeCompare(
        String(b.employee_name || b.name || ""),
      );
    const active = employees.filter((e) => isEmployeeActive(e) && matches(e)).sort(byName);
    const other = employees.filter((e) => !isEmployeeActive(e) && matches(e)).sort(byName);
    return { activeEmployees: active, otherEmployees: other };
  }, [employees, empSearch]);

  const selectEmployee = (emp) => {
    setFormData((prev) => ({
      ...prev,
      employee_id: emp.employee_id || emp.id,
      employee_name: emp.employee_name || emp.name,
    }));
    setEmpDropdownOpen(false);
    setEmpSearch("");
  };

  useEffect(() => {
    if (!formData.employee_id || !formData.login_date) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${apiBaseUrl}/attendance/by-date?employee_id=${encodeURIComponent(
            formData.employee_id,
          )}&login_date=${encodeURIComponent(formData.login_date)}`,
        );
        const json = await res.json();
        if (!cancelled && json.success && json.data) {
          setFormData((prev) => ({
            ...prev,
            morning_in: json.data.morning_in || "",
            morning_out: json.data.morning_out || "",
            afternoon_in: json.data.afternoon_in || "",
            afternoon_out: json.data.afternoon_out || "",
          }));
        }
      } catch (err) {
        console.error("Failed to auto-fetch attendance:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formData.employee_id, formData.login_date, apiBaseUrl]);

  const fetchEmployees = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/employeeRegister`);
      const data = await response.json();
      if (data.employees) {
        setEmployees(data.employees);
      } else if (Array.isArray(data)) {
        setEmployees(data);
      }
    } catch (error) {
      console.error("Failed to fetch employees", error);
      if (notify) notify({ title: "Error", message: "Failed to fetch employees" });
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "employee_id") {
      const selectedEmp = employees.find(emp => (emp.employee_id || emp.id) === value);
      setFormData({
        ...formData,
        employee_id: value,
        employee_name: selectedEmp ? (selectedEmp.employee_name || selectedEmp.name) : "",
      });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e, overwrite = false) => {
    if (e) e.preventDefault();
    if (!formData.employee_id || !formData.login_date) {
      if (notify) notify({ title: "Warning", message: "Please select an employee and date" });
      return;
    }

    setLoading(true);
    try {
      const payload = { ...formData, overwrite };
      const response = await fetch(`${apiBaseUrl}/attendance/manual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.status === 409 && data.requiresConfirmation) {
        setLoading(false);
        const result = await confirm({
          type: "warning",
          title: "Overwrite Existing Record?",
          message:
            data.message ||
            "An attendance record already exists for this employee and date. Do you want to overwrite it?",
          confirmText: "Overwrite",
          cancelText: "Cancel",
        });
        if (result) {
          handleSubmit(null, true);
        }
        return;
      }

      if (data.status) {
        if (notify) notify({ title: "Success", message: data.message || "Attendance saved successfully" });
        setFormData({
          ...formData,
          morning_in: "",
          morning_out: "",
          afternoon_in: "",
          afternoon_out: "",
        });
      } else {
        if (notify) notify({ title: "Error", message: data.message || "Failed to save attendance" });
      }
    } catch (error) {
      console.error("Submit error", error);
      if (notify) notify({ title: "Error", message: "An error occurred" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 w-full max-w-4xl mx-auto mt-8">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Create Attendance Record</h2>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <div className="flex flex-col relative" ref={empDropdownRef}>
            <label className="text-sm font-medium text-gray-700 mb-1">Employee <span className="text-red-500">*</span></label>
            <button
              type="button"
              onClick={() => setEmpDropdownOpen((prev) => !prev)}
              className="w-full px-4 py-2 border border-gray-300 rounded-md bg-white text-left flex items-center justify-between focus:ring-blue-500 focus:border-blue-500 outline-none cursor-pointer"
            >
              <span className={formData.employee_id ? "text-gray-900 truncate" : "text-gray-400"}>
                {formData.employee_id
                  ? `${formData.employee_name} (${formData.employee_id})`
                  : "Select Employee"}
              </span>
              <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${empDropdownOpen ? "rotate-180" : ""}`} />
            </button>

            {empDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 overflow-hidden">
                <div className="p-2 border-b border-gray-100 flex items-center gap-2">
                  <Search className="w-4 h-4 text-gray-400 shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="Search employee name or ID..."
                    className="w-full text-sm outline-none text-gray-800"
                  />
                  {empSearch && (
                    <button
                      type="button"
                      onClick={() => setEmpSearch("")}
                      className="text-gray-400 hover:text-gray-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto">
                  {activeEmployees.length > 0 && (
                    <div>
                      <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 bg-emerald-50 sticky top-0">
                        Active ({activeEmployees.length})
                      </div>
                      {activeEmployees.map((emp) => {
                        const id = emp.employee_id || emp.id;
                        const name = emp.employee_name || emp.name;
                        const isSelected = formData.employee_id === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => selectEmployee(emp)}
                            className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-blue-50 cursor-pointer ${
                              isSelected ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-800"
                            }`}
                          >
                            <span className="truncate">{name}</span>
                            <span className="text-xs text-gray-500 ml-2 shrink-0">{id}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {otherEmployees.length > 0 && (
                    <div>
                      <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600 bg-gray-100 sticky top-0">
                        Others ({otherEmployees.length})
                      </div>
                      {otherEmployees.map((emp) => {
                        const id = emp.employee_id || emp.id;
                        const name = emp.employee_name || emp.name;
                        const isSelected = formData.employee_id === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => selectEmployee(emp)}
                            className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-blue-50 cursor-pointer ${
                              isSelected ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-600"
                            }`}
                          >
                            <span className="truncate">{name}</span>
                            <span className="text-xs text-gray-400 ml-2 shrink-0">{id}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeEmployees.length === 0 && otherEmployees.length === 0 && (
                    <div className="px-3 py-4 text-sm text-center text-gray-500">
                      No employees found
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Date <span className="text-red-500">*</span></label>
            <input
              type="date"
              name="login_date"
              value={formData.login_date}
              onChange={handleChange}
              required
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>

        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4 p-4 bg-gray-50 rounded-md border border-gray-100">
          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Morning In Time</label>
            <input
              type="time"
              step="1"
              name="morning_in"
              value={formData.morning_in}
              onChange={handleChange}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Morning Out Time</label>
            <input
              type="time"
              step="1"
              name="morning_out"
              value={formData.morning_out}
              onChange={handleChange}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Afternoon In Time</label>
            <input
              type="time"
              step="1"
              name="afternoon_in"
              value={formData.afternoon_in}
              onChange={handleChange}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
            />
          </div>

          <div className="flex flex-col">
            <label className="text-sm font-medium text-gray-700 mb-1">Afternoon Out Time</label>
            <input
              type="time"
              step="1"
              name="afternoon_out"
              value={formData.afternoon_out}
              onChange={handleChange}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={loading}
            className={`px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
          >
            {loading ? "Saving..." : "Save Attendance"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateAttendance;
