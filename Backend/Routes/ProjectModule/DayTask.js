const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const {
  Tasks,
  DayReport,
  TaskReports,
  TaskReportsReview,
} = require("../../Models/DB_Collections");

const getTodayRangeIST = () => {
  const date = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const parts = formatter.formatToParts(date);
  const year = parseInt(parts.find(p => p.type === "year").value);
  const month = parseInt(parts.find(p => p.type === "month").value) - 1;
  const day = parseInt(parts.find(p => p.type === "day").value);

  const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0) - 5.5 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999) - 5.5 * 60 * 60 * 1000);
  return { start, end };
};

router.post("/", async (req, res) => {
  try {
    const { projectId, taskId, activityId, employeeID } = req.body;

    if (!projectId || !employeeID) {
      return res.status(400).json({
        success: false,
        message: "projectId and employeeID are required",
      });
    }

    const { start: todayStart, end: todayEnd } = getTodayRangeIST();

    const query = {
      employeeID,
      createdAt: {
        $gte: todayStart,
        $lte: todayEnd,
      },
    };

    if (taskId) {
      query.taskId = taskId;
    }

    if (activityId) {
      query.activityId = activityId;
    }

    const existingReport = await DayReport.findOne(query);

    if (existingReport) {
      return res.status(400).json({
        success: false,
        message: "Day report already exists for this task/activity today",
      });
    }

    const dayReport = new DayReport({
      projectId,
      taskId: taskId || "",
      activityId: activityId || null,
      employeeID,
    });

    await dayReport.save();

    res.status(201).json({
      success: true,
      message: "Day report created successfully",
      data: dayReport,
    });
  } catch (error) {
    console.error("Error creating day report:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create day report",
      error: error.message,
    });
  }
});

router.delete("/", async (req, res) => {
  try {
    const { employeeID, taskId, activityId } = req.body;

    if (!employeeID) {
      return res.status(400).json({
        success: false,
        message: "employeeID is required",
      });
    }

    const { start: todayStart, end: todayEnd } = getTodayRangeIST();

    const dayReportQuery = {
      employeeID,
      createdAt: {
        $gte: todayStart,
        $lte: todayEnd,
      },
    };

    if (taskId) dayReportQuery.taskId = taskId;
    if (activityId) dayReportQuery.activityId = activityId;

    const dayReport = await DayReport.findOne(dayReportQuery);

    if (!dayReport) {
      return res.status(404).json({
        success: false,
        message: "Today's day report not found",
      });
    }

    const reportQuery = {
      createdAt: {
        $gte: todayStart,
        $lte: todayEnd,
      },
    };

    if (activityId) {
      reportQuery.activityId = activityId;
    } else {
      reportQuery.taskId = taskId;
      reportQuery.activityId = null;
    }

    const [taskReport, reviewReport] = await Promise.all([
      TaskReports.findOne(reportQuery).lean(),
      TaskReportsReview.findOne(reportQuery).lean(),
    ]);

    if (taskReport || reviewReport) {
      return res.status(200).json({
        success: false,
        canRemove: false,
        message:
          "Work report already exists for today. Day report cannot be removed.",
      });
    }

    const deletedReport =
      await DayReport.findOneAndDelete(dayReportQuery);

    return res.status(200).json({
      success: true,
      canRemove: true,
      message: "Day report removed successfully",
      data: deletedReport,
    });
  } catch (error) {
    console.error("Error deleting day report:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete day report",
      error: error.message,
    });
  }
});

router.get("/employee/:employeeID", async (req, res) => {
  try {
    const { employeeID } = req.params;

    if (!employeeID) {
      return res.status(400).json({
        success: false,
        message: "employeeID is required",
      });
    }

    const { start: startOfToday, end: endOfToday } = getTodayRangeIST();

    const dayReports = await DayReport.find({
      employeeID,
      createdAt: {
        $gte: startOfToday,
        $lte: endOfToday,
      },
    }).lean();

    if (!dayReports || dayReports.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Day reports fetched successfully",
        data: [],
      });
    }

    const taskIds = [
      ...new Set(
        dayReports
          .map((r) => r.taskId)
          .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
      ),
    ];
    const activityIds = [
      ...new Set(
        dayReports
          .map((r) => r.activityId)
          .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
      ),
    ];

    const reviewFilters = [];
    if (taskIds.length > 0) reviewFilters.push({ taskId: { $in: taskIds } });
    if (activityIds.length > 0) reviewFilters.push({ activityId: { $in: activityIds } });

    const [tasksList, reviewList] = await Promise.all([
      Tasks.find({ _id: { $in: taskIds } }).lean(),
      reviewFilters.length > 0
        ? TaskReportsReview.find({
            $or: reviewFilters,
            percentage: 100,
          })
            .sort({ createdAt: -1 })
            .lean()
        : [],
    ]);

    const taskMap = new Map(tasksList.map((t) => [t._id.toString(), t]));
    const reviewTaskSet = new Set(
      reviewList
        .filter((r) => !r.activityId || r.activityId === "null" || r.activityId === "")
        .map((r) => r.taskId?.toString())
    );
    const reviewActivitySet = new Set(
      reviewList
        .filter((r) => r.activityId && r.activityId !== "null" && r.activityId !== "")
        .map((r) => r.activityId?.toString())
    );

    const filteredReports = [];
    for (const report of dayReports) {
      const task = taskMap.get(report.taskId?.toString());
      if (!task) continue;

      if (report.activityId) {
        const activity = task.activities?.find(
          (act) => act._id.toString() === report.activityId.toString()
        );
        const has100Review = reviewActivitySet.has(report.activityId.toString());
        if (activity && activity.percentage < 100 && !has100Review) {
          filteredReports.push(report);
        }
      } else {
        const has100Review = reviewTaskSet.has(report.taskId.toString());
        if (task.percentage < 100 && !has100Review) {
          filteredReports.push(report);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: "Day reports fetched successfully",
      data: filteredReports,
      totalTodayReports: dayReports.length,
    });
  } catch (error) {
    console.error("Error fetching day reports:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch day reports",
      error: error.message,
    });
  }
});

// Alias for employee today check
router.get("/employee-today/:employeeID", async (req, res) => {
  try {
    const { employeeID } = req.params;
    if (!employeeID) {
      return res.status(400).json({
        success: false,
        message: "employeeID is required",
      });
    }

    const { start: startOfToday, end: endOfToday } = getTodayRangeIST();
    const dayReports = await DayReport.find({
      employeeID,
      createdAt: {
        $gte: startOfToday,
        $lte: endOfToday,
      },
    }).lean();

    return res.status(200).json({
      success: true,
      message: "Today's day reports fetched",
      data: dayReports || [],
    });
  } catch (error) {
    console.error("Error fetching today's day reports:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch today's day reports",
      error: error.message,
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const dayReports = await DayReport.find();

    res.status(200).json({
      success: true,
      message: "All day reports fetched successfully",
      data: dayReports,
    });
  } catch (error) {
    console.error("Error fetching all day reports:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch day reports",
      error: error.message,
    });
  }
});

router.get("/detailed/employee/:employeeID", async (req, res) => {
  try {
    const { employeeID } = req.params;

    if (!employeeID) {
      return res.status(400).json({
        success: false,
        message: "employeeID is required",
      });
    }

    const dayReports = await DayReport.find({ employeeID })
      .populate("projectId")
      .populate("taskId");

    res.status(200).json({
      success: true,
      message: "Day reports with details fetched successfully",
      data: dayReports,
    });
  } catch (error) {
    console.error("Error fetching detailed day reports:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch day reports",
      error: error.message,
    });
  }
});

module.exports = router;
