import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, X, Calendar, ArrowRight, Users, CheckCircle2 } from "lucide-react";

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

const getInitials = (name) => {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const PendingPermissionReminder = () => {
  const navigate = useNavigate();
  const containerRef = useRef(null);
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
  const isTeamHead =
    !isSummaryViewer &&
    Boolean(
      userObj?.teamHead === true ||
        userObj?.teamHead === 1 ||
        userObj?.team_head === true ||
        userObj?.team_head === 1,
    );

  const [pendingDates, setPendingDates] = useState([]);
  const [summaryRows, setSummaryRows] = useState([]);
  const [approvalRows, setApprovalRows] = useState([]);
  const [teamPendingRows, setTeamPendingRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);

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
      } else if (isTeamHead) {
        Promise.all([
          fetch(`${API_BASE}/team-mapping/${encodeURIComponent(employeeId)}`).then((r) => r.json()),
          fetch(`${API_BASE}/attendance/pending-permissions-summary`).then((r) => r.json()),
        ])
          .then(([mapJson, sumJson]) => {
            if (cancelled) return;
            const mappedIds = new Set(
              Array.isArray(mapJson?.data) ? mapJson.data : [],
            );
            const allRows = Array.isArray(sumJson?.data) ? sumJson.data : [];
            setTeamPendingRows(
              allRows.filter(
                (row) =>
                  row.employee_id !== employeeId && mappedIds.has(row.employee_id),
              ),
            );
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
  }, [employeeId, isSummaryViewer, isTeamHead]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setApprovalOpen(false);
        setTeamOpen(false);
      }
    };
    if (open || approvalOpen || teamOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, approvalOpen, teamOpen]);

  const totalCount = isSummaryViewer
    ? summaryRows.reduce((sum, row) => sum + Number(row.pending_count || 0), 0)
    : pendingDates.length;

  const approvalTotalCount = isSummaryViewer
    ? approvalRows.reduce((sum, row) => sum + Number(row.pending_count || 0), 0)
    : 0;

  const teamPendingTotalCount = isTeamHead
    ? teamPendingRows.reduce((sum, row) => sum + Number(row.pending_count || 0), 0)
    : 0;

  if (
    !employeeId ||
    (totalCount === 0 && approvalTotalCount === 0 && teamPendingTotalCount === 0)
  ) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="fixed top-[0.85vw] right-[14vw] z-40 flex items-center gap-[0.5vw]"
    >
      {isSummaryViewer && approvalTotalCount > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setApprovalOpen((p) => !p);
              setOpen(false);
            }}
            title="Pending Permission Approvals"
            className="cursor-pointer focus:outline-none flex items-center gap-[0.35vw] px-[0.8vw] py-[0.35vw] rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[0.75vw] font-semibold shadow-sm transition-all"
          >
            <CheckCircle2 className="w-[0.9vw] h-[0.9vw] text-blue-600" />
            <span>Pending Approval ({approvalTotalCount})</span>
          </button>

          {approvalOpen && (
            <div className="absolute right-0 mt-2.5 w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-[999]">
              <div className="flex items-center justify-between px-4 py-3.5 bg-blue-50/70 border-b border-blue-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 leading-tight">
                      Pending Approvals
                    </h3>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {approvalRows.length} {approvalRows.length === 1 ? "employee" : "employees"} · {approvalTotalCount} total
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApprovalOpen(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-blue-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {approvalRows.map((row) => {
                  const displayName = row.employee_name || row.employee_id;
                  return (
                    <div
                      key={row.employee_id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-blue-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(displayName)}
                        </div>
                        <span className="text-sm font-medium text-gray-900 truncate">
                          {displayName}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center justify-center min-w-[2rem] h-7 px-2.5 rounded-full bg-blue-100 text-blue-800 font-bold text-xs">
                        {row.pending_count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {isTeamHead && teamPendingTotalCount > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setTeamOpen((p) => !p);
              setOpen(false);
              setApprovalOpen(false);
            }}
            title="Team Pending Permissions"
            className="cursor-pointer focus:outline-none flex items-center gap-[0.35vw] px-[0.8vw] py-[0.35vw] rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[0.75vw] font-semibold shadow-sm transition-all"
          >
            <Users className="w-[0.9vw] h-[0.9vw] text-blue-600" />
            <span>Team Pending ({teamPendingTotalCount})</span>
          </button>

          {teamOpen && (
            <div className="absolute right-0 mt-2.5 w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-[999]">
              <div className="flex items-center justify-between px-4 py-3.5 bg-blue-50/70 border-b border-blue-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 leading-tight">
                      Team Pending Permissions
                    </h3>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {teamPendingRows.length}{" "}
                      {teamPendingRows.length === 1 ? "member" : "members"} ·{" "}
                      {teamPendingTotalCount} pending
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTeamOpen(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-blue-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {teamPendingRows.map((row) => {
                  const displayName = row.employee_name || row.employee_id;
                  return (
                    <div
                      key={row.employee_id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-blue-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(displayName)}
                        </div>
                        <span className="text-sm font-medium text-gray-900 truncate">
                          {displayName}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center justify-center min-w-[2rem] h-7 px-2.5 rounded-full bg-blue-100 text-blue-800 font-bold text-xs">
                        {row.pending_count}
                      </span>
                    </div>
                  );
                })}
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
            className="cursor-pointer focus:outline-none flex items-center gap-[0.35vw] px-[0.8vw] py-[0.35vw] rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300/80 text-amber-900 text-[0.75vw] font-semibold shadow-sm transition-all"
          >
            <Clock className="w-[0.9vw] h-[0.9vw] text-amber-600" />
            <span>Pending Permission ({totalCount})</span>
          </button>

          {open && isSummaryViewer && (
            <div className="absolute right-0 mt-2.5 w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-[999]">
              <div className="flex items-center justify-between px-4 py-3.5 bg-amber-50/70 border-b border-amber-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 leading-tight">
                      Pending Permissions
                    </h3>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {summaryRows.length} {summaryRows.length === 1 ? "employee" : "employees"} · {totalCount} pending
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {summaryRows.map((row) => {
                  const displayName = row.employee_name || row.employee_id;
                  return (
                    <div
                      key={row.employee_id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-amber-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold shrink-0">
                          {getInitials(displayName)}
                        </div>
                        <span className="text-sm font-medium text-gray-900 truncate">
                          {displayName}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center justify-center min-w-[2rem] h-7 px-2.5 rounded-full bg-amber-100 text-amber-900 font-bold text-xs">
                        {row.pending_count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {open && !isSummaryViewer && (
            <div className="absolute right-0 mt-2.5 w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-[999]">
              <div className="flex items-center justify-between px-4 py-3.5 bg-amber-50/70 border-b border-amber-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 leading-tight">
                      Late Arrivals
                    </h3>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {totalCount} {totalCount === 1 ? "date needs" : "dates need"} permission
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {pendingDates.map((item) => (
                  <div
                    key={item.login_date}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-gray-900 leading-tight">
                          {formatDDMMYYYY(item.login_date)}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-600 mt-1">
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Check-in: <span className="font-medium text-gray-800">{formatAMPM(item.morning_in)}</span></span>
                        </div>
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
                      className="shrink-0 inline-flex items-center gap-1.5 cursor-pointer px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
                    >
                      <span>Submit</span>
                      <ArrowRight className="w-3.5 h-3.5" />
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

