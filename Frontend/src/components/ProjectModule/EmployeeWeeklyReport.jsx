import { useState, useEffect, useCallback } from "react";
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
        setUpcomingItems([]);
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
                    <p className="text-xs text-gray-500">
                      Auto-pulled from your Project Module task reports. You can edit or add items.
                    </p>
                  </div>
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={addPreviousRow}
                      className="px-3 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                    >
                      + Add Item
                    </button>
                  )}
                </div>

                {previousItems.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">
                    No completed task reports found for the previous week. Click &quot;+ Add Item&quot; to add manually.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[56vh] overflow-y-auto pr-1">
                    {previousItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="border border-gray-200 bg-gray-50/70 p-3 rounded-lg space-y-2"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Task / Work Title *"
                            value={item.title}
                            onChange={(e) =>
                              updatePreviousRow(idx, "title", e.target.value)
                            }
                            className="md:col-span-6 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Project Name"
                            value={item.projectName}
                            onChange={(e) =>
                              updatePreviousRow(idx, "projectName", e.target.value)
                            }
                            className="md:col-span-5 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removePreviousRow(idx)}
                              className="md:col-span-1 text-xs font-medium text-red-600 hover:text-red-800 text-right py-1.5"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Date(s) e.g. 23-11-2026"
                            value={item.dateText || ""}
                            onChange={(e) =>
                              updatePreviousRow(idx, "dateText", e.target.value)
                            }
                            className="md:col-span-3 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Days (e.g. 1 Day)"
                            value={item.days || ""}
                            onChange={(e) =>
                              updatePreviousRow(idx, "days", e.target.value)
                            }
                            className="md:col-span-2 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Status (e.g. Completed)"
                            value={item.status || ""}
                            onChange={(e) =>
                              updatePreviousRow(idx, "status", e.target.value)
                            }
                            className="md:col-span-2 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Outcome / Remarks"
                            value={item.outcome}
                            onChange={(e) =>
                              updatePreviousRow(idx, "outcome", e.target.value)
                            }
                            className="md:col-span-5 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              )}

              {/* Upcoming Week Tab */}
              {sectionTab === "upcoming" && (
              <>
              {/* Pending Tasks Suggestions */}
              {!isLocked && pendingTasks.length > 0 && (
                <div className="bg-blue-50/60 rounded-xl border border-blue-200 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-blue-900">
                    Pending Tasks from Project Module (Click to include in Upcoming Week)
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {pendingTasks.map((task) => (
                      <button
                        key={task.taskId}
                        type="button"
                        onClick={() => includePendingTask(task)}
                        className="text-xs bg-white hover:bg-blue-100 text-blue-800 border border-blue-300 rounded-lg px-3 py-1.5 transition"
                      >
                        + {task.title}
                        {task.projectName ? ` (${task.projectName})` : ""}
                      </button>
                    ))}
                  </div>
                </div>
              )}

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
                      onClick={addUpcomingRow}
                      className="px-3 py-1.5 text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg"
                    >
                      + Add New Item
                    </button>
                  )}
                </div>

                {upcomingItems.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">
                    No upcoming items added yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[56vh] overflow-y-auto pr-1">
                    {upcomingItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="border border-gray-200 bg-gray-50/70 p-3 rounded-lg space-y-2"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Planned Task Title *"
                            value={item.title}
                            onChange={(e) =>
                              updateUpcomingRow(idx, "title", e.target.value)
                            }
                            className="md:col-span-6 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Project Name"
                            value={item.projectName}
                            onChange={(e) =>
                              updateUpcomingRow(idx, "projectName", e.target.value)
                            }
                            className="md:col-span-5 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removeUpcomingRow(idx)}
                              className="md:col-span-1 text-xs font-medium text-red-600 hover:text-red-800 text-right py-1.5"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Date(s) e.g. 02.12.2026 to 04.12.2026"
                            value={item.dateText || ""}
                            onChange={(e) =>
                              updateUpcomingRow(idx, "dateText", e.target.value)
                            }
                            className="md:col-span-4 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                          <select
                            disabled={isLocked}
                            value={item.priority || "Medium"}
                            onChange={(e) =>
                              updateUpcomingRow(idx, "priority", e.target.value)
                            }
                            className="md:col-span-2 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                          <input
                            type="text"
                            disabled={isLocked}
                            placeholder="Notes"
                            value={item.outcome}
                            onChange={(e) =>
                              updateUpcomingRow(idx, "outcome", e.target.value)
                            }
                            className="md:col-span-6 border border-gray-300 rounded-lg px-3 py-1.5 text-sm bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              </>
              )}

              {/* Action Buttons */}
              {!isLocked && (
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("Draft")}
                    className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("Submitted")}
                    className="px-5 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving ? "Submitting..." : "Submit Weekly Report"}
                  </button>
                </div>
              )}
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
    </div>
  );
};

export default EmployeeWeeklyReport;

