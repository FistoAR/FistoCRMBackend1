import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CheckCircle,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  Calendar,
  AlertTriangle,
  Trash2,
  Search,
} from "lucide-react";
import { useConfirm } from "../ConfirmContext";

import { useNotification } from "../NotificationContext";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const EmployeeRequest = () => {
  const { notify } = useNotification();
  const confirm = useConfirm();
  const userData = JSON.parse(sessionStorage.getItem("user") || "{}");
  const employeeId = userData.userName || userData.employee_id || userData.employeeId || "";
  const designation = (userData.designation || "").toLowerCase();
  const isPHorSBU = designation.includes("project head") || designation.includes("sbu");
  const isTeamHead = Boolean(
    userData.team_head === 1 ||
    userData.team_head === true ||
    userData.team_head === "1" ||
    userData.teamHead === 1 ||
    userData.teamHead === true ||
    userData.teamHead === "1",
  );

  const [mainTab, setMainTab] = useState("applyLeave");
  const [subTab, setSubTab] = useState("leave");
  const [searchParams] = useSearchParams();

  const [leaveSearch, setLeaveSearch] = useState("");
  const [leaveStatusFilter, setLeaveStatusFilter] = useState("all");
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("all");
  const [leaveFromDate, setLeaveFromDate] = useState("");
  const [leaveToDate, setLeaveToDate] = useState("");
  const [leaveEmpFilter, setLeaveEmpFilter] = useState(employeeId);

  const [permSearch, setPermSearch] = useState("");
  const [permStatusFilter, setPermStatusFilter] = useState("all");
  const [permFromDate, setPermFromDate] = useState("");
  const [permToDate, setPermToDate] = useState("");
  const [permEmpFilter, setPermEmpFilter] = useState(employeeId);

  useEffect(() => {
    if (searchParams.get("tab") === "permission") {
      setMainTab("requestPermission");
      setSubTab("permission");
      const dateParam = searchParams.get("date") || "";
      const fromParam = searchParams.get("from") || "09:30";
      const toParam = searchParams.get("to") || "";
      setFormData((prev) => ({
        ...prev,
        permissionDate: dateParam,
        fromTime: fromParam,
        toTime: toParam,
      }));
    }
  }, [searchParams]);

  const [formData, setFormData] = useState({
    leaveType: "",
    customLeaveType: "",
    fromDate: "",
    toDate: "",
    numberOfDays: "",
    reasonForLeave: "",
    permissionDate: "",
    fromTime: "",
    toTime: "",
    permissionDuration: "",
    reasonPermission: "",
    meetingDetails: "",
    meetingDate: "",
    meetingFromTime: "",
    meetingToTime: "",
    meetingDuration: "",
    attendees: [],
    meetingDescription: "",
    leaveDurationType: "full",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  const [leaveHistory, setLeaveHistory] = useState([]);
  const [permissionHistory, setPermissionHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const RECORDS_PER_PAGE = 10;

  useEffect(() => {
    const fetchEmployees = async () => {
      setLoadingEmployees(true);
      try {
        const response = await fetch(`${API_BASE_URL}/employee-requests/employees`);
        const data = await response.json();
        if (data.success) setEmployees(data.employees);
      } catch (error) {
        console.error("Error fetching employees:", error);
      } finally {
        setLoadingEmployees(false);
      }
    };
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (subTab === "leaveHistory" || subTab === "permissionHistory") {
      fetchHistory();
    }
  }, [subTab]);

  const fetchHistory = async () => {
    if (!employeeId) {
      showToast("Error", "Employee ID not found. Kindly relogin or refresh the page.");
      setLeaveHistory([]);
      setPermissionHistory([]);
      return;
    }
    setLoadingHistory(true);
    try {
      let teamMemberIds = null;
      if (isTeamHead && designation) {
        try {
          const empRes = await fetch(`${API_BASE_URL}/hr/employees`);
          const empData = await empRes.json();
          const empList = empData.employees || empData.data || [];
          teamMemberIds = new Set(
            empList
              .filter(
                (emp) =>
                  String(emp.designation || "").trim().toLowerCase() === designation,
              )
              .map((emp) => emp.employee_id),
          );
          teamMemberIds.add(employeeId);
        } catch {
          teamMemberIds = new Set([employeeId]);
        }
      }

      if (subTab === "leaveHistory") {
        const response = await fetch(`${API_BASE_URL}/hr/leave-requests`);
        const data = await response.json();
        if (data.success) {
          const userRequests = data.requests.filter((req) => {
            if (!isTeamHead && req.employee_id !== employeeId) return false;
            if (isTeamHead && teamMemberIds && !teamMemberIds.has(req.employee_id)) {
              return false;
            }
            const reason = String(req.reason || "").toLowerCase();
            return !reason.includes("marked as leave by team");
          });
          userRequests.sort((a, b) => (b.id || 0) - (a.id || 0) || new Date(b.created_at || b.from_date) - new Date(a.created_at || a.from_date));
          setLeaveHistory(userRequests);
        }
      } else if (subTab === "permissionHistory") {
        const response = await fetch(`${API_BASE_URL}/hr/permission-requests`);
        const data = await response.json();
        if (data.success) {
          const userRequests = data.requests.filter((req) => {
            if (!isTeamHead && req.employee_id !== employeeId) return false;
            if (isTeamHead && teamMemberIds && !teamMemberIds.has(req.employee_id)) {
              return false;
            }
            const reason = String(req.reason || "").toLowerCase();
            return !reason.includes("marked as leave by team");
          });
          userRequests.sort((a, b) => (b.id || 0) - (a.id || 0) || new Date(b.created_at || b.permission_date) - new Date(a.created_at || a.permission_date));
          setPermissionHistory(userRequests);
        }
      }
    } catch (error) {
      console.error("Error fetching history:", error);
      showToast("Error", "Failed to fetch history");
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (formData.fromDate) {
      let days = "1";
      if (formData.leaveDurationType === "full" && formData.toDate) {
        const from = new Date(formData.fromDate);
        const to = new Date(formData.toDate);
        const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24)) + 1;
        days = diffDays > 0 ? diffDays.toString() : "1";
      } else if (formData.leaveDurationType !== "full") {
        days = "0.5";
      }
      setFormData((prev) => ({ ...prev, numberOfDays: days }));
    }
  }, [formData.fromDate, formData.toDate, formData.leaveDurationType]);

  useEffect(() => {
    if (mainTab === "requestPermission" && formData.fromTime && formData.toTime) {
      const from = new Date(`2000-01-01T${formData.fromTime}`);
      const to = new Date(`2000-01-01T${formData.toTime}`);
      const duration = (to - from) / (1000 * 60);
      setFormData((prev) => ({ ...prev, permissionDuration: duration.toFixed(1) }));
    } else if (mainTab === "scheduleMeeting" && formData.meetingFromTime && formData.meetingToTime) {
      const from = new Date(`2000-01-01T${formData.meetingFromTime}`);
      const to = new Date(`2000-01-01T${formData.meetingToTime}`);
      const duration = (to - from) / (1000 * 60);
      setFormData((prev) => ({ ...prev, meetingDuration: duration.toFixed(0) }));
    }
  }, [formData.fromTime, formData.toTime, formData.meetingFromTime, formData.meetingToTime, mainTab]);

  useEffect(() => {
    setCurrentPage(1);
  }, [subTab]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleLeaveTypeChange = (e) => {
    const value = e.target.value;
    setFormData((prev) => ({
      ...prev,
      leaveType: value,
      customLeaveType: value === "Other" ? "" : prev.customLeaveType,
    }));
  };

  const toggleAttendee = (employee) => {
    setFormData((prev) => {
      const exists = prev.attendees.find((a) => a.employee_id === employee.employee_id);
      if (exists) {
        return { ...prev, attendees: prev.attendees.filter((a) => a.employee_id !== employee.employee_id) };
      } else {
        return { ...prev, attendees: [...prev.attendees, { employee_id: employee.employee_id, employee_name: employee.employee_name }] };
      }
    });
  };

  const removeAttendee = (employee_id) => {
    setFormData((prev) => ({ ...prev, attendees: prev.attendees.filter((a) => a.employee_id !== employee_id) }));
  };

  const clearForm = () => {
    setFormData({
      leaveType: "", customLeaveType: "", fromDate: "", toDate: "", numberOfDays: "",
      reasonForLeave: "", permissionDate: "", fromTime: "", toTime: "", permissionDuration: "",
      reasonPermission: "", meetingDetails: "", meetingDate: "", meetingFromTime: "",
      meetingToTime: "", meetingDuration: "", attendees: [], meetingDescription: "", leaveDurationType: "full",
    });
  };

  const showToast = (title, message) => {
    notify({ title, message });
  };

  const permissionExceedsLimit =
    !!formData.permissionDuration && parseFloat(formData.permissionDuration) > 180;

  const handleSubmit = async () => {
    if (!employeeId) {
      showToast("Error", "Employee ID not found. Kindly relogin or refresh the page.");
      return;
    }
    try {
      setIsSubmitting(true);

      // APPLY LEAVE
      if (mainTab === "applyLeave" && subTab === "leave") {
        const leaveTypeValue = formData.leaveType === "Other" ? formData.customLeaveType : formData.leaveType;
        if (!leaveTypeValue || !formData.fromDate || !formData.leaveDurationType || !formData.reasonForLeave.trim()) {
          showToast("Error", "Please fill all required fields");
          setIsSubmitting(false);
          return;
        }
        if (formData.leaveDurationType === "full" && parseFloat(formData.numberOfDays) > 1 && !formData.toDate) {
          showToast("Error", "Please select To Date for multiple full days leave");
          setIsSubmitting(false);
          return;
        }
        const response = await fetch(`${API_BASE_URL}/employee-requests/leave-requests`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-user-data": JSON.stringify(userData) },
          body: JSON.stringify({
            leave_type: leaveTypeValue,
            from_date: formData.fromDate,
            to_date: formData.toDate || null,
            number_of_days: parseFloat(formData.numberOfDays),
            duration_type: formData.leaveDurationType,
            reason: formData.reasonForLeave.trim(),
          }),
        });
        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          showToast("Error", "Server returned an invalid response");
          setIsSubmitting(false);
          return;
        }
        const result = await response.json();
        if (result.success) { showToast("Success", "Leave request submitted successfully!"); clearForm(); }
        else showToast("Error", result.error || "Failed to submit leave request");
      }

      if (mainTab === "requestPermission" && subTab === "permission") {
        if (!formData.permissionDate || !formData.fromTime || !formData.toTime || !formData.reasonPermission.trim()) {
          showToast("Error", "Please fill all required fields");
          setIsSubmitting(false);
          return;
        }

        if (permissionExceedsLimit) {
          showToast("Error", "Permission duration cannot exceed 3 hours. Please apply a Leave request instead.");
          setIsSubmitting(false);
          return;
        }
        const response = await fetch(`${API_BASE_URL}/employee-requests/permission-requests`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-user-data": JSON.stringify(userData) },
          body: JSON.stringify({
            permission_date: formData.permissionDate,
            from_time: formData.fromTime,
            to_time: formData.toTime,
            duration_minutes: parseFloat(formData.permissionDuration),
            reason: formData.reasonPermission.trim(),
          }),
        });
        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          showToast("Error", "Server returned an invalid response");
          setIsSubmitting(false);
          return;
        }
        const result = await response.json();
        if (result.success) { window.dispatchEvent(new Event("pending-permissions-updated")); showToast("Success", "Permission request submitted successfully!"); clearForm(); }
        else showToast("Error", result.error || "Failed to submit permission request");
      }

      if (mainTab === "scheduleMeeting") {
        if (!formData.meetingDetails || !formData.meetingDate || !formData.meetingFromTime || !formData.meetingToTime || formData.attendees.length === 0) {
          showToast("Error", "Please fill all required fields and select at least one attendee");
          setIsSubmitting(false);
          return;
        }
        const response = await fetch(`${API_BASE_URL}/employee-requests/meeting-requests`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-user-data": JSON.stringify(userData) },
          body: JSON.stringify({
            meeting_title: formData.meetingDetails,
            meeting_date: formData.meetingDate,
            from_time: formData.meetingFromTime,
            to_time: formData.meetingToTime,
            duration_minutes: parseFloat(formData.meetingDuration),
            attendees: formData.attendees,
            description: formData.meetingDescription || null,
          }),
        });
        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          showToast("Error", "Server returned an invalid response");
          setIsSubmitting(false);
          return;
        }
        const result = await response.json();
        if (result.success) { showToast("Success", "Meeting scheduled successfully!"); clearForm(); }
        else showToast("Error", result.error || "Failed to schedule meeting");
      }
    } catch (error) {
      console.error("Submit error:", error);
      showToast("Error", `Network error: ${error.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("en-IN", { year: "numeric", month: "2-digit", day: "2-digit" });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleString("en-IN", { year: "numeric", month: "2-digit", day: "2-digit" });
  };

  const getDurationDisplay = (numberOfDays, durationType) => {
    if (parseFloat(numberOfDays) === 0.5) {
      if (durationType === "morning") return "Morning Half Day";
      if (durationType === "afternoon") return "Afternoon Half Day";
      return "0.5 day";
    }
    const days = parseFloat(numberOfDays);
    return days === 1 ? "1 day" : `${days} days`;
  };

  const getFinalStatus = (request) => {
    const { team_head_status, management_status } = request;

    if (isPHorSBU) {
      if (management_status) {
        return {
          label: management_status === "approved" ? "Approved" : management_status === "rejected" ? "Rejected" : "On Hold",
          color: management_status === "approved" ? "bg-green-100 text-green-800" : management_status === "rejected" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800",
        };
      }
      return { label: "Pending", color: "bg-gray-100 text-gray-800" };
    }

    if (management_status) {
      return {
        label: management_status === "approved" ? "Approved" : management_status === "rejected" ? "Rejected" : "On Hold",
        color: management_status === "approved" ? "bg-green-100 text-green-800" : management_status === "rejected" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800",
      };
    }
    if (team_head_status) return { label: "Management Pending", color: "bg-blue-100 text-blue-800" };
    return { label: "Project Head Pending", color: "bg-gray-100 text-gray-800" };
  };

  const renderLeaveForm = () => (
    <div className="grid grid-cols-3 gap-[1vw]">
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">
          Leave Type <span className="text-red-500">*</span>
        </label>
        {formData.leaveType === "Other" ? (
          <div className="flex gap-[0.5vw]">
            <input type="text" name="customLeaveType" value={formData.customLeaveType} onChange={handleInputChange}
              placeholder="Enter leave type..."
              className="flex-1 px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
            <button onClick={() => setFormData((prev) => ({ ...prev, leaveType: "", customLeaveType: "" }))}
              className="px-[0.6vw] py-[0.5vw] text-[0.8vw] bg-gray-200 hover:bg-gray-300 rounded-lg transition-all">
              <X size="0.9vw" />
            </button>
          </div>
        ) : (
          <select name="leaveType" value={formData.leaveType} onChange={handleLeaveTypeChange}
            className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 cursor-pointer">
            <option value="">Select Leave Type</option>
            <option value="Sick Leave">Sick Leave</option>
            <option value="Casual Leave">Casual Leave</option>
            <option value="Annual Leave">Annual Leave</option>
            <option value="Maternity Leave">Maternity Leave</option>
            <option value="Paternity Leave">Paternity Leave</option>
            <option value="Other">Other</option>
          </select>
        )}
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">From Date <span className="text-red-500">*</span></label>
        <input type="date" name="fromDate" value={formData.fromDate} onChange={handleInputChange}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">
          To Date <span className="text-gray-400 text-[0.7vw]">(Optional for single day)</span>
        </label>
        <input type="date" name="toDate" value={formData.toDate} onChange={handleInputChange}
          min={formData.fromDate} disabled={!formData.fromDate}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 disabled:bg-gray-100" />
      </div>
      <div className="flex flex-col">
        <div className="col-span-2 flex flex-col mb-[0.5vw]">
          <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Leave Duration <span className="text-red-500">*</span></label>
          <div className="flex gap-[1vw]">
            {[["full", "Full Day(s)"], ["morning", "Morning Half"], ["afternoon", "Afternoon Half"]].map(([val, label]) => (
              <label key={val} className="flex items-center gap-[0.3vw] cursor-pointer">
                <input type="radio" name="leaveDurationType" value={val}
                  checked={formData.leaveDurationType === val} onChange={handleInputChange}
                  className="w-[1vw] h-[1vw]" />
                <span className="text-[0.85vw]">{label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Number of Days</label>
        <input type="text" readOnly
          value={formData.numberOfDays ? `${formData.numberOfDays} ${parseInt(formData.numberOfDays) === 1 ? "day" : "days"}` : ""}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg bg-gray-50" />
      </div>
      <div className="col-span-2 flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Reason for Leave <span className="text-red-500">*</span></label>
        <textarea name="reasonForLeave" value={formData.reasonForLeave} onChange={handleInputChange} rows="4"
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 resize-none"
          placeholder="Enter reason for leave..." />
      </div>
    </div>
  );

  const renderPermissionForm = () => (
    <div className="grid grid-cols-2 gap-[1vw]">
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Date <span className="text-red-500">*</span></label>
        <input type="date" name="permissionDate" value={formData.permissionDate} onChange={handleInputChange}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">From Time <span className="text-red-500">*</span></label>
        <input type="time" name="fromTime" value={formData.fromTime} onChange={handleInputChange}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">To Time <span className="text-red-500">*</span></label>
        <input type="time" name="toTime" value={formData.toTime} onChange={handleInputChange}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Permission Duration</label>
        <input type="text" readOnly
          value={formData.permissionDuration ? `${formData.permissionDuration} mins` : ""}
          className={`px-[0.7vw] py-[0.5vw] text-[0.85vw] border rounded-lg transition-colors ${
            permissionExceedsLimit
              ? "border-red-400 bg-red-50 text-red-700 font-semibold"
              : "border-gray-300 bg-gray-50"
          }`}
        />
      </div>

      {/* ✅ Live warning banner — appears instantly when duration crosses 3 hrs */}
      {permissionExceedsLimit && (
        <div className="col-span-2 flex items-start gap-[0.6vw] bg-amber-50 border border-amber-300 rounded-lg px-[0.9vw] py-[0.7vw]">
          <AlertTriangle className="w-[1.1vw] h-[1.1vw] text-amber-500 mt-[0.05vw] flex-shrink-0" />
          <div className="flex-1">
            <p className="text-[0.82vw] font-semibold text-amber-800">
              Permission duration exceeds 3 hours
            </p>
            <p className="text-[0.78vw] text-amber-700 mt-[0.15vw]">
              Permissions are limited to a maximum of 3 hours. For longer absences, please apply under the{" "}
              <button
                onClick={() => { setMainTab("applyLeave"); setSubTab("leave"); clearForm(); }}
                className="underline font-semibold text-amber-900 hover:text-amber-700 cursor-pointer"
              >
                Leave Request
              </button>{" "}
              tab instead.
            </p>
          </div>
        </div>
      )}

      <div className="col-span-2 flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">
          Reason for Permission <span className="text-red-500">*</span>
        </label>
        <textarea name="reasonPermission" value={formData.reasonPermission} onChange={handleInputChange} rows="4"
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 resize-none"
          placeholder="Enter reason for permission..." />
      </div>
    </div>
  );

  const renderMeetingForm = () => (
    <div className="space-y-[1vw]">
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Meeting Title <span className="text-red-500">*</span></label>
        <input type="text" name="meetingDetails" value={formData.meetingDetails} onChange={handleInputChange}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500"
          placeholder="Enter meeting title..." />
      </div>
      <div className="grid grid-cols-2 gap-[1vw]">
        <div className="flex flex-col">
          <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Meeting Date <span className="text-red-500">*</span></label>
          <input type="date" name="meetingDate" value={formData.meetingDate} onChange={handleInputChange}
            className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
        </div>
        <div className="flex flex-col">
          <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Duration</label>
          <input type="text" readOnly value={formData.meetingDuration ? `${formData.meetingDuration} mins` : ""}
            className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg bg-gray-50" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-[1vw]">
        <div className="flex flex-col">
          <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">From Time <span className="text-red-500">*</span></label>
          <input type="time" name="meetingFromTime" value={formData.meetingFromTime} onChange={handleInputChange}
            className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
        </div>
        <div className="flex flex-col">
          <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">To Time <span className="text-red-500">*</span></label>
          <input type="time" name="meetingToTime" value={formData.meetingToTime} onChange={handleInputChange}
            className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500" />
        </div>
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Attendees <span className="text-red-500">*</span></label>
        <select onChange={(e) => {
          const selectedId = e.target.value;
          if (selectedId) {
            const emp = employees.find((e) => e.employee_id === selectedId);
            if (emp && !formData.attendees.find((a) => a.employee_id === selectedId)) toggleAttendee(emp);
          }
          e.target.value = "";
        }} disabled={loadingEmployees}
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 cursor-pointer disabled:bg-gray-100">
          <option value="">{loadingEmployees ? "Loading employees..." : "Select Employee"}</option>
          {employees.filter((emp) => !formData.attendees.find((a) => a.employee_id === emp.employee_id))
            .map((emp) => (
              <option key={emp.employee_id} value={emp.employee_id}>
                {emp.employee_name} ({emp.employee_id})
              </option>
            ))}
        </select>
        {formData.attendees.length > 0 && (
          <div className="mt-[0.5vw] p-[0.5vw] border border-blue-200 rounded-lg bg-blue-50 max-h-[8vw] overflow-y-auto">
            <div className="flex flex-wrap gap-[0.4vw]">
              {formData.attendees.map((attendee) => (
                <div key={attendee.employee_id}
                  className="flex items-center gap-[0.3vw] bg-white border border-blue-200 rounded-lg px-[0.5vw] py-[0.25vw] text-[0.8vw] shadow-sm">
                  <span className="text-gray-700 font-medium">{attendee.employee_name}</span>
                  <span className="text-gray-400 text-[0.7vw]">({attendee.employee_id})</span>
                  <button onClick={() => removeAttendee(attendee.employee_id)}
                    className="ml-[0.2vw] text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-full p-[0.15vw] transition-all">
                    <X size="0.8vw" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="mt-[0.3vw] text-[0.75vw] text-blue-600 font-medium">
          {formData.attendees.length} {formData.attendees.length === 1 ? "employee" : "employees"} selected
        </div>
      </div>
      <div className="flex flex-col">
        <label className="text-[0.8vw] font-semibold text-gray-700 mb-[0.3vw]">Meeting Description</label>
        <textarea name="meetingDescription" value={formData.meetingDescription} onChange={handleInputChange} rows="4"
          className="px-[0.7vw] py-[0.5vw] text-[0.85vw] border border-gray-300 rounded-lg outline-none focus:border-blue-500 resize-none"
          placeholder="Enter meeting description..." />
      </div>
    </div>
  );

  const renderStatusBadge = (status) => {
    const colors = {
      approved: "bg-green-100 text-green-800",
      rejected: "bg-red-100 text-red-800",
    };
    return (
      <span className={`px-[0.6vw] py-[0.25vw] rounded-full text-[0.75vw] font-medium ${colors[status] || "bg-yellow-100 text-yellow-800"}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const renderPagination = (total) => {
    const totalPages = Math.ceil(total / RECORDS_PER_PAGE) || 1;
    return (
      <div className="flex items-center justify-between px-[0.8vw] py-[0.5vw] bg-white border-t border-gray-200 mt-[1vh]">
        <div className="text-[0.85vw] text-gray-600">
          Showing {(currentPage - 1) * RECORDS_PER_PAGE + 1} to {Math.min(currentPage * RECORDS_PER_PAGE, total)} of {total} entries
        </div>
        <div className="flex items-center gap-[0.5vw]">
          <button onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}
            className="px-[0.8vw] py-[0.4vw] flex items-center gap-[0.3vw] bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed text-[0.85vw] transition cursor-pointer">
            <ChevronLeft size="1vw" /> Previous
          </button>
          <span className="text-[0.85vw] text-gray-600 px-[0.5vw]">Page {currentPage} of {totalPages}</span>
          <button onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
            className="px-[0.8vw] py-[0.4vw] flex items-center gap-[0.3vw] bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed text-[0.85vw] transition cursor-pointer">
            Next <ChevronRight size="1vw" />
          </button>
        </div>
      </div>
    );
  };

  const renderLeaveHistory = () => {
    const leaveTypes = Array.from(
      new Set(leaveHistory.map((r) => r.leave_type).filter(Boolean)),
    );
    const leaveEmployees = Array.from(
      new Map(
        leaveHistory
          .filter((r) => r.employee_id && r.employee_id !== employeeId)
          .map((r) => [r.employee_id, r.employee_name || r.employee_id]),
      ).entries(),
    );
    const filteredLeave = leaveHistory.filter((req) => {
      if (isTeamHead && leaveEmpFilter !== "all" && req.employee_id !== leaveEmpFilter) {
        return false;
      }
      const q = leaveSearch.trim().toLowerCase();
      if (q) {
        const matchesSearch =
          (req.reason || "").toLowerCase().includes(q) ||
          (req.leave_type || "").toLowerCase().includes(q) ||
          (req.employee_name || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      if (leaveTypeFilter !== "all" && req.leave_type !== leaveTypeFilter) {
        return false;
      }
      if (leaveStatusFilter !== "all") {
        const finalLabel = getFinalStatus(req).label.toLowerCase();
        if (!finalLabel.includes(leaveStatusFilter)) return false;
      }
      const reqFrom = String(req.from_date || "").slice(0, 10);
      if (leaveFromDate && reqFrom < leaveFromDate) return false;
      if (leaveToDate && reqFrom > leaveToDate) return false;
      return true;
    });
    const hasLeaveFilters =
      leaveSearch ||
      leaveStatusFilter !== "all" ||
      leaveTypeFilter !== "all" ||
      leaveFromDate ||
      leaveToDate ||
      (isTeamHead && leaveEmpFilter !== employeeId);
    const currentData = filteredLeave.slice((currentPage - 1) * RECORDS_PER_PAGE, currentPage * RECORDS_PER_PAGE);
    return (
      <div className="flex flex-col h-full">
        <div className="flex flex-wrap items-center gap-[0.6vw] mb-[0.75vw]">
          {isTeamHead && (
            <select
              value={leaveEmpFilter}
              onChange={(e) => { setLeaveEmpFilter(e.target.value); setCurrentPage(1); }}
              className="px-[0.6vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg bg-white font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value={employeeId}>My Requests</option>
              <option value="all">All Team Members</option>
              {leaveEmployees.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          )}
          <div className="relative flex-1 min-w-[14vw] max-w-[20vw]">
            <Search className="w-[0.9vw] h-[0.9vw] text-gray-400 absolute left-[0.6vw] top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search reason or leave type..."
              value={leaveSearch}
              onChange={(e) => { setLeaveSearch(e.target.value); setCurrentPage(1); }}
              className="w-full pl-[2vw] pr-[0.7vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <select
            value={leaveTypeFilter}
            onChange={(e) => { setLeaveTypeFilter(e.target.value); setCurrentPage(1); }}
            className="px-[0.6vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">All Types</option>
            {leaveTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={leaveStatusFilter}
            onChange={(e) => { setLeaveStatusFilter(e.target.value); setCurrentPage(1); }}
            className="px-[0.6vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <div className="flex items-center gap-[0.4vw]">
            <label className="text-[0.78vw] text-gray-600">From:</label>
            <input
              type="date"
              value={leaveFromDate}
              onChange={(e) => {
                const v = e.target.value;
                setLeaveFromDate(v);
                if (leaveToDate && v && leaveToDate < v) setLeaveToDate("");
                setCurrentPage(1);
              }}
              className="px-[0.5vw] py-[0.35vw] text-[0.8vw] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <label className="text-[0.78vw] text-gray-600">To:</label>
            <input
              type="date"
              value={leaveToDate}
              min={leaveFromDate || undefined}
              disabled={!leaveFromDate}
              onChange={(e) => { setLeaveToDate(e.target.value); setCurrentPage(1); }}
              className="px-[0.5vw] py-[0.35vw] text-[0.8vw] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
          </div>
          {hasLeaveFilters && (
            <button
              type="button"
              onClick={() => {
                setLeaveSearch("");
                setLeaveStatusFilter("all");
                setLeaveTypeFilter("all");
                setLeaveFromDate("");
                setLeaveToDate("");
                setCurrentPage(1);
              }}
              className="flex items-center gap-[0.25vw] px-[0.65vw] py-[0.38vw] text-[0.8vw] text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer transition-colors"
            >
              <X className="w-[0.85vw] h-[0.85vw]" /> Clear
            </button>
          )}
        </div>
        <div className="flex-1 min-h-0">
          {loadingHistory ? (
            <div className="flex items-center justify-center h-full min-h-[400px]">
              <div className="animate-spin rounded-full h-[2vw] w-[2vw] border-b-2 border-blue-600"></div>
            </div>
          ) : filteredLeave.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-500">
              <Calendar className="w-[5vw] h-[5vw] mb-[1vw] text-gray-300" />
              <p className="text-[1.1vw] font-medium mb-[0.5vw]">No leave history found</p>
              <p className="text-[1vw] text-gray-400">
                {hasLeaveFilters ? "Try adjusting your filters" : "Your leave requests will appear here"}
              </p>
            </div>
          ) : (
            <div className="h-full border border-gray-300 rounded-xl overflow-auto">
              <table className="w-full border-collapse border border-gray-300">
                <thead className="bg-[#E2EBFF] sticky top-0">
                  <tr>
                    {(isPHorSBU 
                      ? ["S.NO", ...(isTeamHead && leaveEmpFilter !== employeeId ? ["Employee"] : []),"Leave Type","From","To","Duration","Reason","By Management","Final Status","Submitted On","Action"]
                      : ["S.NO", ...(isTeamHead && leaveEmpFilter !== employeeId ? ["Employee"] : []),"Leave Type","From","To","Duration","Reason","By Project Head","By Management","Final Status","Submitted On","Action"]
                    ).map((h) => (
                      <th key={h} className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {currentData.map((req, index) => (
                    <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">{(currentPage - 1) * RECORDS_PER_PAGE + index + 1}</td>
                      {isTeamHead && leaveEmpFilter !== employeeId && (
                        <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 whitespace-nowrap">{req.employee_name || req.employee_id}</td>
                      )}
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">{req.leave_type}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">{formatDate(req.from_date)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">{formatDate(req.to_date)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">{getDurationDisplay(req.number_of_days, req.duration_type)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 max-w-[12vw] truncate" title={req.reason}>{req.reason}</td>
                      {!isPHorSBU && (
                        <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                          {req.team_head_status ? renderStatusBadge(req.team_head_status) : <span className="text-[0.8vw] text-gray-400">Pending</span>}
                        </td>
                      )}
                      <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                        {req.management_status ? renderStatusBadge(req.management_status) : <span className="text-[0.8vw] text-gray-400">Pending</span>}
                      </td>
                      <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                        {(() => { const s = getFinalStatus(req); return <span className={`inline-block whitespace-nowrap px-[0.8vw] py-[0.3vw] rounded-full text-[0.75vw] font-medium ${s.color}`}>{s.label}</span>; })()}
                      </td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">{formatDateTime(req.created_at)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                        {canDeleteRequest(req) ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteRequest("leave", req.id)}
                            className="p-[0.35vw] rounded-full hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                            title="Delete pending leave request"
                          >
                            <Trash2 className="w-[1vw] h-[1vw]" />
                          </button>
                        ) : (
                          <span className="text-gray-400 text-[0.8vw]">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {!loadingHistory && filteredLeave.length > 0 && renderPagination(filteredLeave.length)}
      </div>
    );
  };

  const canDeleteRequest = (req) => {
    if (req.employee_id !== employeeId) return false;
    return ![req.status, req.management_status, req.team_head_status].some((s) =>
      ["approved", "rejected"].includes(String(s || "").trim().toLowerCase()),
    );
  };

  const handleDeleteRequest = async (type, id) => {
    const label = type === "leave" ? "leave request" : "permission request";
    const ok = await confirm({
      type: "danger",
      title: `Delete ${type === "leave" ? "Leave" : "Permission"} Request?`,
      message: `Are you sure you want to delete this pending ${label}?`,
      confirmText: "Delete",
      cancelText: "Cancel",
    });
    if (!ok) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/employee-requests/${type}-requests/${id}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (response.ok && result.success) {
        if (type === "leave") {
          setLeaveHistory((prev) => prev.filter((r) => r.id !== id));
        } else {
          setPermissionHistory((prev) => prev.filter((r) => r.id !== id));
          window.dispatchEvent(new Event("pending-permissions-updated"));
        }
        showToast("Success", result.message || `${label} deleted successfully`);
      } else {
        showToast("Error", result.message || `Failed to delete ${label}`);
      }
    } catch (err) {
      console.error(`Delete ${type} error:`, err);
      showToast("Error", `Failed to delete ${label}`);
    }
  };

  const renderPermissionHistory = () => {
    const permEmployees = Array.from(
      new Map(
        permissionHistory
          .filter((r) => r.employee_id && r.employee_id !== employeeId)
          .map((r) => [r.employee_id, r.employee_name || r.employee_id]),
      ).entries(),
    );
    const filteredPerm = permissionHistory.filter((req) => {
      if (isTeamHead && permEmpFilter !== "all" && req.employee_id !== permEmpFilter) {
        return false;
      }
      const q = permSearch.trim().toLowerCase();
      if (q) {
        const matchesSearch =
          (req.reason || "").toLowerCase().includes(q) ||
          (req.approved_by || "").toLowerCase().includes(q) ||
          (req.employee_name || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      if (permStatusFilter !== "all") {
        const statusStr = String(req.status || "pending").toLowerCase();
        if (!statusStr.includes(permStatusFilter)) return false;
      }
      const reqDate = String(req.permission_date || "").slice(0, 10);
      if (permFromDate && reqDate < permFromDate) return false;
      if (permToDate && reqDate > permToDate) return false;
      return true;
    });
    const hasPermFilters =
      permSearch ||
      permStatusFilter !== "all" ||
      permFromDate ||
      permToDate ||
      (isTeamHead && permEmpFilter !== employeeId);
    const currentData = filteredPerm.slice((currentPage - 1) * RECORDS_PER_PAGE, currentPage * RECORDS_PER_PAGE);
    return (
      <div className="flex flex-col h-full">
        <div className="flex flex-wrap items-center gap-[0.6vw] mb-[0.75vw]">
          {isTeamHead && (
            <select
              value={permEmpFilter}
              onChange={(e) => { setPermEmpFilter(e.target.value); setCurrentPage(1); }}
              className="px-[0.6vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg bg-white font-medium text-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
            >
              <option value={employeeId}>My Requests</option>
              <option value="all">All Team Members</option>
              {permEmployees.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          )}
          <div className="relative flex-1 min-w-[14vw] max-w-[20vw]">
            <Search className="w-[0.9vw] h-[0.9vw] text-gray-400 absolute left-[0.6vw] top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search reason or approver..."
              value={permSearch}
              onChange={(e) => { setPermSearch(e.target.value); setCurrentPage(1); }}
              className="w-full pl-[2vw] pr-[0.7vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <select
            value={permStatusFilter}
            onChange={(e) => { setPermStatusFilter(e.target.value); setCurrentPage(1); }}
            className="px-[0.6vw] py-[0.38vw] text-[0.82vw] border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <div className="flex items-center gap-[0.4vw]">
            <label className="text-[0.78vw] text-gray-600">From:</label>
            <input
              type="date"
              value={permFromDate}
              onChange={(e) => {
                const v = e.target.value;
                setPermFromDate(v);
                if (permToDate && v && permToDate < v) setPermToDate("");
                setCurrentPage(1);
              }}
              className="px-[0.5vw] py-[0.35vw] text-[0.8vw] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <label className="text-[0.78vw] text-gray-600">To:</label>
            <input
              type="date"
              value={permToDate}
              min={permFromDate || undefined}
              disabled={!permFromDate}
              onChange={(e) => { setPermToDate(e.target.value); setCurrentPage(1); }}
              className="px-[0.5vw] py-[0.35vw] text-[0.8vw] border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
          </div>
          {hasPermFilters && (
            <button
              type="button"
              onClick={() => {
                setPermSearch("");
                setPermStatusFilter("all");
                setPermFromDate("");
                setPermToDate("");
                setCurrentPage(1);
              }}
              className="flex items-center gap-[0.25vw] px-[0.65vw] py-[0.38vw] text-[0.8vw] text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer transition-colors"
            >
              <X className="w-[0.85vw] h-[0.85vw]" /> Clear
            </button>
          )}
        </div>
        <div className="flex-1 min-h-0">
          {loadingHistory ? (
            <div className="flex items-center justify-center h-full min-h-[400px]">
              <div className="animate-spin rounded-full h-[2vw] w-[2vw] border-b-2 border-blue-600"></div>
            </div>
          ) : filteredPerm.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-500">
              <Calendar className="w-[5vw] h-[5vw] mb-[1vw] text-gray-300" />
              <p className="text-[1.1vw] font-medium mb-[0.5vw]">No permission history found</p>
              <p className="text-[1vw] text-gray-400">
                {hasPermFilters ? "Try adjusting your filters" : "Your permission requests will appear here"}
              </p>
            </div>
          ) : (
            <div className="h-full border border-gray-300 rounded-xl overflow-auto">
              <table className="w-full border-collapse border border-gray-300">
                <thead className="bg-[#E2EBFF] sticky top-0">
                  <tr>
                    {["S.NO", ...(isTeamHead && permEmpFilter !== employeeId ? ["Employee"] : []),"Date","From","To","Duration","Reason","Status","Approved By","Submitted On","Action"].map((h) => (
                      <th key={h} className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {currentData.map((req, index) => (
                    <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">{(currentPage - 1) * RECORDS_PER_PAGE + index + 1}</td>
                      {isTeamHead && permEmpFilter !== employeeId && (
                        <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 whitespace-nowrap">{req.employee_name || req.employee_id}</td>
                      )}
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">{formatDate(req.permission_date)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">{req.from_time}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300">{req.to_time}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">{req.duration_minutes} mins</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 max-w-[12vw] truncate" title={req.reason}>{req.reason}</td>
                      <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">{renderStatusBadge(req.status)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-700 border border-gray-300 text-center">{req.approved_by || "-"}</td>
                      <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">{formatDateTime(req.created_at)}</td>
                      <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                        {canDeleteRequest(req) ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteRequest("permission", req.id)}
                            className="p-[0.35vw] rounded-full hover:bg-red-100 text-red-600 transition-colors cursor-pointer"
                            title="Delete pending permission request"
                          >
                            <Trash2 className="w-[1vw] h-[1vw]" />
                          </button>
                        ) : (
                          <span className="text-gray-400 text-[0.8vw]">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {!loadingHistory && filteredPerm.length > 0 && renderPagination(filteredPerm.length)}
      </div>
    );
  };

  const renderContent = () => {
    if (mainTab === "applyLeave") {
      if (subTab === "leave") return renderLeaveForm();
      if (subTab === "leaveHistory") return renderLeaveHistory();
    } else if (mainTab === "requestPermission") {
      if (subTab === "permission") return renderPermissionForm();
      if (subTab === "permissionHistory") return renderPermissionHistory();
    } else if (mainTab === "scheduleMeeting") {
      return renderMeetingForm();
    }
    return null;
  };

  const isPermissionBlocked = mainTab === "requestPermission" && subTab === "permission" && permissionExceedsLimit;

  return (
    <div className="text-black min-h-[92%] max-h-[100%] w-[100%] max-w-[100%] overflow-hidden">
      <div className="w-[100%] h-[91vh] flex flex-col gap-[1vh]">
        {/* TOP TABS */}
        <div className="bg-white flex justify-between overflow-hidden rounded-xl shadow-sm h-[6%] flex-shrink-0">
          <div className="flex border-b border-gray-200 h-full w-full">
            {[
              { id: "applyLeave", label: "Leave Request", sub: "leave" },
              { id: "requestPermission", label: "Permission Request", sub: "permission" },
              { id: "scheduleMeeting", label: "Schedule Meeting", sub: null },
            ].map(({ id, label, sub }) => (
              <button key={id} onClick={() => { setMainTab(id); if (sub) setSubTab(sub); clearForm(); }}
                className={`px-[1.5vw] cursor-pointer font-medium text-[0.9vw] transition-colors ${mainTab === id ? "border-b-2 border-black text-black" : "text-gray-600 hover:text-gray-900"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Form Container */}
        <div className="bg-white rounded-xl shadow-sm h-[93%] flex flex-col overflow-hidden">
          {/* Subtabs */}
          {(mainTab === "applyLeave" || mainTab === "requestPermission") && (
            <div className="bg-white flex overflow-hidden rounded-t-xl shadow-sm h-[6%] flex-shrink-0 border-b border-gray-200">
              <div className="flex border-b border-gray-200 h-full w-full">
                {mainTab === "applyLeave" && (
                  <>
                    <button onClick={() => { setSubTab("leave"); clearForm(); }}
                      className={`px-[1.5vw] cursor-pointer font-medium text-[0.9vw] transition-colors ${subTab === "leave" ? "border-b-2 border-black text-black" : "text-gray-600 hover:text-gray-900"}`}>
                      Apply Leave
                    </button>
                    <button onClick={() => setSubTab("leaveHistory")}
                      className={`px-[1.5vw] cursor-pointer font-medium text-[0.9vw] transition-colors ${subTab === "leaveHistory" ? "border-b-2 border-black text-black" : "text-gray-600 hover:text-gray-900"}`}>
                      Leave History
                    </button>
                  </>
                )}
                {mainTab === "requestPermission" && (
                  <>
                    <button onClick={() => { setSubTab("permission"); clearForm(); }}
                      className={`px-[1.5vw] cursor-pointer font-medium text-[0.9vw] transition-colors ${subTab === "permission" ? "border-b-2 border-black text-black" : "text-gray-600 hover:text-gray-900"}`}>
                      Apply Permission
                    </button>
                    <button onClick={() => setSubTab("permissionHistory")}
                      className={`px-[1.5vw] cursor-pointer font-medium text-[0.9vw] transition-colors ${subTab === "permissionHistory" ? "border-b-2 border-black text-black" : "text-gray-600 hover:text-gray-900"}`}>
                      Permission History
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Header */}
          <div className="flex items-center justify-between p-[1vw] border-b border-gray-200">
            <h2 className="text-[1vw] font-semibold text-gray-800">
              {mainTab === "applyLeave" && subTab === "leave" && "New Leave Request"}
              {mainTab === "applyLeave" && subTab === "leaveHistory" && "Leave History"}
              {mainTab === "requestPermission" && subTab === "permission" && "New Permission Request"}
              {mainTab === "requestPermission" && subTab === "permissionHistory" && "Permission History"}
              {mainTab === "scheduleMeeting" && "Schedule New Meeting"}
            </h2>
          </div>

          {!employeeId && (
            <div className="mx-[1.2vw] mt-[1vw] p-[0.8vw] bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-red-700">
              <div className="flex items-center gap-[0.5vw]">
                <AlertTriangle className="w-[1.2vw] h-[1.2vw] text-red-500 flex-shrink-0" />
                <span className="text-[0.85vw] font-medium">
                  Employee ID not found. Kindly relogin or refresh the page.
                </span>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-auto p-[1.2vw]">{renderContent()}</div>

          {/* Submit buttons */}
          {((mainTab === "applyLeave" && subTab === "leave") ||
            (mainTab === "requestPermission" && subTab === "permission") ||
            mainTab === "scheduleMeeting") && (
            <div className="p-[1vw] border-t border-gray-200 bg-gray-50">
              <div className="flex gap-[0.8vw]">
                <button onClick={handleSubmit} disabled={isSubmitting || isPermissionBlocked || !employeeId}
                  className={`px-[1.2vw] py-[0.6vw] text-[0.85vw] font-medium rounded-full transition-all flex items-center gap-[0.4vw] ${
                    isSubmitting || isPermissionBlocked || !employeeId
                      ? "bg-gray-400 text-white cursor-not-allowed"
                      : "bg-black text-white hover:bg-gray-800 cursor-pointer"
                  }`}>
                  {isSubmitting ? (
                    <><Loader2 className="w-[1vw] h-[1vw] animate-spin" /> Submitting...</>
                  ) : (
                    <><CheckCircle size="1vw" /> Submit Request</>
                  )}
                </button>
                <button onClick={clearForm} disabled={isSubmitting}
                  className="px-[1.2vw] py-[0.6vw] text-[0.85vw] font-medium rounded-full border border-gray-300 bg-white hover:bg-gray-100 transition-all cursor-pointer">
                  Clear Form
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeRequest;