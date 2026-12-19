import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Clock,
  Save,
  Calendar,
  ShieldCheck,
  Plus,
  Trash2,
  Pencil,
  UserCog,
  CalendarClock,
  X,
} from "lucide-react";
import { useNotification } from "../NotificationContext";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const formatDDMMYYYY = (iso) => {
  if (!iso) return "All Dates";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const formatMinutesLabel = (mins) => {
  const m = Number(mins) || 0;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
};

const EMPTY_DATE_FORM = {
  override_date: "",
  shift_start: "09:30",
  grace_until: "09:43",
  target_minutes: 450,
  cutoff_time: "18:00",
  reason: "",
};

const EMPTY_EMP_FORM = {
  employee_id: "",
  shift_start: "21:00",
  grace_until: "21:15",
  target_minutes: 480,
  cutoff_time: "06:00",
  is_night_shift: true,
  from_date: "",
  to_date: "",
  note: "",
};

export default function AttendanceRules() {
  const navigate = useNavigate();
  const { notify } = useNotification();
  const [accessStatus, setAccessStatus] = useState("loading");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("general"); // "general" | "customised"
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    shift_start: "09:30",
    grace_until: "09:43",
    weekday_target_minutes: 480,
    weekday_cutoff_time: "18:45",
    saturday_half_day: true,
    saturday_target_minutes: 300,
    saturday_cutoff_time: "14:30",
    permission_auto_tally: false,
  });

  const [updatedMeta, setUpdatedMeta] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [dateOverrides, setDateOverrides] = useState([]);
  const [employeeOverrides, setEmployeeOverrides] = useState([]);

  // Modal state for Special Day Override
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [editingDateId, setEditingDateId] = useState(null);
  const [dateForm, setDateForm] = useState(EMPTY_DATE_FORM);
  const [savingDate, setSavingDate] = useState(false);

  // Modal state for Individual Employee Override
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP_FORM);
  const [savingEmp, setSavingEmp] = useState(false);

  const getCurrentUser = () => {
    const rawUser =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    return rawUser ? JSON.parse(rawUser) : null;
  };

  useEffect(() => {
    let cancelled = false;
    const user = getCurrentUser();

    if (!user) {
      setAccessStatus("denied");
      setLoading(false);
      return;
    }

    const designation = user.designation || user.role || "";
    const employee_id = user.userName || user.employee_id || user.id || "";

    axios
      .get(`${API_BASE_URL}/role-access/my-permissions`, {
        params: { designation, employee_id },
      })
      .then((res) => {
        if (cancelled) return null;
        const allowedPaths = res.data?.allowedPaths;
        if (
          Array.isArray(allowedPaths) &&
          allowedPaths.includes("/attendanceRules")
        ) {
          setAccessStatus("allowed");
          return Promise.all([
            axios.get(`${API_BASE_URL}/attendance-rules`),
            axios
              .get(`${API_BASE_URL}/calendar/employees`)
              .catch(() => ({ data: { employees: [] } })),
          ]);
        }
        setAccessStatus("denied");
        setLoading(false);
        return null;
      })
      .then((results) => {
        if (cancelled || !results) return;
        const [rulesRes, empRes] = results;
        if (rulesRes?.data?.success) {
          const d = rulesRes.data.data || {};
          setForm({
            shift_start: String(d.shift_start || "09:30").slice(0, 5),
            grace_until: String(d.grace_until || "09:43").slice(0, 5),
            weekday_target_minutes: Number(d.weekday_target_minutes) || 480,
            weekday_cutoff_time: String(d.weekday_cutoff_time || "18:45").slice(0, 5),
            saturday_half_day: Boolean(Number(d.saturday_half_day)),
            saturday_target_minutes: Number(d.saturday_target_minutes) || 300,
            saturday_cutoff_time: String(d.saturday_cutoff_time || "14:30").slice(0, 5),
            permission_auto_tally: Boolean(Number(d.permission_auto_tally)),
          });
          setDateOverrides(rulesRes.data.dateOverrides || []);
          setEmployeeOverrides(rulesRes.data.employeeOverrides || []);
          if (d.updated_at || d.updated_by) {
            setUpdatedMeta({ updated_by: d.updated_by, updated_at: d.updated_at });
          }
        }
        const empList =
          empRes?.data?.employees ||
          empRes?.data?.data ||
          (Array.isArray(empRes?.data) ? empRes.data : []);
        setEmployees(Array.isArray(empList) ? empList : []);
      })
      .catch(() => {
        if (!cancelled) {
          notify?.({ title: "Error", message: "Failed to load attendance rules" });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const user = getCurrentUser();
    const editor = user?.employeeName || user?.userName || "";

    setSaving(true);
    try {
      const res = await axios.put(`${API_BASE_URL}/attendance-rules`, {
        ...form,
        updated_by: editor,
      });
      if (res.data?.success) {
        notify?.({
          title: "Success",
          message: "Employee report rules saved successfully",
        });
        setUpdatedMeta({
          updated_by: editor,
          updated_at: new Date().toISOString(),
        });
      } else {
        notify?.({
          title: "Error",
          message: res.data?.message || "Failed to save rules",
        });
      }
    } catch (err) {
      notify?.({
        title: "Error",
        message:
          err.response?.data?.message || "Failed to save attendance rules",
      });
    } finally {
      setSaving(false);
    }
  };

  // --- Special Day Modal Handlers ---
  const openCreateDateModal = () => {
    setEditingDateId(null);
    setDateForm(EMPTY_DATE_FORM);
    setDateModalOpen(true);
  };

  const openEditDateModal = (row) => {
    setEditingDateId(row.id);
    setDateForm({
      override_date: String(row.override_date || "").slice(0, 10),
      shift_start: String(row.shift_start || "09:30").slice(0, 5),
      grace_until: String(row.grace_until || "09:43").slice(0, 5),
      target_minutes: Number(row.target_minutes) || 450,
      cutoff_time: String(row.cutoff_time || "18:00").slice(0, 5),
      reason: row.reason || "",
    });
    setDateModalOpen(true);
  };

  const handleSaveDateOverride = async (e) => {
    e.preventDefault();
    if (!dateForm.override_date) return;
    const user = getCurrentUser();
    setSavingDate(true);
    try {
      const res = editingDateId
        ? await axios.put(
            `${API_BASE_URL}/attendance-rules/date-overrides/${editingDateId}`,
            dateForm
          )
        : await axios.post(`${API_BASE_URL}/attendance-rules/date-overrides`, {
            ...dateForm,
            created_by: user?.employeeName || user?.userName || "",
          });
      if (res.data?.success) {
        setDateOverrides(res.data.data || []);
        setDateModalOpen(false);
        notify?.({
          title: "Success",
          message: editingDateId
            ? "Special day override updated"
            : "Special day override saved",
        });
      }
    } catch (err) {
      notify?.({
        title: "Error",
        message:
          err.response?.data?.message || "Failed to save special day override",
      });
    } finally {
      setSavingDate(false);
    }
  };

  const handleDeleteDateOverride = async (id) => {
    if (!window.confirm("Delete this special day override?")) return;
    try {
      await axios.delete(
        `${API_BASE_URL}/attendance-rules/date-overrides/${id}`
      );
      setDateOverrides((prev) => prev.filter((item) => item.id !== id));
      notify?.({ title: "Success", message: "Special day override deleted" });
    } catch {
      notify?.({ title: "Error", message: "Failed to delete override" });
    }
  };

  // --- Employee Override Modal Handlers ---
  const openCreateEmpModal = () => {
    setEditingEmpId(null);
    setEmpForm(EMPTY_EMP_FORM);
    setEmpModalOpen(true);
  };

  const openEditEmpModal = (row) => {
    setEditingEmpId(row.id);
    setEmpForm({
      employee_id: row.employee_id || "",
      shift_start: String(row.shift_start || "21:00").slice(0, 5),
      grace_until: String(row.grace_until || "21:15").slice(0, 5),
      target_minutes: Number(row.target_minutes) || 480,
      cutoff_time: String(row.cutoff_time || "06:00").slice(0, 5),
      is_night_shift: Boolean(Number(row.is_night_shift)),
      from_date: row.from_date ? String(row.from_date).slice(0, 10) : "",
      to_date: row.to_date ? String(row.to_date).slice(0, 10) : "",
      note: row.note || "",
    });
    setEmpModalOpen(true);
  };

  const handleSaveEmpOverride = async (e) => {
    e.preventDefault();
    if (!empForm.employee_id) return;
    const user = getCurrentUser();
    const matchedEmp = employees.find(
      (emp) => (emp.employee_id || emp.userName) === empForm.employee_id
    );
    const payload = {
      ...empForm,
      employee_name:
        matchedEmp?.employee_name || matchedEmp?.name || empForm.employee_id,
      created_by: user?.employeeName || user?.userName || "",
    };
    setSavingEmp(true);
    try {
      const res = editingEmpId
        ? await axios.put(
            `${API_BASE_URL}/attendance-rules/employee-overrides/${editingEmpId}`,
            payload
          )
        : await axios.post(
            `${API_BASE_URL}/attendance-rules/employee-overrides`,
            payload
          );
      if (res.data?.success) {
        setEmployeeOverrides(res.data.data || []);
        setEmpModalOpen(false);
        notify?.({
          title: "Success",
          message: editingEmpId
            ? "Employee override updated"
            : "Employee override saved",
        });
      }
    } catch (err) {
      notify?.({
        title: "Error",
        message:
          err.response?.data?.message || "Failed to save employee override",
      });
    } finally {
      setSavingEmp(false);
    }
  };

  const handleDeleteEmpOverride = async (id) => {
    if (!window.confirm("Delete this employee override?")) return;
    try {
      await axios.delete(
        `${API_BASE_URL}/attendance-rules/employee-overrides/${id}`
      );
      setEmployeeOverrides((prev) => prev.filter((item) => item.id !== id));
      notify?.({ title: "Success", message: "Employee override deleted" });
    } catch {
      notify?.({ title: "Error", message: "Failed to delete override" });
    }
  };

  if (accessStatus === "loading" || (accessStatus === "allowed" && loading)) {
    return (
      <div className="p-[1.2vw] space-y-[1vw]">
        <div className="h-[4vw] w-full bg-gray-200 rounded-[0.7vw] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[1vw]">
          <div className="h-[14vw] bg-gray-200 rounded-[0.7vw] animate-pulse" />
          <div className="h-[14vw] bg-gray-200 rounded-[0.7vw] animate-pulse" />
        </div>
        <div className="h-[12vw] w-full bg-gray-200 rounded-[0.7vw] animate-pulse" />
      </div>
    );
  }

  if (accessStatus === "denied") {
    return (
      <div className="h-[88vh] flex flex-col items-center justify-center p-[1.5vw] text-center">
        <div className="bg-white border border-red-200 rounded-[0.8vw] shadow-sm p-[2vw] max-w-[28vw] w-full">
          <h2 className="text-[1.2vw] font-bold text-gray-900 mb-[0.5vw]">
            Access Denied
          </h2>
          <p className="text-[0.85vw] text-gray-600 mb-[1.2vw]">
            You do not have permission to manage Attendance Rules. Please
            contact your administrator if you need access.
          </p>
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="px-[1.2vw] py-[0.5vw] bg-gray-900 hover:bg-gray-800 text-white text-[0.8vw] font-medium rounded-[0.5vw] cursor-pointer transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-[1vw] overflow-y-auto h-full">
      <div className="w-full space-y-[1.1vw]">
        {/* Header Card */}
        <div className="bg-white border border-gray-200 rounded-[0.75vw] shadow-sm px-[1.4vw] py-[1vw] flex flex-wrap items-center justify-between gap-[1vw]">
          <div className="flex items-center gap-[0.8vw]">
            <div className="p-[0.6vw] rounded-[0.55vw] bg-blue-50 text-blue-600">
              <ShieldCheck className="w-[1.3vw] h-[1.3vw]" />
            </div>
            <div>
              <h1 className="text-[1.1vw] font-bold text-gray-900">
                Employee Reports Rule Master
              </h1>
              <p className="text-[0.75vw] text-gray-500">
                Configure default shift timings, Saturday half-day, special day
                overrides, and individual employee schedules.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-[1vw]">
            {updatedMeta?.updated_at && (
              <span className="text-[0.75vw] text-gray-500">
                Last updated by{" "}
                <span className="font-semibold text-gray-700">
                  {updatedMeta.updated_by || "Admin"}
                </span>
              </span>
            )}
            <div className="flex items-center bg-gray-100 p-[0.22vw] rounded-[0.5vw] border border-gray-200">
              <button
                type="button"
                onClick={() => setActiveTab("general")}
                className={`px-[1vw] py-[0.38vw] rounded-[0.4vw] text-[0.78vw] font-medium cursor-pointer transition-colors ${
                  activeTab === "general"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                General
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("customised")}
                className={`px-[1vw] py-[0.38vw] rounded-[0.4vw] text-[0.78vw] font-medium cursor-pointer transition-colors ${
                  activeTab === "customised"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Customised ({dateOverrides.length + employeeOverrides.length})
              </button>
            </div>
          </div>
        </div>

        {/* Default Rules Form */}
        {activeTab === "general" && (
        <form onSubmit={handleSave} className="space-y-[0.9vw]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[1vw]">
            {/* Weekday Rules */}
            <div className="bg-white border border-gray-200 rounded-[0.75vw] shadow-sm p-[1.2vw] space-y-[0.9vw]">
              <div className="flex items-center gap-[0.5vw] border-b border-gray-100 pb-[0.6vw]">
                <Clock className="w-[1vw] h-[1vw] text-blue-600" />
                <h2 className="text-[0.9vw] font-semibold text-gray-900">
                  Weekday Rules (Mon – Fri)
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-[0.9vw]">
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                    Shift Start
                  </label>
                  <input
                    type="time"
                    value={form.shift_start}
                    onChange={(e) =>
                      setForm({ ...form, shift_start: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.7vw] py-[0.45vw] text-[0.8vw] focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                    Grace Until (Late After)
                  </label>
                  <input
                    type="time"
                    value={form.grace_until}
                    onChange={(e) =>
                      setForm({ ...form, grace_until: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.7vw] py-[0.45vw] text-[0.8vw] focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-[0.9vw]">
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                    Target Minutes ({formatMinutesLabel(form.weekday_target_minutes)})
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={960}
                    value={form.weekday_target_minutes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        weekday_target_minutes: Number(e.target.value),
                      })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.7vw] py-[0.45vw] text-[0.8vw] focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                    Cutoff Time (IST)
                  </label>
                  <input
                    type="time"
                    value={form.weekday_cutoff_time}
                    onChange={(e) =>
                      setForm({ ...form, weekday_cutoff_time: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.7vw] py-[0.45vw] text-[0.8vw] focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Saturday Rules */}
            <div className="bg-white border border-gray-200 rounded-[0.75vw] shadow-sm p-[1.2vw] space-y-[0.9vw]">
              <div className="flex items-center justify-between border-b border-gray-100 pb-[0.6vw]">
                <div className="flex items-center gap-[0.5vw]">
                  <Calendar className="w-[1vw] h-[1vw] text-amber-600" />
                  <h2 className="text-[0.9vw] font-semibold text-gray-900">
                    Saturday Rules
                  </h2>
                </div>
                <label className="flex items-center gap-[0.4vw] text-[0.75vw] font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.saturday_half_day}
                    onChange={(e) =>
                      setForm({ ...form, saturday_half_day: e.target.checked })
                    }
                    className="w-[0.95vw] h-[0.95vw] rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  Half Day
                </label>
              </div>

              <div className="grid grid-cols-2 gap-[0.9vw]">
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                    Target Minutes ({formatMinutesLabel(form.saturday_target_minutes)})
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={960}
                    disabled={!form.saturday_half_day}
                    value={form.saturday_target_minutes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        saturday_target_minutes: Number(e.target.value),
                      })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.7vw] py-[0.45vw] text-[0.8vw] disabled:bg-gray-100 disabled:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.3vw]">
                    Cutoff Time (IST)
                  </label>
                  <input
                    type="time"
                    disabled={!form.saturday_half_day}
                    value={form.saturday_cutoff_time}
                    onChange={(e) =>
                      setForm({ ...form, saturday_cutoff_time: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.7vw] py-[0.45vw] text-[0.8vw] disabled:bg-gray-100 disabled:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <label className="flex items-start gap-[0.5vw] pt-[0.2vw] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.permission_auto_tally}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      permission_auto_tally: e.target.checked,
                    })
                  }
                  className="mt-[0.15vw] w-[0.95vw] h-[0.95vw] rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-[0.75vw] text-gray-600">
                  Auto-tally late arrival when an approved permission exists for
                  the day.
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-[0.4vw] px-[1.3vw] py-[0.55vw] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[0.8vw] font-medium rounded-[0.5vw] cursor-pointer transition-colors"
            >
              <Save className="w-[0.95vw] h-[0.95vw]" />
              {saving ? "Saving..." : "Save Default Rules"}
            </button>
          </div>
        </form>
        )}

        {/* Special Day Overrides Table */}
        {activeTab === "customised" && (
        <>
        <div className="bg-white border border-gray-200 rounded-[0.75vw] shadow-sm p-[1.2vw] space-y-[0.8vw]">
          <div className="flex items-center justify-between border-b border-gray-100 pb-[0.6vw]">
            <div className="flex items-center gap-[0.5vw]">
              <CalendarClock className="w-[1.05vw] h-[1.05vw] text-indigo-600" />
              <div>
                <h2 className="text-[0.9vw] font-semibold text-gray-900">
                  Special Day Overrides
                </h2>
                <p className="text-[0.7vw] text-gray-500">
                  Override shift timings for a specific date (e.g., early leave at
                  06:00 PM). Applies to all employees.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreateDateModal}
              className="flex items-center gap-[0.35vw] px-[1vw] py-[0.45vw] bg-indigo-600 hover:bg-indigo-700 text-white text-[0.75vw] font-medium rounded-[0.45vw] cursor-pointer transition-colors"
            >
              <Plus className="w-[0.9vw] h-[0.9vw]" />
              Add Special Day
            </button>
          </div>

          <div className="overflow-x-auto border border-gray-200 rounded-[0.5vw]">
            <table className="w-full text-[0.75vw] text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-[0.8vw] py-[0.5vw]">Date</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Shift Start</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Grace Until</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Target</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Cutoff</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Reason</th>
                  <th className="px-[0.8vw] py-[0.5vw] text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {dateOverrides.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-[0.8vw] py-[1.2vw] text-center text-gray-400"
                    >
                      No special day overrides added yet.
                    </td>
                  </tr>
                ) : (
                  dateOverrides.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="px-[0.8vw] py-[0.5vw] font-medium text-gray-900">
                        {formatDDMMYYYY(row.override_date)}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">{row.shift_start}</td>
                      <td className="px-[0.8vw] py-[0.5vw]">{row.grace_until}</td>
                      <td className="px-[0.8vw] py-[0.5vw]">
                        {formatMinutesLabel(row.target_minutes)}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">{row.cutoff_time}</td>
                      <td className="px-[0.8vw] py-[0.5vw] text-gray-600">
                        {row.reason || "-"}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">
                        <div className="flex items-center justify-center gap-[0.6vw]">
                          <button
                            type="button"
                            onClick={() => openEditDateModal(row)}
                            className="text-blue-600 hover:text-blue-800 cursor-pointer p-[0.2vw]"
                            title="Edit"
                          >
                            <Pencil className="w-[0.9vw] h-[0.9vw]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDateOverride(row.id)}
                            className="text-red-500 hover:text-red-700 cursor-pointer p-[0.2vw]"
                            title="Delete"
                          >
                            <Trash2 className="w-[0.9vw] h-[0.9vw]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Individual Employee Overrides Table */}
        <div className="bg-white border border-gray-200 rounded-[0.75vw] shadow-sm p-[1.2vw] space-y-[0.8vw]">
          <div className="flex items-center justify-between border-b border-gray-100 pb-[0.6vw]">
            <div className="flex items-center gap-[0.5vw]">
              <UserCog className="w-[1.05vw] h-[1.05vw] text-emerald-600" />
              <div>
                <h2 className="text-[0.9vw] font-semibold text-gray-900">
                  Individual Employee Overrides (e.g. Night Shift)
                </h2>
                <p className="text-[0.7vw] text-gray-500">
                  Custom timings for specific employees. Overrides take highest
                  priority in Employee Reports.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreateEmpModal}
              className="flex items-center gap-[0.35vw] px-[1vw] py-[0.45vw] bg-emerald-600 hover:bg-emerald-700 text-white text-[0.75vw] font-medium rounded-[0.45vw] cursor-pointer transition-colors"
            >
              <Plus className="w-[0.9vw] h-[0.9vw]" />
              Add Employee Override
            </button>
          </div>

          <div className="overflow-x-auto border border-gray-200 rounded-[0.5vw]">
            <table className="w-full text-[0.75vw] text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-[0.8vw] py-[0.5vw]">Employee</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Shift</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Target</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Date Range</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Type</th>
                  <th className="px-[0.8vw] py-[0.5vw]">Note</th>
                  <th className="px-[0.8vw] py-[0.5vw] text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employeeOverrides.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-[0.8vw] py-[1.2vw] text-center text-gray-400"
                    >
                      No individual employee overrides added yet.
                    </td>
                  </tr>
                ) : (
                  employeeOverrides.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="px-[0.8vw] py-[0.5vw] font-medium text-gray-900">
                        {row.employee_name || row.employee_id}{" "}
                        <span className="text-gray-400 text-[0.68vw]">
                          ({row.employee_id})
                        </span>
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">
                        {row.shift_start} – {row.cutoff_time} (Grace:{" "}
                        {row.grace_until})
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">
                        {formatMinutesLabel(row.target_minutes)}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw] text-gray-600">
                        {row.from_date
                          ? `${formatDDMMYYYY(row.from_date)} → ${
                              row.to_date ? formatDDMMYYYY(row.to_date) : "Ongoing"
                            }`
                          : "Always"}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">
                        {row.is_night_shift ? (
                          <span className="px-[0.45vw] py-[0.1vw] rounded-full bg-purple-100 text-purple-700 text-[0.68vw] font-semibold">
                            Night Shift
                          </span>
                        ) : (
                          <span className="px-[0.45vw] py-[0.1vw] rounded-full bg-blue-100 text-blue-700 text-[0.68vw] font-semibold">
                            Custom
                          </span>
                        )}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw] text-gray-600">
                        {row.note || "-"}
                      </td>
                      <td className="px-[0.8vw] py-[0.5vw]">
                        <div className="flex items-center justify-center gap-[0.6vw]">
                          <button
                            type="button"
                            onClick={() => openEditEmpModal(row)}
                            className="text-blue-600 hover:text-blue-800 cursor-pointer p-[0.2vw]"
                            title="Edit"
                          >
                            <Pencil className="w-[0.9vw] h-[0.9vw]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEmpOverride(row.id)}
                            className="text-red-500 hover:text-red-700 cursor-pointer p-[0.2vw]"
                            title="Delete"
                          >
                            <Trash2 className="w-[0.9vw] h-[0.9vw]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Special Day Override Modal */}
      {dateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-[1vw]">
          <div className="bg-white rounded-[0.8vw] shadow-xl border border-gray-200 w-full max-w-[36vw] overflow-hidden">
            <div className="flex items-center justify-between px-[1.2vw] py-[0.85vw] border-b border-gray-100">
              <h3 className="text-[0.95vw] font-bold text-gray-900">
                {editingDateId ? "Edit Special Day Override" : "Add Special Day Override"}
              </h3>
              <button
                type="button"
                onClick={() => setDateModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-[1.1vw] h-[1.1vw]" />
              </button>
            </div>
            <form onSubmit={handleSaveDateOverride} className="p-[1.2vw] space-y-[0.85vw]">
              <div className="grid grid-cols-2 gap-[0.8vw]">
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Date
                  </label>
                  <input
                    type="date"
                    value={dateForm.override_date}
                    onChange={(e) =>
                      setDateForm({ ...dateForm, override_date: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Target Minutes ({formatMinutesLabel(dateForm.target_minutes)})
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={960}
                    value={dateForm.target_minutes}
                    onChange={(e) =>
                      setDateForm({
                        ...dateForm,
                        target_minutes: Number(e.target.value),
                      })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Shift Start
                  </label>
                  <input
                    type="time"
                    value={dateForm.shift_start}
                    onChange={(e) =>
                      setDateForm({ ...dateForm, shift_start: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Grace Until
                  </label>
                  <input
                    type="time"
                    value={dateForm.grace_until}
                    onChange={(e) =>
                      setDateForm({ ...dateForm, grace_until: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Cutoff Time (IST)
                  </label>
                  <input
                    type="time"
                    value={dateForm.cutoff_time}
                    onChange={(e) =>
                      setDateForm({ ...dateForm, cutoff_time: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Reason (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Early leave"
                    value={dateForm.reason}
                    onChange={(e) =>
                      setDateForm({ ...dateForm, reason: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-[0.6vw] pt-[0.4vw]">
                <button
                  type="button"
                  onClick={() => setDateModalOpen(false)}
                  className="px-[1vw] py-[0.45vw] border border-gray-300 rounded-[0.45vw] text-[0.78vw] text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDate}
                  className="px-[1.1vw] py-[0.45vw] bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-[0.45vw] text-[0.78vw] font-medium cursor-pointer"
                >
                  {savingDate ? "Saving..." : editingDateId ? "Update" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual Employee Override Modal */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-[1vw]">
          <div className="bg-white rounded-[0.8vw] shadow-xl border border-gray-200 w-full max-w-[40vw] overflow-hidden">
            <div className="flex items-center justify-between px-[1.2vw] py-[0.85vw] border-b border-gray-100">
              <h3 className="text-[0.95vw] font-bold text-gray-900">
                {editingEmpId
                  ? "Edit Employee Override"
                  : "Add Employee Override"}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-[1.1vw] h-[1.1vw]" />
              </button>
            </div>
            <form onSubmit={handleSaveEmpOverride} className="p-[1.2vw] space-y-[0.85vw]">
              <div className="grid grid-cols-2 gap-[0.8vw]">
                <div className="col-span-2">
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Employee
                  </label>
                  <select
                    value={empForm.employee_id}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, employee_id: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw] bg-white"
                    required
                  >
                    <option value="">Select Employee</option>
                    {employees.map((emp) => {
                      const eid = emp.employee_id || emp.userName || "";
                      const ename = emp.employee_name || emp.name || eid;
                      return (
                        <option key={eid} value={eid}>
                          {ename} ({eid})
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Shift Start
                  </label>
                  <input
                    type="time"
                    value={empForm.shift_start}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, shift_start: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Grace Until
                  </label>
                  <input
                    type="time"
                    value={empForm.grace_until}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, grace_until: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Target Minutes ({formatMinutesLabel(empForm.target_minutes)})
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={960}
                    value={empForm.target_minutes}
                    onChange={(e) =>
                      setEmpForm({
                        ...empForm,
                        target_minutes: Number(e.target.value),
                      })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Cutoff Time (IST)
                  </label>
                  <input
                    type="time"
                    value={empForm.cutoff_time}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, cutoff_time: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    From Date (optional)
                  </label>
                  <input
                    type="date"
                    value={empForm.from_date}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, from_date: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                  />
                </div>
                <div>
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    To Date (optional)
                  </label>
                  <input
                    type="date"
                    disabled={!empForm.from_date}
                    min={empForm.from_date || undefined}
                    value={empForm.to_date}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, to_date: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw] disabled:bg-gray-100 disabled:text-gray-400"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[0.75vw] font-medium text-gray-700 mb-[0.25vw]">
                    Note (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Night shift deployment"
                    value={empForm.note}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, note: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-[0.45vw] px-[0.65vw] py-[0.45vw] text-[0.8vw]"
                  />
                </div>
                <label className="col-span-2 flex items-center gap-[0.4vw] text-[0.78vw] text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={empForm.is_night_shift}
                    onChange={(e) =>
                      setEmpForm({
                        ...empForm,
                        is_night_shift: e.target.checked,
                      })
                    }
                    className="w-[0.95vw] h-[0.95vw] rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Night Shift (skips morning late check)
                </label>
              </div>
              <div className="flex justify-end gap-[0.6vw] pt-[0.4vw]">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="px-[1vw] py-[0.45vw] border border-gray-300 rounded-[0.45vw] text-[0.78vw] text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEmp}
                  className="px-[1.1vw] py-[0.45vw] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-[0.45vw] text-[0.78vw] font-medium cursor-pointer"
                >
                  {savingEmp ? "Saving..." : editingEmpId ? "Update" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
