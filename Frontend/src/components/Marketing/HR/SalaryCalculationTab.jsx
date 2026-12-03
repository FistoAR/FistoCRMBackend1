import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Calendar, ArrowLeft, Eye, User, Search, RotateCcw, ChevronLeft, ChevronRight, Download, ChevronDown, FileText, FileSpreadsheet, ArrowUpDown } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { MONTHS } from "./utils.jsx";
import SalaryModal from "./SalaryModal.jsx";
import Notification from "../../ToastProp.jsx";
import fistoLogo from "../../../assets/Fisto Logo.png";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL1 = import.meta.env.VITE_API_BASE_URL1;

const SalaryCalculationTab = ({
  loading: externalLoading,
  setLoading: externalSetLoading,
  selectedMonthYear: externalSelectedMonthYear,
  setSelectedMonthYear: externalSetSelectedMonthYear,
  handleViewEmployee: externalHandleViewEmployee,
  showToast: externalShowToast,
  refreshTrigger,
}) => {
  const [internalLoading, setInternalLoading] = useState(false);
  const [internalSelectedMonthYear, setInternalSelectedMonthYear] = useState({
    month: null,
    year: null,
  });
  const [salaryView, setSalaryView] = useState("months");
  const [employeeSalaries, setEmployeeSalaries] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [editingLeave, setEditingLeave] = useState({}); // Track which cell is being edited
  const [designation, setDesignation] = useState("");
  const [sortBy, setSortBy] = useState("doj-asc");
  const [reportsSortBy, setReportsSortBy] = useState("doj-asc");

  // Tab State: "salary" | "reports" | "employeeSalary"
  const [searchParams, setSearchParams] = useSearchParams();
  const validTabs = ["salary", "reports", "employeeSalary"];
  const initialTab = validTabs.includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "salary";
  const [activeTab, setActiveTabState] = useState(initialTab);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams({ tab }, { replace: true });
  };

  useEffect(() => {
    const urlTab = searchParams.get("tab");
    if (validTabs.includes(urlTab) && urlTab !== activeTab) {
      setActiveTabState(urlTab);
    }
  }, [searchParams]);

  // Employee Basic Pay State
  const [basicPayEmployees, setBasicPayEmployees] = useState([]);
  const [loadingBasicPay, setLoadingBasicPay] = useState(false);
  const [basicPayInputs, setBasicPayInputs] = useState({});
  const [savingBasicPayId, setSavingBasicPayId] = useState(null);
  const [basicPaySearch, setBasicPaySearch] = useState("");
  const [basicPayDeptFilter, setBasicPayDeptFilter] = useState("all");
  const [basicPaySort, setBasicPaySort] = useState({
    key: "join_date",
    direction: "asc",
  });
  const [historyModalEmp, setHistoryModalEmp] = useState(null);

  const handleBasicPaySort = (key) => {
    setBasicPaySort((prev) => ({
      key,
      direction:
        prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };
  const [deletingHistoryId, setDeletingHistoryId] = useState(null);

  const fetchEmployeeBasicPay = async () => {
    setLoadingBasicPay(true);
    try {
      const res = await fetch(`${API_BASE_URL}/salary-calculation/employee-basic-pay`);
      const data = await res.json();
      if (data.success) {
        setBasicPayEmployees(data.employees || []);
        const inputs = {};
        (data.employees || []).forEach((emp) => {
          inputs[emp.employee_id] = emp.basic_pay || "";
        });
        setBasicPayInputs(inputs);
      }
    } catch (err) {
      console.error("Failed to fetch employee basic pay:", err);
    } finally {
      setLoadingBasicPay(false);
    }
  };

  useEffect(() => {
    fetchEmployeeBasicPay();
  }, []);

  const defaultBasicPayMap = useMemo(() => {
    const map = {};
    basicPayEmployees.forEach((emp) => {
      map[emp.employee_id] = emp.basic_pay || 0;
    });
    return map;
  }, [basicPayEmployees]);

  const handleSaveBasicPay = async (empId) => {
    const val = basicPayInputs[empId];
    if (val === "" || val === undefined || isNaN(Number(val)) || Number(val) < 0) {
      triggerToast("Error", "Please enter a valid basic pay amount");
      return;
    }
    setSavingBasicPayId(empId);
    try {
      const userData = sessionStorage.getItem("user") || localStorage.getItem("user");
      const currentUser = userData ? JSON.parse(userData) : {};
      const res = await fetch(`${API_BASE_URL}/salary-calculation/employee-basic-pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: empId,
          basic_pay: Number(val),
          updated_by: currentUser.employeeName || currentUser.userName || "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to save basic pay");
      }
      triggerToast("Success", "Basic pay saved successfully");
      await fetchEmployeeBasicPay();
    } catch (err) {
      triggerToast("Error", err.message || "Failed to save basic pay");
    } finally {
      setSavingBasicPayId(null);
    }
  };

  const handleDeleteBasicPayHistory = async (historyId) => {
    setDeletingHistoryId(historyId);
    try {
      const res = await fetch(
        `${API_BASE_URL}/salary-calculation/employee-basic-pay/history/${historyId}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to delete history");
      }
      triggerToast("Success", "History entry deleted");
      setHistoryModalEmp((prev) =>
        prev
          ? {
              ...prev,
              history: prev.history.filter((h) => h.id !== historyId),
            }
          : null,
      );
      await fetchEmployeeBasicPay();
    } catch (err) {
      triggerToast("Error", err.message || "Failed to delete history");
    } finally {
      setDeletingHistoryId(null);
    }
  };

  // Helper for previous completed month (e.g. Current = July 2026 -> "2026-06")
  const getPreviousCompletedMonthYearString = () => {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth(); // 0 is Jan, prev month for Jan is 12 (Dec) of prev year
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    const monthStr = String(month).padStart(2, "0");
    return `${year}-${monthStr}`;
  };

  const defaultFromDate = getPreviousCompletedMonthYearString();

  // Reports Employee Lists
  const [reportsActiveEmployees, setReportsActiveEmployees] = useState([]);
  const [reportsInactiveEmployees, setReportsInactiveEmployees] = useState([]);
  const [reportsData, setReportsData] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  // Reports Filter Inputs
  const [selectedActiveEmpFilter, setSelectedActiveEmpFilter] = useState("all");
  const [selectedInactiveEmpFilter, setSelectedInactiveEmpFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Applied Filters State (Persisted across pagination and exports)
  const [appliedFilters, setAppliedFilters] = useState({
    activeEmp: "all",
    inactiveEmp: "all",
    fromDate: "",
    toDate: "",
  });

  // Reports Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 10;

  // Export Menu State
  const [showExportMenu, setShowExportMenu] = useState(false);

  const getFormattedCurrentTimestamp = () => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    const month = monthNames[now.getMonth()];
    const year = now.getFullYear();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const strHours = String(hours).padStart(2, "0");
    return `${day} ${month} ${year} ${strHours}:${minutes} ${ampm}`;
  };

  const getFilterDisplayInfo = (filters, activeList, inactiveList) => {
    let empDisplay = "All Active Employees";
    if (filters.activeEmp && filters.activeEmp !== "all") {
      const foundEmp = activeList.find((e) => e.employee_id === filters.activeEmp);
      empDisplay = foundEmp
        ? `${foundEmp.employee_name} (${foundEmp.employee_id})`
        : filters.activeEmp;
    } else if (filters.inactiveEmp && filters.inactiveEmp !== "all") {
      const foundEmp = inactiveList.find((e) => e.employee_id === filters.inactiveEmp);
      empDisplay = foundEmp
        ? `${foundEmp.employee_name} (${foundEmp.employee_id}) (Inactive)`
        : `${filters.inactiveEmp} (Inactive)`;
    }

    const formatMonthYearStr = (ymStr) => {
      if (!ymStr) return "";
      const [y, m] = ymStr.split("-");
      const mIdx = parseInt(m, 10) - 1;
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      return `${monthNames[mIdx]} ${y}`;
    };

    const fromStr = formatMonthYearStr(filters.fromDate);
    const toStr = formatMonthYearStr(filters.toDate);

    let dateRangeDisplay = "All Months";
    if (fromStr && toStr) {
      dateRangeDisplay = `From: ${fromStr} | To: ${toStr}`;
    } else if (fromStr) {
      dateRangeDisplay = `${fromStr} only`;
    }

    return {
      empDisplay,
      fromStr: fromStr || "-",
      toStr: toStr || "-",
      dateRangeDisplay,
      hasDateFilter: Boolean(fromStr || toStr),
    };
  };

  const loadImage = (src) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  };

  const exportToPDF = async () => {
    if (!reportsData || reportsData.length === 0) {
      triggerToast("Warning", "No data available to export.");
      return;
    }

    const logoImg = await loadImage(fistoLogo);
    // Landscape A4 orientation
    const doc = new jsPDF("l", "pt", "a4");
    const timestampStr = getFormattedCurrentTimestamp();
    const filterInfo = getFilterDisplayInfo(appliedFilters, reportsActiveEmployees, reportsInactiveEmployees);

    const head = [
      [
        "S.No",
        "Employee ID",
        "Employee Name",
        "Designation",
        "Job Role",
        "Month",
        "Total Leave Days",
        "Paid Leave Days",
        "Unpaid Leave",
        "Salary",
      ],
    ];

    let pdfSNo = 1;
    const body = [];

    sortedReportsData.forEach((emp, index) => {
      if (index > 0) {
        const prev = sortedReportsData[index - 1];
        const prevKey = `${prev.month}-${prev.year}`;
        const currKey = `${emp.month}-${emp.year}`;
        if (prevKey !== currKey) {
          body.push(["", "", "", "", "", "", "", "", "", ""]);
        }
      }

      const totalLeave = emp.salaryData?.totalLeaveDays ?? 0;
      const paidLeave = emp.salaryData?.paidLeaveDays ?? 0;
      const unpaidLeave = Math.max(0, totalLeave - paidLeave);

      body.push([
        pdfSNo++,
        emp.employeeId || "-",
        emp.employeeName || "-",
        emp.designation || "-",
        emp.jobRole || "On Role",
        emp.month && emp.year
          ? `${MONTHS.find((m) => m.value === emp.month)?.label || ""} ${emp.year}`
          : "-",
        totalLeave,
        paidLeave,
        unpaidLeave,
        emp.hasSalary && emp.salaryData?.totalSalary !== undefined
          ? `Rs. ${emp.salaryData.totalSalary.toLocaleString("en-IN")}`
          : "Not Added",
      ]);
    });

    autoTable(doc, {
      head: head,
      body: body,
      startY: 110,
      margin: { top: 110, bottom: 40, left: 30, right: 30 },
      tableWidth: "auto",
      theme: "grid",
      styles: {
        cellPadding: { top: 7, bottom: 7, left: 6, right: 6 },
        valign: "middle",
        lineWidth: 0.5,
        lineColor: [209, 213, 219], // soft gray-300 border
      },
      headStyles: {
        fillColor: [226, 235, 255],
        textColor: [30, 41, 59],
        fontStyle: "bold",
        fontSize: 9,
        halign: "center",
        cellPadding: { top: 8, bottom: 8, left: 6, right: 6 },
        lineWidth: 0.5,
        lineColor: [186, 203, 236], // crisp border matching the header tone
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [51, 65, 85],
        cellPadding: { top: 8.5, bottom: 8.5, left: 6, right: 6 },
        minCellHeight: 24,
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 40 },
        1: { halign: "center", cellWidth: 80 },
        2: { halign: "left" },
        3: { halign: "left" },
        4: { halign: "center", cellWidth: 75 },
        5: { halign: "center", cellWidth: 90 },
        6: { halign: "center", cellWidth: 70 },
        7: { halign: "center", cellWidth: 65 },
        8: { halign: "center", cellWidth: 65 },
        9: {
          halign: "left",
          cellWidth: 95,
          cellPadding: { left: 22, right: 6, top: 8.5, bottom: 8.5 },
        },
      },
      didDrawPage: (data) => {
        const pageWidth = doc.internal.pageSize.width;
        const pageHeight = doc.internal.pageSize.height;

        // Top Banner background
        doc.setFillColor(248, 250, 252);
        doc.rect(0, 0, pageWidth, 100, "F");

        // Top Left: Company Logo
        if (logoImg) {
          try {
            doc.addImage(logoImg, "PNG", 30, 12, 85, 30);
          } catch (e) {
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(71, 85, 105);
            doc.text("FIST-O CRM", 30, 28);
          }
        } else {
          doc.setFontSize(11);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(71, 85, 105);
          doc.text("FIST-O CRM", 30, 28);
        }

        // Center Title
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(37, 99, 235);
        doc.text("Salary Report", pageWidth / 2, 30, { align: "center" });

        // Right Timestamp block
        doc.setFontSize(9.5);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 116, 139);
        doc.text("Generated On:", pageWidth - 30, 25, { align: "right" });
        doc.setFont("helvetica", "bold");
        doc.setTextColor(51, 65, 85);
        doc.text(timestampStr, pageWidth - 30, 38, { align: "right" });

        // Line separator
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(1);
        doc.line(30, 48, pageWidth - 30, 48);

        // Applied Filters Section
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(30, 41, 59);
        doc.text("Employee  : ", 30, 66);
        doc.setFont("helvetica", "normal");
        doc.text(filterInfo.empDisplay, 95, 66);

        if (filterInfo.hasDateFilter) {
          doc.setFont("helvetica", "bold");
          doc.text("From          : ", 30, 80);
          doc.setFont("helvetica", "normal");
          doc.text(filterInfo.fromStr, 95, 80);

          if (filterInfo.toStr !== "-") {
            doc.setFont("helvetica", "bold");
            doc.text("To   : ", 190, 80);
            doc.setFont("helvetica", "normal");
            doc.text(filterInfo.toStr, 220, 80);
          }
        } else {
          doc.setFont("helvetica", "bold");
          doc.text("Date Range: ", 30, 80);
          doc.setFont("helvetica", "normal");
          doc.text("All Months", 95, 80);
        }

        // Footer on every page
        const pageCount = doc.internal.getNumberOfPages();
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(148, 163, 184);

        doc.text(
          `Total Records: ${reportsData.length}  |  Generated by: CRM System`,
          30,
          pageHeight - 20
        );
        doc.text(
          `Page ${data.pageNumber} of ${pageCount}`,
          pageWidth - 30,
          pageHeight - 20,
          { align: "right" }
        );
      },
    });

    doc.save(`Salary_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
    triggerToast("Success", "PDF exported successfully");
  };

  const exportToCSV = () => {
    if (!reportsData || reportsData.length === 0) {
      triggerToast("Warning", "No data available to export.");
      return;
    }

    const timestampStr = getFormattedCurrentTimestamp();
    const filterInfo = getFilterDisplayInfo(appliedFilters, reportsActiveEmployees, reportsInactiveEmployees);

    let csvContent = `Salary Report\n\n`;
    csvContent += `Generated On: ${timestampStr}\n\n`;
    csvContent += `Employee: ${filterInfo.empDisplay}\n`;

    if (filterInfo.hasDateFilter) {
      csvContent += `From: ${filterInfo.fromStr}\n`;
      if (filterInfo.toStr !== "-") {
        csvContent += `To: ${filterInfo.toStr}\n`;
      }
    } else {
      csvContent += `Date Range: All Months\n`;
    }

    csvContent += `\n`; // Blank line before header

    csvContent += `S.No,Employee ID,Employee Name,Designation,Job Role,Month,Total Leave Days,Paid Leave Days,Unpaid Leave,Salary\n`;

    let csvSNo = 1;
    sortedReportsData.forEach((emp, index) => {
      if (index > 0) {
        const prev = sortedReportsData[index - 1];
        const prevKey = `${prev.month}-${prev.year}`;
        const currKey = `${emp.month}-${emp.year}`;
        if (prevKey !== currKey) {
          csvContent += `,,,,,,,,,\n`;
        }
      }

      const sNo = csvSNo++;
      const empId = `"${(emp.employeeId || "").replace(/"/g, '""')}"`;
      const empName = `"${(emp.employeeName || "").replace(/"/g, '""')}"`;
      const designation = `"${(emp.designation || "").replace(/"/g, '""')}"`;
      const jobRole = `"${(emp.jobRole || "On Role").replace(/"/g, '""')}"`;
      const monthStr = emp.month && emp.year
        ? `"${MONTHS.find((m) => m.value === emp.month)?.label || ""} ${emp.year}"`
        : `"-"`;
      const totalLeave = emp.salaryData?.totalLeaveDays ?? 0;
      const paidLeave = emp.salaryData?.paidLeaveDays ?? 0;
      const unpaidLeave = Math.max(0, totalLeave - paidLeave);
      const salary = emp.hasSalary && emp.salaryData?.totalSalary !== undefined
        ? `"₹${emp.salaryData.totalSalary.toLocaleString("en-IN")}"`
        : `"Not Added"`;

      csvContent += `${sNo},${empId},${empName},${designation},${jobRole},${monthStr},${totalLeave},${paidLeave},${unpaidLeave},${salary}\n`;
    });

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Salary_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    triggerToast("Success", "Excel/CSV exported successfully");
  };

  // Modal & Toast States
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [currentEmployee, setCurrentEmployee] = useState(null);
  const [toast, setToast] = useState(null);

  const loading = externalLoading !== undefined ? externalLoading : internalLoading;
  const setLoading = externalSetLoading || setInternalLoading;

  const selectedMonthYear =
    externalSelectedMonthYear && (externalSelectedMonthYear.month || externalSelectedMonthYear.year)
      ? externalSelectedMonthYear
      : internalSelectedMonthYear;
  const setSelectedMonthYear = externalSetSelectedMonthYear || setInternalSelectedMonthYear;

  const triggerToast = (title, message) => {
    if (externalShowToast) {
      externalShowToast(title, message);
    } else {
      setToast({ title, message });
      setTimeout(() => setToast(null), 5000);
    }
  };

  const handleViewEmployeeClick = (emp) => {
    if (externalHandleViewEmployee) {
      externalHandleViewEmployee(emp);
    }
    setCurrentEmployee(emp);
    setShowSalaryModal(true);
  };

  // Get user designation from session
  useEffect(() => {
    try {
      const userDataString = sessionStorage.getItem("user");
      if (userDataString) {
        const userData = JSON.parse(userDataString);
        setDesignation(userData.designation || "");
      }
    } catch (error) {
      console.error("Error parsing user data:", error);
    }
  }, []);

  // Fetch active and inactive employee lists for Reports dropdowns
  const fetchReportsEmployees = async () => {
    try {
      const [actRes, inactRes] = await Promise.all([
        fetch(`${API_BASE_URL}/hr/employees?status=Active`),
        fetch(`${API_BASE_URL}/hr/employees?status=Inactive`),
      ]);
      if (actRes.ok) {
        const actData = await actRes.json();
        setReportsActiveEmployees(actData.employees || []);
      }
      if (inactRes.ok) {
        const inactData = await inactRes.json();
        setReportsInactiveEmployees(inactData.employees || []);
      }
    } catch (err) {
      console.error("Error fetching employees lists:", err);
    }
  };

  // Fetch reports data based on applied filters
  const fetchReportsData = async (filters = appliedFilters) => {
    setReportsLoading(true);
    try {
      const queryParams = new URLSearchParams();

      if (filters.activeEmp && filters.activeEmp !== "all") {
        queryParams.append("employeeId", filters.activeEmp);
        queryParams.append("status", "Active");
      } else if (filters.inactiveEmp && filters.inactiveEmp !== "all") {
        queryParams.append("employeeId", filters.inactiveEmp);
        queryParams.append("status", "Inactive");
      } else {
        queryParams.append("employeeId", "all");
        queryParams.append("status", "Active");
      }

      if (filters.fromDate) {
        const [fYear, fMonth] = filters.fromDate.split("-");
        queryParams.append("fromYear", fYear);
        queryParams.append("fromMonth", parseInt(fMonth, 10));
      }
      if (filters.toDate) {
        const [tYear, tMonth] = filters.toDate.split("-");
        queryParams.append("toYear", tYear);
        queryParams.append("toMonth", parseInt(tMonth, 10));
      }

      const response = await fetch(
        `${API_BASE_URL}/salary-calculation/reports?${queryParams.toString()}`
      );
      const data = await response.json();
      if (data.success) {
        setReportsData(data.reports || []);
      } else {
        triggerToast("Error", "Failed to load salary reports");
      }
    } catch (err) {
      console.error("Error loading salary reports:", err);
      triggerToast("Error", "Failed to load salary reports");
    } finally {
      setReportsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "reports") {
      fetchReportsEmployees();
    }
  }, [activeTab]);

  // Auto-refresh reports data whenever any filter input changes
  useEffect(() => {
    if (activeTab === "reports") {
      const newFilters = {
        activeEmp: selectedActiveEmpFilter,
        inactiveEmp: selectedInactiveEmpFilter,
        fromDate,
        toDate,
      };
      setAppliedFilters(newFilters);
      setCurrentPage(1);
      fetchReportsData(newFilters);
    }
  }, [selectedActiveEmpFilter, selectedInactiveEmpFilter, fromDate, toDate, activeTab]);

  const handleActiveEmpChange = (val) => {
    setSelectedActiveEmpFilter(val);
    if (val !== "all") {
      setSelectedInactiveEmpFilter("all");
    }
  };

  const handleInactiveEmpChange = (val) => {
    setSelectedInactiveEmpFilter(val);
    if (val !== "all") {
      setSelectedActiveEmpFilter("all");
    }
  };

  const handleResetFilter = () => {
    setSelectedActiveEmpFilter("all");
    setSelectedInactiveEmpFilter("all");
    setFromDate("");
    setToDate("");
  };

  // Sort reports data based on reportsSortBy
  const sortedReportsData = [...reportsData].sort((a, b) => {
    if (reportsSortBy === "name-asc") {
      return (a.employeeName || "").trim().localeCompare((b.employeeName || "").trim(), undefined, { sensitivity: "accent" });
    }
    if (reportsSortBy === "name-desc") {
      return (b.employeeName || "").trim().localeCompare((a.employeeName || "").trim(), undefined, { sensitivity: "accent" });
    }

    // Date of Joining / Intern Start Date
    const dateA = a.joinDate || a.intern_start_date || a.join_date || a.date_of_joining;
    const dateB = b.joinDate || b.intern_start_date || b.join_date || b.date_of_joining;

    if (!dateA && !dateB) {
      return (a.employeeName || "").trim().localeCompare((b.employeeName || "").trim(), undefined, { sensitivity: "accent" });
    }
    if (!dateA) return 1;
    if (!dateB) return -1;

    const timeA = new Date(dateA).getTime();
    const timeB = new Date(dateB).getTime();

    if (isNaN(timeA) && isNaN(timeB)) return 0;
    if (isNaN(timeA)) return 1;
    if (isNaN(timeB)) return -1;

    if (reportsSortBy === "doj-asc") {
      return timeA - timeB;
    }
    if (reportsSortBy === "doj-desc") {
      return timeB - timeA;
    }
    return 0;
  });

  // Pagination Math for Reports
  const totalPages = Math.ceil(sortedReportsData.length / recordsPerPage) || 1;
  const currentReportsPageData = sortedReportsData.slice(
    (currentPage - 1) * recordsPerPage,
    currentPage * recordsPerPage
  );

  // 👇 Generate dynamic year range
  const getYearRange = (minYear = 2021) => {
    const currentYear = new Date().getFullYear();
    const startYear = minYear;
    const endYear = currentYear + 2;
    const years = [];

    for (let year = startYear; year <= endYear; year++) {
      years.push(year);
    }

    return years;
  };

  const loadEmployeesWithSalary = async (month, year) => {
    setLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/salary-calculation/employees/${month}/${year}`
      );
      const data = await response.json();

      if (data.success) {
        setEmployeeSalaries(data.employees);
        setSelectedMonthYear({ month, year });
        setSalaryView("employees");
      } else {
        triggerToast("Error", "Failed to load employee salaries");
      }
    } catch (error) {
      console.error("Error loading employees:", error);
      triggerToast("Error", "Failed to load employee salaries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (
      salaryView === "employees" &&
      selectedMonthYear.month &&
      selectedMonthYear.year
    ) {
      loadEmployeesWithSalary(selectedMonthYear.month, selectedMonthYear.year);
    }
  }, [refreshTrigger]);

  const handleMonthSelect = (month, year) => {
    loadEmployeesWithSalary(month, year);
  };

  const hasMonthEnded = (month, year) => {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;

    if (year < currentYear) return true;
    if (year === currentYear && month < currentMonth) return true;
    if (year === currentYear && month === currentMonth) {
      const lastDayOfMonth = new Date(year, month, 0).getDate();
      const currentDay = currentDate.getDate();
      return currentDay === lastDayOfMonth;
    }
    return false;
  };

  // Handle leave input change for HR designation
  const handleLeaveInputChange = async (employeeId, field, value) => {
    const numValue = parseFloat(value) || 0;
    const roundedValue = Math.round(numValue * 2) / 2; // Support 0.5 increments

    // Optimistically update UI first
    setEmployeeSalaries((prev) =>
      prev.map((emp) =>
        emp.employeeId === employeeId
          ? {
              ...emp,
              salaryData: emp.salaryData
                ? {
                    ...emp.salaryData,
                    [field === "total_leave_days"
                      ? "totalLeaveDays"
                      : "paidLeaveDays"]: roundedValue,
                  }
                : {
                    totalLeaveDays:
                      field === "total_leave_days" ? roundedValue : 0,
                    paidLeaveDays:
                      field === "paid_leave_days" ? roundedValue : 0,
                  },
            }
          : emp
      )
    );

    try {
      const response = await fetch(
        `${API_BASE_URL}/salary-calculation/update-leave`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            employee_id: employeeId,
            month: selectedMonthYear.month,
            year: selectedMonthYear.year,
            [field]: roundedValue,
          }),
        }
      );

      const data = await response.json();
      if (data.success) {
        triggerToast("Success", "Leave data updated successfully");
      } else {
        triggerToast("Error", data.error || "Failed to update leave data");
        // Reload data on error
        loadEmployeesWithSalary(
          selectedMonthYear.month,
          selectedMonthYear.year
        );
      }
    } catch (error) {
      console.error("Error updating leave:", error);
      triggerToast("Error", "Failed to update leave data");
      // Reload data on error
      loadEmployeesWithSalary(selectedMonthYear.month, selectedMonthYear.year);
    }
  };

  // Sort employees based on selected sort option
  const sortedEmployeeSalaries = [...employeeSalaries].sort((a, b) => {
    if (sortBy === "name-asc") {
      return (a.employeeName || "").trim().localeCompare((b.employeeName || "").trim(), undefined, { sensitivity: "accent" });
    }
    if (sortBy === "name-desc") {
      return (b.employeeName || "").trim().localeCompare((a.employeeName || "").trim(), undefined, { sensitivity: "accent" });
    }

    // Date of Joining: doj-asc (Oldest to Newest) or doj-desc (Newest to Oldest)
    const dateA = a.joinDate || a.join_date || a.date_of_joining;
    const dateB = b.joinDate || b.join_date || b.date_of_joining;

    if (!dateA && !dateB) {
      return (a.employeeName || "").trim().localeCompare((b.employeeName || "").trim(), undefined, { sensitivity: "accent" });
    }
    if (!dateA) return 1;
    if (!dateB) return -1;

    const timeA = new Date(dateA).getTime();
    const timeB = new Date(dateB).getTime();

    if (isNaN(timeA) && isNaN(timeB)) return 0;
    if (isNaN(timeA)) return 1;
    if (isNaN(timeB)) return -1;

    if (sortBy === "doj-asc") {
      return timeA - timeB;
    }
    if (sortBy === "doj-desc") {
      return timeB - timeA;
    }
    return 0;
  });

  const renderEmployeeCell = (data) => (
    <div className="flex items-center gap-[0.5vw]">
      <div className="w-[1.75vw] h-[1.75vw] rounded-full overflow-hidden flex-shrink-0 bg-gray-200">
        {data.profile_url ? (
          <img
            src={`${API_BASE_URL1}${data.profile_url}`}
            alt={data.employeeName}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.style.display = "none";
              e.target.nextSibling.style.display = "flex";
            }}
          />
        ) : null}
        <div
          className={`w-full h-full items-center justify-center bg-blue-100 text-blue-600 ${
            data.profile_url ? "hidden" : "flex"
          }`}
        >
          <User size="1.2vw" />
        </div>
      </div>
      <div>
        <div className="text-[0.86vw] font-regular text-gray-900 leading-tight flex items-center gap-[0.35vw]">
          <span>{data.employeeName || data.employeeId}</span>
          {(data.workingStatus === "Relieved" || data.working_status === "Relieved") && (
            <span className="text-[0.82vw] text-gray-700">
              (Relieved)
            </span>
          )}
        </div>
      </div>
    </div>
  );

  const getCurrentMonthYearString = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  };

  const currentMonthYear = getCurrentMonthYearString();

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col h-full overflow-hidden">
      {/* Top Tab Bar Header */}
      <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50/60 px-[0.8vw] pt-[0.4vw] flex-shrink-0">
        <div className="flex items-center gap-[0.5vw]">
          <button
            onClick={() => setActiveTab("salary")}
            className={`px-[1.2vw] py-[0.5vw] text-[0.85vw] font-medium transition-all duration-150 rounded-t-lg border-b-2 cursor-pointer ${
              activeTab === "salary"
                ? "border-blue-600 text-blue-600 bg-white shadow-xs"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100/50"
            }`}
          >
            Salary
          </button>
          <button
            onClick={() => setActiveTab("reports")}
            className={`px-[1.2vw] py-[0.5vw] text-[0.85vw] font-medium transition-all duration-150 rounded-t-lg border-b-2 cursor-pointer ${
              activeTab === "reports"
                ? "border-blue-600 text-blue-600 bg-white shadow-xs"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100/50"
            }`}
          >
            Reports
          </button>
          <button
            onClick={() => setActiveTab("employeeSalary")}
            className={`px-[1.2vw] py-[0.5vw] text-[0.85vw] font-medium transition-all duration-150 rounded-t-lg border-b-2 cursor-pointer ${
              activeTab === "employeeSalary"
                ? "border-blue-600 text-blue-600 bg-white shadow-xs"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100/50"
            }`}
          >
            Employee Salary
          </button>
        </div>
      </div>

      {activeTab === "employeeSalary" ? (
        <div className="flex-1 flex flex-col min-h-0 p-[1vw] gap-[0.8vw]">
          <div className="flex items-center justify-between gap-[0.8vw]">
            <h3 className="text-[0.95vw] font-semibold text-gray-800">
              Employee Basic Pay
            </h3>
            <div className="flex items-center gap-[0.6vw]">
              <select
                value={basicPayDeptFilter}
                onChange={(e) => setBasicPayDeptFilter(e.target.value)}
                className="px-[0.7vw] py-[0.35vw] border border-gray-300 rounded-lg text-[0.8vw] bg-white focus:outline-none focus:border-blue-500"
              >
                <option value="all">All Departments</option>
                {Array.from(
                  new Set(
                    basicPayEmployees
                      .map((e) => e.designation)
                      .filter(Boolean),
                  ),
                )
                  .sort()
                  .map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
              </select>
              <input
                type="text"
                placeholder="Search employee name or ID..."
                value={basicPaySearch}
                onChange={(e) => setBasicPaySearch(e.target.value)}
                className="px-[0.8vw] py-[0.35vw] border border-gray-300 rounded-lg text-[0.8vw] w-[18vw] focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto border border-gray-200 rounded-lg">
            {loadingBasicPay ? (
              <div className="p-4 space-y-3 animate-pulse">
                <div className="h-10 bg-gray-200 rounded-lg w-full" />
                <div className="h-10 bg-gray-200 rounded-lg w-full" />
                <div className="h-10 bg-gray-200 rounded-lg w-full" />
              </div>
            ) : (
              <table className="min-w-full text-[0.78vw]">
                <thead className="bg-[#E2EBFF] text-gray-800 sticky top-0 z-10">
                  <tr>
                    <th className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-center font-medium">
                      S.No
                    </th>
                    <th
                      onClick={() => handleBasicPaySort("employee_id")}
                      className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-left font-medium cursor-pointer select-none hover:bg-blue-100/60"
                    >
                      <div className="flex items-center gap-1">
                        Employee ID
                        <ArrowUpDown className="w-[0.75vw] h-[0.75vw] text-gray-500" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleBasicPaySort("employee_name")}
                      className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-left font-medium cursor-pointer select-none hover:bg-blue-100/60"
                    >
                      <div className="flex items-center gap-1">
                        Employee Name
                        <ArrowUpDown className="w-[0.75vw] h-[0.75vw] text-gray-500" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleBasicPaySort("designation")}
                      className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-left font-medium cursor-pointer select-none hover:bg-blue-100/60"
                    >
                      <div className="flex items-center gap-1">
                        Designation
                        <ArrowUpDown className="w-[0.75vw] h-[0.75vw] text-gray-500" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleBasicPaySort("join_date")}
                      className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-left font-medium whitespace-nowrap cursor-pointer select-none hover:bg-blue-100/60"
                    >
                      <div className="flex items-center gap-1">
                        Date of Joining
                        <ArrowUpDown className="w-[0.75vw] h-[0.75vw] text-gray-500" />
                      </div>
                    </th>
                    <th
                      onClick={() => handleBasicPaySort("basic_pay")}
                      className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-left font-medium cursor-pointer select-none hover:bg-blue-100/60"
                    >
                      <div className="flex items-center gap-1">
                        Basic Pay (₹)
                        <ArrowUpDown className="w-[0.75vw] h-[0.75vw] text-gray-500" />
                      </div>
                    </th>
                    <th className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 text-center font-medium">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {basicPayEmployees
                    .filter((emp) => {
                      if (
                        basicPayDeptFilter !== "all" &&
                        emp.designation !== basicPayDeptFilter
                      ) {
                        return false;
                      }
                      const q = basicPaySearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        (emp.employee_name || "").toLowerCase().includes(q) ||
                        (emp.employee_id || "").toLowerCase().includes(q) ||
                        (emp.designation || "").toLowerCase().includes(q)
                      );
                    })
                    .sort((a, b) => {
                      const dir = basicPaySort.direction === "asc" ? 1 : -1;
                      const k = basicPaySort.key;
                      if (k === "join_date") {
                        const ta = a.join_date ? new Date(a.join_date).getTime() : Infinity;
                        const tb = b.join_date ? new Date(b.join_date).getTime() : Infinity;
                        return (ta - tb) * dir;
                      }
                      if (k === "basic_pay") {
                        return ((a.basic_pay || 0) - (b.basic_pay || 0)) * dir;
                      }
                      return (
                        (a[k] || "")
                          .trim()
                          .localeCompare((b[k] || "").trim(), undefined, {
                            sensitivity: "base",
                          }) * dir
                      );
                    })
                    .map((emp, idx) => (
                      <tr
                        key={emp.employee_id}
                        className="hover:bg-gray-50 border-b border-gray-100"
                      >
                        <td className="px-[0.8vw] py-[0.5vw] text-center">
                          {idx + 1}
                        </td>
                        <td className="px-[0.8vw] py-[0.5vw] font-medium text-gray-700">
                          {emp.employee_id}
                        </td>
                        <td className="px-[0.8vw] py-[0.5vw] text-gray-900">
                          <div className="flex items-center gap-[0.5vw]">
                            {emp.profile_url ? (
                              <img
                                src={
                                  emp.profile_url.startsWith("http")
                                    ? emp.profile_url
                                    : `${import.meta.env.VITE_API_BASE_URL?.replace(/\/api$/, "") || ""}${emp.profile_url}`
                                }
                                alt={emp.employee_name}
                                className="w-[1.8vw] h-[1.8vw] rounded-full object-cover border border-gray-200 flex-shrink-0"
                              />
                            ) : (
                              <div className="w-[1.8vw] h-[1.8vw] rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[0.7vw] font-semibold flex-shrink-0">
                                {(emp.employee_name || "?").charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span>{emp.employee_name}</span>
                          </div>
                        </td>
                        <td className="px-[0.8vw] py-[0.5vw] text-gray-600">
                          {emp.designation || "-"}
                        </td>
                        <td className="px-[0.8vw] py-[0.5vw] text-gray-600 whitespace-nowrap">
                          {emp.join_date
                            ? new Date(emp.join_date).toLocaleDateString("en-GB")
                            : "-"}
                        </td>
                        <td className="px-[0.8vw] py-[0.5vw]">
                          <input
                            type="number"
                            min="0"
                            value={basicPayInputs[emp.employee_id] ?? ""}
                            onChange={(e) =>
                              setBasicPayInputs((prev) => ({
                                ...prev,
                                [emp.employee_id]: e.target.value,
                              }))
                            }
                            placeholder="Enter basic pay"
                            className="px-[0.6vw] py-[0.25vw] border border-gray-300 rounded text-[0.78vw] w-[9vw] focus:outline-none focus:border-blue-500"
                          />
                        </td>
                        <td className="px-[0.8vw] py-[0.5vw] text-center">
                          <div className="flex items-center justify-center gap-[0.5vw]">
                            <button
                              type="button"
                              disabled={savingBasicPayId === emp.employee_id}
                              onClick={() => handleSaveBasicPay(emp.employee_id)}
                              className="px-[0.8vw] py-[0.25vw] bg-blue-600 hover:bg-blue-700 text-white rounded-full text-[0.74vw] cursor-pointer disabled:opacity-50"
                            >
                              {savingBasicPayId === emp.employee_id
                                ? "Saving..."
                                : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryModalEmp(emp)}
                              className="px-[0.8vw] py-[0.25vw] bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 rounded-full text-[0.74vw] cursor-pointer"
                            >
                              History ({emp.history?.length || 0})
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : activeTab === "salary" ? (
        salaryView === "months" ? (
          <>
            <div className="flex-1 min-h-0">
              {loading ? (
                <div className="p-4 space-y-3 animate-pulse">
                  <div className="h-10 bg-gray-200 rounded-lg w-full" />
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-12 bg-gray-100 rounded-lg w-full flex items-center px-4 gap-4">
                      <div className="h-4 bg-gray-200 rounded w-1/12" />
                      <div className="h-4 bg-gray-200 rounded w-1/4" />
                      <div className="h-4 bg-gray-200 rounded w-1/4" />
                      <div className="h-4 bg-gray-200 rounded w-1/6" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full px-[0.8vw] pb-[0.8vw] pt-[0.8vw] overflow-auto">
                  <div className="border border-gray-300 rounded-xl overflow-hidden">
                    <table className="w-full border-collapse border border-gray-300">
                      <thead className="bg-[#E2EBFF] sticky top-0">
                        <tr>
                          <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                            S.No
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                            Year
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                            Month
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                            Status
                          </th>
                          <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                            Action
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...MONTHS].reverse().map((monthObj, index) => {
                          const monthEnded = hasMonthEnded(
                            monthObj.value,
                            selectedYear
                          );
                          return (
                            <tr
                              key={monthObj.value}
                              className="hover:bg-gray-50 transition-colors"
                            >
                              <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">
                                {index + 1}
                              </td>
                              <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">
                                {selectedYear}
                              </td>
                              <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">
                                {monthObj.label}
                              </td>
                              <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                                <span
                                  className={`px-[0.8vw] py-[0.3vw] rounded-full text-[0.75vw] font-medium ${
                                    monthEnded
                                      ? "bg-green-100 text-green-800"
                                      : "bg-yellow-100 text-yellow-800"
                                  }`}
                                >
                                  {monthEnded ? "Completed" : "In Progress"}
                                </span>
                              </td>
                              <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                                <button
                                  onClick={() =>
                                    handleMonthSelect(
                                      monthObj.value,
                                      selectedYear
                                    )
                                  }
                                  disabled={!monthEnded}
                                  className={`px-[1vw] py-[0.35vw] rounded-lg text-[0.75vw] transition ${
                                    monthEnded
                                      ? "bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                                      : "bg-gray-300 text-gray-500 cursor-not-allowed"
                                  }`}
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Year Selector */}
            <div className="flex items-center justify-center p-[0.8vw] border-t border-gray-200 bg-gray-50 flex-shrink-0">
              <div className="flex items-center gap-[1vw]">
                <Calendar size="1.2vw" className="text-blue-600" />
                <span className="text-[0.9vw] font-medium text-gray-700">
                  Select Year:
                </span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="px-[1vw] py-[0.4vw] border border-gray-300 rounded-lg text-[0.85vw] bg-white"
                >
                  {getYearRange().map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Header - Employee List View */}
            <div className="flex items-center justify-between p-[0.8vw] h-[8%] flex-shrink-0 bg-white border-b border-gray-200">
              <div className="flex items-center gap-[1vw]">
                <button
                  onClick={() => {
                    setSalaryView("months");
                    setEmployeeSalaries([]);
                  }}
                  className="flex items-center gap-[0.3vw] px-[1vw] py-[0.4vw] text-[0.85vw] text-gray-700 hover:bg-gray-100 rounded-lg transition"
                >
                  <ArrowLeft size="1vw" />
                  Back to Months
                </button>
                <span className="text-[0.95vw] font-semibold text-gray-800">
                  {MONTHS.find((m) => m.value === selectedMonthYear.month)?.label}{" "}
                  {selectedMonthYear.year}
                </span>
              </div>
              <div className="flex items-center gap-[1vw]">
                {/* Sort By Dropdown */}
                <div className="flex items-center gap-[0.4vw]">
                  <ArrowUpDown size="0.95vw" className="text-gray-500" />
                  <span className="text-[0.82vw] font-medium text-gray-600">Sort by:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-[0.6vw] py-[0.3vw] border border-gray-300 rounded-lg text-[0.8vw] bg-white text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                  >
                    <option value="doj-asc">Date of Joining (Ascending)</option>
                    <option value="doj-desc">Date of Joining (Descending)</option>
                    <option value="name-asc">Employee Name (A - Z)</option>
                    <option value="name-desc">Employee Name (Z - A)</option>
                  </select>
                </div>

                <span className="text-[0.85vw] text-gray-600">
                  Total Employees: {employeeSalaries.length}
                </span>
              </div>
            </div>

            {/* Employee Salary Table */}
            <div className="flex-1 min-h-0">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-[2vw] w-[2vw] border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <div className="h-full mr-[0.8vw] mb-[0.8vw] ml-[0.8vw] border border-gray-300 rounded-xl overflow-auto">
                  <table className="w-full border-collapse border border-gray-300">
                    <thead className="bg-[#E2EBFF] sticky top-0">
                      <tr>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          S.No
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Employee ID
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Employee Name
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Designation
                        </th>
                        <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Job Role
                        </th>

                        {/* Conditional columns based on designation */}
                        {designation === "Digital Marketing & HR" ? (
                          <>
                            <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                              Total Leave Days
                            </th>
                            <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                              Paid Leave Days
                            </th>
                            <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                              View
                            </th>
                          </>
                        ) : (
                          <>
                            <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                              Total Leave
                            </th>
                            <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                              This Month Salary
                            </th>
                            <th className="px-[0.7vw] py-[0.5vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                              View
                            </th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedEmployeeSalaries.length === 0 ? (
                        <tr>
                          <td
                            colSpan="8"
                            className="text-center py-[2vw] text-gray-500 text-[0.9vw]"
                          >
                            No employees found
                          </td>
                        </tr>
                      ) : (
                        sortedEmployeeSalaries.map((emp, index) => (
                          <tr
                            key={emp.employeeId}
                            className="hover:bg-gray-50 transition-colors"
                          >
                            <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">
                              {index + 1}
                            </td>
                            <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">
                              {emp.employeeId}
                            </td>
                            <td className="px-[0.7vw] py-[0.56vw] border border-gray-300">
                              {renderEmployeeCell(emp)}
                            </td>
                            <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center">
                              {emp.designation}
                            </td>
                            <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                              <span
                                className={`px-[0.6vw] py-[0.25vw] rounded-full text-[0.75vw] font-medium ${
                                  emp.jobRole === "On Role"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-blue-100 text-blue-800"
                                }`}
                              >
                                {emp.jobRole}
                              </span>
                            </td>

                            {/* Conditional rendering based on designation */}
                            {designation === "Digital Marketing & HR" ? (
                              <>
                                {/* Total Leave Days Input */}
                                <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={emp.salaryData?.totalLeaveDays || 0}
                                    onChange={(e) =>
                                      handleLeaveInputChange(
                                        emp.employeeId,
                                        "total_leave_days",
                                        e.target.value
                                      )
                                    }
                                    className="w-[4vw] px-[0.4vw] py-[0.25vw] text-[0.8vw] border border-gray-300 rounded text-center focus:border-blue-500 focus:outline-none"
                                  />
                                </td>

                                {/* Paid Leave Days Input */}
                                <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                                  <input
                                    type="number"
                                    step="0.5"
                                    value={emp.salaryData?.paidLeaveDays || 0}
                                    onChange={(e) =>
                                      handleLeaveInputChange(
                                        emp.employeeId,
                                        "paid_leave_days",
                                        e.target.value
                                      )
                                    }
                                    className="w-[4vw] px-[0.4vw] py-[0.25vw] text-[0.8vw] border border-gray-300 rounded text-center focus:border-blue-500 focus:outline-none"
                                  />
                                </td>

                                {/* View Button */}
                                <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                                  <button
                                    onClick={() => handleViewEmployeeClick(emp)}
                                    className="p-[0.4vw] hover:bg-blue-50 rounded-lg transition"
                                    title="View Salary Details"
                                  >
                                    <Eye size="1.2vw" className="text-blue-600" />
                                  </button>
                                </td>
                              </>
                            ) : (
                              <>
                                {/* Total Leave */}
                                <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">
                                  {emp.salaryData?.totalLeaveDays || 0}
                                </td>

                                {/* This Month Salary */}
                                <td className="px-[0.7vw] py-[0.56vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">
                                  {emp.hasSalary ? (
                                    `₹ ${emp.salaryData.totalSalary.toLocaleString(
                                      "en-IN"
                                    )}`
                                  ) : (
                                    <span className="text-gray-400">
                                      Not Added
                                    </span>
                                  )}
                                </td>

                                {/* View Button */}
                                <td className="px-[0.7vw] py-[0.56vw] border border-gray-300 text-center">
                                  <button
                                    onClick={() => handleViewEmployeeClick(emp)}
                                    className="p-[0.4vw] hover:bg-blue-50 rounded-lg transition"
                                    title="View Salary Details"
                                  >
                                    <Eye size="1.2vw" className="text-blue-600" />
                                  </button>
                                </td>
                              </>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )
      ) : (
        /* ================= REPORTS TAB ================= */
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Filters Section */}
          <div className="px-[0.8vw] py-[0.5vw] border-b border-gray-200 bg-gray-50/50 flex items-center justify-between gap-[0.6vw] flex-nowrap flex-shrink-0 ">
            <div className="flex items-end gap-[0.5vw] flex-shrink-0">
              {/* Active Employee Dropdown */}
              <div className="flex flex-col gap-[0.15vw]">
                <label className="text-[0.72vw] font-medium text-gray-700">
                  Active Employee
                </label>
                <select
                  value={selectedActiveEmpFilter}
                  disabled={selectedInactiveEmpFilter !== "all"}
                  onChange={(e) => handleActiveEmpChange(e.target.value)}
                  className={`w-[9.2vw] px-[0.4vw] py-[0.28vw] border border-gray-300 rounded-lg text-[0.75vw] bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    selectedInactiveEmpFilter !== "all"
                      ? "bg-gray-100 cursor-not-allowed opacity-60"
                      : ""
                  }`}
                >
                  <option value="all">All Active Employees</option>
                  {reportsActiveEmployees.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.employee_name} ({emp.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Inactive Employee Dropdown */}
              <div className="flex flex-col gap-[0.15vw]">
                <label className="text-[0.72vw] font-medium text-gray-700">
                  Inactive Employee
                </label>
                <select
                  value={selectedInactiveEmpFilter}
                  disabled={selectedActiveEmpFilter !== "all"}
                  onChange={(e) => handleInactiveEmpChange(e.target.value)}
                  className={`w-[9.2vw] px-[0.4vw] py-[0.28vw] border border-gray-300 rounded-lg text-[0.75vw] bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    selectedActiveEmpFilter !== "all"
                      ? "bg-gray-100 cursor-not-allowed opacity-60"
                      : ""
                  }`}
                >
                  <option value="all">All Inactive Employees</option>
                  {reportsInactiveEmployees.map((emp) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.employee_name} ({emp.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Sort by Dropdown in Reports (Placed right after Inactive Employee) */}
              <div className="flex flex-col gap-[0.15vw]">
                <label className="text-[0.72vw] font-medium text-gray-700 flex items-center gap-[0.2vw]">
                  <ArrowUpDown size="0.7vw" className="text-gray-500" />
                  Sort by
                </label>
                <select
                  value={reportsSortBy}
                  onChange={(e) => {
                    setReportsSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-[10.5vw] px-[0.4vw] py-[0.28vw] border border-gray-300 rounded-lg text-[0.75vw] bg-white text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="doj-asc">Date of Joining (Ascending)</option>
                  <option value="doj-desc">Date of Joining (Descending)</option>
                  <option value="name-asc">Employee Name (A - Z)</option>
                  <option value="name-desc">Employee Name (Z - A)</option>
                </select>
              </div>

              {/* From Month & Year */}
              <div className="flex flex-col gap-[0.15vw]">
                <label className="text-[0.72vw] font-medium text-gray-700">
                  From
                </label>
                <input
                  type="month"
                  value={fromDate}
                  max={currentMonthYear}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    if (toDate && e.target.value > toDate) {
                      setToDate(e.target.value);
                    }
                  }}
                  className="w-[7.5vw] px-[0.35vw] py-[0.28vw] border border-gray-300 rounded-lg text-[0.75vw] bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* To Month & Year */}
              <div className="flex flex-col gap-[0.15vw]">
                <label className="text-[0.72vw] font-medium text-gray-700">
                  To
                </label>
                <input
                  type="month"
                  value={toDate}
                  disabled={!fromDate}
                  min={fromDate || undefined}
                  max={currentMonthYear}
                  onChange={(e) => setToDate(e.target.value)}
                  className={`w-[7.5vw] px-[0.35vw] py-[0.28vw] border border-gray-300 rounded-lg text-[0.75vw] bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    !fromDate ? "bg-gray-100 cursor-not-allowed opacity-60" : ""
                  }`}
                />
              </div>

              {/* Reset Button */}
              <button
                onClick={handleResetFilter}
                className="flex items-center gap-[0.25vw] px-[0.6vw] py-[0.3vw] bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium text-[0.75vw] rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw size="0.8vw" />
                Reset
              </button>
            </div>

            <div className="flex items-center gap-[0.7vw] flex-shrink-0">
              <span className="text-[0.78vw] text-gray-500 font-medium whitespace-nowrap">
                Total Records: {reportsData.length}
              </span>

              {/* Export Button with Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  disabled={reportsData.length === 0}
                  title={reportsData.length === 0 ? "No data available to export" : "Export Report"}
                  className={`flex items-center gap-[0.35vw] px-[0.8vw] py-[0.35vw] rounded-lg text-[0.78vw] font-medium whitespace-nowrap transition ${
                    reportsData.length === 0
                      ? "bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
                      : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 shadow-xs cursor-pointer"
                  }`}
                >
                  <Download size="0.85vw" />
                  Export
                  <ChevronDown size="0.75vw" />
                </button>

                {showExportMenu && reportsData.length > 0 && (
                  <div className="absolute right-0 mt-[0.3vw] w-[10vw] bg-white border border-gray-200 rounded-lg shadow-lg z-30 py-[0.2vw]">
                    <button
                      onClick={() => {
                        setShowExportMenu(false);
                        exportToPDF();
                      }}
                      className="flex items-center gap-[0.5vw] w-full px-[0.8vw] py-[0.4vw] text-[0.8vw] text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition text-left cursor-pointer"
                    >
                      <FileText size="0.9vw" className="text-red-500" />
                      Export as PDF
                    </button>
                    <button
                      onClick={() => {
                        setShowExportMenu(false);
                        exportToCSV();
                      }}
                      className="flex items-center gap-[0.5vw] w-full px-[0.8vw] py-[0.4vw] text-[0.8vw] text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition text-left cursor-pointer"
                    >
                      <FileSpreadsheet size="0.9vw" className="text-green-600" />
                      Export as CSV
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Table Section */}
          <div className="flex-1 min-h-0 p-[0.8vw] flex flex-col overflow-hidden">
            {reportsLoading ? (
              <div className="p-4 space-y-3 animate-pulse">
                <div className="h-10 bg-gray-200 rounded-lg w-full" />
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
                  <div
                    key={i}
                    className="h-12 bg-gray-100 rounded-lg w-full flex items-center px-4 gap-4"
                  >
                    <div className="h-4 bg-gray-200 rounded w-1/12" />
                    <div className="h-4 bg-gray-200 rounded w-2/12" />
                    <div className="h-4 bg-gray-200 rounded w-3/12" />
                    <div className="h-4 bg-gray-200 rounded w-2/12" />
                    <div className="h-4 bg-gray-200 rounded w-2/12" />
                    <div className="h-4 bg-gray-200 rounded w-1/12" />
                    <div className="h-4 bg-gray-200 rounded w-1/12" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full border border-gray-300 rounded-xl overflow-hidden flex flex-col justify-between">
                <div className="overflow-auto flex-1">
                  <table className="w-full border-collapse border border-gray-300">
                    <thead className="bg-[#E2EBFF] sticky top-0">
                      <tr>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          S.No
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Employee Name
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Employee ID
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Designation
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Job Role
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Month
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Total Leave Days
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Paid Leave Days
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Unpaid Leave
                        </th>
                        <th className="px-[0.8vw] py-[0.65vw] text-center text-[0.9vw] font-medium text-gray-800 border border-gray-300">
                          Salary
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentReportsPageData.length === 0 ? (
                        <tr>
                          <td
                            colSpan="10"
                            className="text-center py-[3vw] text-gray-500 text-[0.9vw]"
                          >
                            <div className="flex flex-col items-center justify-center gap-[0.4vw]">
                              <span className="font-semibold text-gray-700 text-[0.95vw]">
                                No search results found
                              </span>
                              <span className="text-[0.78vw] text-gray-400">
                                Try adjusting your employee or date range filters
                              </span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        currentReportsPageData.map((emp, index) => {
                          const globalIndex =
                            (currentPage - 1) * recordsPerPage + index + 1;
                          const totalLeave = emp.salaryData?.totalLeaveDays ?? 0;
                          const paidLeave = emp.salaryData?.paidLeaveDays ?? 0;
                          const unpaidLeave = Math.max(0, totalLeave - paidLeave);

                          return (
                            <tr
                              key={`${emp.employeeId}-${emp.month}-${emp.year}-${index}`}
                              className="hover:bg-gray-50 transition-colors"
                            >
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">
                                {globalIndex}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] border border-gray-300">
                                {renderEmployeeCell(emp)}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] text-gray-900 border border-gray-300 text-center">
                                {emp.employeeId}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] text-gray-600 border border-gray-300 text-left">
                                {emp.designation}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] border border-gray-300 text-center">
                                <span
                                  className={`px-[0.6vw] py-[0.25vw] rounded-full text-[0.75vw] font-medium ${
                                    emp.jobRole === "On Role"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-blue-100 text-blue-800"
                                  }`}
                                >
                                  {emp.jobRole}
                                </span>
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] text-gray-600 border border-gray-300 text-center font-regular">
                                {emp.month && emp.year
                                  ? `${MONTHS.find((m) => m.value === emp.month)?.label || ""} ${emp.year}`
                                  : "-"}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] font-regular text-gray-900 border border-gray-300 text-center">
                                {totalLeave}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] font-regular text-gray-900 border border-gray-300 text-center">
                                {paidLeave}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] font-regular text-gray-900 border border-gray-300 text-center">
                                {unpaidLeave}
                              </td>
                              <td className="px-[0.8vw] py-[0.72vw] text-[0.86vw] font-medium text-gray-900 border border-gray-300 text-center">
                                {emp.hasSalary && emp.salaryData?.totalSalary !== undefined ? (
                                  `₹ ${emp.salaryData.totalSalary.toLocaleString(
                                    "en-IN"
                                  )}`
                                ) : (
                                  <span className="text-gray-400">
                                    Not Added
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer */}
                {reportsData.length > 0 && (
                  <div className="flex items-center justify-between p-[0.6vw] border-t border-gray-200 bg-gray-50 flex-shrink-0">
                    <div className="text-[0.8vw] text-gray-600">
                      Showing{" "}
                      <span className="font-semibold text-gray-800">
                        {(currentPage - 1) * recordsPerPage + 1}
                      </span>{" "}
                      to{" "}
                      <span className="font-semibold text-gray-800">
                        {Math.min(currentPage * recordsPerPage, reportsData.length)}
                      </span>{" "}
                      of{" "}
                      <span className="font-semibold text-gray-800">
                        {reportsData.length}
                      </span>{" "}
                      entries
                    </div>
                    <div className="flex items-center gap-[0.3vw]">
                      <button
                        onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className={`p-[0.35vw] rounded-lg border text-[0.8vw] flex items-center transition ${
                          currentPage === 1
                            ? "border-gray-200 text-gray-400 cursor-not-allowed bg-gray-100"
                            : "border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer bg-white"
                        }`}
                      >
                        <ChevronLeft size="1vw" />
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                        <button
                          key={pg}
                          onClick={() => setCurrentPage(pg)}
                          className={`px-[0.6vw] py-[0.25vw] rounded-lg text-[0.8vw] font-medium transition cursor-pointer ${
                            currentPage === pg
                              ? "bg-blue-600 text-white"
                              : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          {pg}
                        </button>
                      ))}

                      <button
                        onClick={() =>
                          setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                        }
                        disabled={currentPage === totalPages}
                        className={`p-[0.35vw] rounded-lg border text-[0.8vw] flex items-center transition ${
                          currentPage === totalPages
                            ? "border-gray-200 text-gray-400 cursor-not-allowed bg-gray-100"
                            : "border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer bg-white"
                        }`}
                      >
                        <ChevronRight size="1vw" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <Notification
          title={toast.title}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}

      <SalaryModal
        showSalaryModal={showSalaryModal}
        setShowSalaryModal={setShowSalaryModal}
        currentEmployee={currentEmployee}
        setCurrentEmployee={setCurrentEmployee}
        selectedMonthYear={selectedMonthYear}
        defaultBasicPay={
          defaultBasicPayMap[
            currentEmployee?.employeeId || currentEmployee?.employee_id
          ] ?? 0
        }
        showToast={triggerToast}
        onSalaryUpdated={() => {
          if (selectedMonthYear.month && selectedMonthYear.year) {
            loadEmployeesWithSalary(selectedMonthYear.month, selectedMonthYear.year);
          }
        }}
      />
      {historyModalEmp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px] flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-[46vw] max-h-[75vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-[1.2vw] py-[0.8vw] border-b border-gray-200 bg-[#E2EBFF]">
              <h3 className="text-[0.95vw] font-semibold text-gray-900">
                Basic Pay History — {historyModalEmp.employee_name} (
                {historyModalEmp.employee_id})
              </h3>
              <button
                type="button"
                onClick={() => setHistoryModalEmp(null)}
                className="text-gray-600 hover:text-gray-900 text-[1vw] font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-[1vw] overflow-y-auto flex-1">
              {!historyModalEmp.history || historyModalEmp.history.length === 0 ? (
                <div className="text-center py-[2.5vw] text-gray-500 text-[0.82vw]">
                  No update history found.
                </div>
              ) : (
                <table className="min-w-full text-[0.76vw] border border-gray-200">
                  <thead className="bg-gray-100 text-left">
                    <tr>
                      <th className="px-3 py-2 border-b border-gray-200 font-medium">
                        S.No
                      </th>
                      <th className="px-3 py-2 border-b border-gray-200 font-medium">
                        Previous Pay
                      </th>
                      <th className="px-3 py-2 border-b border-gray-200 font-medium">
                        New Pay
                      </th>
                      <th className="px-3 py-2 border-b border-gray-200 font-medium">
                        Updated By
                      </th>
                      <th className="px-3 py-2 border-b border-gray-200 font-medium">
                        Updated At
                      </th>
                      <th className="px-3 py-2 border-b border-gray-200 font-medium text-center">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyModalEmp.history.map((h, i) => (
                      <tr key={h.id} className="hover:bg-gray-50 border-b border-gray-100">
                        <td className="px-3 py-2 text-center">{i + 1}</td>
                        <td className="px-3 py-2">₹{h.previous_basic_pay}</td>
                        <td className="px-3 py-2 font-medium text-green-700">
                          ₹{h.new_basic_pay}
                        </td>
                        <td className="px-3 py-2">{h.updated_by || "-"}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {h.updated_at
                            ? new Date(h.updated_at).toLocaleString("en-GB", {
                                timeZone: "Asia/Kolkata",
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: false,
                              })
                            : "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            disabled={deletingHistoryId === h.id}
                            onClick={() => handleDeleteBasicPayHistory(h.id)}
                            className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[0.72vw] cursor-pointer disabled:opacity-50"
                          >
                            {deletingHistoryId === h.id ? "Deleting..." : "Delete"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="flex justify-end px-[1.2vw] py-[0.7vw] border-t border-gray-200 bg-gray-50">
              <button
                type="button"
                onClick={() => setHistoryModalEmp(null)}
                className="px-4 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-[0.78vw] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalaryCalculationTab;
