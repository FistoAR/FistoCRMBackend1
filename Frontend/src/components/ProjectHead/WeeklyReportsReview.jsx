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
  Submitted: "bg-blue-100 text-blue-700 border-blue-300",
  Accepted: "bg-green-100 text-green-700 border-green-300",
  Rejected: "bg-red-100 text-red-700 border-red-300",
};

const WeeklyReportsReview = () => {
  const { notify } = useNotification();
  const rawUser = sessionStorage.getItem("user") || localStorage.getItem("user");
  const userObj = rawUser ? JSON.parse(rawUser) : {};
  const reviewerID = userObj?.userName || "";
  const reviewerName = userObj?.employeeName || userObj?.name || reviewerID;

  const [weekStartStr, setWeekStartStr] = useState(() => getMondayISO());
  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedReport, setSelectedReport] = useState(null);
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const [printMode, setPrintMode] = useState(false);
  const [printData, setPrintData] = useState({ weekStart: null, weekEnd: null, reports: [] });

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        weekStart: weekStartStr,
        status: statusFilter,
        search,
      });
      const res = await fetch(
        `${API_BASE}/weekly-task-reports/head/list?${params.toString()}`,
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to fetch");
      setReports(json.data?.reports || []);
    } catch (err) {
      notify(err.message || "Error loading team weekly reports", "error");
    } finally {
      setLoading(false);
    }
  }, [weekStartStr, statusFilter, search, notify]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleReview = async (action) => {
    if (!selectedReport) return;
    if (action === "Rejected" && !reviewRemarks.trim()) {
      notify("Please enter remarks when rejecting a report", "warning");
      return;
    }
    setReviewing(true);
    try {
      const res = await fetch(
        `${API_BASE}/weekly-task-reports/head/review/${selectedReport._id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            reviewRemarks,
            reviewerID,
            reviewerName,
          }),
        },
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Review failed");
      notify(json.message, "success");
      setSelectedReport(null);
      setReviewRemarks("");
      loadReports();
    } catch (err) {
      notify(err.message || "Error reviewing report", "error");
    } finally {
      setReviewing(false);
    }
  };

  const handleOpenPrint = async () => {
    try {
      const res = await fetch(
        `${API_BASE}/weekly-task-reports/head/print?weekStart=${encodeURIComponent(
          weekStartStr,
        )}&includeAll=false`,
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Failed to load print view");
      setPrintData(json.data);
      setPrintMode(true);
    } catch (err) {
      notify(err.message || "Error preparing print view", "error");
    }
  };

  if (printMode) {
    return (
      <div className="p-6 w-full bg-white min-h-screen">
        <div className="flex items-center justify-between mb-6 print:hidden">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Print Preview (Accepted Weekly Reports)
            </h2>
            <p className="text-xs text-gray-500">
              Week: {formatDateIST(printData.weekStart)} – {formatDateIST(printData.weekEnd)}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPrintMode(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Print / Save PDF
            </button>
          </div>
        </div>

        <div className="text-center border-b border-gray-300 pb-4 mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Weekly Team Work Report
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Week: {formatDateIST(printData.weekStart)} – {formatDateIST(printData.weekEnd)}
          </p>
        </div>

        {printData.reports?.length === 0 ? (
          <p className="text-center text-gray-500 py-10">
            No accepted weekly reports found for this week.
          </p>
        ) : (
          <div className="space-y-6">
            {printData.reports.map((rep, idx) => (
              <div
                key={rep._id}
                className="border border-gray-300 rounded-lg p-4 break-inside-avoid"
              >
                <div className="flex justify-between items-center border-b border-gray-200 pb-2 mb-3">
                  <div>
                    <span className="font-semibold text-gray-900">
                      {idx + 1}. {rep.employeeName || rep.employeeID}
                    </span>
                    {rep.designation && (
                      <span className="text-xs text-gray-500 ml-2">
                        ({rep.designation})
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">
                    ID: {rep.employeeID}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-600 mb-2">
                      Previous Week Completed
                    </h3>
                    {rep.previousWeekItems?.length ? (
                      <ul className="list-disc list-inside space-y-1 text-sm text-gray-800">
                        {rep.previousWeekItems.map((item, i) => (
                          <li key={i}>
                            <span className="font-medium">{item.title}</span>
                            {item.projectName ? ` [${item.projectName}]` : ""}
                            {item.dateText ? ` | Date: ${item.dateText}` : ""}
                            {item.days ? ` | ${item.days}` : ""}
                            {item.status ? ` (${item.status})` : ""}
                            {item.outcome ? ` — ${item.outcome}` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-400 italic">None</p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-600 mb-2">
                      Upcoming Week Plan
                    </h3>
                    {rep.upcomingWeekItems?.length ? (
                      <ul className="list-disc list-inside space-y-1 text-sm text-gray-800">
                        {rep.upcomingWeekItems.map((item, i) => (
                          <li key={i}>
                            {item.dateText ? <span className="text-gray-600">[{item.dateText}] </span> : null}
                            <span className="font-medium">{item.title}</span>
                            {item.projectName ? ` [${item.projectName}]` : ""}
                            {item.priority ? ` (${item.priority})` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-400 italic">None</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-5 w-full h-full overflow-y-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            Team Weekly Reports Review
          </h1>
          <p className="text-sm text-gray-500">
            Review employee weekly reports, accept or reject, and print aligned accepted reports.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenPrint}
          className="px-4 py-2 rounded-lg text-sm font-medium bg-green-600 text-white hover:bg-green-700"
        >
          Print Accepted Reports
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3 shadow-sm">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-gray-700">Week:</label>
          <input
            type="date"
            value={weekStartStr}
            onChange={(e) => setWeekStartStr(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
        >
          <option value="All">All Statuses</option>
          <option value="Submitted">Submitted</option>
          <option value="Accepted">Accepted</option>
          <option value="Rejected">Rejected</option>
        </select>

        <input
          type="text"
          placeholder="Search employee name, ID, department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm flex-1 min-w-[200px]"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-3">
            <div className="h-10 bg-gray-200 animate-pulse rounded" />
            <div className="h-10 bg-gray-200 animate-pulse rounded" />
            <div className="h-10 bg-gray-200 animate-pulse rounded" />
          </div>
        ) : reports.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No weekly reports found for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Week</th>
                  <th className="px-4 py-3 font-medium">Previous</th>
                  <th className="px-4 py-3 font-medium">Upcoming</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Submitted At</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.map((rep) => (
                  <tr key={rep._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">
                        {rep.employeeName || rep.employeeID}
                      </div>
                      <div className="text-xs text-gray-500">
                        {rep.employeeID}
                        {rep.designation ? ` • ${rep.designation}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {formatDateIST(rep.weekStart)} – {formatDateIST(rep.weekEnd)}
                    </td>
                    <td className="px-4 py-3">
                      {rep.previousWeekItems?.length || 0} items
                    </td>
                    <td className="px-4 py-3">
                      {rep.upcomingWeekItems?.length || 0} items
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          STATUS_BADGE[rep.status] || STATUS_BADGE.Submitted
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
                          setSelectedReport(rep);
                          setReviewRemarks(rep.reviewRemarks || "");
                        }}
                        className="text-blue-600 hover:underline text-xs font-medium"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-200 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {selectedReport.employeeName || selectedReport.employeeID}
                </h2>
                <p className="text-xs text-gray-500">
                  Week: {formatDateIST(selectedReport.weekStart)} –{" "}
                  {formatDateIST(selectedReport.weekEnd)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="text-gray-400 hover:text-gray-700 text-sm"
              >
                Close
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-800 mb-2">
                  Previous Week Completed
                </h3>
                {selectedReport.previousWeekItems?.length ? (
                  <ul className="space-y-1.5 text-sm bg-gray-50 p-3 rounded-lg border border-gray-200">
                    {selectedReport.previousWeekItems.map((item, i) => (
                      <li key={i}>
                        <span className="font-medium">{item.title}</span>
                        {item.projectName ? ` (${item.projectName})` : ""}
                        {item.dateText ? ` | Date: ${item.dateText}` : ""}
                        {item.days ? ` | ${item.days}` : ""}
                        {item.status ? ` [${item.status}]` : ""}
                        {item.outcome ? ` — ${item.outcome}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-gray-400 italic">No items</p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-800 mb-2">
                  Upcoming Week Plan
                </h3>
                {selectedReport.upcomingWeekItems?.length ? (
                  <ul className="space-y-1.5 text-sm bg-gray-50 p-3 rounded-lg border border-gray-200">
                    {selectedReport.upcomingWeekItems.map((item, i) => (
                      <li key={i}>
                        {item.dateText ? <span className="text-gray-600">[{item.dateText}] </span> : null}
                        <span className="font-medium">{item.title}</span>
                        {item.projectName ? ` (${item.projectName})` : ""}
                        {item.priority ? ` [${item.priority}]` : ""}
                        {item.outcome ? ` — ${item.outcome}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-gray-400 italic">No items</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Review Remarks (required if rejecting)
                </label>
                <textarea
                  rows={2}
                  value={reviewRemarks}
                  onChange={(e) => setReviewRemarks(e.target.value)}
                  placeholder="Enter feedback or reason..."
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-gray-200">
              <button
                type="button"
                disabled={reviewing}
                onClick={() => handleReview("Rejected")}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={reviewing}
                onClick={() => handleReview("Accepted")}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeeklyReportsReview;

