import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Clock } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL;

const formatDDMMYYYY = (iso) => {
  if (!iso) return "-";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
};

const formatAMPM = (timeStr) => {
  if (!timeStr) return "-";
  const [hStr, mStr] = String(timeStr).split(":");
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return timeStr;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${mStr || "00"} ${ampm}`;
};

const PendingPermissionReminder = () => {
  const navigate = useNavigate();
  const rawUser = sessionStorage.getItem("user") || localStorage.getItem("user");
  const userObj = rawUser ? JSON.parse(rawUser) : null;
  const employeeId = userObj?.userName || "";
  const designation = (
    userObj?.designation ||
    userObj?.role ||
    userObj?.userRole ||
    ""
  )
    .trim()
    .toLowerCase();
  const isSummaryViewer =
    designation.includes("project head") ||
    designation === "sbu" ||
    designation.includes("sbu") ||
    designation === "admin" ||
    designation.includes("admin");

  const [pendingDates, setPendingDates] = useState([]);
  const [summaryRows, setSummaryRows] = useState([]);
  const [approvalRows, setApprovalRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);

  useEffect(() => {
    if (!employeeId) return;
    let cancelled = false;

    const loadPending = () => {
      const url = isSummaryViewer
        ? `${API_BASE}/attendance/pending-permissions-summary`
        : `${API_BASE}/attendance/pending-permissions/${encodeURIComponent(employeeId)}`;
      fetch(url)
        .then((r) => r.json())
        .then((json) => {
          if (!cancelled && json.success && Array.isArray(json.data)) {
            if (isSummaryViewer) {
              setSummaryRows(json.data);
            } else {
              setPendingDates(json.data);
            }
          }
        })
        .catch(() => {});

      if (isSummaryViewer) {
        fetch(`${API_BASE}/attendance/pending-permissions-approvals`)
          .then((r) => r.json())
          .then((json) => {
            if (!cancelled && json.success && Array.isArray(json.data)) {
              setApprovalRows(json.data);
            }
          })
          .catch(() => {});
      }
    };

    loadPending();
    window.addEventListener("pending-permissions-updated", loadPending);

    return () => {
      cancelled = true;
      window.removeEventListener("pending-permissions-updated", loadPending);
    };
  }, [employeeId, isSummaryViewer]);

  const totalCount = isSummaryViewer
    ? summaryRows.reduce((sum, row) => sum + Number(row.pending_count || 0), 0)
    : pendingDates.length;

  const approvalTotalCount = isSummaryViewer
    ? approvalRows.reduce((sum, row) => sum + Number(row.pending_count || 0), 0)
    : 0;

  if (!employeeId || (totalCount === 0 && approvalTotalCount === 0)) return null;

  return (
    <div className="fixed top-[0.85vw] right-[14vw] z-40 flex items-center gap-[0.5vw]">
      {isSummaryViewer && approvalTotalCount > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setApprovalOpen((p) => !p);
              setOpen(false);
            }}
            title="Pending Permission Approvals"
            className="cursor-pointer focus:outline-none flex items-center gap-[0.35vw] px-[0.75vw] py-[0.35vw] rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-300 text-blue-900 text-[0.75vw] font-semibold shadow-sm transition-colors"
          >
            <Clock className="w-[0.9vw] h-[0.9vw]" />
            <span>Pending Approval ({approvalTotalCount})</span>
          </button>

          {approvalOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-200 p-3 z-[999] space-y-2">
              <div className="flex items-center justify-between border-b border-gray-100 pb-1.5">
                <span className="text-xs font-semibold text-gray-900">
                  Pending Permission Approvals
                </span>
                <button
                  type="button"
                  onClick={() => setApprovalOpen(false)}
                  className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-1.5">
                {approvalRows.map((row) => (
                  <div
                    key={row.employee_id}
                    className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs"
                  >
                    <span className="font-medium text-gray-900 truncate pr-2">
                      {row.employee_name || row.employee_id}
                    </span>
                    <span className="shrink-0 inline-flex items-center justify-center min-w-[1.5rem] px-2 py-0.5 rounded-full bg-blue-100 text-blue-900 font-semibold text-[11px]">
                      {row.pending_count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {totalCount > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOpen((p) => !p);
              setApprovalOpen(false);
            }}
            title="Pending Permission Requests"
            className="cursor-pointer focus:outline-none flex items-center gap-[0.35vw] px-[0.75vw] py-[0.35vw] rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[0.75vw] font-semibold shadow-sm transition-colors"
          >
            <Clock className="w-[0.9vw] h-[0.9vw]" />
            <span>Pending Permission ({totalCount})</span>
          </button>

      {open && isSummaryViewer && (
        <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-200 p-3 z-[999] space-y-2">
          <div className="flex items-center justify-between border-b border-gray-100 pb-1.5">
            <span className="text-xs font-semibold text-gray-900">
              Pending Permissions by Employee
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-1.5">
            {summaryRows.map((row) => (
              <div
                key={row.employee_id}
                className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs"
              >
                <span className="font-medium text-gray-900 truncate pr-2">
                  {row.employee_name || row.employee_id}
                </span>
                <span className="shrink-0 inline-flex items-center justify-center min-w-[1.5rem] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold text-[11px]">
                  {row.pending_count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {open && !isSummaryViewer && (
        <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-200 p-3 z-[999] space-y-2">
          <div className="flex items-center justify-between border-b border-gray-100 pb-1.5">
            <span className="text-xs font-semibold text-gray-900">
              Late Arrivals Missing Permission
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-1.5">
            {pendingDates.map((item) => (
              <div
                key={item.login_date}
                className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-gray-900">
                    {formatDDMMYYYY(item.login_date)}
                  </div>
                  <div className="text-gray-600">
                    In: {formatAMPM(item.morning_in)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    const toTime = String(item.morning_in || "").slice(0, 5);
                    navigate(
                      `/employeeRequest?tab=permission&date=${encodeURIComponent(
                        item.login_date,
                      )}&from=09:30&to=${encodeURIComponent(toTime)}`,
                    );
                  }}
                  className="cursor-pointer px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[11px] font-medium"
                >
                  Submit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
};

export default PendingPermissionReminder;

