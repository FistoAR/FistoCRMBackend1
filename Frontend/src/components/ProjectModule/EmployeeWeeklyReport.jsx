import { useState, useEffect, useCallback, useMemo } from "react";
import { useNotification } from "../NotificationContext";

const API_BASE = import.meta.env.VITE_API_BASE_URL;

const getMondayISO = (date = new Date()) => {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + diff),
  );
  return mon.toISOString().slice(0, 10);
};

const formatDateIST = (dateVal) => {
  if (!dateVal) return "-";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formatDateTimeIST = (dateVal) => {
  if (!dateVal) return "-";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "-";
  const datePart = d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timePart = d.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} ${timePart} IST`;
};

const formatDDMMYYYY = (isoStr) => {
  if (!isoStr) return "";
  const [y, m, d] = isoStr.split("-");
  return y && m && d ? `${d}/${m}/${y}` : isoStr;
};

const buildDateText = (fromDate, toDate) => {
  if (!fromDate) return "";
  if (!toDate || fromDate === toDate) return formatDDMMYYYY(fromDate);
  return `${formatDDMMYYYY(fromDate)} to ${formatDDMMYYYY(toDate)}`;
};

const calcDefaultDays = (fromDate, toDate) => {
  if (!fromDate) return "";
  if (!toDate || fromDate === toDate) return "1 Day";
  const diff =
    Math.round(
      (new Date(toDate + "T00:00:00Z") - new Date(fromDate + "T00:00:00Z")) /
        (24 * 60 * 60 * 1000),
    ) + 1;
  return diff > 1 ? `${diff} Days` : "1 Day";
};

const STATUS_BADGE = {
  Draft: "bg-gray-100 text-gray-700 border-gray-300",
  Submitted: "bg-blue-100 text-blue-700 border-blue-300",
  Accepted: "bg-green-100 text-green-700 border-green-300",
  Rejected: "bg-red-100 text-red-700 border-red-300",
};

const EmployeeWeeklyReport = () => {
  const { notify } = useNotification();
  const rawUser = sessionStorage.getItem("user") || localStorage.getItem("user");
  const userObj = rawUser ? JSON.parse(rawUser) : {};
  const employeeID = userObj?.userName || "";
  const employeeName = userObj?.employeeName || userObj?.name || employeeID;
  const designation = userObj?.designation || "";
  const department = userObj?.department || "";

  const [activeTab, setActiveTab] = useState("editor"); // "editor" | "history"
  const [sectionTab, setSectionTab] = useState("completed"); // "completed" | "upcoming"
  const [weekStartStr, setWeekStartStr] = useState(() => getMondayISO());
  const [weekEndStr, setWeekEndStr] = useState(() => {
    const mon = new Date(getMondayISO() + "T00:00:00Z");
    mon.setUTCDate(mon.getUTCDate() + 6);
    return mon.toISOString().slice(0, 10);
  });
  const [weekRange, setWeekRange] = useState({ start: null, end: null });

  const [previousItems, setPreviousItems] = useState([]);
  const [upcomingItems, setUpcomingItems] = useState([]);
  const [pendingTasks, setPendingTasks] = useState([]);
  const [reportStatus, setReportStatus] = useState("Draft");
  const [reviewRemarks, setReviewRemarks] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedPrevProject, setSelectedPrevProject] = useState("");
  const [selectedUpcomingProject, setSelectedUpcomingProject] = useState("");
  const [newProjectModal, setNewProjectModal] = useState(null); // null | "prev" | "upcoming"
  const [newProjName, setNewProjName] = useState("");
  const [newProjTask, setNewProjTask] = useState("");
  const [newProjFrom, setNewProjFrom] = useState("");
  const [newProjTo, setNewProjTo] = useState("");
  const [newProjStatus, setNewProjStatus] = useState("Completed");
  const [newProjOutcome, setNewProjOutcome] = useState("");

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadWeekData = useCallback(async () => {
    if (!employeeID) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/weekly-task-reports/auto-fill?employeeID=${encodeURIComponent(
          employeeID,
        )}&weekStart=${encodeURIComponent(weekStartStr)}`,
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to load");

      const { weekStart, weekEnd, existingReport, autoPreviousItems, pendingTasks: pending } =
        json.data;

      setWeekRange({ start: weekStart, end: weekEnd });
      setPendingTasks(pending || []);

      if (existingReport) {
        setPreviousItems(existingReport.previousWeekItems || []);
        setUpcomingItems(existingReport.upcomingWeekItems || []);
        setReportStatus(existingReport.status || "Draft");
        setReviewRemarks(existingReport.reviewRemarks || "");
      } else {
        setPreviousItems(autoPreviousItems || []);
        setUpcomingItems(pending || []);
        setReportStatus("Draft");
        setReviewRemarks("");
      }
    } catch (err) {
      notify(err.message || "Error loading weekly report", "error");
    } finally {
      setLoading(false);
    }
  }, [employeeID, weekStartStr, notify]);

  const loadHistory = useCallback(async () => {
    if (!employeeID) return;
    setHistoryLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/weekly-task-reports/my-history?employeeID=${encodeURIComponent(
          employeeID,
        )}`,
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to load history");
      setHistory(json.data?.reports || []);
    } catch (err) {
      notify(err.message || "Error loading history", "error");
    } finally {
      setHistoryLoading(false);
    }
  }, [employeeID, notify]);

  useEffect(() => {
    loadWeekData();
  }, [loadWeekData]);

  useEffect(() => {
    if (activeTab === "history") {
      loadHistory();
    }
  }, [activeTab, loadHistory]);

  const isLocked = reportStatus === "Accepted";

  const addPreviousRow = () => {
    setPreviousItems((prev) => [
      ...prev,
      {
        title: "",
        projectName: "",
        taskId: "",
        status: "Completed",
        outcome: "",
        isAutoPulled: false,
      },
    ]);
  };

  const updatePreviousRow = (idx, field, value) => {
    setPreviousItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    );
  };

  const removePreviousRow = (idx) => {
    setPreviousItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const addUpcomingRow = () => {
    setUpcomingItems((prev) => [
      ...prev,
      {
        title: "",
        projectName: "",
        taskId: "",
        priority: "Medium",
        outcome: "",
        isFromPending: false,
      },
    ]);
  };

  const includePendingTask = (task) => {
    const alreadyAdded = upcomingItems.some(
      (u) => u.taskId && u.taskId === task.taskId,
    );
    if (alreadyAdded) {
      notify("Task already added to Upcoming Week", "info");
      return;
    }
    setUpcomingItems((prev) => [
      ...prev,
      {
        title: task.title,
        projectName: task.projectName,
        taskId: task.taskId,
        priority: task.priority || "Medium",
        outcome: "",
        isFromPending: true,
      },
    ]);
  };

  const updateUpcomingRow = (idx, field, value) => {
    setUpcomingItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
    );
  };

  const removeUpcomingRow = (idx) => {
    setUpcomingItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePreviousDate = (idx, which, val) => {
    setPreviousItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const fromDate = which === "fromDate" ? val : item.fromDate || "";
        const toDate =
          which === "fromDate"
            ? !val
              ? ""
              : item.toDate && item.toDate >= val
                ? item.toDate
                : val
            : val;
        return {
          ...item,
          fromDate,
          toDate,
          dateText: buildDateText(fromDate, toDate),
          days: calcDefaultDays(fromDate, toDate),
        };
      }),
    );
  };

  const updateUpcomingDate = (idx, which, val) => {
    setUpcomingItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const fromDate = which === "fromDate" ? val : item.fromDate || "";
        const toDate =
          which === "fromDate"
            ? !val
              ? ""
              : item.toDate && item.toDate >= val
                ? item.toDate
                : val
            : val;
        return {
          ...item,
          fromDate,
          toDate,
          dateText: buildDateText(fromDate, toDate),
        };
      }),
    );
  };

  const addUpcomingTaskToCard = (projectName, fromDate, toDate, dateText) => {
    setUpcomingItems((prev) => [
      {
        title: "",
        projectName: projectName || "",
        taskId: "",
        fromDate: fromDate || "",
        toDate: toDate || "",
        dateText: dateText || "",
        priority: "Medium",
        outcome: "",
        isFromPending: false,
      },
      ...prev,
    ]);
  };

  const handleSave = async (action) => {
    if (!employeeID) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/weekly-task-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeID,
          employeeName,
          designation,
          department,
          weekStart: weekStartStr,
          previousWeekItems,
          upcomingWeekItems,
          action,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to save");
      setReportStatus(json.data?.status || action);
      notify(json.message, "success");
    } catch (err) {
      notify(err.message || "Error saving report", "error");
    } finally {
      setSaving(false);
    }
  };

  const groupedPrevious = useMemo(() => {
    const map = new Map();
    previousItems.forEach((item, idx) => {
      const key = (item.projectName || "General / Other").trim();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ item, idx });
    });
    return Array.from(map.entries());
  }, [previousItems]);

  const groupedUpcoming = useMemo(() => {
    const map = new Map();
    upcomingItems.forEach((item, idx) => {
      const key = (item.projectName || "General / Other").trim();
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ item, idx });
    });
    return Array.from(map.entries());
  }, [upcomingItems]);

  useEffect(() => {
    if (groupedPrevious.length > 0 && !groupedPrevious.some(([p]) => p === selectedPrevProject)) {
      setSelectedPrevProject(groupedPrevious[0][0]);
    }
  }, [groupedPrevious, selectedPrevProject]);

  useEffect(() => {
    if (groupedUpcoming.length > 0 && !groupedUpcoming.some(([p]) => p === selectedUpcomingProject)) {
      setSelectedUpcomingProject(groupedUpcoming[0][0]);
    }
  }, [groupedUpcoming, selectedUpcomingProject]);

  const handleAddCustomProject = () => {
    const pName = newProjName.trim();
    if (!pName) {
      notify("Please enter a Project Name", "warning");
      return;
    }
    const item = {
      title: newProjTask.trim() || "New Task",
      projectName: pName,
      taskId: "",
      fromDate: newProjFrom,
      toDate: newProjTo || newProjFrom,
      dateText: buildDateText(newProjFrom, newProjTo || newProjFrom),
      days: calcDefaultDays(newProjFrom, newProjTo || newProjFrom),
      status: newProjStatus || "Completed",
      outcome: newProjOutcome.trim(),
      priority: "Medium",
      isAutoPulled: false,
      isFromPending: false,
    };
    if (newProjectModal === "prev") {
      setPreviousItems((prev) => [item, ...prev]);
      setSelectedPrevProject(pName);
    } else {
      setUpcomingItems((prev) => [item, ...prev]);
      setSelectedUpcomingProject(pName);
    }
    setNewProjectModal(null);
    setNewProjName("");
    setNewProjTask("");
    setNewProjFrom("");
    setNewProjTo("");
    setNewProjStatus("Completed");
    setNewProjOutcome("");
  };

  return (
    <div className="px-4 py-2 w-full space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Weekly Report</h1>
          <p className="text-sm text-gray-500">
            Review previous week&apos;s completed work and plan your upcoming week.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("editor")}
            className={`px-4 py-2 rounded-lg text-sm font-medium border ${
              activeTab === "editor"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            Current Report
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`px-4 py-2 rounded-lg text-sm font-medium border ${
              activeTab === "history"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            My History
          </button>
        </div>
      </div>

      {activeTab === "editor" ? (
        <div className="space-y-2.5">
          {/* Week Date Range Selector & Status Bar */}
          <div className="bg-white rounded-xl border border-gray-200 px-3 py-2 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">
                  From Date:
                </label>
                <input
                  type="date"
                  value={weekStartStr}
                  onChange={(e) => {
                    const val = e.target.value;
                    setWeekStartStr(val);
                    if (val) {
                      const d = new Date(val + "T00:00:00Z");
                      d.setUTCDate(d.getUTCDate() + 6);
                      setWeekEndStr(d.toISOString().slice(0, 10));
                    } else {
                      setWeekEndStr("");
                    }
                  }}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">
                  To Date:
                </label>
                <input
                  type="date"
                  value={weekEndStr}
                  min={weekStartStr || undefined}
                  disabled={!weekStartStr}
                  onChange={(e) => setWeekEndStr(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>
              {weekRange.start && weekRange.end && (
                <span className="text-xs text-gray-500">
                  ({formatDateIST(weekRange.start)} – {formatDateIST(weekRange.end)})
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium border ${
                  STATUS_BADGE[reportStatus] || STATUS_BADGE.Draft
                }`}
              >
                {reportStatus}
              </span>
            </div>
          </div>

          {/* Internal Tabs: Completed Week | Upcoming Week */}
          <div className="flex items-center gap-2 border-b border-gray-200">
            <button
              type="button"
              onClick={() => setSectionTab("completed")}
              className={`px-4 py-1.5 text-sm font-medium border-b-2 transition ${
                sectionTab === "completed"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Completed Week ({previousItems.length})
            </button>
            <button
              type="button"
              onClick={() => setSectionTab("upcoming")}
              className={`px-4 py-1.5 text-sm font-medium border-b-2 transition ${
                sectionTab === "upcoming"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Upcoming Week ({upcomingItems.length})
            </button>
          </div>

          {reportStatus === "Rejected" && reviewRemarks && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-4 text-sm">
              <span className="font-semibold">Reviewer Remarks: </span>
              {reviewRemarks}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-32 bg-gray-200 animate-pulse rounded-xl" />
              <div className="h-32 bg-gray-200 animate-pulse rounded-xl" />
            </div>
          ) : (
            <>
              {/* Completed Week Tab */}
              {sectionTab === "completed" && (
              <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      Previous Week Completed
                      {weekRange.start && (
                        <span className="ml-2 text-xs font-normal text-gray-500">
                          ({formatDateIST(new Date(new Date(weekRange.start).getTime() - 7 * 24 * 60 * 60 * 1000))} – {formatDateIST(new Date(new Date(weekRange.start).getTime() - 1))})
                        </span>
                      )}
                    </h2>
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => setNewProjectModal("prev")}
                      className="cursor-pointer px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                    >
                      + Add Project
                    </button>
                  )}
                </div>

                {previousItems.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">
                    No completed task reports found for the previous week. Click &quot;+ Add Project&quot; to add manually.
                  </p>
                ) : (
                  <div className="flex flex-col md:flex-row gap-4 h-[54vh]">
                    {/* Left Project Sidebar */}
                    <div className="w-full md:w-64 shrink-0 border border-gray-200 rounded-xl bg-gray-50/70 p-2 overflow-y-auto space-y-1">
                      {groupedPrevious.map(([projName, entries]) => (
                        <button
                          key={projName}
                          type="button"
                          onClick={() => setSelectedPrevProject(projName)}
                          className={`cursor-pointer w-full text-left px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between transition ${
                            selectedPrevProject === projName
                              ? "bg-blue-600 text-white shadow-sm"
                              : "text-gray-700 hover:bg-gray-200/70"
                          }`}
                        >
                          <span className="truncate">{projName}</span>
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded-full ${
                              selectedPrevProject === projName
                                ? "bg-blue-500 text-white"
                                : "bg-gray-200 text-gray-600"
                            }`}
                          >
                            {entries.length}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Right Selected Project Tasks */}
                    <div className="flex-1 overflow-y-auto pr-1">
                      {groupedPrevious
                        .filter(([projName]) => projName === selectedPrevProject)
                        .map(([projName, entries]) => (
                          <div
                            key={projName}
                            className="max-w-2xl border border-gray-200 bg-gray-50/70 p-4 rounded-xl space-y-3"
                          >
                            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                              <div className="font-semibold text-sm text-gray-900">
                                Project: {projName} ({entries.length})
                              </div>
                              {!isLocked && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviousItems((prev) => [
                                      {
                                        title: "",
                                        projectName: projName === "General / Other" ? "" : projName,
                                        taskId: "",
                                        fromDate: "",
                                        toDate: "",
                                        days: "",
                                        status: "Completed",
                                        outcome: "",
                                        isAutoPulled: false,
                                      },
                                      ...prev,
                                    ])
                                  }
                                  className="cursor-pointer text-xs font-medium text-blue-600 hover:text-blue-800"
                                >
                                  + Add Task
                                </button>
                              )}
                            </div>

                            <div className="space-y-3">
                              {entries.map(({ item, idx }, tIdx) => (
                            <div
                              key={idx}
                              className="bg-white border border-gray-200 rounded-lg p-2.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-gray-500">
                                  Task {tIdx + 1}
                                </span>
                                {!isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => removePreviousRow(idx)}
                                    title="Delete task"
                                    className="cursor-pointer text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50"
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="3 6 5 6 21 6" />
                                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                    </svg>
                                  </button>
                                )}
                              </div>

                              <div>
                                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                                  Task Title
                                </label>
                                <input
                                  type="text"
                                  disabled={isLocked}
                                  placeholder="Task / Work Title *"
                                  value={item.title}
                                  onChange={(e) =>
                                    updatePreviousRow(idx, "title", e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                />
                              </div>

                              <div className="grid grid-cols-3 gap-2">
                                <div>
                                  <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                                    From Date
                                  </label>
                                  <input
                                    type="date"
                                    disabled={isLocked}
                                    value={item.fromDate || ""}
                                    onChange={(e) =>
                                      updatePreviousDate(idx, "fromDate", e.target.value)
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                                    To Date
                                  </label>
                                  <input
                                    type="date"
                                    disabled={isLocked || !item.fromDate}
                                    min={item.fromDate || undefined}
                                    value={item.toDate || ""}
                                    onChange={(e) =>
                                      updatePreviousDate(idx, "toDate", e.target.value)
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm disabled:bg-gray-100"
                                  />
                                </div>
                                <div>
                                  <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                                    Days
                                  </label>
                                  <input
                                    type="text"
                                    disabled={isLocked}
                                    placeholder="1 Day / Half Day"
                                    value={item.days || ""}
                                    onChange={(e) =>
                                      updatePreviousRow(idx, "days", e.target.value)
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                                  Status
                                </label>
                                <input
                                  type="text"
                                  disabled={isLocked}
                                  placeholder="Status (e.g. Completed)"
                                  value={item.status || ""}
                                  onChange={(e) =>
                                    updatePreviousRow(idx, "status", e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                                  Outcome / Remarks
                                </label>
                                <textarea
                                  rows={4}
                                  disabled={isLocked}
                                  placeholder="Outcome / Remarks"
                                  value={item.outcome}
                                  onChange={(e) =>
                                    updatePreviousRow(idx, "outcome", e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-y"
                                />
                              </div>
                            </div>
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Upcoming Week Tab */}
              {sectionTab === "upcoming" && (
              <>
              {/* Upcoming Week Plan */}

              {/* Upcoming Week Plan */}
              <div className="bg-white rounded-xl border border-gray-200 p-3.5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      Upcoming Week Plan
                    </h2>
                    <p className="text-xs text-gray-500">
                      Add new planned tasks or include pending tasks from above.
                    </p>
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={() => setNewProjectModal("upcoming")}
                      className="cursor-pointer px-3 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                    >
                      + Add Project
                    </button>
                  )}
                </div>

                {upcomingItems.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">
                    No in-progress or overdue tasks found for this week. Click &quot;+ Add Project&quot; to add manually.
                  </p>
                ) : (
                  <div className="flex flex-col md:flex-row gap-4 h-[54vh]">
                    {/* Left Project Sidebar */}
                    <div className="w-full md:w-64 shrink-0 border border-gray-200 rounded-xl bg-gray-50/70 p-2 overflow-y-auto space-y-1">
                      {groupedUpcoming.map(([projName, entries]) => (
                        <button
                          key={projName}
                          type="button"
                          onClick={() => setSelectedUpcomingProject(projName)}
                          className={`cursor-pointer w-full text-left px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between transition ${
                            selectedUpcomingProject === projName
                              ? "bg-blue-600 text-white shadow-sm"
                              : "text-gray-700 hover:bg-gray-200/70"
                          }`}
                        >
                          <span className="truncate">{projName}</span>
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded-full ${
                              selectedUpcomingProject === projName
                                ? "bg-blue-500 text-white"
                                : "bg-gray-200 text-gray-600"
                            }`}
                          >
                            {entries.length}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Right Selected Project Tasks */}
                    <div className="flex-1 overflow-y-auto pr-1">
                      {groupedUpcoming
                        .filter(([projName]) => projName === selectedUpcomingProject)
                        .map(([projName, entries]) => (
                          <div
                            key={projName}
                            className="max-w-2xl border border-gray-200 bg-gray-50/70 p-4 rounded-xl space-y-3"
                          >
                            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                              <div className="font-semibold text-sm text-gray-900">
                                Project: {projName} ({entries.length})
                              </div>
                              {!isLocked && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    addUpcomingTaskToCard(
                                      projName === "General / Other" ? "" : projName,
                                      "",
                                      "",
                                      "",
                                    )
                                  }
                                  className="cursor-pointer text-xs font-medium text-blue-600 hover:text-blue-800"
                                >
                                  + Add Task
                                </button>
                              )}
                            </div>

                            <div className="space-y-3">
                              {entries.map(({ item, idx }, tIdx) => (
                            <div
                              key={idx}
                              className="bg-white border border-gray-200 rounded-lg p-2.5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-gray-500">
                                  Task {tIdx + 1}
                                </span>
                                {!isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => removeUpcomingRow(idx)}
                                    title="Delete task"
                                    className="cursor-pointer text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50"
                                  >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="3 6 5 6 21 6" />
                                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                    </svg>
                                  </button>
                                )}
                              </div>

                              <input
                                type="text"
                                disabled={isLocked}
                                placeholder={`Task ${tIdx + 1}: Planned Task Title *`}
                                value={item.title}
                                onChange={(e) =>
                                  updateUpcomingRow(idx, "title", e.target.value)
                                }
                                className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
                              />

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] text-gray-500">
                                    From Date
                                  </label>
                                  <input
                                    type="date"
                                    disabled={isLocked}
                                    value={item.fromDate || ""}
                                    onChange={(e) =>
                                      updateUpcomingDate(idx, "fromDate", e.target.value)
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-2 py-1 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] text-gray-500">
                                    To Date
                                  </label>
                                  <input
                                    type="date"
                                    disabled={isLocked || !item.fromDate}
                                    min={item.fromDate || undefined}
                                    value={item.toDate || ""}
                                    onChange={(e) =>
                                      updateUpcomingDate(idx, "toDate", e.target.value)
                                    }
                                    className="w-full border border-gray-300 rounded-lg px-2 py-1 text-xs disabled:bg-gray-100"
                                  />
                                </div>
                              </div>

                              <div>
                                <input
                                  type="text"
                                  disabled={isLocked}
                                  placeholder="Notes"
                                  value={item.outcome}
                                  onChange={(e) =>
                                    updateUpcomingRow(idx, "outcome", e.target.value)
                                  }
                                  className="w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                )}
              </div>
              </>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="cursor-pointer px-4 py-2 rounded-lg text-sm font-medium border border-blue-600 text-blue-600 bg-white hover:bg-blue-50"
                >
                  Preview Report
                </button>
                {!isLocked && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave("Draft")}
                      className="cursor-pointer px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave("Submitted")}
                      className="cursor-pointer px-5 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {saving ? "Submitting..." : "Submit Weekly Report"}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        /* History Tab */
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {historyLoading ? (
            <div className="p-4 space-y-3">
              <div className="h-10 bg-gray-200 animate-pulse rounded" />
              <div className="h-10 bg-gray-200 animate-pulse rounded" />
              <div className="h-10 bg-gray-200 animate-pulse rounded" />
            </div>
          ) : history.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">
              No weekly reports found in your history.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 font-medium">Week</th>
                    <th className="px-4 py-3 font-medium">Previous Items</th>
                    <th className="px-4 py-3 font-medium">Upcoming Items</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Submitted At</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {history.map((rep) => (
                    <tr key={rep._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        {formatDateIST(rep.weekStart)} – {formatDateIST(rep.weekEnd)}
                      </td>
                      <td className="px-4 py-3">
                        {rep.previousWeekItems?.length || 0}
                      </td>
                      <td className="px-4 py-3">
                        {rep.upcomingWeekItems?.length || 0}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            STATUS_BADGE[rep.status] || STATUS_BADGE.Draft
                          }`}
                        >
                          {rep.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {formatDateTimeIST(rep.submittedAt || rep.updatedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setWeekStartStr(
                              new Date(
                                new Date(rep.weekStart).getTime() +
                                  5.5 * 60 * 60 * 1000,
                              )
                                .toISOString()
                                .slice(0, 10),
                            );
                            setActiveTab("editor");
                          }}
                          className="text-blue-600 hover:underline text-xs font-medium"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {/* Add Custom Project Modal */}
      {newProjectModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <h3 className="text-base font-semibold text-gray-900">
                Add Custom Project
              </h3>
              <button
                type="button"
                onClick={() => setNewProjectModal(null)}
                className="cursor-pointer text-sm text-gray-500 hover:text-gray-800"
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                  Project Name *
                </label>
                <input
                  type="text"
                  placeholder="Enter custom project name"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                  Task Title
                </label>
                <input
                  type="text"
                  placeholder="Enter task title"
                  value={newProjTask}
                  onChange={(e) => setNewProjTask(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={newProjFrom}
                    onChange={(e) => {
                      setNewProjFrom(e.target.value);
                      if (!newProjTo || newProjTo < e.target.value) {
                        setNewProjTo(e.target.value);
                      }
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    min={newProjFrom || undefined}
                    disabled={!newProjFrom}
                    value={newProjTo}
                    onChange={(e) => setNewProjTo(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm disabled:bg-gray-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                  Status
                </label>
                <input
                  type="text"
                  placeholder="e.g. Completed, In Progress"
                  value={newProjStatus}
                  onChange={(e) => setNewProjStatus(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#5C3A21] mb-1">
                  Outcome / Remarks
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter outcome or remarks"
                  value={newProjOutcome}
                  onChange={(e) => setNewProjOutcome(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setNewProjectModal(null)}
                className="cursor-pointer px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCustomProject}
                className="cursor-pointer px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Add Project
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Report Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Weekly Report Preview
                </h2>
                <p className="text-xs text-gray-500">
                  Name: {employeeName} ({employeeID}) • Week: {formatDDMMYYYY(weekStartStr)} – {formatDDMMYYYY(weekEndStr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="cursor-pointer px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Close
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#5C3A21] uppercase tracking-wide mb-2">
                  Upcoming Week Work Schedule
                </h3>
                {groupedUpcoming.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">No upcoming tasks added.</p>
                ) : (
                  <div className="space-y-3">
                    {groupedUpcoming.map(([projName, entries]) => (
                      <div key={projName} className="border border-gray-200 rounded-lg p-3 bg-gray-50/50 space-y-1.5">
                        <div className="font-semibold text-sm text-gray-900">
                          Project Name: {projName}
                        </div>
                        {entries.map(({ item }, i) => (
                          <div key={i} className="pl-3 text-sm text-gray-800">
                            {(item.fromDate || item.dateText) && (
                              <div className="text-xs text-gray-500">
                                Date: {item.fromDate ? buildDateText(item.fromDate, item.toDate) : item.dateText}
                              </div>
                            )}
                            <div>
                              <span className="font-medium">Task {i + 1}:</span> {item.title}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#5C3A21] uppercase tracking-wide mb-2">
                  Completed Week Report
                </h3>
                {groupedPrevious.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">No completed tasks.</p>
                ) : (
                  <div className="space-y-3">
                    {groupedPrevious.map(([projName, entries]) => (
                      <div key={projName} className="border border-gray-200 rounded-lg p-3 bg-gray-50/50 space-y-2">
                        <div className="font-semibold text-sm text-gray-900">
                          Project Name: {projName}
                        </div>
                        {entries.map(({ item }, i) => (
                          <div key={i} className="pl-3 text-sm text-gray-800 border-l-2 border-gray-300 space-y-0.5">
                            <div>
                              <span className="font-medium">Task {i + 1}:</span> {item.title}
                            </div>
                            {(item.fromDate || item.dateText) && (
                              <div className="text-xs text-gray-600">
                                Date: {item.fromDate ? buildDateText(item.fromDate, item.toDate) : item.dateText}
                                {item.days ? ` • Days: ${item.days}` : ""}
                                {item.status ? ` • Status: ${item.status}` : ""}
                              </div>
                            )}
                            {item.outcome && (
                              <div className="text-xs text-gray-600 whitespace-pre-line">
                                {item.outcome}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeWeeklyReport;

