const express = require("express");
const router = express.Router();
const {
  WeeklyTaskReports,
  Tasks,
  TaskReports,
  TaskReportsReview,
  Project_Details,
} = require("../../Models/DB_Collections");

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Parse a YYYY-MM-DD string as Monday 00:00:00 IST in UTC,
 * and return { weekStart, weekEnd } (Monday 00:00 IST to Sunday 23:59:59.999 IST).
 */
const getWeekBoundsFromDateStr = (dateStr) => {
  const [y, m, d] = (dateStr || "").split("-").map(Number);
  let baseUtc;
  if (y && m && d) {
    baseUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS);
  } else {
    const nowIst = new Date(Date.now() + IST_OFFSET_MS);
    const dayOfWeek = nowIst.getUTCDay(); // 0=Sun, 1=Mon...
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monIst = new Date(
      Date.UTC(
        nowIst.getUTCFullYear(),
        nowIst.getUTCMonth(),
        nowIst.getUTCDate() + diffToMon,
        0,
        0,
        0,
        0,
      ),
    );
    baseUtc = new Date(monIst.getTime() - IST_OFFSET_MS);
  }
  const weekStart = baseUtc;
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
  return { weekStart, weekEnd };
};

/**
 * GET /api/weekly-task-reports/auto-fill
 * Fetches existing report (if any), previous week's auto-pulled task reports,
 * and pending tasks from ProjectModule for the upcoming week.
 */
router.get("/auto-fill", async (req, res) => {
  try {
    const { employeeID, weekStart: weekStartStr } = req.query;
    if (!employeeID) {
      return res
        .status(400)
        .json({ success: false, message: "employeeID is required" });
    }

    const { weekStart, weekEnd } = getWeekBoundsFromDateStr(weekStartStr);
    const prevWeekStart = new Date(
      weekStart.getTime() - 7 * 24 * 60 * 60 * 1000,
    );
    const prevWeekEnd = new Date(weekStart.getTime() - 1);

    // 1. Check if report already exists for this employee & week
    const existingReport = await WeeklyTaskReports.findOne({
      employeeID,
      weekStart,
    }).lean();

    // 2. Pull previous week's task reports from TaskReports & TaskReportsReview
    const [submittedReports, reviewReports] = await Promise.all([
      TaskReports.find({
        employeeID,
        createdAt: { $gte: prevWeekStart, $lte: prevWeekEnd },
      })
        .sort({ createdAt: -1 })
        .lean(),
      TaskReportsReview.find({
        employeeID,
        createdAt: { $gte: prevWeekStart, $lte: prevWeekEnd },
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const combinedPrev = [...submittedReports, ...reviewReports];
    const projectIds = [
      ...new Set(combinedPrev.map((r) => String(r.projectId)).filter(Boolean)),
    ];
    const taskIds = [
      ...new Set(combinedPrev.map((r) => String(r.taskId)).filter(Boolean)),
    ];

    const [projects, tasks] = await Promise.all([
      projectIds.length
        ? Project_Details.find({ _id: { $in: projectIds } })
            .select("projectName")
            .lean()
        : [],
      taskIds.length
        ? Tasks.find({ _id: { $in: taskIds } })
            .select("taskName")
            .lean()
        : [],
    ]);

    const projectMap = new Map(projects.map((p) => [String(p._id), p.projectName || ""]));
    const taskMap = new Map(tasks.map((t) => [String(t._id), t.taskName || ""]));

    const toIstIsoDate = (dt) => {
      if (!dt) return "";
      const ist = new Date(new Date(dt).getTime() + IST_OFFSET_MS);
      return ist.toISOString().slice(0, 10);
    };

    const groupedPrevMap = new Map();
    for (const r of combinedPrev) {
      const key = `${String(r.projectId || "")}::${String(r.taskId || "")}`;
      const iso = toIstIsoDate(r.createdAt);
      if (!groupedPrevMap.has(key)) {
        groupedPrevMap.set(key, {
          title: taskMap.get(String(r.taskId)) || "Task Report",
          projectName: projectMap.get(String(r.projectId)) || "",
          taskId: String(r.taskId || ""),
          fromDate: iso,
          toDate: iso,
          status: r.status || "Completed",
          outcomes: r.outcome ? [String(r.outcome).trim()] : [],
          priority: "Medium",
          isAutoPulled: true,
          isFromPending: false,
        });
      } else {
        const entry = groupedPrevMap.get(key);
        if (iso && (!entry.fromDate || iso < entry.fromDate)) entry.fromDate = iso;
        if (iso && (!entry.toDate || iso > entry.toDate)) entry.toDate = iso;
        if (r.outcome && String(r.outcome).trim()) {
          entry.outcomes.push(String(r.outcome).trim());
        }
        if (r.status) entry.status = r.status;
      }
    }

    const autoPreviousItems = Array.from(groupedPrevMap.values()).map((entry) => {
      let days = "";
      if (entry.fromDate && entry.toDate) {
        const diff =
          Math.round(
            (new Date(entry.toDate + "T00:00:00Z") -
              new Date(entry.fromDate + "T00:00:00Z")) /
              (24 * 60 * 60 * 1000),
          ) + 1;
        days = diff > 1 ? `${diff} Days` : "1 Day";
      }
      const dateText =
        entry.fromDate && entry.toDate
          ? entry.fromDate === entry.toDate
            ? entry.fromDate.split("-").reverse().join("/")
            : `${entry.fromDate.split("-").reverse().join("/")} to ${entry.toDate.split("-").reverse().join("/")}`
          : "";
      return {
        title: entry.title,
        projectName: entry.projectName,
        taskId: entry.taskId,
        fromDate: entry.fromDate,
        toDate: entry.toDate,
        dateText,
        days,
        status: entry.status,
        outcome: entry.outcomes.join("\n"),
        priority: entry.priority,
        isAutoPulled: true,
        isFromPending: false,
      };
    });

    // 3. Pull in-progress / overdue tasks from active (in-progress) projects
    const activeProjects = await Project_Details.find({
      status: {
        $in: ["In Progress", "InProgress", "in progress", "Ongoing", "ongoing"],
        $nin: ["Completed", "completed", "Canceled", "canceled", "Cancelled", "cancelled", "On Hold", "on hold", "Hold", "hold"],
      },
      percentage: { $lt: 100 },
    })
      .select("_id projectName")
      .lean();

    const activeProjectIds = activeProjects.map((p) => String(p._id));
    const pendingProjectMap = new Map(
      activeProjects.map((p) => [String(p._id), p.projectName || ""]),
    );

    const pendingTasksRaw = activeProjectIds.length
      ? await Tasks.find({
          projectId: { $in: activeProjectIds },
          $or: [
            { employee: employeeID },
            { "activities.employee": employeeID },
          ],
          status: {
            $in: [
              "In Progress",
              "InProgress",
              "in progress",
              "Overdue",
              "overdue",
            ],
          },
          percentage: { $lt: 100 },
        })
          .select("taskName projectId status priority startDate endDate")
          .limit(50)
          .lean()
      : [];

    const weekMonIso = toIstIsoDate(weekStart);
    const weekSatDate = new Date(weekStart.getTime() + 5 * 24 * 60 * 60 * 1000);
    const weekSatIso = toIstIsoDate(weekSatDate);

    const pendingTasks = pendingTasksRaw.map((t) => {
      const tStartIso = toIstIsoDate(t.startDate);
      const tEndIso = toIstIsoDate(t.endDate);
      const inWeek =
        tStartIso &&
        tEndIso &&
        tStartIso >= weekMonIso &&
        tEndIso <= toIstIsoDate(weekEnd);
      const fromDate = inWeek ? tStartIso : weekMonIso;
      const toDate = inWeek ? tEndIso : weekSatIso;
      const dateText =
        fromDate === toDate
          ? fromDate.split("-").reverse().join("/")
          : `${fromDate.split("-").reverse().join("/")} to ${toDate.split("-").reverse().join("/")}`;
      return {
        title: t.taskName || "Untitled Task",
        projectName: pendingProjectMap.get(String(t.projectId)) || "",
        taskId: String(t._id),
        fromDate,
        toDate,
        dateText,
        status: t.status || "In Progress",
        outcome: "",
        priority: t.priority || "Medium",
        isAutoPulled: false,
        isFromPending: true,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Weekly report data fetched successfully",
      data: {
        weekStart,
        weekEnd,
        existingReport,
        autoPreviousItems,
        pendingTasks,
      },
    });
  } catch (error) {
    console.error("Error in GET /weekly-task-reports/auto-fill:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch weekly report data" });
  }
});

/**
 * POST /api/weekly-task-reports
 * Create or update (Draft / Submitted) a weekly report for an employee.
 */
router.post("/", async (req, res) => {
  try {
    const {
      employeeID,
      employeeName,
      designation,
      department,
      weekStart: weekStartStr,
      previousWeekItems = [],
      upcomingWeekItems = [],
      action = "Submitted",
    } = req.body;

    if (!employeeID) {
      return res
        .status(400)
        .json({ success: false, message: "employeeID is required" });
    }

    const { weekStart, weekEnd } = getWeekBoundsFromDateStr(weekStartStr);
    const nextStatus = action === "Draft" ? "Draft" : "Submitted";

    const existing = await WeeklyTaskReports.findOne({
      employeeID,
      weekStart,
    });

    if (existing && existing.status === "Accepted") {
      return res.status(409).json({
        success: false,
        message: "Accepted weekly reports cannot be modified",
      });
    }

    const sanitizeItems = (items) =>
      (Array.isArray(items) ? items : [])
        .filter((i) => i && String(i.title || "").trim())
        .map((i) => ({
          title: String(i.title).trim(),
          projectName: String(i.projectName || "").trim(),
          taskId: String(i.taskId || ""),
          dateText: String(i.dateText || "").trim(),
          days: String(i.days || "").trim(),
          status: String(i.status || "Completed"),
          outcome: String(i.outcome || "").trim(),
          priority: String(i.priority || "Medium"),
          isAutoPulled: Boolean(i.isAutoPulled),
          isFromPending: Boolean(i.isFromPending),
        }));

    const updatePayload = {
      employeeID,
      employeeName: employeeName || "",
      designation: designation || "",
      department: department || "",
      weekStart,
      weekEnd,
      previousWeekItems: sanitizeItems(previousWeekItems),
      upcomingWeekItems: sanitizeItems(upcomingWeekItems),
      status: nextStatus,
      ...(nextStatus === "Submitted" ? { submittedAt: new Date() } : {}),
    };

    const report = await WeeklyTaskReports.findOneAndUpdate(
      { employeeID, weekStart },
      { $set: updatePayload },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );

    return res.status(200).json({
      success: true,
      message:
        nextStatus === "Draft"
          ? "Weekly report saved as draft"
          : "Weekly report submitted successfully",
      data: report,
    });
  } catch (error) {
    console.error("Error in POST /weekly-task-reports:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to save weekly report" });
  }
});

/**
 * GET /api/weekly-task-reports/my-history
 * Paginated history for an employee.
 */
router.get("/my-history", async (req, res) => {
  try {
    const { employeeID, page = 1, limit = 20 } = req.query;
    if (!employeeID) {
      return res
        .status(400)
        .json({ success: false, message: "employeeID is required" });
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    const [reports, total] = await Promise.all([
      WeeklyTaskReports.find({ employeeID })
        .sort({ weekStart: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      WeeklyTaskReports.countDocuments({ employeeID }),
    ]);

    return res.status(200).json({
      success: true,
      message: "History fetched successfully",
      data: { reports, total, page: pageNum, limit: limitNum },
    });
  } catch (error) {
    console.error("Error in GET /weekly-task-reports/my-history:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch history" });
  }
});

/**
 * GET /api/weekly-task-reports/head/list
 * Project Head / Team Head view of employee weekly reports.
 */
router.get("/head/list", async (req, res) => {
  try {
    const {
      weekStart: weekStartStr,
      status,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const filter = { status: { $ne: "Draft" } };
    if (weekStartStr) {
      const { weekStart } = getWeekBoundsFromDateStr(weekStartStr);
      filter.weekStart = weekStart;
    }
    if (status && status !== "All") {
      filter.status = status;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [
        { employeeName: regex },
        { employeeID: regex },
        { department: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [reports, total] = await Promise.all([
      WeeklyTaskReports.find(filter)
        .sort({ weekStart: -1, submittedAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      WeeklyTaskReports.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Team weekly reports fetched successfully",
      data: { reports, total, page: pageNum, limit: limitNum },
    });
  } catch (error) {
    console.error("Error in GET /weekly-task-reports/head/list:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch team reports" });
  }
});

/**
 * PATCH /api/weekly-task-reports/head/review/:id
 * Accept or Reject a submitted weekly report.
 */
router.patch("/head/review/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reviewRemarks = "", reviewerID = "", reviewerName = "" } =
      req.body;

    if (!["Accepted", "Rejected"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be 'Accepted' or 'Rejected'",
      });
    }

    const updated = await WeeklyTaskReports.findByIdAndUpdate(
      id,
      {
        $set: {
          status: action,
          reviewRemarks: String(reviewRemarks || "").trim(),
          reviewedBy: {
            employeeID: reviewerID,
            employeeName: reviewerName,
          },
          reviewedAt: new Date(),
        },
      },
      { new: true },
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Weekly report not found" });
    }

    return res.status(200).json({
      success: true,
      message: `Weekly report ${action.toLowerCase()} successfully`,
      data: updated,
    });
  } catch (error) {
    console.error("Error in PATCH /weekly-task-reports/head/review/:id:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to review weekly report" });
  }
});

/**
 * GET /api/weekly-task-reports/head/print
 * Returns Accepted reports (by default) for aligned printing / PDF export.
 */
router.get("/head/print", async (req, res) => {
  try {
    const { weekStart: weekStartStr, includeAll = "false" } = req.query;
    const { weekStart, weekEnd } = getWeekBoundsFromDateStr(weekStartStr);

    const filter = {
      weekStart,
      status: includeAll === "true" ? { $ne: "Draft" } : "Accepted",
    };

    const reports = await WeeklyTaskReports.find(filter)
      .sort({ employeeName: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      message: "Printable weekly reports fetched successfully",
      data: { weekStart, weekEnd, reports },
    });
  } catch (error) {
    console.error("Error in GET /weekly-task-reports/head/print:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to fetch printable reports" });
  }
});

module.exports = router;

