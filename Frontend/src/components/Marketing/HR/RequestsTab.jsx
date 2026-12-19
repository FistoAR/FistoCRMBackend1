import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Trash2,
  Edit,
  Clock,
  Copy,
} from "lucide-react";
import searchIcon from "../../../assets/Marketing/search.webp";
import { renderEmployeeCell, formatDate } from "./utils.jsx";
import ExportHRRequestsPDF from "./ExportHRRequestsPDF";
import { FileDown, Search, X, User } from "lucide-react";

import { useNotification } from "../../NotificationContext";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const TooltipCell = ({ text }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const [copied, setCopied] = useState(false);
  const [coords, setCoords] = useState({ x: 0, y: 0 });

  const handleMouseEnter = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setCoords({
      x: rect.left + rect.width / 2,
      y: rect.top - 6,
    });
    setShowTooltip(true);
  };

  const handleCopy = (e) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!text)
    return (
      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-400 border border-gray-300 text-center">
        -
      </td>
    );

  return (
    <td
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => {
        setShowTooltip(false);
        setCopied(false);
      }}
      className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 max-w-[12vw] truncate relative cursor-pointer"
    >
      {text}
      {showTooltip && (
        <div
          className="fixed z-[9999] bg-[#333333] text-white text-[12px] leading-relaxed px-3 py-2 rounded-md shadow-2xl max-w-[260px] font-normal whitespace-normal break-words pointer-events-auto transform -translate-x-1/2 -translate-y-full flex items-start justify-between gap-2.5"
          style={{ top: `${coords.y}px`, left: `${coords.x}px` }}
        >
          <span>{text}</span>
          <button
            onClick={handleCopy}
            className="shrink-0 p-1 hover:bg-white/20 rounded transition text-[11px] text-gray-300 hover:text-white flex items-center gap-1 cursor-pointer mt-0.5"
            title="Copy to clipboard"
          >
            {copied ? (
              <span className="text-emerald-400 font-semibold text-[10px]">
                Copied!
              </span>
            ) : (
              <Copy size={12} />
            )}
          </button>
          <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 border-4 border-transparent border-t-[#333333]" />
        </div>
      )}
    </td>
  );
};

const RequestsTab = ({
  leaveRequests,
  permissionRequests,
  employees: allEmployees,
  loading: parentLoading,
  fetchAllData,
  showToast: parentShowToast,
}) => {
  const { notify } = useNotification();
  const showToast = (type, message) => {
    if (typeof parentShowToast === "function") {
      parentShowToast(type, message);
    } else {
      notify({ title: type, message });
    }
  };
  const { data: internalLeaveRequests = [], isLoading: leaveLoading, refetch: refetchLeaves } = useQuery({
    queryKey: ["leaveRequests"],
    queryFn: async () => {
      const response = await fetch(`${API_BASE_URL}/hr/leave-requests`);
      const data = await response.json();
      return data.requests || data.data || [];
    },
    enabled: !leaveRequests,
  });

  const { data: internalPermissionRequests = [], isLoading: permLoading, refetch: refetchPerms } = useQuery({
    queryKey: ["permissionRequests"],
    queryFn: async () => {
      const response = await fetch(`${API_BASE_URL}/hr/permission-requests`);
      const data = await response.json();
      return data.requests || data.data || [];
    },
    enabled: !permissionRequests,
  });

  const { data: internalEmployees = [], isLoading: empLoading, refetch: refetchEmps } = useQuery({
    queryKey: ["hrEmployees"],
    queryFn: async () => {
      const response = await fetch(`${API_BASE_URL}/hr/employees`);
      const data = await response.json();
      return data.employees || data.data || (Array.isArray(data) ? data : []);
    },
    enabled: !(allEmployees && allEmployees.length > 0),
  });

  const internalLoading = leaveLoading || permLoading || empLoading;

  const activeLeaveRequests = leaveRequests ?? internalLeaveRequests;
  const activePermissionRequests =
    permissionRequests ?? internalPermissionRequests;
  const activeEmployees =
    allEmployees && allEmployees.length > 0 ? allEmployees : internalEmployees;
  const loading = parentLoading ?? internalLoading;

  // Get current user designation
  const getCurrentUserDesignation = () => {
    const userData = JSON.parse(sessionStorage.getItem("user") || "{}");
    return userData.designation || "";
  };

  const getCurrentUserName = () => {
    const userData = JSON.parse(sessionStorage.getItem("user") || "{}");
    return userData.employeeName || userData.userName || "";
  };

  const handleRefresh = () => {
    if (typeof fetchAllData === "function") fetchAllData();
    refetchLeaves();
    refetchPerms();
    refetchEmps();
  };

  const [searchParams] = useSearchParams();
  const [requestSubTab, setRequestSubTab] = useState(() => {
    const tabParam = (searchParams.get("tab") || "").toLowerCase();
    return tabParam === "permission" ? "Permission Request" : "Leave Request";
  });
  const [searchTerm, setSearchTerm] = useState(
    () => searchParams.get("search") || ""
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const lastCheckedIndexRef = useRef(null);
  const [bulkConfirmModal, setBulkConfirmModal] = useState({
    isOpen: false,
    action: null,
  });

  useEffect(() => {
    const tabParam = (searchParams.get("tab") || "").toLowerCase();
    const searchParam = searchParams.get("search");
    if (tabParam === "permission") {
      setRequestSubTab("Permission Request");
      setCurrentPage(1);
    } else if (tabParam === "leave") {
      setRequestSubTab("Leave Request");
      setCurrentPage(1);
    }
    if (searchParam !== null) {
      setSearchTerm(searchParam);
      setCurrentPage(1);
    }
  }, [searchParams]);
  const [deleting, setDeleting] = useState(false);
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    requestId: null,
    type: null,
  });

  // Filter States
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("all");
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const currentUserDesignation = getCurrentUserDesignation().toLowerCase();
  const isAdmin = currentUserDesignation.includes("admin");
  const isManagement =
    isAdmin ||
    currentUserDesignation.includes("sbu") ||
    currentUserDesignation.includes("project head") ||
    currentUserDesignation.includes("marketing") ||
    currentUserDesignation.includes("hr");

  // Update Modal State
  const [updateModal, setUpdateModal] = useState({
    isOpen: false,
    request: null,
    selectedAction: null,
    remark: "",
    submitting: false,
  });

  const RECORDS_PER_PAGE = 10;

  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds(new Set());
    lastCheckedIndexRef.current = null;
  }, [searchTerm, requestSubTab, startDate, endDate, selectedEmployee]);

  const toggleSelectRow = (id, index, shiftKey = false) => {
    const lastIndex = lastCheckedIndexRef.current;
    lastCheckedIndexRef.current = index;

    setSelectedIds((prev) => {
      const next = new Set(prev);
      const shouldCheck = !prev.has(id);

      if (shiftKey && lastIndex !== null) {
        const start = Math.min(lastIndex, index);
        const end = Math.max(lastIndex, index);
        for (let i = start; i <= end; i++) {
          const row = paginatedRequests[i];
          if (row) {
            if (shouldCheck) next.add(row.id);
            else next.delete(row.id);
          }
        }
      } else {
        if (shouldCheck) next.add(id);
        else next.delete(id);
      }

      return next;
    });
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.size === 0 || bulkProcessing) return;
    setBulkProcessing(true);
    try {
      const userDataString = sessionStorage.getItem("user");
      let approvedBy = null;
      if (userDataString) {
        const userData = JSON.parse(userDataString);
        approvedBy = userData.employeeName || userData.userName || null;
      }

      const type = requestSubTab === "Leave Request" ? "leave" : "permission";
      const ids = Array.from(selectedIds);
      const results = await Promise.allSettled(
        ids.map((id) => {
          const endpoint =
            type === "leave"
              ? `${API_BASE_URL}/hr/leave-requests/${id}/${action}`
              : `${API_BASE_URL}/hr/permission-requests/${id}/${action}`;
          return fetch(endpoint, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ approvedBy }),
          });
        })
      );

      const failed = results.filter(
        (r) => r.status === "rejected" || !r.value?.ok
      ).length;
      const succeeded = ids.length - failed;

      if (failed === 0) {
        showToast(
          "Success",
          `${succeeded} request${succeeded === 1 ? "" : "s"} ${
            action === "approve" ? "approved" : "rejected"
          } successfully`
        );
      } else {
        showToast(
          "Warning",
          `${succeeded} updated, ${failed} failed`
        );
      }
      setSelectedIds(new Set());
      handleRefresh();
    } catch (error) {
      console.error("Bulk action error:", error);
      showToast("Error", "Network error");
    } finally {
      setBulkProcessing(false);
    }
  };

  const requestBulkAction = (action) => {
    if (selectedIds.size === 0 || bulkProcessing) return;
    if (selectedIds.size > 1) {
      setBulkConfirmModal({ isOpen: true, action });
      return;
    }
    if (action === "delete") {
      setBulkConfirmModal({ isOpen: true, action: "delete" });
      return;
    }
    handleBulkAction(action);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || bulkProcessing) return;
    setBulkProcessing(true);
    try {
      const type = requestSubTab === "Leave Request" ? "leave" : "permission";
      const ids = Array.from(selectedIds);
      const results = await Promise.allSettled(
        ids.map((id) => {
          const endpoint =
            type === "leave"
              ? `${API_BASE_URL}/hr/leave-requests/${id}`
              : `${API_BASE_URL}/hr/permission-requests/${id}`;
          return fetch(endpoint, { method: "DELETE" });
        })
      );

      const failed = results.filter(
        (r) => r.status === "rejected" || !r.value?.ok
      ).length;
      const succeeded = ids.length - failed;

      if (failed === 0) {
        showToast(
          "Success",
          `${succeeded} request${succeeded === 1 ? "" : "s"} deleted successfully`
        );
      } else {
        showToast("Warning", `${succeeded} deleted, ${failed} failed`);
      }
      setSelectedIds(new Set());
      handleRefresh();
    } catch (error) {
      console.error("Bulk delete error:", error);
      showToast("Error", "Network error");
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleAction = async (requestId, action, type) => {
    try {
      const userDataString = sessionStorage.getItem("user");
      let approvedBy = null;

      if (userDataString) {
        const userData = JSON.parse(userDataString);
        approvedBy = userData.employeeName || userData.userName || null;
      }

      const endpoint =
        type === "leave"
          ? `${API_BASE_URL}/hr/leave-requests/${requestId}/${action}`
          : `${API_BASE_URL}/hr/permission-requests/${requestId}/${action}`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedBy }),
      });

      showToast("Success", "Request updated successfully");
      handleRefresh();
    } catch (error) {
      console.error("Action error:", error);
      showToast("Error", "Network error");
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleString("en-IN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  };

  const getDurationDisplay = (numberOfDays, durationType) => {
    if (parseFloat(numberOfDays) === 0.5) {
      if (durationType === "morning") {
        return "Morning Half Day";
      } else if (durationType === "afternoon") {
        return "Afternoon Half Day";
      }
      return "0.5 day";
    }

    const days = parseFloat(numberOfDays);
    return days === 1 ? "1 day" : `${days} days`;
  };

  const openDeleteModal = (requestId, type) => {
    setDeleteModal({
      isOpen: true,
      requestId,
      type,
    });
  };

  const closeDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      requestId: null,
      type: null,
    });
    setDeleting(false);
  };

  const handleDeleteConfirm = async () => {
    if (deleting || !deleteModal.requestId) return;

    setDeleting(true);
    try {
      const endpoint =
        deleteModal.type === "leave"
          ? `${API_BASE_URL}/hr/leave-requests/${deleteModal.requestId}`
          : `${API_BASE_URL}/hr/permission-requests/${deleteModal.requestId}`;

      const response = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showToast("Error", data.error || "Failed to delete request");
        return;
      }

      showToast("Success", "Request deleted successfully");
      handleRefresh();
      closeDeleteModal();
    } catch (error) {
      console.error("Delete error:", error);
      showToast("Error", "Network error while deleting");
    } finally {
      setDeleting(false);
    }
  };

  // Open Update Modal
  const openUpdateModal = (request) => {
    setUpdateModal({
      isOpen: true,
      request: request,
      selectedAction: null,
      remark: "",
      submitting: false,
    });
  };

  // Close Update Modal
  const closeUpdateModal = () => {
    setUpdateModal({
      isOpen: false,
      request: null,
      selectedAction: null,
      remark: "",
      submitting: false,
    });
  };

  // Handle Update Submit
  const handleUpdateSubmit = async () => {
    if (!updateModal.selectedAction) {
      showToast("Error", "Please select an action");
      return;
    }

    const designation = getCurrentUserDesignation();
    const userName = getCurrentUserName();

    // Validation: Project Head can only update from Hold to Approve/Reject
    if (designation === "Project Head") {
      const teamHeadStatus = updateModal.request.team_head_status;
      if (teamHeadStatus && teamHeadStatus !== "hold") {
        showToast(
          "Error",
          "You can only update requests that are in 'Hold' status",
        );
        return;
      }
    }

    setUpdateModal((prev) => ({ ...prev, submitting: true }));

    try {
      const endpoint = `${API_BASE_URL}/hr/leave-requests/${updateModal.request.id}/update-approval`;

      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: updateModal.selectedAction,
          remark: updateModal.remark.trim(),
          updated_by: userName,
          designation: designation,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        showToast("Error", data.error || "Failed to update request");
        return;
      }

      showToast("Success", "Request updated successfully");
      handleRefresh();
      closeUpdateModal();
    } catch (error) {
      console.error("Update error:", error);
      showToast("Error", "Network error while updating");
    } finally {
      setUpdateModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  // Check if user can update
  const canUpdate = (request) => {
    const designation = getCurrentUserDesignation();

    if (designation === "Project Head") {
      return !request.team_head_status || request.team_head_status === "hold";
    } else if (isAdmin) {
      return true;
    }

    return false;
  };

  // Get Final Status
  const getFinalStatus = (request) => {
    const { team_head_status, management_status } = request;
    const emp = (activeEmployees || []).find(
      (e) =>
        (e.employee_id || e.employeeId || e.userName) === request.employee_id,
    );
    const empDesignation = (emp?.designation || "").toLowerCase();
    const isEmpPHorSBU =
      empDesignation.includes("project head") || empDesignation.includes("sbu");

    if (isEmpPHorSBU) {
      if (management_status) {
        return {
          status: management_status,
          label:
            management_status === "approved"
              ? "Approved"
              : management_status === "rejected"
                ? "Rejected"
                : "On Hold",
          color:
            management_status === "approved"
              ? "bg-green-100 text-green-800"
              : management_status === "rejected"
                ? "bg-red-100 text-red-800"
                : "bg-yellow-100 text-yellow-800",
        };
      }
      return {
        status: "pending",
        label: "Pending",
        color: "bg-gray-100 text-gray-800",
      };
    }

    if (management_status) {
      return {
        status: management_status,
        label:
          management_status === "approved"
            ? "Approved"
            : management_status === "rejected"
              ? "Rejected"
              : "On Hold",
        color:
          management_status === "approved"
            ? "bg-green-100 text-green-800"
            : management_status === "rejected"
              ? "bg-red-100 text-red-800"
              : "bg-yellow-100 text-yellow-800",
      };
    }

    if (team_head_status) {
      return {
        status: "pending_management",
        label: "Management Pending",
        color: "bg-blue-100 text-blue-800",
      };
    }

    return {
      status: "pending_team_head",
      label: "Project Head Pending",
      color: "bg-gray-100 text-gray-800",
    };
  };

  const getFilteredRequests = () => {
    let baseData =
      (requestSubTab === "Leave Request"
        ? activeLeaveRequests
        : activePermissionRequests) || [];

    return baseData.filter((req) => {
      if (!req) return false;
      // Role-based visibility: PH/SBU requests are only visible to Admins
      const emp = activeEmployees.find(
        (e) =>
          (e.employee_id || e.employeeId || e.userName) === req.employee_id,
      );
      const empDesignation = (emp?.designation || "").toLowerCase();
      const isPHorSBU =
        empDesignation.includes("project head") ||
        empDesignation.includes("sbu");

      if (isPHorSBU && !isManagement) {
        return false;
      }

      // 1. Keyword Search (Name, ID, Reason, Type)
      const keyword = searchTerm.toLowerCase();
      const matchesSearch =
        req.employee_name?.toLowerCase().includes(keyword) ||
        req.employee_id?.toLowerCase().includes(keyword) ||
        req.leave_type?.toLowerCase().includes(keyword) ||
        req.reason?.toLowerCase().includes(keyword);

      // 2. Employee Filter
      const matchesEmployee =
        selectedEmployee === "all" || req.employee_id === selectedEmployee;

      // 3. Date Filter
      const targetDate =
        requestSubTab === "Leave Request" ? req.from_date : req.permission_date;
      let requestDate;

      if (
        typeof targetDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
      ) {
        const [year, month, day] = targetDate.split("-").map(Number);
        requestDate = new Date(year, month - 1, day);
      } else {
        requestDate = new Date(targetDate);
      }

      requestDate.setHours(0, 0, 0, 0);

      const parseLocalDate = (val) => {
        if (!val) return null;
        if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val)) {
          const [y, m, d] = val.slice(0, 10).split("-").map(Number);
          return new Date(y, m - 1, d);
        }
        const d = new Date(val);
        d.setHours(0, 0, 0, 0);
        return d;
      };

      const startDt = parseLocalDate(startDate);
      const endDt = parseLocalDate(endDate);
      const matchesStartDate = !startDt || requestDate >= startDt;
      const matchesEndDate = !endDt || requestDate <= endDt;

      return (
        matchesSearch && matchesEmployee && matchesStartDate && matchesEndDate
      );
    });
  };

  const handleExportPDF = () => {
    try {
      const dataToExport = getFilteredRequests();
      if (dataToExport.length === 0) {
        showToast("Error", "No data to export");
        return;
      }

      showToast("Info", "Generating PDF...");
      const pdfExporter = new ExportHRRequestsPDF();
      pdfExporter.export(
        dataToExport,
        requestSubTab,
        startDate,
        endDate,
        selectedEmployee !== "all" ? dataToExport[0]?.employee_name : "All",
        activeEmployees,
      );
      showToast("Success", "PDF exported successfully");
    } catch (error) {
      console.error("Export error:", error);
      showToast("Error", "Failed to export PDF");
    }
  };

  // Use ONLY passed active employees as requested
  const employees = (activeEmployees || [])
    .filter((emp) => {
      if (isManagement) return true;
      const des = (emp.designation || "").toLowerCase();
      return !des.includes("project head") && !des.includes("sbu");
    })
    .map((emp) => ({
      id: emp.employee_id || emp.employeeId,
      name: emp.employee_name || emp.employeeName,
    }))
    .filter((emp) => emp.id)
    .sort((a, b) => a.name.localeCompare(b.name));

  const [sortBy, setSortBy] = useState("submitted_desc");
  const [empStatusFilter, setEmpStatusFilter] = useState("all"); // "all" | "active" | "inactive"
  const [showFilterPopover, setShowFilterPopover] = useState(false);

  const activeEmpIdSet = new Set(
    (activeEmployees || []).map((e) => String(e.employee_id || e.employeeId || "")),
  );

  const filteredRequests = [...getFilteredRequests()]
    .filter((r) => {
      if (empStatusFilter === "all") return true;
      const eid = String(r.employee_id || r.employeeId || "");
      const isActive = activeEmpIdSet.has(eid);
      return empStatusFilter === "active" ? isActive : !isActive;
    })
    .sort((a, b) => {
    const getSubmitted = (r) =>
      new Date(r.created_at || r.createdAt || r.submitted_on || 0).getTime();
    const getFrom = (r) =>
      new Date(r.from_date || r.fromDate || r.permission_date || 0).getTime();
    const getName = (r) =>
      String(r.employee_name || r.employeeName || "").trim().toLowerCase();

    if (sortBy === "submitted_asc") return getSubmitted(a) - getSubmitted(b);
    if (sortBy === "from_desc") return getFrom(b) - getFrom(a);
    if (sortBy === "from_asc") return getFrom(a) - getFrom(b);
    if (sortBy === "employee_asc") return getName(a).localeCompare(getName(b));
    return getSubmitted(b) - getSubmitted(a); // submitted_desc (default)
  });
  const hasActiveFilters = startDate || endDate || selectedEmployee !== "all";

  // As requested: No pagination if filtered (only keyword search doesn't count as 'applying filters' in typical UX, but user said 'when applying filters don't need pagination')
  const isPaginated = !hasActiveFilters;

  const totalPages = isPaginated
    ? Math.ceil(filteredRequests.length / RECORDS_PER_PAGE) || 1
    : 1;
  const startIndex = isPaginated ? (currentPage - 1) * RECORDS_PER_PAGE : 0;
  const paginatedRequests = isPaginated
    ? filteredRequests.slice(startIndex, startIndex + RECORDS_PER_PAGE)
    : filteredRequests;

  const handlePrevious = () => setCurrentPage((prev) => Math.max(prev - 1, 1));
  const handleNext = () =>
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));

  return (
    <div className="flex flex-col h-full">
      {/* Update Modal */}
      {updateModal.isOpen && updateModal.request && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-[40vw] max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-[1.2vw] rounded-t-xl">
              <h3 className="text-[1.1vw] font-semibold text-gray-800">
                Update Leave Request
              </h3>
            </div>

            <div className="p-[1.5vw] space-y-[1vw]">
              <div className="bg-gray-50 p-[1vw] rounded-lg space-y-[0.5vw]">
                <div className="flex items-center gap-[0.5vw]">
                  <span className="text-[0.85vw] font-semibold text-gray-700">
                    Employee:
                  </span>
                  <span className="text-[0.85vw] text-gray-900">
                    {updateModal.request.employee_name} (
                    {updateModal.request.employee_id})
                  </span>
                </div>
                <div className="flex items-center gap-[0.5vw]">
                  <span className="text-[0.85vw] font-semibold text-gray-700">
                    Leave Type:
                  </span>
                  <span className="text-[0.85vw] text-gray-900">
                    {updateModal.request.leave_type}
                  </span>
                </div>
                <div className="flex items-center gap-[0.5vw]">
                  <span className="text-[0.85vw] font-semibold text-gray-700">
                    Duration:
                  </span>
                  <span className="text-[0.85vw] text-gray-900">
                    {formatDate(updateModal.request.from_date)} to{" "}
                    {formatDate(updateModal.request.to_date)} (
                    {getDurationDisplay(
                      updateModal.request.number_of_days,
                      updateModal.request.duration_type,
                    )}
                    )
                  </span>
                </div>
                <div className="flex flex-col gap-[0.3vw]">
                  <span className="text-[0.85vw] font-semibold text-gray-700">
                    Reason:
                  </span>
                  <span className="text-[0.85vw] text-gray-900">
                    {updateModal.request.reason}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-[0.85vw] font-semibold text-gray-700 mb-[0.5vw] block">
                  Select Action <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-[1vw]">
                  <button
                    onClick={() =>
                      setUpdateModal((prev) => ({
                        ...prev,
                        selectedAction: "approved",
                      }))
                    }
                    className={`flex-1 px-[1vw] py-[0.6vw] rounded-lg font-medium text-[0.85vw] transition-all ${
                      updateModal.selectedAction === "approved"
                        ? "bg-green-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    <CheckCircle className="inline mr-[0.3vw]" size="1vw" />
                    Approve
                  </button>
                  <button
                    onClick={() =>
                      setUpdateModal((prev) => ({
                        ...prev,
                        selectedAction: "rejected",
                      }))
                    }
                    className={`flex-1 px-[1vw] py-[0.6vw] rounded-lg font-medium text-[0.85vw] transition-all ${
                      updateModal.selectedAction === "rejected"
                        ? "bg-red-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    <XCircle className="inline mr-[0.3vw]" size="1vw" />
                    Reject
                  </button>
                  <button
                    onClick={() =>
                      setUpdateModal((prev) => ({
                        ...prev,
                        selectedAction: "hold",
                      }))
                    }
                    className={`flex-1 px-[1vw] py-[0.6vw] rounded-lg font-medium text-[0.85vw] transition-all ${
                      updateModal.selectedAction === "hold"
                        ? "bg-yellow-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    <Clock className="inline mr-[0.3vw]" size="1vw" />
                    Hold
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[0.85vw] font-semibold text-gray-700 mb-[0.5vw] block">
                  Remark
                </label>
                <textarea
                  value={updateModal.remark}
                  onChange={(e) =>
                    setUpdateModal((prev) => ({
                      ...prev,
                      remark: e.target.value,
                    }))
                  }
                  rows="4"
                  placeholder="Enter your remark..."
                  className="w-full px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 resize-none"
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 p-[1.2vw] flex justify-end gap-[0.5vw] rounded-b-xl">
              <button
                onClick={closeUpdateModal}
                disabled={updateModal.submitting}
                className="px-[1.2vw] py-[0.5vw] text-[0.85vw] text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateSubmit}
                disabled={updateModal.submitting}
                className="px-[1.2vw] py-[0.5vw] text-[0.85vw] text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-[0.3vw]"
              >
                {updateModal.submitting ? (
                  <>
                    <div className="animate-spin rounded-full h-[0.8vw] w-[0.8vw] border-b-2 border-white"></div>
                    Submitting...
                  </>
                ) : (
                  "Submit"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-[30vw] p-[1.5vw]">
            <h3 className="text-[1.1vw] font-semibold text-gray-800 mb-[0.5vw]">
              Delete Request
            </h3>
            <p className="text-[0.9vw] text-gray-600 mb-[1vw]">
              Are you sure you want to delete this request? This action cannot
              be undone.
            </p>
            <div className="flex justify-end gap-[0.5vw]">
              <button
                onClick={closeDeleteModal}
                disabled={deleting}
                className="px-[1vw] py-[0.4vw] text-[0.85vw] text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="px-[1vw] py-[0.4vw] text-[0.85vw] text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-[0.3vw]"
              >
                {deleting ? (
                  <>
                    <div className="animate-spin rounded-full h-[0.8vw] w-[0.8vw] border-b-2 border-white"></div>
                    Deleting...
                  </>
                ) : (
                  "Delete Request"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Action Confirmation Modal */}
      {bulkConfirmModal.isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-[1px]">
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md mx-4 p-5 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-semibold text-gray-900">
                {bulkConfirmModal.action === "approve"
                  ? "Approve Selected Requests"
                  : bulkConfirmModal.action === "reject"
                    ? "Reject Selected Requests"
                    : "Delete Selected Requests"}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setBulkConfirmModal({ isOpen: false, action: null })
                }
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-600">
              Are you sure you want to{" "}
              <span className="font-semibold text-gray-900">
                {bulkConfirmModal.action}
              </span>{" "}
              <span className="font-semibold text-gray-900">
                {selectedIds.size}
              </span>{" "}
              selected {requestSubTab === "Leave Request" ? "leave" : "permission"}{" "}
              request{selectedIds.size === 1 ? "" : "s"}?
              {bulkConfirmModal.action === "delete" &&
                " This action cannot be undone."}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={bulkProcessing}
                onClick={() =>
                  setBulkConfirmModal({ isOpen: false, action: null })
                }
                className="cursor-pointer px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkProcessing}
                onClick={() => {
                  const action = bulkConfirmModal.action;
                  setBulkConfirmModal({ isOpen: false, action: null });
                  if (action === "delete") {
                    handleBulkDelete();
                  } else if (action) {
                    handleBulkAction(action);
                  }
                }}
                className={`cursor-pointer disabled:opacity-50 px-4 py-2 rounded-lg text-white text-sm font-medium transition-colors ${
                  bulkConfirmModal.action === "approve"
                    ? "bg-green-600 hover:bg-green-700"
                    : bulkConfirmModal.action === "reject"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-gray-800 hover:bg-gray-900"
                }`}
              >
                {bulkConfirmModal.action === "approve"
                  ? "Confirm Approve"
                  : bulkConfirmModal.action === "reject"
                    ? "Confirm Reject"
                    : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex-shrink-0 overflow-hidden mb-3">
        <div className="flex border-b border-gray-200 overflow-x-auto">
          <button
            onClick={() => {
              setRequestSubTab("Leave Request");
              setSearchTerm("");
            }}
            className={`px-[1.2vw] py-[0.8vw] cursor-pointer font-medium text-[0.85vw] whitespace-nowrap transition-colors ${
              requestSubTab === "Leave Request"
                ? "border-b-2 border-blue-600 text-blue-600 font-semibold"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Leave Requests ({(activeLeaveRequests || []).length})
          </button>
          <button
            onClick={() => {
              setRequestSubTab("Permission Request");
              setSearchTerm("");
            }}
            className={`px-[1.2vw] py-[0.8vw] cursor-pointer font-medium text-[0.85vw] whitespace-nowrap transition-colors ${
              requestSubTab === "Permission Request"
                ? "border-b-2 border-blue-600 text-blue-600 font-semibold"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Permission Requests ({(activePermissionRequests || []).length})
          </button>
        </div>
      </div>

      {/* Main Card: Filters + Table + Pagination */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Filters Bar */}
        <div className="flex items-center justify-between p-[0.8vw] flex-shrink-0 bg-white border-b border-gray-200">
          <div className="flex items-center gap-[1.5vw]">
            <div className="flex items-center gap-[0.5vw]">
              <span className="font-medium text-[0.95vw] text-gray-800">
                {requestSubTab}s
              </span>
              <span className="text-[0.8vw] text-gray-400">
                ({filteredRequests.length} results)
              </span>
            </div>

            <div className="flex items-center gap-[1vw]">
              {/* Employee Filter */}
              <div className="relative group">
                <User
                  size="1vw"
                  className="absolute left-[0.5vw] top-1/2 transform -translate-y-1/2 text-gray-400"
                />
                <select
                  value={selectedEmployee}
                  onChange={(e) => setSelectedEmployee(e.target.value)}
                  className="pl-[1.8vw] pr-[0.8vw] py-[0.25vw] bg-gray-100 border border-gray-200 rounded-lg text-[0.8vw] outline-none focus:border-blue-500 transition-all appearance-none cursor-pointer"
                >
                  <option value="all">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Filters */}
              <div className="flex items-center gap-[0.5vw]">
                <div className="flex items-center gap-[0.3vw] bg-gray-100 px-[0.5vw] py-[0.1vw] rounded-lg border border-gray-200">
                  <span className="text-[0.7vw] text-gray-500">From</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent border-none outline-none text-[0.8vw] p-[0.1vw] cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-[0.3vw] bg-gray-100 px-[0.5vw] py-[0.1vw] rounded-lg border border-gray-200">
                  <span className="text-[0.7vw] text-gray-500">To</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent border-none outline-none text-[0.8vw] p-[0.1vw] cursor-pointer"
                  />
                </div>
                {(startDate || endDate || selectedEmployee !== "all") && (
                  <button
                    onClick={() => {
                      setStartDate("");
                      setEndDate("");
                      setSelectedEmployee("all");
                    }}
                    className="p-[0.3vw] hover:bg-red-50 text-red-500 rounded-full transition-colors cursor-pointer"
                    title="Clear Filters"
                  >
                    <X size="1vw" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-[1vw]">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowFilterPopover((p) => !p)}
                className="flex items-center gap-[0.4vw] px-[0.8vw] py-[0.28vw] rounded-lg text-[0.85vw] font-medium bg-gray-100 hover:bg-gray-200 border border-gray-200 text-gray-700 cursor-pointer whitespace-nowrap"
              >
                <span>Filter</span>
                {(sortBy !== "submitted_desc" || empStatusFilter !== "all") && (
                  <span className="w-2 h-2 rounded-full bg-blue-600" />
                )}
              </button>

              {showFilterPopover && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-gray-200 p-3 z-50 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Sort By
                    </label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-gray-50 border border-gray-300 text-gray-700 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="submitted_desc">Submitted Date (Newest)</option>
                      <option value="submitted_asc">Submitted Date (Oldest)</option>
                      <option value="from_desc">From Date (Newest)</option>
                      <option value="from_asc">From Date (Oldest)</option>
                      <option value="employee_asc">Employee (A–Z)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Employee Status
                    </label>
                    <select
                      value={empStatusFilter}
                      onChange={(e) => setEmpStatusFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-gray-50 border border-gray-300 text-gray-700 outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="all">All Employees</option>
                      <option value="active">Active Employees</option>
                      <option value="inactive">Inactive Employees</option>
                    </select>
                  </div>

                  <div className="flex justify-end pt-1 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setShowFilterPopover(false)}
                      className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <Search
                size="1.1vw"
                className="absolute left-[0.5vw] top-1/2 transform -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Quick search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-[2.1vw] pr-[1vw] py-[0.25vw] rounded-full text-[0.85vw] bg-gray-100 border border-gray-200 focus:ring-1 focus:ring-blue-500 outline-none w-[15vw] transition-all"
              />
            </div>

            <button
              onClick={handleExportPDF}
              disabled={filteredRequests.length === 0}
              className="whitespace-nowrap shrink-0 flex items-center gap-[0.4vw] bg-blue-600 hover:bg-blue-700 text-white px-[1vw] py-[0.3vw] rounded-lg text-[0.85vw] font-medium transition-all shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <FileDown size="1vw" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Table Area */}
        <div className="flex-1 min-h-0 bg-white flex flex-col overflow-hidden">
          {loading ? (
            <div className="p-4 space-y-3 animate-pulse">
              <div className="h-10 bg-gray-200 rounded-lg w-full" />
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-100 rounded-lg w-full flex items-center px-4 gap-4"
                >
                  <div className="h-4 bg-gray-200 rounded w-1/12" />
                  <div className="h-4 bg-gray-200 rounded w-1/4" />
                  <div className="h-4 bg-gray-200 rounded w-1/5" />
                  <div className="h-4 bg-gray-200 rounded w-1/6" />
                </div>
              ))}
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-500">
              <Calendar className="w-[5vw] h-[5vw] mb-[1vw] text-gray-300" />
              <p className="text-[1.1vw] font-medium mb-[0.5vw]">
                No requests found
              </p>
              <p className="text-[1vw] text-gray-400">
                {searchTerm
                  ? "Try adjusting your search"
                  : "No requests in this category"}
              </p>
            </div>
          ) : (
            <>
              {selectedIds.size > 0 && (
                <div className="flex-shrink-0 mx-[0.8vw] my-2 flex items-center justify-between bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 z-20">
                  <div className="flex items-center gap-3">
                    <span className="text-[0.82vw] font-semibold text-blue-900">
                      {selectedIds.size} selected
                    </span>
                    {filteredRequests.length > paginatedRequests.length &&
                      !filteredRequests.every((r) => selectedIds.has(r.id)) && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIds(
                              new Set(filteredRequests.map((r) => r.id))
                            )
                          }
                          className="cursor-pointer text-[0.78vw] font-medium text-blue-700 hover:text-blue-900 underline"
                        >
                          Select all {filteredRequests.length} records
                        </button>
                      )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={() => requestBulkAction("approve")}
                      className="cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 px-3 py-1 rounded-md bg-green-600 hover:bg-green-700 text-white text-[0.78vw] font-medium transition-colors"
                    >
                      <CheckCircle className="w-[0.95vw] h-[0.95vw]" />
                      {bulkProcessing ? "Processing..." : "Approve Selected"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={() => requestBulkAction("reject")}
                      className="cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 px-3 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[0.78vw] font-medium transition-colors"
                    >
                      <XCircle className="w-[0.95vw] h-[0.95vw]" />
                      {bulkProcessing ? "Processing..." : "Reject Selected"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={() => requestBulkAction("delete")}
                      className="cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 px-3 py-1 rounded-md bg-gray-700 hover:bg-gray-800 text-white text-[0.78vw] font-medium transition-colors"
                    >
                      <Trash2 className="w-[0.95vw] h-[0.95vw]" />
                      {bulkProcessing ? "Processing..." : "Delete Selected"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={() => setSelectedIds(new Set())}
                      className="cursor-pointer px-2.5 py-1 rounded-md bg-white border border-gray-300 text-gray-700 hover:bg-gray-100 text-[0.78vw] font-medium transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
              <div className="flex-1 min-h-0 overflow-auto px-[0.8vw] pb-[0.8vw] pt-0 bg-white">
                <table className="w-full border-collapse border border-gray-300 bg-white">
                <thead className="bg-[#E2EBFF] sticky top-0 z-10">
                  <tr>
                    <th className="px-[0.5vw] py-[0.5vw] text-center border border-gray-300 w-[2.5vw]">
                      <input
                        type="checkbox"
                        className="w-[0.95vw] h-[0.95vw] accent-blue-600 cursor-pointer"
                        checked={
                          paginatedRequests.length > 0 &&
                          paginatedRequests.every((r) => selectedIds.has(r.id))
                        }
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSelectedIds((prev) => {
                            const next = new Set(prev);
                            paginatedRequests.forEach((r) => {
                              if (checked) next.add(r.id);
                              else next.delete(r.id);
                            });
                            return next;
                          });
                        }}
                        aria-label="Select all on page"
                      />
                    </th>
                    {requestSubTab === "Leave Request" ? (
                      <>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          S.NO
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Employee
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Leave Type
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          From
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          To
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Duration
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Reason
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          By Project Head
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          By Management
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Submitted on
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Action
                        </th>
                      </>
                    ) : (
                      <>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          S.NO
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Employee
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Permission Date
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          From Time
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          To Time
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Duration
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Reason
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Submitted on
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Action
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Approved By
                        </th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {paginatedRequests.map((req, index) => (
                    <tr
                      key={req.id}
                      className={`hover:bg-gray-50/80 transition-colors ${
                        selectedIds.has(req.id) ? "bg-blue-50/60" : "bg-white"
                      }`}
                    >
                      <td className="px-[0.5vw] py-[0.56vw] border border-gray-300 text-center">
                        <input
                          type="checkbox"
                          className="w-[0.95vw] h-[0.95vw] accent-blue-600 cursor-pointer"
                          checked={selectedIds.has(req.id)}
                          onClick={(e) =>
                            toggleSelectRow(req.id, index, e.shiftKey)
                          }
                          onChange={() => {}}
                          aria-label={`Select request ${req.id}`}
                        />
                      </td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center font-medium">
                        {startIndex + index + 1}
                      </td>
                      <td className="px-[0.7vw] py-[0.56vw] border border-gray-300">
                        {renderEmployeeCell(req)}
                      </td>
                      {requestSubTab === "Leave Request" ? (
                        <>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">
                            {req.leave_type}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">
                            {formatDate(req.from_date)}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">
                            {formatDate(req.to_date)}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">
                            {getDurationDisplay(
                              req.number_of_days,
                              req.duration_type,
                            )}
                          </td>
                          <TooltipCell text={req.reason} />

                          {/* BY TEAM HEAD COLUMN */}
                          <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center text-[0.86vw]">
                            {(() => {
                              const emp = (activeEmployees || []).find(
                                (e) =>
                                  (e.employee_id ||
                                    e.employeeId ||
                                    e.userName) === req.employee_id,
                              );
                              const empDesignation = (
                                emp?.designation || ""
                              ).toLowerCase();
                              if (
                                empDesignation.includes("project head") ||
                                empDesignation.includes("sbu")
                              ) {
                                return "-";
                              }
                              return req.team_head_status ? (
                                <div
                                  className="flex flex-col items-center gap-[0.2vw]"
                                  title={req.team_head_remark || "No remark"}
                                >
                                  <span
                                    className={`px-[0.6vw] py-[0.25vw] rounded-full text-[0.75vw] font-medium ${
                                      req.team_head_status === "approved"
                                        ? "bg-green-100 text-green-800"
                                        : req.team_head_status === "rejected"
                                          ? "bg-red-100 text-red-800"
                                          : "bg-yellow-100 text-yellow-800"
                                    }`}
                                  >
                                    {req.team_head_status
                                      .charAt(0)
                                      .toUpperCase() +
                                      req.team_head_status.slice(1)}
                                  </span>
                                  {req.team_head_updated_by && (
                                    <span className="text-[0.7vw] text-gray-500"></span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[0.8vw] text-gray-400">
                                  Pending
                                </span>
                              );
                            })()}
                          </td>

                          {/* BY MANAGEMENT COLUMN */}
                          <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                            {req.management_status ? (
                              <div
                                className="flex flex-col items-center gap-[0.2vw]"
                                title={req.management_remark || "No remark"}
                              >
                                <span
                                  className={`px-[0.6vw] py-[0.25vw] rounded-full text-[0.75vw] font-medium ${
                                    req.management_status === "approved"
                                      ? "bg-green-100 text-green-800"
                                      : req.management_status === "rejected"
                                        ? "bg-red-100 text-red-800"
                                        : "bg-yellow-100 text-yellow-800"
                                  }`}
                                >
                                  {req.management_status
                                    .charAt(0)
                                    .toUpperCase() +
                                    req.management_status.slice(1)}
                                </span>
                                {req.management_updated_by && (
                                  <span className="text-[0.7vw] text-gray-500"></span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[0.8vw] text-gray-400">
                                Pending
                              </span>
                            )}
                          </td>

                          {/* SUBMITTED ON COLUMN */}
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">
                            {formatDateTime(req.created_at)}
                          </td>

                          {/* ACTION COLUMN */}
                          <td className="px-[0.7vw] py-[0.56vw] border border-gray-300">
                            <div className="flex justify-center items-center gap-[0.3vw]">
                              {canUpdate(req) ? (
                                <>
                                  <button
                                    onClick={() => openUpdateModal(req)}
                                    className="p-[0.4vw] flex items-center justify-center bg-blue-600 text-white rounded-full hover:bg-blue-700 cursor-pointer transition-all"
                                    title="Update Request"
                                  >
                                    <Edit size={"0.8vw"} />
                                  </button>
                                  <button
                                    onClick={() =>
                                      openDeleteModal(req.id, "leave")
                                    }
                                    disabled={deleting}
                                    className="p-[0.4vw] flex items-center justify-center bg-gray-600 text-white rounded-full hover:bg-gray-700 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Delete Request"
                                  >
                                    <Trash2 size={"0.8vw"} />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() =>
                                      openDeleteModal(req.id, "leave")
                                    }
                                    disabled={deleting}
                                    className="p-[0.4vw] flex items-center justify-center bg-gray-600 text-white rounded-full hover:bg-gray-700 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Delete Request"
                                  >
                                    <Trash2 size={"0.8vw"} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">
                            {formatDate(req.permission_date)}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">
                            {req.from_time}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">
                            {req.to_time}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">
                            {req.duration_minutes} mins
                          </td>
                          <TooltipCell text={req.reason} />
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">
                            {formatDateTime(req.created_at)}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] border border-gray-300">
                            {req.status === "pending" ? (
                              <div className="flex justify-center items-center gap-[0.3vw]">
                                <button
                                  onClick={() =>
                                    handleAction(
                                      req.id,
                                      "approve",
                                      "permission",
                                    )
                                  }
                                  className="p-[0.4vw] flex items-center justify-center bg-green-600 text-white rounded-full hover:bg-green-700 cursor-pointer transition-all"
                                  title="Approve Request"
                                >
                                  <CheckCircle size={"0.8vw"} />
                                </button>
                                <button
                                  onClick={() =>
                                    handleAction(req.id, "reject", "permission")
                                  }
                                  className="p-[0.4vw] flex items-center justify-center bg-red-600 text-white rounded-full hover:bg-red-700 cursor-pointer transition-all"
                                  title="Reject Request"
                                >
                                  <XCircle size={"0.8vw"} />
                                </button>
                                <button
                                  onClick={() =>
                                    openDeleteModal(req.id, "permission")
                                  }
                                  disabled={deleting}
                                  className="p-[0.4vw] flex items-center justify-center bg-gray-600 text-white rounded-full hover:bg-gray-700 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Delete Request"
                                >
                                  <Trash2 size={"0.8vw"} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex justify-center items-center gap-[0.3vw]">
                                <span
                                  className={`px-[0.8vw] py-[0.3vw] rounded-full text-[0.75vw] font-medium ${
                                    req.status === "approved"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-red-100 text-red-800"
                                  }`}
                                >
                                  {req.status.charAt(0).toUpperCase() +
                                    req.status.slice(1)}
                                </span>
                                <button
                                  onClick={() =>
                                    openDeleteModal(req.id, "permission")
                                  }
                                  disabled={deleting}
                                  className="p-[0.4vw] flex items-center justify-center bg-gray-600 text-white rounded-full hover:bg-gray-700 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Delete Request"
                                >
                                  <Trash2 size={"0.8vw"} />
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-700 border border-gray-300 text-center">
                            {req.approved_by || "-"}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>

        {/* Pagination Footer */}
        {!loading && filteredRequests.length > 0 && isPaginated && (
          <div className="flex items-center justify-between px-[0.8vw] py-[0.5vw] flex-shrink-0 bg-white border-t border-gray-200">
            <div className="text-[0.85vw] text-gray-600">
              Showing {startIndex + 1} to{" "}
              {Math.min(startIndex + RECORDS_PER_PAGE, filteredRequests.length)}{" "}
              of {filteredRequests.length} entries
            </div>
            <div className="flex items-center gap-[0.5vw]">
              <button
                onClick={handlePrevious}
                disabled={currentPage === 1}
                className="px-[0.8vw] py-[0.4vw] flex items-center gap-[0.3vw] bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed text-[0.85vw] transition cursor-pointer"
              >
                <ChevronLeft size={"1vw"} />
                Previous
              </button>
              <span className="text-[0.85vw] text-gray-600 px-[0.5vw]">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={handleNext}
                disabled={currentPage === totalPages}
                className="px-[0.8vw] py-[0.4vw] flex items-center gap-[0.3vw] bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed text-[0.85vw] transition cursor-pointer"
              >
                Next
                <ChevronRight size={"1vw"} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RequestsTab;
