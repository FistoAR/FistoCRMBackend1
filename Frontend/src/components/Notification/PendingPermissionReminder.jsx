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

          <div
            className={`absolute right-0 mt-[0.5vw] w-[20vw] bg-white rounded-[0.8vw] shadow-2xl border border-gray-200 overflow-hidden z-[999] origin-top-right transition-all duration-200 ease-out ${
              approvalOpen
                ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
                : "opacity-0 scale-95 -translate-y-[0.35vw] pointer-events-none"
            }`}
          >
              <div className="flex items-center justify-between px-[0.8vw] py-[0.6vw] bg-blue-50/70 border-b border-blue-100">
                <div className="flex items-center gap-[0.55vw]">
                  <div className="w-[1.9vw] h-[1.9vw] rounded-[0.5vw] bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-[1vw] h-[1vw]" />
                  </div>
                  <div>
                    <h3 className="text-[0.78vw] font-semibold text-gray-900 leading-tight">
                      Pending Approvals
                    </h3>
                    <p className="text-[0.64vw] text-gray-600 mt-[0.1vw]">
                      {approvalRows.length} {approvalRows.length === 1 ? "employee" : "employees"} · {approvalTotalCount} total
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setApprovalOpen(false)}
                  aria-label="Close"
                  className="p-[0.28vw] rounded-[0.38vw] text-gray-500 hover:text-gray-900 hover:bg-blue-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-[0.9vw] h-[0.9vw]" />
                </button>
              </div>
              <div className="max-h-[17vw] overflow-y-auto divide-y divide-gray-100">
                {approvalRows.map((row) => {
                  const displayName = row.employee_name || row.employee_id;
                  return (
                    <div
                      key={row.employee_id}
                      className="flex items-center justify-between gap-[0.55vw] px-[0.8vw] py-[0.55vw] hover:bg-blue-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-[0.55vw] min-w-0">
                        <div className="w-[1.9vw] h-[1.9vw] rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[0.64vw] font-bold shrink-0">
                          {getInitials(displayName)}
                        </div>
                        <span className="text-[0.75vw] font-medium text-gray-900 truncate">
                          {displayName}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center justify-center min-w-[1.5vw] h-[1.35vw] px-[0.42vw] rounded-full bg-blue-100 text-blue-800 font-bold text-[0.64vw]">
                        {row.pending_count}
                      </span>
                    </div>
                  );
                })}
              </div>
          </div>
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

          <div
            className={`absolute right-0 mt-[0.5vw] w-[20vw] bg-white rounded-[0.8vw] shadow-2xl border border-gray-200 overflow-hidden z-[999] origin-top-right transition-all duration-200 ease-out ${
              teamOpen
                ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
                : "opacity-0 scale-95 -translate-y-[0.35vw] pointer-events-none"
            }`}
          >
              <div className="flex items-center justify-between px-[0.8vw] py-[0.6vw] bg-blue-50/70 border-b border-blue-100">
                <div className="flex items-center gap-[0.55vw]">
                  <div className="w-[1.9vw] h-[1.9vw] rounded-[0.5vw] bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <Users className="w-[1vw] h-[1vw]" />
                  </div>
                  <div>
                    <h3 className="text-[0.78vw] font-semibold text-gray-900 leading-tight">
                      Team Pending Permissions
                    </h3>
                    <p className="text-[0.64vw] text-gray-600 mt-[0.1vw]">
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
                  className="p-[0.28vw] rounded-[0.38vw] text-gray-500 hover:text-gray-900 hover:bg-blue-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-[0.9vw] h-[0.9vw]" />
                </button>
              </div>
              <div className="max-h-[17vw] overflow-y-auto divide-y divide-gray-100">
                {teamPendingRows.map((row) => {
                  const displayName = row.employee_name || row.employee_id;
                  return (
                    <div
                      key={row.employee_id}
                      className="flex items-center justify-between gap-[0.55vw] px-[0.8vw] py-[0.55vw] hover:bg-blue-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-[0.55vw] min-w-0">
                        <div className="w-[1.9vw] h-[1.9vw] rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[0.64vw] font-bold shrink-0">
                          {getInitials(displayName)}
                        </div>
                        <span className="text-[0.75vw] font-medium text-gray-900 truncate">
                          {displayName}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center justify-center min-w-[1.5vw] h-[1.35vw] px-[0.42vw] rounded-full bg-blue-100 text-blue-800 font-bold text-[0.64vw]">
                        {row.pending_count}
                      </span>
                    </div>
                  );
                })}
              </div>
          </div>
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

          {isSummaryViewer && (
            <div
              className={`absolute right-0 mt-[0.5vw] w-[20vw] bg-white rounded-[0.8vw] shadow-2xl border border-gray-200 overflow-hidden z-[999] origin-top-right transition-all duration-200 ease-out ${
                open
                  ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
                  : "opacity-0 scale-95 -translate-y-[0.35vw] pointer-events-none"
              }`}
            >
              <div className="flex items-center justify-between px-[0.8vw] py-[0.6vw] bg-amber-50/70 border-b border-amber-100">
                <div className="flex items-center gap-[0.55vw]">
                  <div className="w-[1.9vw] h-[1.9vw] rounded-[0.5vw] bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Users className="w-[1vw] h-[1vw]" />
                  </div>
                  <div>
                    <h3 className="text-[0.78vw] font-semibold text-gray-900 leading-tight">
                      Pending Permissions
                    </h3>
                    <p className="text-[0.64vw] text-gray-600 mt-[0.1vw]">
                      {summaryRows.length} {summaryRows.length === 1 ? "employee" : "employees"} · {totalCount} pending
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="p-[0.28vw] rounded-[0.38vw] text-gray-500 hover:text-gray-900 hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-[0.9vw] h-[0.9vw]" />
                </button>
              </div>
              <div className="max-h-[17vw] overflow-y-auto divide-y divide-gray-100">
                {summaryRows.map((row) => {
                  const displayName = row.employee_name || row.employee_id;
                  return (
                    <div
                      key={row.employee_id}
                      className="flex items-center justify-between gap-[0.55vw] px-[0.8vw] py-[0.55vw] hover:bg-amber-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-[0.55vw] min-w-0">
                        <div className="w-[1.9vw] h-[1.9vw] rounded-full bg-amber-100 text-amber-800 flex items-center justify-center text-[0.64vw] font-bold shrink-0">
                          {getInitials(displayName)}
                        </div>
                        <span className="text-[0.75vw] font-medium text-gray-900 truncate">
                          {displayName}
                        </span>
                      </div>
                      <span className="shrink-0 inline-flex items-center justify-center min-w-[1.5vw] h-[1.35vw] px-[0.42vw] rounded-full bg-amber-100 text-amber-900 font-bold text-[0.64vw]">
                        {row.pending_count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!isSummaryViewer && (
            <div
              className={`absolute right-0 mt-[0.5vw] w-[20vw] bg-white rounded-[0.8vw] shadow-2xl border border-gray-200 overflow-hidden z-[999] origin-top-right transition-all duration-200 ease-out ${
                open
                  ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
                  : "opacity-0 scale-95 -translate-y-[0.35vw] pointer-events-none"
              }`}
            >
              <div className="flex items-center justify-between px-[0.8vw] py-[0.6vw] bg-amber-50/70 border-b border-amber-100">
                <div className="flex items-center gap-[0.55vw]">
                  <div className="w-[1.9vw] h-[1.9vw] rounded-[0.5vw] bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Clock className="w-[1vw] h-[1vw]" />
                  </div>
                  <div>
                    <h3 className="text-[0.78vw] font-semibold text-gray-900 leading-tight">
                      Late Arrivals
                    </h3>
                    <p className="text-[0.64vw] text-gray-600 mt-[0.1vw]">
                      {totalCount} {totalCount === 1 ? "date needs" : "dates need"} permission
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="p-[0.28vw] rounded-[0.38vw] text-gray-500 hover:text-gray-900 hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <X className="w-[0.9vw] h-[0.9vw]" />
                </button>
              </div>
              <div className="max-h-[17vw] overflow-y-auto divide-y divide-gray-100">
                {pendingDates.map((item) => (
                  <div
                    key={item.login_date}
                    className="flex items-center justify-between gap-[0.55vw] px-[0.8vw] py-[0.55vw] hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-[0.55vw] min-w-0">
                      <div className="w-[2vw] h-[2vw] rounded-[0.5vw] bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Calendar className="w-[1vw] h-[1vw]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[0.75vw] font-semibold text-gray-900 leading-tight">
                          {formatDDMMYYYY(item.login_date)}
                        </div>
                        <div className="flex items-center gap-[0.28vw] text-[0.64vw] text-gray-600 mt-[0.15vw]">
                          <Clock className="w-[0.72vw] h-[0.72vw] text-amber-600 shrink-0" />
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
                      className="shrink-0 inline-flex items-center gap-[0.28vw] cursor-pointer px-[0.7vw] py-[0.35vw] bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-[0.42vw] text-[0.64vw] font-semibold shadow-sm transition-all"
                    >
                      <span>Submit</span>
                      <ArrowRight className="w-[0.72vw] h-[0.72vw]" />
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

