import React, { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  User,
  X,
  Search,
  ChevronDown,
} from "lucide-react";

const CalendarSkeleton = () => (
  <div className="relative min-h-[77vh] max-h-[77vh] overflow-y-auto">
    {Array.from({ length: 5 }).map((_, weekIndex) => (
      <div
        key={`skel-week-${weekIndex}`}
        className="grid grid-cols-7"
        style={{ minHeight: "11vh" }}
      >
        {Array.from({ length: 7 }).map((_, dayIndex) => (
          <div
            key={`skel-day-${weekIndex}-${dayIndex}`}
            className={`border-b border-r border-gray-200 p-[0.5vw] relative flex flex-col gap-[0.4vw] ${
              dayIndex === 6 ? "border-r-0" : ""
            }`}
            style={{ minHeight: "18vh" }}
          >
            <div className="h-[1.4vw] w-[1.4vw] animate-shimmer rounded-full mb-[0.2vw]" />
            <div className="h-[1.5vw] w-[90%] animate-shimmer rounded-full" />
            <div className="h-[1.5vw] w-[75%] animate-shimmer rounded-full" />
            {weekIndex % 2 === 0 && (
              <div className="h-[1.5vw] w-[80%] animate-shimmer rounded-full" />
            )}
          </div>
        ))}
      </div>
    ))}
  </div>
);

const EmployeeCalendar = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [userRole, setUserRole] = useState(null);
  const [userName, setUserName] = useState(null);
  const [userId, setUserId] = useState(null);
  const [teamHead, setTeamHead] = useState(false);
  const { data: employeesData = [], isLoading: queryEmployeesLoading } = useQuery({
    queryKey: ["activeEmployees"],
    queryFn: async () => {
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/employeeRegister`,
      );
      const data = await response.json();
      if (data.employees && Array.isArray(data.employees)) {
        return data.employees.filter((emp) => {
          const des = String(emp.designation || "").trim().toLowerCase();
          return !["admin", "project head", "sbu", "sbu head", "maid"].includes(des);
        });
      }
      return [];
    },
  });

  const { data: tasksData = [], isLoading: queryTasksLoading } = useQuery({
    queryKey: ["employeeCalendarTasks", selectedEmployee],
    queryFn: async () => {
      if (!selectedEmployee) return [];
      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/project/employee-calendar-tasks/${selectedEmployee}`,
      );
      const data = await response.json();
      return data.success ? data.data || [] : [];
    },
    enabled: !!selectedEmployee,
  });

  const employees = employeesData;
  const tasks = tasksData;
  const loading = queryTasksLoading;
  const employeesLoading = queryEmployeesLoading;
  const [hoveredTask, setHoveredTask] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({
    x: 0,
    y: 0,
    placeMode: "br",
  });
  const calendarRef = useRef(null);
  const tooltipRef = useRef(null);
  const [showCodes, setShowCodes] = useState(false);
  const hideTimeout = useRef(null);

  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  useEffect(() => {
    try {
      const stored =
        localStorage.getItem("user") || sessionStorage.getItem("user");
      if (stored) {
        const user = JSON.parse(stored);
        const role = user.designation || user.userType || null;
        const normalizedRole = String(role || "").trim().toLowerCase();
        const isManagerOrAbove = [
          "admin",
          "sbu",
          "sbu head",
          "project head",
          "team head",
          "ceo",
        ].includes(normalizedRole);
        const id = user.userName || user._id || user.employeeId || null;
        const name = user.employeeName || user.name || null;
        setUserRole(role);
        setUserId(id);
        setUserName(name);
        setTeamHead(user.teamHead || false);

        if (!isManagerOrAbove && !user.teamHead && id) {
          setSelectedEmployee(id);
          return;
        }
      }
    } catch (e) {
      console.log(e);
    }
  }, []);



  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    const days = [];

    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const prevDate = new Date(
        year,
        month - 1,
        new Date(year, month, 0).getDate() - i,
      );
      days.push({ date: prevDate, isCurrentMonth: false });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      days.push({ date: new Date(year, month, day), isCurrentMonth: true });
    }

    const remainingSlots = 42 - days.length;
    for (let day = 1; day <= remainingSlots; day++) {
      days.push({
        date: new Date(year, month + 1, day),
        isCurrentMonth: false,
      });
    }

    return days;
  };

  const formatFullDateTime = (dateStr) => {
    const date = new Date(dateStr);

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");

    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;

    const formattedTime = `${String(hours).padStart(2, "0")}:${minutes} ${ampm}`;
    return `${day}/${month}/${year} ${formattedTime}`;
  };

  const formatDateDisplay = (dateStr, time, timezone) => {
    const date = new Date(dateStr);
    let finalTime = time;

    if (!time || time.trim() === "") {
      if (timezone === 0) {
        finalTime = "00:00";
      } else if (timezone === 1) {
        finalTime = "23:59";
      }
    }

    let [hours, minutes] = finalTime.split(":").map(Number);
    date.setHours(hours, minutes, 0, 0);

    let displayHours = date.getHours();
    const ampm = displayHours >= 12 ? "PM" : "AM";
    displayHours = displayHours % 12 || 12;

    const formattedDate =
      `${String(date.getDate()).padStart(2, "0")}/` +
      `${String(date.getMonth() + 1).padStart(2, "0")}/` +
      `${date.getFullYear()}`;
    const formattedTime =
      `${String(displayHours).padStart(2, "0")}:` +
      `${String(minutes).padStart(2, "0")} ${ampm}`;

    return `${formattedDate} ${formattedTime}`;
  };

  const getTaskColor = (isCompleted, completionInfo, status) => {
    if (isCompleted && completionInfo) {
      if (completionInfo.status === "ON_TIME") {
        return {
          bg: "bg-[#22c55e]",
          border: "border-[#22c55e]",
          text: "text-white",
        };
      } else if (completionInfo.status === "DELAYED") {
        return {
          bg: "bg-[#eab308]",
          border: "border-[#eab308]",
          text: "text-white",
        };
      }
    }

    switch (status) {
      case "Under Review":
      case "underReview":
        return {
          bg: "bg-purple-600",
          border: "border-purple-600",
          text: "text-white",
        };
      case "In Progress":
        return {
          bg: "bg-[#6366f1]",
          border: "border-[#6366f1]",
          text: "text-white",
        };
      case "Not Started":
        return {
          bg: "bg-[#d1d5db]",
          border: "border-[#d1d5db]",
          text: "text-gray-800",
        };
      case "Overdue":
        return {
          bg: "bg-[#ef4444]",
          border: "border-[#ef4444]",
          text: "text-white",
        };
      case "Hold":
        return {
          bg: "bg-teal-600",
          border: "border-teal-600",
          text: "text-white",
        };
      case "Cancelled":
        return {
          bg: "bg-slate-600",
          border: "border-slate-600",
          text: "text-white",
        };
      default:
        return {
          bg: "bg-[#d1d5db]",
          border: "border-[#d1d5db]",
          text: "text-gray-800",
        };
    }
  };

  const navigateMonth = (direction) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setCurrentDate(newDate);
  };

  const [showAllocationView, setShowAllocationView] = useState(false);
  const [allocationFromDate, setAllocationFromDate] = useState(() => {
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  });
  const [allocationToDate, setAllocationToDate] = useState(() => {
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  });
  const [allocationLoading, setAllocationLoading] = useState(false);
  const [allocationData, setAllocationData] = useState({});
  const [startedByEmployee, setStartedByEmployee] = useState({});
  const [overdueByEmployee, setOverdueByEmployee] = useState({});
  const [collapsedAllocEmp, setCollapsedAllocEmp] = useState({});
  const [allocSearch, setAllocSearch] = useState("");
  const [allocFilter, setAllocFilter] = useState("all"); // "all" | "started" | "not_started" | "has_free"
  const [excludedDays, setExcludedDays] = useState([0]); // 0 = Sunday excluded by default
  const [showExcludeMenu, setShowExcludeMenu] = useState(false);

  const toggleAllocEmp = (empId) => {
    setCollapsedAllocEmp((prev) => ({ ...prev, [empId]: !prev[empId] }));
  };

  const formatShortDateIST = (val) => {
    if (!val) return "-";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const getFreeDateSummary = (empTasks, fromIso, toIso) => {
    if (!fromIso || !toIso) return null;
    const toIstIso = (dt) => {
      if (!dt) return null;
      const d = new Date(dt);
      if (Number.isNaN(d.getTime())) return null;
      return new Date(d.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    };
    const freeDays = [];
    let cur = new Date(fromIso + "T00:00:00Z");
    const end = new Date(toIso + "T00:00:00Z");
    while (cur <= end) {
      if (!excludedDays.includes(cur.getUTCDay())) {
        const iso = cur.toISOString().slice(0, 10);
        const covered = empTasks.some((t) => {
          const s = toIstIso(t.startDate);
          const e = toIstIso(t.endDate) || s;
          return s && iso >= s && iso <= e;
        });
        if (!covered) freeDays.push(iso);
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    if (freeDays.length === 0) return null;
    const fmt = (iso) => iso.split("-").reverse().slice(0, 2).join("/");
    if (freeDays.length === 1) return `${fmt(freeDays[0])} (1d)`;
    return `${fmt(freeDays[0])} - ${fmt(freeDays[freeDays.length - 1])} (${freeDays.length}d)`;
  };

  const fetchAllocationForRange = async (fromD, toD) => {
    if (!fromD) return;
    setAllocationLoading(true);
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/tasks/today-summary?fromDate=${encodeURIComponent(
          fromD,
        )}&toDate=${encodeURIComponent(toD || fromD)}`,
      );
      const json = await res.json();
      if (json.success) {
        setAllocationData(json.data || {});
        setStartedByEmployee(json.startedByEmployee || {});
        setOverdueByEmployee(json.overdueByEmployee || {});
      }
    } catch (err) {
      console.error("Failed to fetch allocation:", err);
    } finally {
      setAllocationLoading(false);
    }
  };

  const openTodayAllocation = () => {
    const next = !showAllocationView;
    setShowAllocationView(next);
    if (next) {
      fetchAllocationForRange(allocationFromDate, allocationToDate);
    }
  };

  const activeOnlyEmployees = (employees || []).filter(
    (e) => !e.working_status || e.working_status === "Active",
  );

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const handleTaskHover = (e, item) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fallbackWidth = 320;
    const fallbackHeight = 220;

    const tooltipHeight =
      (tooltipRef.current && tooltipRef.current.offsetHeight) || fallbackHeight;
    const tooltipWidth =
      (tooltipRef.current && tooltipRef.current.offsetWidth) || fallbackWidth;

    const padding = 10;
    const gap = 10;

    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;
    const spaceRight = window.innerWidth - rect.right - gap;
    const spaceLeft = rect.left - gap;

    const placeBelow = spaceBelow >= tooltipHeight + padding;
    const placeAbove = spaceAbove >= tooltipHeight + padding;

    let verticalMode;
    if (placeBelow) {
      verticalMode = "below";
    } else if (placeAbove) {
      verticalMode = "above";
    } else {
      verticalMode = spaceBelow >= spaceAbove ? "below" : "above";
    }

    const placeRight = spaceRight >= tooltipWidth + padding;
    const placeLeft = spaceLeft >= tooltipWidth + padding;

    let horizontalMode;
    if (placeRight) {
      horizontalMode = "right";
    } else if (placeLeft) {
      horizontalMode = "left";
    } else {
      horizontalMode = spaceRight >= spaceLeft ? "right" : "left";
    }

    let finalX, finalY;
    let placeMode;

    if (horizontalMode === "right") {
      finalX = rect.right + gap;
    } else {
      finalX = rect.left - gap - tooltipWidth;
    }

    if (verticalMode === "below") {
      finalY = rect.bottom + gap;
    } else {
      finalY = rect.top - gap - tooltipHeight;
    }

    finalX = Math.max(
      padding,
      Math.min(finalX, window.innerWidth - tooltipWidth - padding),
    );
    finalY = Math.max(
      padding,
      Math.min(finalY, window.innerHeight - tooltipHeight - padding),
    );

    if (verticalMode === "below" && horizontalMode === "right") {
      placeMode = "br";
    } else if (verticalMode === "above" && horizontalMode === "right") {
      placeMode = "tr";
    } else if (verticalMode === "below" && horizontalMode === "left") {
      placeMode = "bl";
    } else {
      placeMode = "tl";
    }

    setTooltipPosition({ x: finalX, y: finalY, placeMode });
    setHoveredTask(item);
  };

  const handleTaskLeave = () => {
    setHoveredTask(null);
  };

  const days = getDaysInMonth(currentDate);
  const weekRows = [];
  for (let i = 0; i < days.length; i += 7) {
    weekRows.push(days.slice(i, i + 7));
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const displayItems = tasks.flatMap((task) => {
    if (task.activities && task.activities.length > 0) {
      return task.activities.map((activity) => ({
        ...activity,
        type: "activity",
        taskName: activity.activityName,
        percentage: activity.percentage || 0,
        project: task.project,
        parentTask: task.taskName,
        isCompleted: activity.isComplete,
        taskStatus: activity.calculatedStatus,
        completionInfo: activity.completionInfo,
        activityStartDate: activity.startDate,
        activityEndDate: activity.endDate,
        taskDescription: activity.description,
        activityStartTime: activity.startTime,
        activityEndTime: activity.endTime,
      }));
    } else {
      return [
        {
          ...task,
          type: "task",
          percentage: task.taskPercentage,
          isCompleted: task.isComplete,
          completionInfo: task.completionInfo,
          correctionZone: task.correctionZone,
        },
      ];
    }
  });

  const normalizeDateOnly = (val) => {
    if (!val) return null;
    if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
      const [y, m, d] = val.trim().split("-").map(Number);
      return new Date(y, m - 1, d);
    }
    const d = new Date(val);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };

  const isTaskOnDate = (item, date) => {
    const startDateField =
      item.type === "activity" ? "activityStartDate" : "startDate";
    const endDateField =
      item.type === "activity" ? "activityEndDate" : "endDate";

    const taskStart = normalizeDateOnly(item[startDateField]);
    const taskEnd = normalizeDateOnly(item[endDateField]);
    if (!taskStart || !taskEnd) return false;
    const checkDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

    return checkDate >= taskStart && checkDate <= taskEnd;
  };

  const getTasksForDate = (date) => {
    return displayItems.filter((item) => isTaskOnDate(item, date));
  };

  function CustomSelect({ employees, selectedEmployee, setSelectedEmployee }) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const selectRef = useRef(null);

    useEffect(() => {
      const handleClickOutside = (event) => {
        if (selectRef.current && !selectRef.current.contains(event.target)) {
          setOpen(false);
        }
      };

      document.addEventListener("mousedown", handleClickOutside);
    
  return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const [activeTab, setActiveTab] = useState("Active");

    const isEmployeeActive = (emp) => {
      const status = (emp.working_status || "").trim().toLowerCase();
      return status === "working" || status === "active" || status === "";
    };

    const activeEmployees = employees.filter((emp) => isEmployeeActive(emp));
    const inactiveEmployees = employees.filter((emp) => !isEmployeeActive(emp));

    const currentTabEmployees = activeTab === "Active" ? activeEmployees : inactiveEmployees;

    const filteredEmployees = currentTabEmployees.filter((emp) =>
      emp.employee_name.toLowerCase().includes(search.toLowerCase()),
    );

  
  return (
      <div ref={selectRef} className="relative w-fit text-[1.1vw]">
        <div
          onClick={() => setOpen(!open)}
          className="bg-white cursor-pointer flex items-center justify-between w-fit px-[1vw] py-[0.5vw]"
        >
          <span className="text-gray-800 text-[0.9vw] truncate">
            {employees.find(
              (e) =>
                e.employee_id === selectedEmployee ||
                (e.intern_id && e.intern_id === selectedEmployee)
            )?.employee_name || "Select Employee"}
          </span>

          <ChevronDown
            className={`ml-[1.2vw] h-[1.1vw] w-[1.1vw] transition-transform duration-300 ${
              open ? "rotate-180" : "rotate-0"
            }`}
          />
        </div>

        {open && (
          <div className="absolute right-[0vw] mt-[0.4vw] w-[16.5vw] p-[0.3vw] bg-white shadow-lg rounded-lg border border-gray-200 z-50 overflow-hidden animate-fadeIn">
            <div className="flex items-center px-[0.4vw] py-[0.2vw] rounded-full border-b border-gray-200 bg-gray-100">
              <Search className="w-[1vw] h-[1vw] text-gray-500 mr-[0.7vw]" />
              <input
                type="text"
                placeholder="Search employee"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent outline-none text-[0.9vw] text-gray-700"
              />
            </div>

            {/* Active / Inactive Tabs */}
            <div className="flex border-b border-gray-200 mt-[0.3vw]">
              <button
                type="button"
                onClick={() => setActiveTab("Active")}
                className={`flex-1 text-center py-[0.25vw] text-[0.8vw] font-medium transition-colors cursor-pointer flex items-center justify-center gap-[0.3vw] ${
                  activeTab === "Active"
                    ? "text-blue-600 border-b-2 border-blue-600 font-semibold"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                <span>Active</span>
                <span
                  className={`text-[0.65vw] px-[0.35vw] py-[0.05vw] rounded-full font-bold ${
                    activeTab === "Active"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {activeEmployees.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("Inactive")}
                className={`flex-1 text-center py-[0.25vw] text-[0.8vw] font-medium transition-colors cursor-pointer flex items-center justify-center gap-[0.3vw] ${
                  activeTab === "Inactive"
                    ? "text-blue-600 border-b-2 border-blue-600 font-semibold"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                <span>Inactive</span>
                <span
                  className={`text-[0.65vw] px-[0.35vw] py-[0.05vw] rounded-full font-bold ${
                    activeTab === "Inactive"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {inactiveEmployees.length}
                </span>
              </button>
            </div>

            <div className="max-h-[20vw] overflow-y-auto mt-[0.2vw]">
              {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => (
                  <div
                    key={employee.employee_id}
                    onClick={() => {
                      setSelectedEmployee(employee.employee_id);
                      setOpen(false);
                      setSearch("");
                    }}
                    className="cursor-pointer hover:bg-blue-100 text-gray-800 text-[0.9vw] border-b border-gray-200 px-[0.4vw] rounded-[0.2vw] py-[0.3vw] flex items-center gap-[0.5vw]"
                  >
                    <div className="relative w-[1.6vw] h-[1.6vw]">
                      {employee.profile_url ? (
                        <img
                          src={`${import.meta.env.VITE_API_BASE_URL1}${
                            employee.profile_url
                          }`}
                          alt="profile"
                          className="w-full h-full rounded-full object-cover"
                          onError={(e) => {
                            e.target.style.display = "none";
                            if (e.target.nextSibling) {
                              e.target.nextSibling.style.display = "flex";
                            }
                          }}
                        />
                      ) : null}
                      <div
                        className={`${
                          employee.profile_url ? "hidden" : "flex"
                        } absolute inset-0 bg-blue-500 text-white rounded-full items-center justify-center font-medium text-[0.9vw]`}
                      >
                        {employee.employee_name?.[0]?.toUpperCase() || "?"}
                      </div>
                    </div>
                    <span>{employee.employee_name}</span>
                  </div>
                ))
              ) : (
                <div className="text-gray-500 text-[0.9vw] p-2 text-center">
                  No {activeTab.toLowerCase()} employees found
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }




  const normalizedUserRole = String(userRole || "").trim().toLowerCase();
  const canViewAllocation =
    Boolean(teamHead) ||
    [
      "admin",
      "sbu",
      "sbu head",
      "project head",
      "team head",
      "ceo",
    ].includes(normalizedUserRole);
  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white rounded-[1vw] shadow-sm px-[0.5vw] py-[0.2vw] mb-[0.5vw] flex items-center justify-between">
        <div className="flex items-center gap-[1.2vw]">
          {/* Codes legend */}
          <div className="relative">
            <button
              className="bg-white flex items-center gap-2 px-[0.6vw] py-[0.2vw] text-[0.8vw] bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 transition-colors border cursor-pointer"
              onMouseEnter={() => {
                setShowCodes(true);
                if (hideTimeout.current) clearTimeout(hideTimeout.current);
              }}
              onMouseLeave={() => {
                hideTimeout.current = setTimeout(() => {
                  setShowCodes(false);
                }, 500);
              }}
            >
              <span className="w-[0.7vw] h-[0.7vw] rounded-full bg-red-500" />
              Codes
            </button>

            {showCodes && (
              <div className="absolute flex text-gray-700 flex-col gap-[0.5vw] mt-[0.3vw] py-[0.6vw] px-[0.7vw] bg-white border border-[#d1d5db] border-[0.13vw] rounded-xl shadow w-max text-[0.75vw] z-50">
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded"
                    style={{ backgroundColor: "#22c55e" }}
                  />
                  <div>Completed</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded"
                    style={{ backgroundColor: "#eab308" }}
                  />
                  <div>Delayed</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded"
                    style={{ backgroundColor: "#6366f1" }}
                  />
                  <div>In progress</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded"
                    style={{ backgroundColor: "#ef4444" }}
                  />
                  <div>Overdue</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded bg-purple-600"
                  />
                  <div>Under Review</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded bg-teal-600"
                  />
                  <div>Hold</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded bg-slate-600"
                  />
                  <div>Cancelled</div>
                </div>
                <div className="flex items-center gap-[0.3vw]">
                  <div
                    className="w-[1vw] h-[1vw] rounded"
                    style={{ backgroundColor: "#d1d5db" }}
                  />
                  <div>Not Started</div>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={goToToday}
            className="px-[0.8vw] py-[0.2vw] border text-gray-700 rounded-full hover:bg-gray-200 transition-colors text-[0.8vw] font-medium cursor-pointer"
          >
            Today
          </button>

          {canViewAllocation && (
            <button
              onClick={openTodayAllocation}
              className={`px-[0.8vw] py-[0.2vw] border rounded-full transition-colors text-[0.8vw] font-medium cursor-pointer ${
                showAllocationView
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-blue-600 text-blue-600 bg-blue-50 hover:bg-blue-100"
              }`}
            >
              {showAllocationView ? "Back to Calendar" : "Task Allocation"}
            </button>
          )}

          <div className="flex items-center justify-between rounded-full gap-[0.1vw]">
            <button
              onClick={() => navigateMonth(-1)}
              className="p-[0.3vw] hover:bg-gray-100 rounded-full transition-colors"
            >
              <ChevronLeft className="w-[1.5vw] h-[1.5vw] text-gray-500 cursor-pointer" />
            </button>
            <h2 className="text-[1vw] font-normal text-gray-700">
              {months[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
            <button
              onClick={() => navigateMonth(1)}
              className="p-[0.3vw] hover:bg-gray-100 rounded-full transition-colors"
            >
              <ChevronRight className="w-[1.5vw] h-[1.5vw] text-gray-500 cursor-pointer" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-[1vw] text-gray-700">
          {!canViewAllocation ? (
            <span></span>
          ) : employeesLoading ? (
            <div className="h-[1.8vw] w-[10vw] animate-shimmer rounded-full" />
          ) : (
            <CustomSelect
              employees={employees}
              selectedEmployee={selectedEmployee}
              setSelectedEmployee={setSelectedEmployee}
            />
          )}
        </div>
      </div>

      <div
        className="bg-white rounded-[1vw] shadow-sm overflow-hidden"
        ref={calendarRef}
      >
        {showAllocationView ? (
          <div className="p-[1.2vw] space-y-[1vw]">
            <div className="flex flex-wrap items-center justify-between gap-[0.8vw] border-b border-gray-200 pb-[0.8vw]">
              <div>
                <h3 className="text-[1.05vw] font-semibold text-gray-900">
                  Employee Task Allocation
                </h3>
                <p className="text-[0.78vw] text-gray-500">
                  Active employees with allocated tasks vs. unallocated for the selected date.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-[0.6vw]">
                <input
                  type="text"
                  placeholder="Search employee, project, task..."
                  value={allocSearch}
                  onChange={(e) => setAllocSearch(e.target.value)}
                  className="border border-gray-300 rounded-[0.5vw] px-[0.7vw] py-[0.3vw] text-[0.8vw] w-[14vw]"
                />
                <select
                  value={allocFilter}
                  onChange={(e) => setAllocFilter(e.target.value)}
                  className="border border-gray-300 rounded-[0.5vw] px-[0.6vw] py-[0.3vw] text-[0.8vw] bg-white cursor-pointer"
                >
                  <option value="all">All</option>
                  <option value="started">Started Only</option>
                  <option value="not_started">Not Started Only</option>
                  <option value="has_free">Has Free Days</option>
                </select>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowExcludeMenu((p) => !p)}
                    className="cursor-pointer border border-gray-300 rounded-[0.5vw] px-[0.6vw] py-[0.3vw] text-[0.8vw] bg-white hover:bg-gray-50"
                  >
                    Exclude Days ({excludedDays.length})
                  </button>
                  {showExcludeMenu && (
                    <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg p-2 z-50 space-y-1">
                      {[
                        { idx: 0, label: "Sunday" },
                        { idx: 1, label: "Monday" },
                        { idx: 2, label: "Tuesday" },
                        { idx: 3, label: "Wednesday" },
                        { idx: 4, label: "Thursday" },
                        { idx: 5, label: "Friday" },
                        { idx: 6, label: "Saturday" },
                      ].map((d) => (
                        <label
                          key={d.idx}
                          className="flex items-center gap-2 text-xs text-gray-800 cursor-pointer px-1 py-0.5 hover:bg-gray-50 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={excludedDays.includes(d.idx)}
                            onChange={() =>
                              setExcludedDays((prev) =>
                                prev.includes(d.idx)
                                  ? prev.filter((x) => x !== d.idx)
                                  : [...prev, d.idx],
                              )
                            }
                          />
                          <span>{d.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-[0.4vw]">
                  <label className="text-[0.8vw] font-medium text-gray-700">From:</label>
                  <input
                    type="date"
                    value={allocationFromDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAllocationFromDate(val);
                      const nextTo = !val
                        ? ""
                        : allocationToDate && allocationToDate >= val
                          ? allocationToDate
                          : val;
                      setAllocationToDate(nextTo);
                      if (val) fetchAllocationForRange(val, nextTo);
                    }}
                    className="border border-gray-300 rounded-[0.5vw] px-[0.6vw] py-[0.3vw] text-[0.8vw]"
                  />
                </div>
                <div className="flex items-center gap-[0.4vw]">
                  <label className="text-[0.8vw] font-medium text-gray-700">To:</label>
                  <input
                    type="date"
                    value={allocationToDate}
                    min={allocationFromDate || undefined}
                    disabled={!allocationFromDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAllocationToDate(val);
                      if (allocationFromDate && val) {
                        fetchAllocationForRange(allocationFromDate, val);
                      }
                    }}
                    className="border border-gray-300 rounded-[0.5vw] px-[0.6vw] py-[0.3vw] text-[0.8vw] disabled:bg-gray-100"
                  />
                </div>
              </div>
            </div>

            {allocationLoading ? (
              <div className="space-y-[0.6vw]">
                <div className="h-[2.5vw] bg-gray-200 animate-pulse rounded-[0.5vw]" />
                <div className="h-[2.5vw] bg-gray-200 animate-pulse rounded-[0.5vw]" />
                <div className="h-[2.5vw] bg-gray-200 animate-pulse rounded-[0.5vw]" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-[1vw]">
                <div className="border border-blue-200 bg-blue-50/40 rounded-[0.8vw] p-[0.9vw] space-y-[0.7vw]">
                  <h4 className="text-[0.9vw] font-semibold text-blue-900">
                    Allocated (
                    {
                      activeOnlyEmployees.filter((e) => {
                        const empTasks = allocationData[e.employee_id] || [];
                        if (empTasks.length === 0) return false;
                        const q = allocSearch.trim().toLowerCase();
                        if (q) {
                          const matchEmp =
                            (e.employee_name || "").toLowerCase().includes(q) ||
                            (e.employee_id || "").toLowerCase().includes(q);
                          const matchTask = empTasks.some(
                            (t) =>
                              (t.taskName || "").toLowerCase().includes(q) ||
                              (t.projectName || "").toLowerCase().includes(q),
                          );
                          if (!matchEmp && !matchTask) return false;
                        }
                        if (allocFilter === "started") return empTasks.some((t) => t.startedToday);
                        if (allocFilter === "not_started") return empTasks.some((t) => !t.startedToday);
                        if (allocFilter === "has_free") {
                          return Boolean(getFreeDateSummary(empTasks, allocationFromDate, allocationToDate));
                        }
                        return true;
                      }).length
                    }
                    )
                  </h4>
                  <div className="space-y-[0.6vw] max-h-[60vh] overflow-y-auto pr-[0.3vw]">
                    {activeOnlyEmployees
                      .filter((e) => {
                        const empTasks = allocationData[e.employee_id] || [];
                        if (empTasks.length === 0) return false;
                        const q = allocSearch.trim().toLowerCase();
                        if (q) {
                          const matchEmp =
                            (e.employee_name || "").toLowerCase().includes(q) ||
                            (e.employee_id || "").toLowerCase().includes(q);
                          const matchTask = empTasks.some(
                            (t) =>
                              (t.taskName || "").toLowerCase().includes(q) ||
                              (t.projectName || "").toLowerCase().includes(q),
                          );
                          if (!matchEmp && !matchTask) return false;
                        }
                        if (allocFilter === "started") {
                          return empTasks.some((t) => t.startedToday);
                        }
                        if (allocFilter === "not_started") {
                          return empTasks.some((t) => !t.startedToday);
                        }
                        if (allocFilter === "has_free") {
                          return Boolean(
                            getFreeDateSummary(empTasks, allocationFromDate, allocationToDate),
                          );
                        }
                        return true;
                      })
                      .map((emp) => {
                        const empTasks = allocationData[emp.employee_id] || [];
                        const empStarted = startedByEmployee[emp.employee_id] || [];
                        const extraStarted = empStarted.filter((entry) => {
                          const rawLabel = typeof entry === "string" ? entry : entry.label;
                          const match = String(rawLabel).match(/^(.*)\s+\(([^)]+)\)$/);
                          const sTask = (match ? match[1] : rawLabel).trim().toLowerCase();
                          return !empTasks.some(
                            (t) =>
                              String(t.taskName || "").trim().toLowerCase() === sTask ||
                              String(t.taskName || "").trim().toLowerCase().startsWith(`${sTask} —`),
                          );
                        });
                        const totalTaskCount = empTasks.length + extraStarted.length;
                        const isCollapsed = !!collapsedAllocEmp[emp.employee_id];
                      
  return (
                          <div
                            key={emp.employee_id}
                            className="bg-white border border-slate-300 rounded-[0.6vw] overflow-hidden shadow-sm"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAllocEmp(emp.employee_id)}
                              className="cursor-pointer focus:outline-none w-full px-[0.8vw] py-[0.6vw] flex items-center justify-between hover:bg-slate-50 transition-colors"
                            >
                              <div className="flex items-center gap-[0.4vw]">
                                <ChevronRight
                                  className={`w-[1vw] h-[1vw] text-gray-900 transition-transform ${
                                    isCollapsed ? "" : "rotate-90"
                                  }`}
                                />
                                <span className="text-[0.85vw] font-semibold text-gray-900">
                                  {emp.employee_name}
                                </span>
                              </div>
                              <span className="text-[0.75vw] text-slate-700 font-medium bg-slate-100 border border-slate-200 px-[0.5vw] py-[0.15vw] rounded-full">
                                {totalTaskCount} task{totalTaskCount > 1 ? "s" : ""}
                              </span>
                            </button>

                            {!isCollapsed && (
                              <div className="px-[0.8vw] pb-[0.7vw] pt-[0.5vw] border-t border-slate-200 grid grid-cols-12 gap-[0.6vw] items-stretch">
                                <div className="col-span-8 divide-y divide-slate-300">
                                  {empTasks.map((t, i) => (
                                    <div
                                      key={i}
                                      className="py-[0.6vw] first:pt-0 last:pb-0 space-y-[0.45vw]"
                                    >
                                      <div className="flex items-start justify-between gap-[0.4vw]">
                                        <div className="text-[0.78vw] text-black">
                                          <span className="font-semibold text-[#5C3A21]">Project: </span>
                                          <span className="font-semibold text-black">{t.projectName || "-"}</span>
                                        </div>
                                        <div className="flex items-center gap-[0.3vw] shrink-0">
                                          {t.startedToday && (
                                            <span className="px-[0.4vw] py-[0.1vw] text-[0.68vw] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                                              Started
                                            </span>
                                          )}
                                          <span className="px-[0.4vw] py-[0.1vw] text-[0.68vw] font-medium bg-slate-200 text-slate-800 rounded">
                                            {t.status}
                                          </span>
                                        </div>
                                      </div>
                                      <div className="text-[0.78vw] text-black">
                                        <span className="font-semibold text-[#5C3A21]">Task: </span>
                                        <span className="text-black">{t.taskName}</span>
                                      </div>
                                      <div className="flex items-center gap-[0.3vw] text-[0.72vw] font-medium">
                                        <Calendar className="w-[0.85vw] h-[0.85vw] text-[#5C3A21]" />
                                        <span className="font-semibold text-[#5C3A21]">Date:</span>
                                        <span className="text-black">
                                          {formatShortDateIST(t.startDate)} - {formatShortDateIST(t.endDate)}
                                        </span>
                                      </div>
                                      <div className="text-[0.72vw]">
                                        <span className="font-semibold text-[#5C3A21]">Assigned By: </span>
                                        <span className="text-black">{t.assignedByName || t.assignedBy || t.assigned_by || "-"}</span>
                                      </div>
                                    </div>
                                  ))}
                                  {extraStarted.map((entry, sIdx) => {
                                    const rawLabel = typeof entry === "string" ? entry : entry.label;
                                    const entryAssignedBy = typeof entry === "string" ? "" : entry.assignedBy;
                                    const match = String(rawLabel).match(/^(.*)\s+\(([^)]+)\)$/);
                                    const taskLabel = match ? match[1] : rawLabel;
                                    const projLabel = match ? match[2] : "";
                                  
  return (
                                      <div
                                        key={`started-${sIdx}`}
                                        className="py-[0.6vw] first:pt-0 last:pb-0 space-y-[0.45vw]"
                                      >
                                        <div className="flex items-start justify-between gap-[0.4vw]">
                                          <div className="text-[0.78vw] text-black">
                                            <span className="font-semibold text-[#5C3A21]">Project: </span>
                                            <span className="font-semibold text-black">{projLabel || "-"}</span>
                                          </div>
                                          <span className="px-[0.4vw] py-[0.1vw] text-[0.68vw] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded shrink-0">
                                            Started
                                          </span>
                                        </div>
                                        <div className="text-[0.78vw] text-black">
                                          <span className="font-semibold text-[#5C3A21]">Task: </span>
                                          <span className="text-black">{taskLabel}</span>
                                        </div>
                                        <div className="flex items-center gap-[0.3vw] text-[0.72vw] font-medium">
                                          <Calendar className="w-[0.85vw] h-[0.85vw] text-[#5C3A21]" />
                                          <span className="font-semibold text-[#5C3A21]">Date:</span>
                                          <span className="text-black">
                                            {formatShortDateIST(allocationFromDate)} - {formatShortDateIST(allocationToDate)}
                                          </span>
                                        </div>
                                        <div className="text-[0.72vw]">
                                          <span className="font-semibold text-[#5C3A21]">Assigned By: </span>
                                          <span className="text-black">{entryAssignedBy || "-"}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                <div className="col-span-4 border-l-2 border-slate-300 pl-[0.7vw] space-y-[0.2vw]">
                                  <div className="text-[0.72vw] font-semibold text-gray-900">
                                    Availability
                                  </div>
                                  {(() => {
                                    const freeText = getFreeDateSummary(
                                      empTasks,
                                      allocationFromDate,
                                      allocationToDate,
                                    );
                                    return freeText ? (
                                      <div className="text-[0.74vw] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-[0.35vw] px-[0.4vw] py-[0.2vw]">
                                        No task for {freeText}
                                      </div>
                                    ) : (
                                      <div className="text-[0.74vw] text-slate-700">
                                        Fully Allocated
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div className="border border-amber-200 bg-amber-50/40 rounded-[0.8vw] p-[0.9vw] space-y-[0.7vw]">
                  <h4 className="text-[0.9vw] font-semibold text-amber-900">
                    Unallocated (
                    {
                      activeOnlyEmployees.filter((e) => {
                        const empTasks = allocationData[e.employee_id] || [];
                        if (empTasks.length > 0) return false;
                        const startedList = startedByEmployee[e.employee_id] || [];
                        const q = allocSearch.trim().toLowerCase();
                        if (q) {
                          const matchEmp =
                            (e.employee_name || "").toLowerCase().includes(q) ||
                            (e.employee_id || "").toLowerCase().includes(q);
                          const matchStarted = startedList.some((s) =>
                            String(s).toLowerCase().includes(q),
                          );
                          if (!matchEmp && !matchStarted) return false;
                        }
                        if (allocFilter === "started") return startedList.length > 0;
                        if (allocFilter === "not_started") return startedList.length === 0;
                        return true;
                      }).length
                    }
                    )
                  </h4>
                  <div className="space-y-[0.5vw] max-h-[60vh] overflow-y-auto pr-[0.3vw]">
                    {activeOnlyEmployees
                      .filter((e) => {
                        const empTasks = allocationData[e.employee_id] || [];
                        if (empTasks.length > 0) return false;
                        const startedList = startedByEmployee[e.employee_id] || [];
                        const q = allocSearch.trim().toLowerCase();
                        if (q) {
                          const matchEmp =
                            (e.employee_name || "").toLowerCase().includes(q) ||
                            (e.employee_id || "").toLowerCase().includes(q);
                          const matchStarted = startedList.some((s) =>
                            String(s).toLowerCase().includes(q),
                          );
                          if (!matchEmp && !matchStarted) return false;
                        }
                        if (allocFilter === "started") return startedList.length > 0;
                        if (allocFilter === "not_started") return startedList.length === 0;
                        return true;
                      })
                      .map((emp) => {
                        const startedList = startedByEmployee[emp.employee_id] || [];
                        const overdueList = overdueByEmployee[emp.employee_id] || [];
                        const isCollapsed = !!collapsedAllocEmp[`unalloc_${emp.employee_id}`];
                      
  return (
                          <div
                            key={emp.employee_id}
                            className="bg-white border border-slate-300 rounded-[0.6vw] overflow-hidden shadow-sm"
                          >
                            <button
                              type="button"
                              onClick={() => toggleAllocEmp(`unalloc_${emp.employee_id}`)}
                              className="cursor-pointer focus:outline-none w-full px-[0.8vw] py-[0.6vw] flex items-center justify-between hover:bg-slate-50 transition-colors"
                            >
                              <div className="flex items-center gap-[0.4vw]">
                                <ChevronRight
                                  className={`w-[1vw] h-[1vw] text-gray-900 transition-transform ${
                                    isCollapsed ? "" : "rotate-90"
                                  }`}
                                />
                                <span className="text-[0.85vw] font-semibold text-gray-900">
                                  {emp.employee_name}
                                </span>
                              </div>
                              <div className="flex items-center gap-[0.4vw]">
                                <span className="text-[0.75vw] text-gray-900 font-medium">
                                  {emp.employee_id}
                                </span>
                              </div>
                            </button>
                            {!isCollapsed && (
                              <div className="px-[0.8vw] pb-[0.7vw] pt-[0.5vw] border-t border-slate-200 grid grid-cols-12 gap-[0.6vw] items-stretch">
                                <div className="col-span-8 divide-y divide-slate-300">
                                  {startedList.length > 0 ? (
                                    startedList.map((entry, sIdx) => {
                                      const rawLabel = typeof entry === "string" ? entry : entry.label;
                                      const entryAssignedBy = typeof entry === "string" ? "" : entry.assignedBy;
                                      const entryStart = typeof entry === "string" ? "" : entry.startDate || entry.taskStartDate || "";
                                      const entryEnd = typeof entry === "string" ? "" : entry.endDate || entry.taskEndDate || "";
                                      const match = String(rawLabel).match(/^(.*)\s+\(([^)]+)\)$/);
                                      const taskLabel = match ? match[1] : rawLabel;
                                      const projLabel = match ? match[2] : "";
                                    
  return (
                                        <div
                                          key={sIdx}
                                          className="py-[0.6vw] first:pt-0 last:pb-0 space-y-[0.45vw]"
                                        >
                                          <div className="flex items-start justify-between gap-[0.4vw]">
                                            <div className="text-[0.78vw] text-black">
                                              <span className="font-semibold text-[#5C3A21]">Project: </span>
                                              <span className="font-semibold text-black">{projLabel || "-"}</span>
                                            </div>
                                            <span className="px-[0.4vw] py-[0.1vw] text-[0.68vw] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded shrink-0">
                                              Started
                                            </span>
                                          </div>
                                          <div className="text-[0.78vw] text-black">
                                            <span className="font-semibold text-[#5C3A21]">Task: </span>
                                            <span className="text-black">{taskLabel}</span>
                                          </div>
                                          <div className="flex items-center gap-[0.3vw] text-[0.72vw] font-medium">
                                            <Calendar className="w-[0.85vw] h-[0.85vw] text-[#5C3A21]" />
                                            <span className="font-semibold text-[#5C3A21]">Date:</span>
                                            <span className="text-black">
                                              {entryStart || entryEnd
                                                ? `${formatShortDateIST(entryStart || entryEnd)} - ${formatShortDateIST(entryEnd || entryStart)}`
                                                : `${formatShortDateIST(allocationFromDate)} - ${formatShortDateIST(allocationToDate)}`}
                                            </span>
                                          </div>
                                          <div className="text-[0.72vw]">
                                            <span className="font-semibold text-[#5C3A21]">Assigned By: </span>
                                            <span className="text-black">{entryAssignedBy || "-"}</span>
                                          </div>
                                        </div>
                                      );
                                    })
                                  ) : (
                                    <div className="py-[0.2vw] text-[0.75vw] text-slate-500">
                                      No tasks assigned
                                    </div>
                                  )}
                                </div>
                                <div className="col-span-4 border-l-2 border-slate-300 pl-[0.7vw] space-y-[0.2vw]">
                                  <div className="text-[0.72vw] font-semibold text-gray-900">
                                    Availability
                                  </div>
                                  {(() => {
                                    const freeText = getFreeDateSummary(
                                      [],
                                      allocationFromDate,
                                      allocationToDate,
                                    );
                                    return freeText ? (
                                      <div className="text-[0.74vw] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-[0.35vw] px-[0.4vw] py-[0.2vw]">
                                        No task for {freeText}
                                      </div>
                                    ) : null;
                                  })()}
                                  {overdueList.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => toggleAllocEmp(`overdue_${emp.employee_id}`)}
                                      className="cursor-pointer focus:outline-none w-full text-left px-[0.4vw] py-[0.15vw] text-[0.72vw] font-semibold bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-[0.35vw]"
                                    >
                                      {overdueList.length} overdue
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                            {overdueList.length > 0 && collapsedAllocEmp[`overdue_${emp.employee_id}`] && (
                              <ul className="text-[0.72vw] text-amber-800 list-disc list-inside space-y-[0.15vw] max-h-[12vh] overflow-y-auto px-[0.8vw] pb-[0.6vw] pt-[0.4vw] border-t border-amber-100">
                                {overdueList.map((o, idx) => (
                                  <li key={idx}>
                                    {o.taskName}
                                    {o.projectName ? ` (${o.projectName})` : ""}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
        <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50">
          {weekDays.map((day) => (
            <div
              key={day}
              className="p-[0.8vw] text-center font-semibold text-gray-700 text-[0.85vw]"
            >
              {day}
            </div>
          ))}
        </div>

        {loading ? (
          <CalendarSkeleton />
        ) : !selectedEmployee ? (
          <div className="p-[3vw] text-center text-gray-500 min-h-[77vh] flex flex-col justify-center items-center">
            <User className="w-[3vw] h-[3vw] mx-auto mb-[0.5vw] opacity-50" />
            <div className="text-[0.9vw]">
              Please select an employee to view their tasks
            </div>
          </div>
        ) : (
          <div className="relative min-h-[77vh] max-h-[77vh] overflow-y-auto">
            {weekRows.map((week, weekIndex) => (
              <div
                key={weekIndex}
                className="grid grid-cols-7"
                style={{ minHeight: "11vh" }}
              >
                {week.map(({ date, isCurrentMonth }, dayIndex) => {
                  const isToday = date.toDateString() === today.toDateString();
                  const tasksForDate = isCurrentMonth
                    ? getTasksForDate(date)
                    : [];

                
  return (
                    <div
                      key={`${weekIndex}-${dayIndex}`}
                      className={`border-b border-r border-gray-200 p-[0.5vw] relative flex flex-col ${
                        !isCurrentMonth ? "bg-gray-50" : "bg-white"
                      } ${dayIndex === 6 ? "border-r-0" : ""}`}
                      style={{ minHeight: "18vh" }}
                    >
                      <div className="relative z-20 text-[0.85vw] font-medium mb-[0.3vw] inline-flex">
                        <div
                          className={`${
                            isToday
                              ? "bg-blue-600 text-white w-[1.8vw] h-[1.8vw] rounded-full flex items-center justify-center"
                              : !isCurrentMonth
                                ? "text-gray-400"
                                : "text-gray-700"
                          }`}
                        >
                          {date.getDate()}
                        </div>
                      </div>

                      <div className="flex flex-col gap-[0.3vw] overflow-hidden flex-1">
                        {tasksForDate.slice(0, 3).map((item, index) => {
                          const colors = getTaskColor(
                            item.isCompleted,
                            item.completionInfo,
                            item.taskStatus,
                          );

                        
  return (
                            <div
                              key={`${item.taskId || item.id}-${index}`}
                              className={`${colors.bg} ${colors.border} ${colors.text} border-l-4 rounded-full px-[0.5vw] py-[0.3vw] text-[0.75vw] font-medium shadow-sm hover:shadow-md transition-all cursor-pointer z-10 truncate`}
                              onMouseEnter={(e) => handleTaskHover(e, item)}
                              onMouseLeave={handleTaskLeave}
                              title={item.taskName}
                            >
                              {item.taskName}
                            </div>
                          );
                        })}

                        {tasksForDate.length > 3 && (
                          <div className="text-[0.65vw] text-gray-600 px-[0.4vw]">
                            +{tasksForDate.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
          </>
        )}
      </div>

      {hoveredTask && (
        <div
          ref={tooltipRef}
          className="fixed bg-gray-50 rounded-[0.8vw] shadow-xl border border-gray-400 px-[0.7vw] py-[0.4vw] z-[100]"
          style={{
            left: `${tooltipPosition.x}px`,
            top: `${tooltipPosition.y}px`,
            width: "18vw",
            minWidth: "18vw",
            maxWidth: "18vw",
          }}
          onMouseEnter={(e) => e.stopPropagation()}
          onMouseLeave={handleTaskLeave}
        >
          <div className="space-y-[0.6vw] text-[0.8vw]">
            <div className="bg-blue-50 px-[0.5vw] py-[0.3vw] rounded-[0.4vw] flex items-center gap-[0.5vw]">
              <span className="font-medium text-gray-700">Project {":-"}</span>
              <div className="text-gray-600 mt-[0.2vw] break-words">
                {hoveredTask.project?.projectName}
              </div>
            </div>

            {hoveredTask.type === "activity" && (
              <div className="text-[0.75vw] text-gray-600 mb-[0.6vw] bg-blue-50 px-[0.5vw] py-[0.3vw] rounded-[0.4vw]">
                <span className="font-medium">Task</span>
                {":-"}
                {hoveredTask.parentTask}
              </div>
            )}

            <div className="text-[0.75vw] text-gray-600 mb-[0.6vw] bg-blue-50 px-[0.5vw] py-[0.3vw] rounded-[0.4vw]">
              <span className="font-medium">
                {hoveredTask.type === "activity" ? "Activity" : "Task"} {":-"}
              </span>
              {hoveredTask.taskName}
            </div>

            <div className="bg-blue-50 px-[0.5vw] py-[0.3vw] rounded-[0.4vw] flex flex-col justify-center gap-[0.5vw]">
              <div className="flex items-center gap-[0.7vw]">
                <span className="font-medium text-gray-700">Start {":-"}</span>
                <div className="text-gray-600 mt-[0.2vw]">
                  {formatDateDisplay(
                    hoveredTask.type === "activity"
                      ? hoveredTask.activityStartDate
                      : hoveredTask.startDate,
                    hoveredTask.type === "activity"
                      ? hoveredTask.activityStartTime
                      : hoveredTask.startTime,
                    0,
                  )}
                </div>
              </div>
              <div className="flex items-center gap-[0.7vw]">
                <span className="font-medium text-gray-700">End {":-"}</span>
                <div className="text-gray-600 mt-[0.2vw]">
                  {formatDateDisplay(
                    hoveredTask.type === "activity"
                      ? hoveredTask.activityEndDate
                      : hoveredTask.endDate,
                    hoveredTask.type === "activity"
                      ? hoveredTask.activityEndTime
                      : hoveredTask.endTime,
                    1,
                  )}
                </div>
              </div>
            </div>

            {hoveredTask.taskDescription && (
              <div className="bg-blue-50 px-[0.5vw] py-[0.3vw] rounded-[0.4vw] flex items-center gap-[0.5vw]">
                <span className="font-medium text-gray-700">
                  Description {":-"}
                </span>
                <p className="text-gray-600 mt-[0.2vw] text-[0.75vw] break-words">
                  {hoveredTask.taskDescription}
                </p>
              </div>
            )}

            <div className="bg-blue-50 px-[0.5vw] py-[0.3vw] rounded-[0.4vw] flex items-center gap-[0.5vw]">
              <span className="font-medium text-gray-700 block mb-[0.3vw]">
                Progress {":-"}
              </span>
              <div className="flex items-center gap-[0.5vw]">
                <div className="flex-1 bg-gray-200 rounded-full h-[0.7vw] min-w-[7vw]">
                  <div
                    className="h-full rounded-full transition-all bg-blue-500"
                    style={{ width: `${hoveredTask.percentage || 0}%` }}
                  />
                </div>
                <span className="text-[0.85vw] font-normal text-gray-700 min-w-[2.5vw]">
                  {hoveredTask.percentage || 0}%
                </span>
              </div>
            </div>

            {hoveredTask.isCompleted && hoveredTask.completionInfo && (
              <div
                className={`rounded-[0.4vw] text-[0.75vw] px-[0.6vw] py-[0.3vw] ${
                  hoveredTask.completionInfo.status === "ON_TIME"
                    ? "bg-emerald-50 border-l-4 border-emerald-500"
                    : "bg-yellow-50 border-l-4 border-yellow-500"
                }`}
              >
                <div className="text-gray-700">
                  <span>
                    Completed At :{" "}
                    {formatFullDateTime(
                      hoveredTask.completionInfo.completedDate,
                    )}
                  </span>
                  {hoveredTask.completionInfo.status === "ON_TIME" ? (
                    <div>
                      Completed {hoveredTask.completionInfo.daysEarly} days
                      early
                    </div>
                  ) : (
                    <div>
                      Completed {hoveredTask.completionInfo.daysLate} days late
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeCalendar;
