const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const {
  Tasks,
  Project_Details,
  DayReport,
  UnscheduledTask,
  TaskReports,
  TaskReportsReview
} = require("../../Models/DB_Collections");
const { queryWithRetry } = require("../../dataBase/connection");

const getTodayRangeIST = () => {
  const date = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const parts = formatter.formatToParts(date);
  const year = parseInt(parts.find((p) => p.type === "year").value);
  const month = parseInt(parts.find((p) => p.type === "month").value) - 1;
  const day = parseInt(parts.find((p) => p.type === "day").value);

  const start = new Date(
    Date.UTC(year, month, day, 0, 0, 0, 0) - 5.5 * 60 * 60 * 1000
  );
  const end = new Date(
    Date.UTC(year, month, day, 23, 59, 59, 999) - 5.5 * 60 * 60 * 1000
  );
  return { start, end };
};

const formatDate = (date) => {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};


function isTimeOverlapping(startA, endA, startB, endB) {
  return new Date(startA) < new Date(endB) && new Date(endA) > new Date(startB);
}

const sendTaskAssignmentNotification = (io, employeeId, taskName, projectName, timeline, taskId) => {

  if (!io) {
    console.warn(`⚠️ Socket.io not available, notification not sent to ${employeeId}`);
    return;
  }

  try {
    if (!employeeId || employeeId.trim() === "") {
      console.warn(`⚠️ Invalid employee ID: ${employeeId}`);
      return;
    }

    const notificationData = {
      type: "TASK_ASSIGNED",
      title: "New Task Assigned",
      message: `You have been assigned to: ${taskName}`,
      details: {
        taskName,
        projectName,
        timeline,
        taskId,
      },
      timestamp: new Date().toISOString(),
    };

    console.log(`🔔 Sending task assignment notification to ${employeeId}:`, notificationData);

    io.to(employeeId).emit("task_assigned", {
      data: notificationData,
      receiverIds: [employeeId],
    });

    console.log(`✅ Task assignment notification sent to ${employeeId}: ${taskName}`);
  } catch (error) {
    console.error(`❌ Failed to send task notification to ${employeeId}:`, error.message);
  }
};

// const checkInternalActivityConflicts = (activities) => {
//   const conflicts = [];

//   for (let i = 0; i < activities.length; i++) {
//     const activity1 = activities[i];

//     if (!activity1.employee || !activity1.startDate || !activity1.endDate) {
//       continue;
//     }

//     const start1Time = activity1.startTime || "09:30";
//     const end1Time = activity1.endTime || "18:30";
//     const start1 = `${activity1.startDate}T${start1Time}`;
//     const end1 = `${activity1.endDate}T${end1Time}`;

//     for (let j = i + 1; j < activities.length; j++) {
//       const activity2 = activities[j];

//       if (!activity2.employee || !activity2.startDate || !activity2.endDate) {
//         continue;
//       }

//       if (activity1.employee === activity2.employee) {
//         const start2Time = activity2.startTime || "09:30";
//         const end2Time = activity2.endTime || "18:30";
//         const start2 = `${activity2.startDate}T${start2Time}`;
//         const end2 = `${activity2.endDate}T${end2Time}`;

//         if (isTimeOverlapping(start1, end1, start2, end2)) {
//           conflicts.push({
//             activity1Index: i,
//             activity2Index: j,
//             activity1Name: activity1.activityName || `Activity ${i + 1}`,
//             activity2Name: activity2.activityName || `Activity ${j + 1}`,
//             employeeId: activity1.employee,
//           });
//         }
//       }
//     }
//   }

//   return conflicts;
// };

const calculateTaskPercentage = (activities) => {
  if (!activities || activities.length === 0) {
    return 0;
  }

  const activeActivities = activities.filter((act) => act.status !== "Cancelled");
  if (activeActivities.length === 0) {
    return 0;
  }

  const totalPercentage = activeActivities.reduce((sum, activity) => {
    return sum + (activity.percentage || 0);
  }, 0);

  return Math.round(totalPercentage / activeActivities.length);
};

const updateProjectPercentage = async (projectId) => {
  try {
    const allTasks = await Tasks.find({ projectId }).lean();
    const activeTasks = allTasks.filter((task) => task.status !== "Cancelled");

    if (!activeTasks || activeTasks.length === 0) {
      await Project_Details.findByIdAndUpdate(projectId, { percentage: 0 });
      return;
    }

    let completedTaskCount = 0;
    const totalPercentage = activeTasks.reduce((sum, task) => {
      const taskPct = task.percentage || 0;
      if (taskPct >= 100) completedTaskCount++;
      return sum + taskPct;
    }, 0);

    let projectPercentage = Math.round(totalPercentage / activeTasks.length);
    if (projectPercentage >= 100 && completedTaskCount < activeTasks.length) {
      projectPercentage = 99;
    }

    await Project_Details.findByIdAndUpdate(projectId, {
      percentage: projectPercentage,
    });

    return projectPercentage;
  } catch (error) {
    console.error("Error updating project percentage:", error);
    throw error;
  }
};

// ========== BATCH SAVE TASKS (High Performance <300ms) ==========
router.post("/batch-save", async (req, res) => {
  const startTime = Date.now();
  try {
    const { projectId, createdTasks = [], updatedTasks = [], deletedTaskIds = [] } = req.body;

    if (!projectId) {
      return res.status(400).json({ success: false, message: "Project ID is required" });
    }

    const io = req.app.get("io");

    // 1. Delete tasks in bulk
    if (deletedTaskIds && deletedTaskIds.length > 0) {
      await Tasks.deleteMany({ _id: { $in: deletedTaskIds } });
    }

    // 2. Create new tasks in bulk
    let insertedTasks = [];
    if (createdTasks && createdTasks.length > 0) {
      const tasksToInsert = createdTasks.map((taskData) => {
        const activities = (taskData.activities || []).map((activity) => {
          const { _id, ...activityFields } = activity;
          const updatedActivity = { ...activityFields };
          if (_id && !String(_id).startsWith("temp_")) {
            updatedActivity._id = _id;
          }
          return {
            ...updatedActivity,
            percentage: activity.percentage || 0,
            status: activity.status || "Not Started",
          };
        });

        const taskPercentage = activities.length > 0 ? calculateTaskPercentage(activities) : 0;

        return {
          projectId,
          employeeID: taskData.employeeID || "",
          taskName: taskData.taskName,
          description: taskData.description || "",
          startDate: taskData.startDate,
          startTime: taskData.startTime || "09:30",
          endDate: taskData.endDate,
          endTime: taskData.endTime || "20:30",
          employee: taskData.employees || taskData.employee || "",
          department: taskData.department || "",
          teams: taskData.teams || [],
          activities: activities,
          percentage: taskPercentage,
          points: taskData.points || [],
          status: taskData.status || "Not Started",
          supportingPersons: taskData.supportingPersons || [],
        };
      });

      insertedTasks = await Tasks.insertMany(tasksToInsert);
    }

    // 3. Update existing tasks concurrently
    if (updatedTasks && updatedTasks.length > 0) {
      await Promise.all(
        updatedTasks.map((task) => {
          const employeeToSend = (task.activities && task.activities.length > 0) ? "" : (task.employees || task.employee || "");
          const updateData = {
            taskName: task.taskName,
            description: task.description || "",
            startDate: task.startDate,
            startTime: task.startTime || "09:30",
            endDate: task.endDate,
            endTime: task.endTime || "20:30",
            employee: employeeToSend,
            department: task.department || "",
            activities: (task.activities || []).map((act) => {
              const { _id, ...activityFields } = act;
              const updatedAct = { ...activityFields };
              if (_id && !String(_id).startsWith("temp_")) {
                updatedAct._id = _id;
              }
              return updatedAct;
            }),
            points: task.points || [],
            status: task.status || "In Progress",
            supportingPersons: task.supportingPersons || [],
            changedBy: task.changedBy || "Unknown",
          };

          if (updateData.activities.length > 0) {
            updateData.percentage = calculateTaskPercentage(updateData.activities);
          }

          return Tasks.findByIdAndUpdate(task.id || task._id, updateData, { new: true });
        })
      );
    }

    // Non-blocking background updates
    setImmediate(() => {
      updateProjectPercentage(projectId).catch((err) => console.error("Error updating project %:", err));
      if (io) {
        io.to(`project_${projectId}`).emit("tasks_updated", {
          projectId,
          timestamp: new Date().toISOString(),
        });
      }
    });

    const duration = Date.now() - startTime;
    console.log(`⚡ Batch save completed in ${duration}ms`);

    return res.status(200).json({
      success: true,
      message: "Tasks saved successfully",
      durationMs: duration,
    });
  } catch (error) {
    console.error("Error in batch-save tasks:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save tasks",
      error: error.message,
    });
  }
});

router.post("/create", async (req, res) => {
  try {
    const { projectId, tasks } = req.body;

    if (!projectId || !tasks || !Array.isArray(tasks)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request data",
      });
    }

    const validationErrors = [];

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];

      if (!task.taskName || task.taskName.trim() === "") {
        validationErrors.push(`Task ${i + 1}: Task name is required`);
      }

      if (!task.startDate || !task.endDate) {
        validationErrors.push(
          `Task ${i + 1}: Start and end dates are required`
        );
      }
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: validationErrors,
      });
    }

    const createdTasks = [];

    const project = await Project_Details.findById(projectId).lean();
    const projectName = project?.projectName || "Unknown Project";

    const io = req.app.get("io");

    for (const taskData of tasks) {
      const activities = taskData.activities
        ? taskData.activities.map((activity) => {
            const { _id, ...activityFields } = activity;
            const updatedActivity = { ...activityFields };

            // Only keep _id if it's NOT a temporary string ID
            if (_id && !String(_id).startsWith("temp_")) {
              updatedActivity._id = _id;
            }

            return {
              ...updatedActivity,
              percentage: activity.percentage || 0,
              status: activity.status || "Not Started",
            };
          })
        : [];

      const taskPercentage =
        activities.length > 0 ? calculateTaskPercentage(activities) : 0;

      const task = new Tasks({
        projectId,
        employeeID: taskData.employeeID,
        taskName: taskData.taskName,
        description: taskData.description,
        startDate: taskData.startDate,
        startTime: taskData.startTime || "09:30",
        endDate: taskData.endDate,
        endTime: taskData.endTime || "20:30",
        employee: taskData.employees || "",
        department: taskData.department || "",
        teams: taskData.teams || [],
        activities: activities,
        percentage: taskPercentage,
        points: taskData.points,
        status: "Not Started",
      });

      const savedTask = await task.save();
      createdTasks.push(savedTask);


      const employeesArray = Array.isArray(taskData.employees)
        ? taskData.employees
        : (taskData.employees ? [taskData.employees] : []);

      if (employeesArray.length > 0) {
        const timeline = `${formatDate(taskData.startDate)} to ${formatDate(taskData.endDate)}`;
        for (const employeeId of employeesArray) {
          sendTaskAssignmentNotification(
            io,
            employeeId,
            taskData.taskName,
            projectName,
            timeline,
            savedTask._id
          );
        }
      } else {
        console.log("❌ No task employees to notify");
      }

      if (taskData.activities && Array.isArray(taskData.activities)) {
        console.log("✅ Checking activities for notifications");
        for (const activity of taskData.activities) {
          console.log("🔄 Activity:", activity.activityName, "Employee:", activity.employee);
          if (activity.employee) {
            const timeline = `${formatDate(activity.startDate)} to ${formatDate(activity.endDate)}`;
            sendTaskAssignmentNotification(
              io,
              activity.employee,
              `${taskData.taskName} - ${activity.activityName}`,
              projectName,
              timeline,
              savedTask._id
            );
          }
        }
      } else {
        console.log("❌ No activities to notify");
      }
    }


    await updateProjectPercentage(projectId);

    io.to(`project_${projectId}`).emit("tasks_created", {
      projectId,
      tasksCreated: createdTasks,
      message: `${createdTasks.length} new task(s) created`,
      timestamp: new Date().toISOString(),
    });

    res.status(201).json({
      success: true,
      message: `${createdTasks.length} task(s) created successfully`,
      tasks: createdTasks,
    });
  } catch (error) {
    console.error("Error creating tasks:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create tasks",
      error: error.message,
    });
  }
});

// ─── GET /deadline-tasks ──────────────────────────────────────────────────────
// Returns tasks and sub-activities whose deadline (endDate) falls on the requested date.
// Query params:
//   date: YYYY-MM-DD or DD/MM/YYYY (defaults to today in IST)
//   employeeId: string (optional, when regular employee or filtering by employee)
//   isHead: "true" | "false" (whether caller is Team Head / Project Head / Admin / Management)
router.get("/deadline-tasks", async (req, res) => {
  try {
    const { date, employeeId, isHead } = req.query;

    const toISTDateStr = (rawVal) => {
      if (!rawVal) return "";
      const str = String(rawVal).trim();
      // Format 1: YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
      // Format 2: DD/MM/YYYY
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
        const parts = str.split("/");
        return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
      }
      // Format 3: DD-MM-YYYY
      if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(str)) {
        const parts = str.split("-");
        return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
      }
      // Format 4: ISO string (e.g. 2026-11-16T... or Date object)
      const dateObj = new Date(str);
      if (!isNaN(dateObj.getTime())) {
        return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(dateObj);
      }
      return str.split("T")[0];
    };

    // Default to current date in IST (YYYY-MM-DD)
    const targetDateStr = date
      ? toISTDateStr(date)
      : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const isUserHead = isHead === "true" || isHead === true;

    // Fetch aliases for the employee if employeeId is provided
    let empAliases = [];
    if (employeeId) {
      const cleanId = String(employeeId).trim();
      empAliases.push(cleanId);
      try {
        const empRows = await queryWithRetry(
          `SELECT employee_id, intern_id FROM employees_details WHERE employee_id = ? OR intern_id = ? LIMIT 1`,
          [cleanId, cleanId]
        );
        if (empRows && empRows.length > 0) {
          const row = empRows[0];
          if (row.employee_id) empAliases.push(String(row.employee_id).trim());
          if (row.intern_id) empAliases.push(String(row.intern_id).trim());
        }
      } catch (err) {
        console.error("Error fetching aliases for deadline-tasks:", err);
      }
    }
    const empAliasSet = new Set(empAliases.map((a) => a.toLowerCase()));

    // Find all tasks that are active (not Cancelled)
    const rawTasks = await Tasks.find(
      {
        status: { $ne: "Cancelled" },
      },
      {
        projectId: 1,
        taskName: 1,
        employeeID: 1,
        employee: 1,
        department: 1,
        startDate: 1,
        startTime: 1,
        endDate: 1,
        endTime: 1,
        percentage: 1,
        status: 1,
        statusHistory: 1,
        activities: 1,
        supportingPersons: 1,
      }
    ).lean();

    // Collect project IDs to get Project Name
    const projectIds = [
      ...new Set(
        rawTasks
          .map((t) => t.projectId)
          .filter((p) => p && mongoose.Types.ObjectId.isValid(p))
      ),
    ];

    const projectDocs = await Project_Details.find(
      { _id: { $in: projectIds } },
      { projectName: 1, companyName: 1 }
    ).lean();

    const projectMap = new Map(
      projectDocs.map((p) => [p._id.toString(), p.projectName || p.companyName || ""])
    );

    // Fetch active underReview reports and latest reports to get accurate status & latest report date
    const allTaskIds = rawTasks.map((t) => t._id);
    const [reviewReports, normalReports] = await Promise.all([
      TaskReportsReview.find({
        taskId: { $in: allTaskIds },
        status: "underReview",
      })
        .sort({ createdAt: -1 })
        .select("taskId activityId status percentage createdAt")
        .lean(),
      TaskReports.find({
        taskId: { $in: allTaskIds },
      })
        .sort({ createdAt: -1 })
        .select("taskId activityId status percentage createdAt")
        .lean(),
    ]);

    const reviewMap = new Map();
    reviewReports.forEach((r) => {
      const tId = r.taskId ? r.taskId.toString() : "";
      if (!tId) return;
      const actId = r.activityId ? r.activityId.toString() : "";
      const key = actId ? `${tId}_${actId}` : tId;
      if (!reviewMap.has(key)) reviewMap.set(key, r);
    });

    const reportMap = new Map();
    normalReports.forEach((r) => {
      const tId = r.taskId ? r.taskId.toString() : "";
      if (!tId) return;
      const actId = r.activityId ? r.activityId.toString() : "";
      const key = actId ? `${tId}_${actId}` : tId;
      if (!reportMap.has(key)) reportMap.set(key, r);
    });

    const deadlineItems = [];

    const matchesEmployee = (empVal) => {
      if (isUserHead) return true;
      if (!employeeId) return true;
      const strVal = String(empVal || "").trim().toLowerCase();
      return empAliasSet.has(strVal);
    };

    rawTasks.forEach((t) => {
      const projName = t.projectId ? projectMap.get(t.projectId.toString()) || "" : "";
      const tIdStr = t._id.toString();

      // Check if task itself is underReview or has latest report
      const taskReview = reviewMap.get(tIdStr);
      const taskLatestReport = taskReview || reportMap.get(tIdStr);
      const taskStatus = taskReview?.status === "underReview" ? "underReview" : (t.status || "Not Started");
      const taskPercentage = taskReview?.percentage !== undefined ? taskReview.percentage : (t.percentage || 0);

      // 1. Check parent task deadline
      if (t.endDate) {
        const taskEndStr = toISTDateStr(t.endDate);
        if (taskEndStr === targetDateStr) {
          const empList = Array.isArray(t.employee)
            ? t.employee
            : t.employee
            ? [t.employee]
            : t.employeeID
            ? [t.employeeID]
            : [];

          empList.forEach((emp) => {
            if (!emp) return;
            const empStr = emp.toString().trim();
            if (!matchesEmployee(empStr)) return;

            deadlineItems.push({
              id: `${t._id}_task_${empStr}`,
              taskId: t._id,
              projectId: t.projectId,
              projectName: projName,
              taskName: t.taskName || "Untitled Task",
              activityName: null,
              isActivity: false,
              employeeId: empStr,
              department: t.department || "",
              startDate: t.startDate || "",
              startTime: t.startTime || "",
              endDate: t.endDate || "",
              endTime: t.endTime || "18:30",
              percentage: taskPercentage,
              status: taskStatus,
              statusHistory: t.statusHistory || [],
              latestReportDate: taskLatestReport?.createdAt || null,
            });
          });
        }
      }

      // 2. Check activities deadline
      if (Array.isArray(t.activities)) {
        t.activities.forEach((act) => {
          if (act.status === "Cancelled") return;
          if (act.endDate) {
            const actEndStr = toISTDateStr(act.endDate);
            if (actEndStr === targetDateStr) {
              const actEmp = act.employee ? act.employee.toString().trim() : "";
              if (!actEmp) return;
              if (!matchesEmployee(actEmp)) return;

              const actIdStr = act._id ? act._id.toString() : "";
              const actKey = `${tIdStr}_${actIdStr}`;
              const actReview = reviewMap.get(actKey);
              const actLatestReport = actReview || reportMap.get(actKey);
              const actStatus = actReview?.status === "underReview" ? "underReview" : (act.status || "Not Started");
              const actPercentage = actReview?.percentage !== undefined ? actReview.percentage : (act.percentage || 0);

              deadlineItems.push({
                id: `${t._id}_act_${act._id || Math.random()}_${actEmp}`,
                taskId: t._id,
                activityId: act._id,
                projectId: t.projectId,
                projectName: projName,
                taskName: t.taskName || "Untitled Task",
                activityName: act.activityName || "Activity",
                isActivity: true,
                employeeId: actEmp,
                department: act.department || t.department || "",
                startDate: act.startDate || "",
                startTime: act.startTime || "",
                endDate: act.endDate || "",
                endTime: act.endTime || "18:30",
                percentage: actPercentage,
                status: actStatus,
                statusHistory: act.statusHistory || t.statusHistory || [],
                latestReportDate: actLatestReport?.createdAt || null,
              });
            }
          }
        });
      }
    });

    res.status(200).json({
      success: true,
      message: "Deadline tasks fetched successfully",
      date: targetDateStr,
      count: deadlineItems.length,
      data: deadlineItems,
    });
  } catch (error) {
    console.error("Error fetching deadline tasks:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch deadline tasks",
      error: error.message,
    });
  }
});

let dashboardCache = {
  data: null,
  timestamp: 0,
};
const DASHBOARD_CACHE_TTL = 15 * 1000; // 15 seconds

router.get("/dashboard", async (req, res) => {
  try {
    const now = Date.now();
    if (dashboardCache.data && now - dashboardCache.timestamp < DASHBOARD_CACHE_TTL) {
      return res.json(dashboardCache.data);
    }

    const { start: todayStart, end: todayEnd } = getTodayRangeIST();

    // 1. Fetch only today's unscheduled tasks, day reports, and active employees concurrently
    const todayDateStr = new Date().toLocaleDateString("en-CA");
    const leaveQuery = `
      SELECT id, employee_id, leave_type, from_date, to_date, reason, status, management_status, team_head_status, management_remark, team_head_remark
      FROM leave_requests
      WHERE (status = 'approved' OR management_status = 'approved' OR team_head_status = 'approved')
        AND ? BETWEEN DATE(from_date) AND COALESCE(DATE(to_date), DATE(from_date))
    `;

    const employeeQuery = `
      SELECT employee_id, intern_id, employee_name, profile_url, designation, working_status
      FROM employees_details
      WHERE working_status = 'Active'
    `;

    const [unscheduledTask, dayTask, allActiveEmployees, approvedLeaves, activeAssignedTasks] =
      await Promise.all([
        UnscheduledTask.find({
          createdAt: { $gte: todayStart, $lte: todayEnd },
        }).lean(),
        DayReport.find({
          createdAt: { $gte: todayStart, $lte: todayEnd },
        }).lean(),
        queryWithRetry(employeeQuery).catch(() => []),
        queryWithRetry(leaveQuery, [todayDateStr]).catch((lErr) => {
          console.error("Error fetching approved leaves for dashboard:", lErr);
          return [];
        }),
        Tasks.find(
          {
            status: { $nin: ["Completed", "Cancelled"] },
          },
          {
            employee: 1,
            supportingPersons: 1,
            "activities.employee": 1,
            "activities.supportingPersons": 1,
            "activities.status": 1,
          }
        ).lean(),
      ]);

    // Extract all employee IDs who currently have active assigned tasks/activities
    const assignedEmployeeIdsSet = new Set();
    (activeAssignedTasks || []).forEach((t) => {
      if (Array.isArray(t.employee)) {
        t.employee.forEach((emp) => emp && assignedEmployeeIdsSet.add(emp.toString().trim()));
      } else if (t.employee) {
        assignedEmployeeIdsSet.add(t.employee.toString().trim());
      }
      (t.supportingPersons || []).forEach((sp) => sp && assignedEmployeeIdsSet.add(sp.toString().trim()));

      (t.activities || []).forEach((act) => {
        if (act.status !== "Completed" && act.status !== "Cancelled") {
          if (act.employee) assignedEmployeeIdsSet.add(act.employee.toString().trim());
          (act.supportingPersons || []).forEach((sp) => sp && assignedEmployeeIdsSet.add(sp.toString().trim()));
        }
      });
    });
    const assignedEmployeeIds = Array.from(assignedEmployeeIdsSet);

    // 2. Batch fetch ONLY tasks referenced in today's day reports (avoid N+1 and full collection dump)
    const taskIds = [
      ...new Set(
        dayTask
          .map((d) => d.taskId)
          .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
      ),
    ];

    const tasksMap = new Map();
    const projectsMap = new Map();

    if (taskIds.length > 0) {
      const referencedTasks = await Tasks.find(
        { _id: { $in: taskIds } },
        {
          taskName: 1,
          description: 1,
          startDate: 1,
          endDate: 1,
          startTime: 1,
          endTime: 1,
          activities: 1,
          projectId: 1,
        }
      ).lean();

      referencedTasks.forEach((t) => tasksMap.set(t._id.toString(), t));

      const projectIds = [
        ...new Set(
          referencedTasks
            .map((t) => t.projectId)
            .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
        ),
      ];

      if (projectIds.length > 0) {
        const referencedProjects = await Project_Details.find(
          { _id: { $in: projectIds } },
          { projectName: 1 }
        ).lean();
        referencedProjects.forEach((p) =>
          projectsMap.set(p._id.toString(), p.projectName)
        );
      }
    }

    // 2b. Fetch today's submitted TaskReports and TaskReportsReview (100% underReview) for O(1) lookup
    const [todayReports, todayReviews] = await Promise.all([
      TaskReports.find({
        $or: [
          { createdAt: { $gte: todayStart, $lte: todayEnd } },
          { updatedAt: { $gte: todayStart, $lte: todayEnd } },
        ],
      })
        .select("employeeID taskId activityId percentage status createdAt updatedAt")
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean(),
      TaskReportsReview.find({
        status: "underReview",
        $or: [
          { createdAt: { $gte: todayStart, $lte: todayEnd } },
          { updatedAt: { $gte: todayStart, $lte: todayEnd } },
        ],
      })
        .select("employeeID taskId activityId percentage status createdAt updatedAt")
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean(),
    ]);
    const reportMap = new Map();
    const addReportToMap = (r, isReview = false) => {
      const empKey = String(r.employeeID || "").trim().toLowerCase();
      const taskKey = String(r.taskId || "").trim();
      const actKey = String(r.activityId || "").trim();
      const entry = isReview ? { ...r, status: "Under Review" } : r;
      const key = `${empKey}::${taskKey}::${actKey}`;
      if (!reportMap.has(key)) {
        reportMap.set(key, entry);
      }
      if (!actKey) {
        const taskOnlyKey = `${empKey}::${taskKey}`;
        if (!reportMap.has(taskOnlyKey)) {
          reportMap.set(taskOnlyKey, entry);
        }
      }
    };
    for (const r of todayReviews) addReportToMap(r, true);
    for (const r of todayReports) addReportToMap(r, false);

    // 3. Fast O(1) enrichment of today's day reports
    const enrichedDayTask = dayTask
      .map((day) => {
        if (!day.taskId) {
          return {
            ...day,
            taskDetails: null,
            activityDetails: null,
            projectName: "",
            startDate: "",
            endDate: "",
            startTime: "",
            endTime: "",
          };
        }

        const task = tasksMap.get(day.taskId.toString());
        if (!task) return null; // Skip if task was deleted

        let taskDetails = {
          taskName: task.taskName,
          description: task.description,
          startDate: task.startDate,
          endDate: task.endDate,
          startTime: task.startTime,
          endTime: task.endTime,
          status: task.status || "In Progress",
          percentage: typeof task.percentage === "number" ? task.percentage : 0,
        };

        let startDate = task.startDate;
        let endDate = task.endDate;
        let startTime = task.startTime;
        let endTime = task.endTime;
        let activityDetails = null;

        if (day.activityId) {
          const activity = task.activities?.find(
            (act) => act._id.toString() === day.activityId.toString()
          );
          if (!activity) return null; // Skip if activity was deleted

          activityDetails = {
            activityName: activity.activityName,
            description: activity.description,
            startDate: activity.startDate,
            endDate: activity.endDate,
            startTime: activity.startTime,
            endTime: activity.endTime,
            status: activity.status || task.status || "In Progress",
            percentage: typeof activity.percentage === "number" ? activity.percentage : 0,
          };
          startDate = activity.startDate;
          endDate = activity.endDate;
          startTime = activity.startTime;
          endTime = activity.endTime;
        }

        let projectName = "";
        if (task.projectId) {
          projectName = projectsMap.get(task.projectId.toString()) || "";
        }

        const currentStatus = activityDetails ? activityDetails.status : taskDetails.status;
        const empKey = String(day.employeeID || "").trim().toLowerCase();
        const taskKey = String(day.taskId || "").trim();
        const actKey = String(day.activityId || "").trim();
        const reportKey = `${empKey}::${taskKey}::${actKey}`;
        const submittedReport =
          reportMap.get(reportKey) ||
          (!actKey ? reportMap.get(`${empKey}::${taskKey}`) : null);
        const hasReport = Boolean(submittedReport);
        const reportPercentage = hasReport
          ? (typeof submittedReport.percentage === "number" ? submittedReport.percentage : 0)
          : null;

        return {
          ...day,
          taskDetails,
          activityDetails,
          projectName,
          startDate,
          endDate,
          startTime,
          endTime,
          hasReport,
          reportedAt: hasReport ? submittedReport.createdAt || null : null,
          status: hasReport
            ? (submittedReport.status || (reportPercentage >= 100 ? "Completed" : (currentStatus || "In Progress")))
            : null,
          percentage: reportPercentage,
        };
      })
      .filter(Boolean);

    const excludedDesignations = new Set([
      "Admin",
      "SBU",
      "Project Head",
      "Maid",
      "Digital Marketing & HR",
      "Digital Marketing",
      "HR",
    ]);
    const filteredEmployees = (allActiveEmployees || []).filter(
      (e) => !excludedDesignations.has(e.designation)
    );

    const responsePayload = {
      success: true,
      tasks: [],
      unscheduledTask,
      dayTask: enrichedDayTask,
      employees: filteredEmployees,
      allEmployees: allActiveEmployees,
      approvedLeaves: approvedLeaves || [],
      assignedEmployeeIds: assignedEmployeeIds || [],
      activeEmployeeCount: (allActiveEmployees || []).length,
    };

    dashboardCache = {
      data: responsePayload,
      timestamp: Date.now(),
    };

    res.json(responsePayload);
  } catch (error) {
    console.error("Error fetching dashboard:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
      error: error.message,
    });
  }
});

// Mark single-date leave directly from dashboard (for Team Head & Project Head)
router.post("/dashboard/mark-leave", async (req, res) => {
  try {
    const { employeeId, date, reason, updatedBy } = req.body;

    if (!employeeId) {
      return res.status(400).json({ success: false, message: "employeeId is required" });
    }

    const targetDate = date ? new Date(date).toLocaleDateString("en-CA") : new Date().toLocaleDateString("en-CA");

    // 1. Check if employee already has an active or approved leave for this date
    const checkQuery = `
      SELECT id, status, management_status, team_head_status
      FROM leave_requests
      WHERE employee_id = ?
        AND ? BETWEEN DATE(from_date) AND COALESCE(DATE(to_date), DATE(from_date))
      LIMIT 1
    `;
    const existing = await queryWithRetry(checkQuery, [employeeId, targetDate]);

    if (existing && existing.length > 0) {
      // If already exists, update to keep it marked
      const leaveId = existing[0].id;
      await queryWithRetry(
        `UPDATE leave_requests
         SET status = 'approved',
             team_head_status = 'approved',
             management_status = 'approved',
             team_head_updated_by = ?,
             team_head_updated_at = NOW(),
             team_head_remark = 'DASHBOARD_HEAD_MARK',
             reason = COALESCE(?, reason)
         WHERE id = ?`,
        [updatedBy || "Team/Project Head", reason || "Marked on dashboard", leaveId]
      );
    } else {
      // 2. Insert new 1-day approved leave request marked with DASHBOARD_HEAD_MARK
      await queryWithRetry(
        `INSERT INTO leave_requests
         (employee_id, leave_type, from_date, to_date, number_of_days, duration_type, reason, status, team_head_status, management_status, team_head_updated_by, team_head_updated_at, team_head_remark)
         VALUES (?, 'Casual Leave', ?, ?, 1.0, 'full_day', ?, 'approved', 'approved', 'approved', ?, NOW(), 'DASHBOARD_HEAD_MARK')`,
        [employeeId, targetDate, targetDate, reason || "Marked as Leave by Team/Project Head", updatedBy || "Team/Project Head"]
      );
    }

    // Invalidate dashboard cache
    dashboardCache.timestamp = 0;
    dashboardCache.data = null;

    return res.status(200).json({
      success: true,
      message: `Employee marked as on leave for ${targetDate}`,
    });
  } catch (error) {
    console.error("Error marking leave from dashboard:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to mark leave",
      error: error.message,
    });
  }
});

// Remove leave for a single date directly from dashboard
router.post("/dashboard/remove-leave", async (req, res) => {
  try {
    const { employeeId, date, leaveId } = req.body;

    if (!employeeId && !leaveId) {
      return res.status(400).json({ success: false, message: "employeeId or leaveId is required" });
    }

    const targetDate = date ? new Date(date).toLocaleDateString("en-CA") : new Date().toLocaleDateString("en-CA");

    if (leaveId) {
      await queryWithRetry(`DELETE FROM leave_requests WHERE id = ?`, [leaveId]);
    } else {
      await queryWithRetry(
        `DELETE FROM leave_requests
         WHERE employee_id = ?
           AND ? BETWEEN DATE(from_date) AND COALESCE(DATE(to_date), DATE(from_date))`,
        [employeeId, targetDate]
      );
    }

    // Invalidate dashboard cache
    dashboardCache.timestamp = 0;
    dashboardCache.data = null;

    return res.status(200).json({
      success: true,
      message: `Leave removed successfully for ${targetDate}`,
    });
  } catch (error) {
    console.error("Error removing leave from dashboard:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove leave",
      error: error.message,
    });
  }
});


router.get("/", async (req, res) => {
  try {
    const tasks = await Tasks.find().lean();

    const enrichedTasks = await Promise.all(
      tasks.map(async (task) => {
        if (task.projectId) {
          const project = await Project_Details.findById(task.projectId)
            .select("projectName companyName description")
            .lean();
          if (project) {
            task.projectName = project.projectName || "Unknown Project";
            task.companyName = project.companyName || "Unknown Company";
            task.description = project.description || "";
          }
        }
        return task;
      })
    );

    res.json({
      success: true,
      tasks: enrichedTasks,
    });
  } catch (error) {
    console.error("Error fetching all tasks:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
      error: error.message,
    });
  }
});

router.get("/project/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    const tasks = await Tasks.find({ projectId }).lean();
    const reviews = await TaskReportsReview.find({ projectId }).sort({ createdAt: -1 }).lean();

    // Map reviews to a lookup structure { taskId: { taskStatus: String, activities: { activityId: status } } }
    const reviewMap = {};
    reviews.forEach(review => {
      const tid = review.taskId?.toString();
      const aid = review.activityId?.toString();
      
      if (tid) {
        if (!reviewMap[tid]) reviewMap[tid] = { taskStatus: null, activities: {} };
        
        if (aid) {
          if (!reviewMap[tid].activities[aid]) {
            reviewMap[tid].activities[aid] = review.status;
          }
        } else {
          if (!reviewMap[tid].taskStatus) {
            reviewMap[tid].taskStatus = review.status;
          }
        }
      }
    });

    const tasksWithReview = tasks.map(task => {
      const tid = task._id.toString();
      const taskReviewStatus = reviewMap[tid]?.taskStatus || null;
      
      const activitiesWithReview = (task.activities || []).map(act => {
        const aid = act._id.toString();
        return {
          ...act,
          reviewStatus: reviewMap[tid]?.activities[aid] || null
        };
      });

      return {
        ...task,
        reviewStatus: taskReviewStatus,
        activities: activitiesWithReview
      };
    });

    res.json({
      success: true,
      tasks: tasksWithReview,
    });

  } catch (error) {
    console.error("Error fetching tasks:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
      error: error.message,
    });
  }
});

router.put("/:taskId", async (req, res) => {
  try {

    console.log("update")

    const { taskId } = req.params;
    const updateData = req.body;

    const existingTask = await Tasks.findById(taskId);
    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    if (
      updateData.employees &&
      updateData.employees.length > 0 &&
      updateData.activities &&
      updateData.activities.length > 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Task cannot have both task-level employees and activities",
      });
    }

    if (updateData.activities && updateData.activities.length > 0) {
      updateData.activities = updateData.activities.map((activity) => {
        const { _id, ...activityFields } = activity;
        const updatedActivity = { ...activityFields };

        // Only keep _id if it's NOT a temporary string ID
        if (_id && !String(_id).startsWith("temp_")) {
          updatedActivity._id = _id;
        }

        const existingActivity = existingTask.activities.find(
          (a) => a._id.toString() === String(_id)
        );
        const oldStatus = existingActivity
          ? existingActivity.status
          : "Not Started";
        const history =
          existingActivity && existingActivity.statusHistory
            ? [...existingActivity.statusHistory]
            : [];

        if (activity.status && activity.status !== oldStatus) {
          history.push({
            status: activity.status,
            employeeId: updateData.changedBy || "Unknown",
            createdAt: new Date(),
          });
        }
        return { ...updatedActivity, statusHistory: history };
      });

      updateData.percentage = calculateTaskPercentage(updateData.activities);
    }

    if (updateData.status && existingTask.status !== updateData.status) {
      const history = existingTask.statusHistory ? [...existingTask.statusHistory] : [];
      history.push({
        status: updateData.status,
        employeeId: updateData.changedBy || "Unknown",
        createdAt: new Date()
      });
      updateData.statusHistory = history;
    }

    const updatedTask = await Tasks.findByIdAndUpdate(taskId, updateData, {
      new: true,
      runValidators: true,
    });

    // Send notifications for newly added employees
    const io = req.app.get("io");
    const project = await Project_Details.findById(existingTask.projectId).lean();
    const projectName = project?.projectName || "Unknown Project";

    // Notify newly added task-level employees
    // Convert employees to array if it's a string
    const employeesArray = Array.isArray(updateData.employees)
      ? updateData.employees
      : (updateData.employees ? [updateData.employees] : []);

    if (employeesArray.length > 0) {
      const newEmployees = employeesArray.filter(
        (emp) => !existingTask.employee || !existingTask.employee.includes(emp)
      );

      const timeline = `${formatDate(updatedTask.startDate)} to ${formatDate(updatedTask.endDate)}`;
      for (const employeeId of newEmployees) {
        sendTaskAssignmentNotification(
          io,
          employeeId,
          updatedTask.taskName,
          projectName,
          timeline,
          updatedTask._id
        );
      }
    }

    // Notify newly added activities with employees
    if (updateData.activities && Array.isArray(updateData.activities)) {
      for (const activity of updateData.activities) {
        if (activity.employee) {
          const isNewActivity = !existingTask.activities?.some(
            (existingAct) => existingAct._id?.toString() === activity._id?.toString()
          );

          if (isNewActivity) {
            const timeline = `${formatDate(activity.startDate)} to ${formatDate(activity.endDate)}`;
            sendTaskAssignmentNotification(
              io,
              activity.employee,
              `${updatedTask.taskName} - ${activity.activityName}`,
              projectName,
              timeline,
              updatedTask._id
            );
          }
        }
      }
    }

    await updateProjectPercentage(existingTask.projectId);

    // 🔔 Broadcast to all users in the project that task was updated
    console.log(`📢 Broadcasting task_updated event to project room: project_${existingTask.projectId}`);
    io.to(`project_${existingTask.projectId}`).emit("task_updated", {
      projectId: existingTask.projectId,
      taskId: updatedTask._id,
      taskName: updatedTask.taskName,
      message: "Task has been updated",
      timestamp: new Date().toISOString(),
    });

    res.json({
      success: true,
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    console.error("Error updating task:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update task",
      error: error.message,
    });
  }
});

router.delete("/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;

    const deletedTask = await Tasks.findByIdAndDelete(taskId);

    if (!deletedTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    await updateProjectPercentage(deletedTask.projectId);

    // Clean up associated day reports
    await DayReport.deleteMany({ taskId });

    // 🔔 Broadcast to all users in the project that task was deleted
    console.log(`📢 Broadcasting task_deleted event to project room: project_${deletedTask.projectId}`);
    io.to(`project_${deletedTask.projectId}`).emit("task_deleted", {
      projectId: deletedTask.projectId,
      taskId: deletedTask._id,
      taskName: deletedTask.taskName,
      message: "Task has been deleted",
      timestamp: new Date().toISOString(),
    });

    res.json({
      success: true,
      message: "Task deleted successfully",
      task: deletedTask,
    });
  } catch (error) {
    console.error("Error deleting task:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete task",
      error: error.message,
    });
  }
});


// ─── Update task or activity status ───────────────────────────────────────────
router.patch("/status/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;
    const { status, activityId } = req.body;

    const validStatuses = ["In Progress", "Hold", "Cancelled", "Not Started"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
    }

    const task = await Tasks.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    let updatedTask;
    if (activityId) {
      // Update status of a specific activity
      const actIdx = task.activities.findIndex(
        (a) => a._id.toString() === activityId
      );
      if (actIdx === -1) {
        return res.status(404).json({ success: false, message: "Activity not found" });
      }
      task.activities[actIdx].status = status;
      updatedTask = await task.save();
    } else {
      // Update task-level status
      updatedTask = await Tasks.findByIdAndUpdate(
        taskId,
        { status },
        { new: true, runValidators: true }
      );
    }

    // Broadcast update
    const io = req.app.get("io");
    if (io) {
      io.to(`project_${task.projectId}`).emit("task_updated", {
        projectId: task.projectId,
        taskId: updatedTask._id,
        message: "Task status updated",
        timestamp: new Date().toISOString(),
      });
    }

    res.json({ success: true, message: "Status updated successfully", task: updatedTask });
  } catch (error) {
    console.error("Error updating task status:", error);
    res.status(500).json({ success: false, message: "Failed to update status", error: error.message });
  }
});

// ─── Update supporting persons for a task/activity ────────────────────────────
router.patch("/supporting-persons/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;
    const { supportingPersons, activityId } = req.body;

    if (!Array.isArray(supportingPersons)) {
      return res.status(400).json({ success: false, message: "supportingPersons must be an array" });
    }

    const task = await Tasks.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found" });
    }

    let updatedTask;
    if (activityId) {
      const actIdx = task.activities.findIndex(
        (a) => a._id.toString() === activityId
      );
      if (actIdx === -1) {
        return res.status(404).json({ success: false, message: "Activity not found" });
      }
      task.activities[actIdx].supportingPersons = supportingPersons;
      updatedTask = await task.save();
    } else {
      updatedTask = await Tasks.findByIdAndUpdate(
        taskId,
        { supportingPersons },
        { new: true }
      );
    }

    res.json({ success: true, message: "Supporting persons updated", task: updatedTask });
  } catch (error) {
    console.error("Error updating supporting persons:", error);
    res.status(500).json({ success: false, message: "Failed to update supporting persons", error: error.message });
  }
});

router.get("/today-summary", async (req, res) => {
  try {
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const { date: dateStr, fromDate, toDate } = req.query;

    const parseIstBounds = (str) => {
      if (str && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [yy, mm, dd] = str.split("-").map(Number);
        return { y: yy, m: mm - 1, d: dd };
      }
      const nowIst = new Date(Date.now() + IST_OFFSET_MS);
      return { y: nowIst.getUTCFullYear(), m: nowIst.getUTCMonth(), d: nowIst.getUTCDate() };
    };

    const startParts = parseIstBounds(fromDate || dateStr);
    const endParts = parseIstBounds(toDate || fromDate || dateStr);
    const todayStart = new Date(Date.UTC(startParts.y, startParts.m, startParts.d, 0, 0, 0, 0) - IST_OFFSET_MS);
    const todayEnd = new Date(Date.UTC(endParts.y, endParts.m, endParts.d, 23, 59, 59, 999) - IST_OFFSET_MS);

    const tasks = await Tasks.find({
      status: {
        $nin: [
          "Completed",
          "completed",
          "Canceled",
          "canceled",
          "Cancelled",
          "cancelled",
          "On Hold",
          "on hold",
          "Hold",
          "hold",
        ],
      },
      percentage: { $lt: 100 },
    })
      .select("taskName projectId employeeID employee activities status startDate endDate percentage")
      .lean();

    const isActiveToday = (s, e) => {
      if (!s) return false;
      const sd = new Date(s);
      const ed = e ? new Date(e) : sd;
      return sd <= todayEnd && ed >= todayStart;
    };

    const projectIds = [...new Set(tasks.map((t) => String(t.projectId)).filter(Boolean))];
    const projects = projectIds.length
      ? await Project_Details.find({ _id: { $in: projectIds } }).select("projectName status employeeID").lean()
      : [];
    const inactiveProjIds = new Set(
      projects
        .filter((p) =>
          ["Completed", "completed", "Canceled", "canceled", "Cancelled", "cancelled", "On Hold", "on hold", "Hold", "hold"].includes(p.status),
        )
        .map((p) => String(p._id)),
    );
    const projMap = new Map(projects.map((p) => [String(p._id), p.projectName || ""]));
    const projEmpMap = new Map(projects.map((p) => [String(p._id), p.employeeID || ""]));

    const { DayReport } = require("../../Models/DB_Collections");
    const dayReports = await DayReport.find({
      createdAt: { $gte: todayStart, $lte: todayEnd },
    })
      .select("employeeID taskId projectId")
      .lean();
    const startedSet = new Set(
      dayReports.map((d) => `${String(d.employeeID)}::${String(d.taskId)}`),
    );

    const dayTaskIds = [...new Set(dayReports.map((d) => String(d.taskId)).filter(Boolean))];
    const dayProjIds = [...new Set(dayReports.map((d) => String(d.projectId)).filter(Boolean))];
    const [dayTasks, dayProjs, empRows] = await Promise.all([
      dayTaskIds.length ? Tasks.find({ _id: { $in: dayTaskIds } }).select("taskName projectId employeeID startDate endDate").lean() : [],
      dayProjIds.length ? Project_Details.find({ _id: { $in: dayProjIds } }).select("projectName employeeID").lean() : [],
      queryWithRetry("SELECT employee_id, intern_id, employee_name FROM employees_details").catch(() => []),
    ]);

    const empNameMap = new Map();
    for (const emp of empRows || []) {
      const name = String(emp.employee_name || "").trim();
      if (!name) continue;
      if (emp.employee_id) empNameMap.set(String(emp.employee_id).trim(), name);
      if (emp.intern_id) empNameMap.set(String(emp.intern_id).trim(), name);
    }

    const resolveEmpName = (val) => {
      if (!val) return "";
      if (typeof val === "object") {
        const objName = val.name || val.employeeName || val.employee_name || "";
        if (objName) return empNameMap.get(String(objName).trim()) || String(objName).trim();
        const objId = val.employee_id || val.employeeID || val.id || "";
        if (objId) return empNameMap.get(String(objId).trim()) || String(objId).trim();
        return "";
      }
      const str = String(val).trim();
      return empNameMap.get(str) || str;
    };

    const dayProjEmpMap = new Map(dayProjs.map((p) => [String(p._id), p.employeeID || ""]));
    const dayTaskMap = new Map(
      dayTasks.map((t) => [
        String(t._id),
        {
          taskName: t.taskName || "Task",
          startDate: t.startDate || "",
          endDate: t.endDate || "",
          assignedBy: resolveEmpName(
            t.employeeID ||
              dayProjEmpMap.get(String(t.projectId)) ||
              projEmpMap.get(String(t.projectId)) ||
              "",
          ),
        },
      ]),
    );
    const dayProjMap = new Map(dayProjs.map((p) => [String(p._id), p.projectName || ""]));

    const startedByEmployee = {};
    for (const dr of dayReports) {
      const eid = String(dr.employeeID || "");
      if (!eid) continue;
      if (!startedByEmployee[eid]) startedByEmployee[eid] = [];
      const tInfo = dayTaskMap.get(String(dr.taskId)) || {
        taskName: "Task",
        startDate: "",
        endDate: "",
        assignedBy: "",
      };
      const pName = dayProjMap.get(String(dr.projectId)) || "";
      const label = pName ? `${tInfo.taskName} (${pName})` : tInfo.taskName;
      if (!startedByEmployee[eid].some((x) => (typeof x === "string" ? x : x.label) === label)) {
        startedByEmployee[eid].push({
          label,
          assignedBy: tInfo.assignedBy,
          startDate: tInfo.startDate,
          endDate: tInfo.endDate,
        });
      }
    }

    const byEmployee = {};
    const overdueByEmployee = {};
    const addForEmp = (empId, info) => {
      if (!empId) return;
      if (!byEmployee[empId]) byEmployee[empId] = [];
      byEmployee[empId].push(info);
    };
    const addOverdue = (empId, info) => {
      if (!empId) return;
      if (!overdueByEmployee[empId]) overdueByEmployee[empId] = [];
      overdueByEmployee[empId].push(info);
    };
    const isOverdue = (e, st) => {
      if (String(st || "").toLowerCase() === "overdue") return true;
      if (!e) return false;
      return new Date(e) < todayStart;
    };

    for (const t of tasks) {
      if (inactiveProjIds.has(String(t.projectId))) continue;
      const pName = projMap.get(String(t.projectId)) || "";
      if (t.employee && isActiveToday(t.startDate, t.endDate)) {
        addForEmp(String(t.employee), {
          taskName: t.taskName || "Untitled",
          projectName: pName,
          status: t.status || "In Progress",
          startDate: t.startDate || null,
          endDate: t.endDate || null,
          startedToday: startedSet.has(`${String(t.employee)}::${String(t._id)}`),
          assignedBy: resolveEmpName(t.employeeID || projEmpMap.get(String(t.projectId)) || ""),
        });
      } else if (t.employee && isOverdue(t.endDate, t.status)) {
        addOverdue(String(t.employee), {
          taskName: t.taskName || "Untitled",
          projectName: pName,
          endDate: t.endDate || null,
        });
      }
      if (Array.isArray(t.activities)) {
        for (const act of t.activities) {
          if (act.employee && isActiveToday(act.startDate || t.startDate, act.endDate || t.endDate)) {
            addForEmp(String(act.employee), {
              taskName: `${t.taskName || "Task"} — ${act.activityName || "Activity"}`,
              projectName: pName,
              status: act.status || t.status || "In Progress",
              startDate: act.startDate || t.startDate || null,
              endDate: act.endDate || t.endDate || null,
              startedToday: startedSet.has(`${String(act.employee)}::${String(t._id)}`),
              assignedBy: resolveEmpName(t.employeeID || projEmpMap.get(String(t.projectId)) || ""),
            });
          } else if (act.employee && isOverdue(act.endDate || t.endDate, act.status || t.status)) {
            addOverdue(String(act.employee), {
              taskName: `${t.taskName || "Task"} — ${act.activityName || "Activity"}`,
              projectName: pName,
              endDate: act.endDate || t.endDate || null,
            });
          }
        }
      }
    }

    res.json({ success: true, data: byEmployee, startedByEmployee, overdueByEmployee });
  } catch (error) {
    console.error("Error in GET /tasks/today-summary:", error);
    res.status(500).json({ success: false, message: "Failed to fetch today's task summary" });
  }
});

module.exports = router;

