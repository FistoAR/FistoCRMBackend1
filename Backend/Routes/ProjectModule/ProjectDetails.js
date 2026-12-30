const express = require("express");
const mongoose = require("mongoose");
const { queryWithRetry } = require("../../dataBase/connection");
const {
  Project_Details,
  Project_Request,
  Tasks,
  DayReport,
  TaskReports,
  TaskReportsReview,
} = require("../../Models/DB_Collections");

const router = express.Router();

// Ensure MySQL index on employees_details for fast lookups
(async () => {
  try {
    await queryWithRetry("CREATE INDEX idx_emp_details_empid ON employees_details (employee_id)");
  } catch (e) {
    // Index already exists, ignore
  }
})();

const calculateHoldDuration = (statusHistory) => {
  if (!statusHistory || !Array.isArray(statusHistory)) return 0;
  let totalHoldMs = 0;
  let holdStartTime = null;

  statusHistory.forEach((historyItem) => {
    if (historyItem.status === "Hold" && !holdStartTime) {
      holdStartTime = new Date(historyItem.createdAt);
    } else if (historyItem.status !== "Hold" && holdStartTime) {
      const holdEndTime = new Date(historyItem.createdAt);
      totalHoldMs += holdEndTime.getTime() - holdStartTime.getTime();
      holdStartTime = null;
    }
  });

  if (holdStartTime) {
    const now = new Date();
    totalHoldMs += now.getTime() - holdStartTime.getTime();
  }

  return totalHoldMs;
};

router.post("/checkEmployeeProgress", async (req, res) => {
  try {
    const { projectId, employeeId } = req.body;

    if (!projectId || !employeeId) {
      return res.status(400).json({
        success: false,
        message: "Project ID and Employee ID are required",
      });
    }

    const project = await Project_Details.findById(projectId).lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const tasksWithEmployee = await Tasks.find({
      projectId: projectId,
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
    }).lean();

    if (tasksWithEmployee.length === 0) {
      return res.status(200).json({
        success: true,
        canRemove: true,
        message: "Employee can be removed",
        projectName: project.projectName,
      });
    }

    let hasStartedWork = false;
    let startedWorkDetails = null;

    for (const task of tasksWithEmployee) {
      if (task.employee && task.employee.includes(employeeId)) {
        if (task.percentage > 0) {
          hasStartedWork = true;
          startedWorkDetails = {
            projectName: project.projectName,
            taskName: task.taskName,
            message: `Employee has started work on project: ${project.projectName} | task: ${task.taskName}`,
          };
          break;
        }
      }

      if (task.activities && task.activities.length > 0) {
        for (const activity of task.activities) {
          if (activity.employee === employeeId) {
            const activityPercentage = activity.percentage || 0;

            if (activityPercentage > 0) {
              hasStartedWork = true;
              startedWorkDetails = {
                projectName: project.projectName,
                taskName: task.taskName,
                activityName: activity.activityName,
                message: `Employee has started work on Project: ${project.projectName} | task: ${task.taskName} | Group task: ${activity.activityName}`,
              };
              break;
            }
          }
        }

        if (hasStartedWork) break;
      }
    }

    if (hasStartedWork) {
      return res.status(200).json({
        success: true,
        canRemove: false,
        justAssigned: false,
        message: startedWorkDetails.message,
        projectName: startedWorkDetails.projectName,
        taskName: startedWorkDetails.taskName,
        activityName: startedWorkDetails.activityName,
      });
    }

    const taskNames = tasksWithEmployee.map((t) => t.taskName).join(", ");

    return res.status(200).json({
      success: true,
      canRemove: true,
      justAssigned: true,
      message: `Employee has assigned tasks on project: ${project.projectName} | tasks: ${taskNames}`,
      projectName: project.projectName,
      taskName: taskNames,
    });
  } catch (err) {
    console.error("Error checking employee progress:", err);
    res.status(500).json({
      success: false,
      message: "Failed to check employee progress",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.post("/request", async (req, res) => {
  try {
    const {
      companyName,
      projectName,
      category,
      department,
      startDate,
      endDate,
      reviewDate,
      description,
      employeeID,
    } = req.body;

    if (!companyName || !projectName || !category || !department?.length) {
      return res.status(400).json({
        success: false,
        message: "companyName, projectName, category, department are required",
      });
    }

    const newRequest = new Project_Request({
      companyName,
      projectName,
      category,
      department,
      startDate,
      endDate,
      reviewDate,
      description: description || "",
      employeeID: employeeID || "",
      status: "Requested",
    });

    await newRequest.save();

    const employeeQuery = `
      SELECT 
        employee_name as name,
        designation as department
      FROM employees_details
      WHERE employee_id = ? OR (intern_id IS NOT NULL AND intern_id = ?)
      LIMIT 1
    `;
    const employeeResult = await queryWithRetry(employeeQuery, [employeeID, employeeID]);
    const employeeName =
      employeeResult.length > 0 ? employeeResult[0].name : "Unknown";

    const adminQuery = `
      SELECT DISTINCT employee_id as id
      FROM employees_details
      WHERE designation IN ('Admin', 'SBU', 'Project Head')
      AND working_status = 'Active'
    `;
    const adminUsers = await queryWithRetry(adminQuery);

    const io = req.app.get("io");
    if (io && adminUsers.length > 0) {
      const notificationData = {
        type: "project_request",
        title: "New Project Request",
        message: `${employeeName} submitted a new project request`,
        data: {
          requestId: newRequest._id,
          employeeName: employeeName,
          companyName: companyName,
          projectName: projectName,
          category: category,
          startDate: startDate,
          endDate: endDate,
          description: description,
          timestamp: new Date().toISOString(),
        },
        receiverIds: adminUsers.map((u) => u.id),
      };

      adminUsers.forEach((admin) => {
        io.to(admin.id).emit("project_request_submitted", notificationData);
      });

      console.log(
        `📢 Socket.IO: Project request notification sent to ${adminUsers.length} admins`,
      );
    }

    res.status(201).json({
      success: true,
      message: "Project request submitted successfully",
      data: newRequest,
    });
  } catch (err) {
    console.error("Error saving project request:", err);
    res.status(500).json({
      success: false,
      message: "Failed to save project request",
      error: err.message,
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const projectData = req.body;

    if (!projectData.accessGrantedTo) {
      projectData.accessGrantedTo = [];
    }

    projectData.percentage = 0;
    projectData.status = "In Progress";
    projectData.employees = [];

    const newProject = new Project_Details(projectData);
    await newProject.save();

    res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: newProject,
    });
  } catch (err) {
    console.error("Error saving project:", err);
    res.status(500).json({
      success: false,
      message: "Failed to save project",
      error: err.message,
    });
  }
});

router.put("/updateEmployees", async (req, res) => {
  try {
    const { projectId, employees } = req.body;

    if (!projectId) {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Project ID is required",
      });
    }

    if (!employees || !Array.isArray(employees)) {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Employees array is required",
      });
    }

    const employeeIds = employees.map((emp) => emp.id);

    const updatedProject = await Project_Details.findByIdAndUpdate(
      projectId,
      {
        employees: employeeIds,
        updatedAt: new Date(),
      },
      { new: true, runValidators: true },
    )
      .select("-__v")
      .lean();

    if (!updatedProject) {
      return res.status(404).json({
        success: false,
        error: "Not Found",
        message: "Project not found",
      });
    }

    const placeholders = employeeIds.map(() => "?").join(",");

    const populatedEmployeesQuery = `
        SELECT 
          employee_id AS id,
          employee_name AS name,
          profile_url AS profile,
          designation AS department
        FROM employees_details
        WHERE employee_id IN (${placeholders})
      `;
    const populatedEmployees = await queryWithRetry(
      populatedEmployeesQuery,
      employeeIds,
    );

    updatedProject.employees = populatedEmployees.map((emp) => ({
      id: emp._id,
      name: emp.employeeName,
      profile: emp.profile,
    }));

    res.status(200).json({
      success: true,
      message: "Employees updated successfully",
      data: updatedProject,
    });
  } catch (err) {
    console.error("Error updating employees:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid project ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to update employees",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.put("/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;
    const updateData = req.body;

    if (updateData.status === "Completed") {
      updateData.percentage = 100;
    }

    const project = await Project_Details.findByIdAndUpdate(
      projectId,
      { $set: updateData },
      { new: true, runValidators: true },
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    if (updateData.status === "Completed") {
      const tasks = await Tasks.find({ projectId });
      for (const t of tasks) {
        t.percentage = 100;
        if (t.activities && t.activities.length > 0) {
          t.activities.forEach((activity) => {
            activity.percentage = 100;
          });
        }
        await t.save();
      }
    }

    res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: project,
    });
  } catch (err) {
    console.error("Error updating project:", err);
    res.status(500).json({
      success: false,
      message: "Failed to update project",
      error: err.message,
    });
  }
});

router.put("/", async (req, res) => {
  try {
    const { employeeID, date, time, startDate, startTime, remarks, projectId } =
      req.body;

    if (!date || !employeeID || !projectId) {
      return res.status(400).json({
        success: false,
        error: "Insufficient details",
      });
    }

    const project = await Project_Details.findById(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    project.correctionDate.push({
      date,
      time: time || "",
      startDate: startDate,
      startTime: startTime,
      remarks: remarks,
      employeeID,
    });

    await project.save();

    return res.status(200).json({
      success: true,
      message: "Correction date added successfully",
      data: project,
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      success: false,
      error: "Server error occurred",
    });
  }
});

router.get("/autocomplete/company", async (req, res) => {
  try {
    const companies = await Project_Details.distinct("companyName");

    res.status(200).json({
      success: true,
      data: companies.filter(Boolean),
    });
  } catch (error) {
    console.error("Error fetching company names:", error);
    res.status(500).json({ error: "Failed to fetch company names" });
  }
});

router.get("/autocomplete/category", async (req, res) => {
  try {
    const { search } = req.query;

    let query = {};
    if (search) {
      query = { category: { $regex: search, $options: "i" } };
    }

    const categories = await Project_Details.find(query).distinct("category");

    res.status(200).json({
      success: true,
      data: categories.filter(Boolean),
    });
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

router.get("/departments", async (req, res) => {
  try {
    const query = `
      SELECT id, designation as name
      FROM designations 
      WHERE designation NOT IN ('Admin', 'SBU', 'Project Head', 'Maid', 'Digital Marketing & HR', 'Digital Marketing','HR')
      ORDER BY designation ASC
    `;
    const departments = await queryWithRetry(query);

    res.status(200).json({
      success: true,
      data: departments,
    });
  } catch (error) {
    console.error("Error fetching departments:", error);
    res.status(500).json({ error: "Failed to fetch departments" });
  }
});

router.get("/teamHeads", async (req, res) => {
  try {
    const query = `
      SELECT 
        employee_id as id,
        employee_name as name,
        designation as department,
        profile_url as profile
      FROM employees_details 
      WHERE team_head = 1
      AND working_status = 'Active'
      ORDER BY employee_name ASC
    `;
    const teamHeads = await queryWithRetry(query);

    res.status(200).json({
      success: true,
      data: teamHeads,
    });
  } catch (error) {
    console.error("Error fetching team heads:", error);
    res.status(500).json({ error: "Failed to fetch team heads" });
  }
});

router.get("/requests", async (req, res) => {
  try {
    const { employeeID } = req.query;

    let query = {};
    if (employeeID && employeeID !== "" && employeeID !== "null") {
      query.employeeID = employeeID;
    }

    const requests = await Project_Request.find(query)
      .sort({ createdAt: -1 })
      .lean();

    if (requests.length > 0) {
      await Promise.all(
        requests.map(async (request) => {
          const query = `
        SELECT 
          employee_name as name,
          designation as department,
          profile_url as profile
        FROM employees_details
        WHERE employee_id = ? OR (intern_id IS NOT NULL AND intern_id = ?)
        LIMIT 1
      `;

          const empName = await queryWithRetry(query, [request.employeeID, request.employeeID]);

          request.employeeName =
            empName.length > 0 ? empName[0].name : "Unknown";
        }),
      );
    }

    res.status(200).json({
      success: true,
      count: requests.length,
      data: requests,
    });
  } catch (err) {
    console.error("Error fetching project requests:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch project requests",
      error: err.message,
    });
  }
});

const empTasksCache = new Map();
const EMP_TASKS_CACHE_TTL = 15 * 1000; // 15 seconds

router.get("/employee-tasks/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    const cached = empTasksCache.get(employeeId);
    if (cached && Date.now() - cached.timestamp < EMP_TASKS_CACHE_TTL) {
      return res.status(200).json(cached.data);
    }

    let taskAliases = [employeeId];
    try {
      const cleanId = String(employeeId).trim();
      const empRows = await queryWithRetry(
        `SELECT employee_id, intern_id FROM employees_details WHERE employee_id = ? OR intern_id = ? LIMIT 1`,
        [cleanId, cleanId]
      );
      if (empRows && empRows.length > 0) {
        const row = empRows[0];
        const s = new Set();
        if (row.employee_id) s.add(String(row.employee_id).trim());
        if (row.intern_id) s.add(String(row.intern_id).trim());
        taskAliases = [...s];
      }
    } catch (err) {
      console.error("Error fetching aliases for employee-tasks:", err);
    }

    const rawTasks = await Tasks.find({
      $or: [
        { employee: { $in: taskAliases } },
        { supportingPersons: { $in: taskAliases } },
        { "activities.employee": { $in: taskAliases } },
        { "activities.supportingPersons": { $in: taskAliases } }
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    if (rawTasks.length === 0) {
      const emptyPayload = {
        success: true,
        count: 0,
        data: [],
        message: "No tasks found for this employee",
      };
      empTasksCache.set(employeeId, { data: emptyPayload, timestamp: Date.now() });
      return res.status(200).json(emptyPayload);
    }

    // Only fetch details for projects actually referenced by this employee's tasks
    const uniqueProjectIds = [
      ...new Set(
        rawTasks
          .map((t) => t.projectId)
          .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
      ),
    ];

    const projectDetailsList = await Project_Details.find({
      _id: { $in: uniqueProjectIds },
      status: { $nin: ["Hold", "Canceled"] },
    })
      .select("clientId colorCode priority projectName status")
      .lean();

    const projectMap = new Map(
      projectDetailsList.map((p) => [p._id.toString(), p])
    );

    // Filter to only tasks belonging to active projects
    const tasks = rawTasks.filter((t) => projectMap.has(t.projectId?.toString()));

    if (tasks.length === 0) {
      const emptyPayload = {
        success: true,
        count: 0,
        data: [],
        message: "No tasks found for this employee",
      };
      empTasksCache.set(employeeId, { data: emptyPayload, timestamp: Date.now() });
      return res.status(200).json(emptyPayload);
    }

    // Batch fetch all relevant TaskReportsReview in 1 single query instead of N+1 queries
    const relevantTaskIds = [];
    const relevantActivityIds = [];

    for (const task of tasks) {
      const isTaskAssigned = task.employee === employeeId;
      const isTaskSupporting = task.supportingPersons?.includes(employeeId);
      if ((isTaskAssigned || isTaskSupporting) && task._id) {
        relevantTaskIds.push(task._id);
        relevantTaskIds.push(task._id.toString());
      }
      if (task.activities?.length > 0) {
        for (const activity of task.activities) {
          if (
            (activity.employee === employeeId || activity.supportingPersons?.includes(employeeId)) &&
            activity._id
          ) {
            relevantActivityIds.push(activity._id);
            relevantActivityIds.push(activity._id.toString());
          }
        }
      }
    }

    const reviewFilters = [];
    if (relevantTaskIds.length > 0) {
      reviewFilters.push({ taskId: { $in: relevantTaskIds } });
    }
    if (relevantActivityIds.length > 0) {
      reviewFilters.push({ activityId: { $in: relevantActivityIds } });
    }

    let allReviews = [];
    if (reviewFilters.length > 0) {
      allReviews = await TaskReportsReview.find({
        $or: reviewFilters,
      })
        .sort({ createdAt: -1 })
        .select("taskId activityId status percentage")
        .lean();
    }

    // Index reviews by taskId (for tasks) and activityId (for activities)
    const latestTaskReviewMap = new Map();
    const latestActivityReviewMap = new Map();

    for (const r of allReviews) {
      const isActivity = r.activityId && r.activityId !== "null" && r.activityId !== "undefined" && r.activityId !== "";
      if (r.taskId && !isActivity) {
        const tKey = r.taskId.toString();
        if (!latestTaskReviewMap.has(tKey)) {
          latestTaskReviewMap.set(tKey, r);
        }
      }
      if (isActivity) {
        const aKey = r.activityId.toString();
        if (!latestActivityReviewMap.has(aKey)) {
          latestActivityReviewMap.set(aKey, r);
        }
      }
    }

    const processedTasks = tasks.map((task) => {
      const project = projectMap.get(task.projectId?.toString()) || null;
      let projectDetails = { ...project };

      const isTaskAssigned = taskAliases.includes(task.employee);
      const isTaskSupporting = task.supportingPersons?.some(p => taskAliases.includes(p));
      const taskPercentage = task.percentage || 0;

      let taskIsUnderReview = false;
      if (isTaskAssigned || isTaskSupporting) {
        const latestTaskReview = latestTaskReviewMap.get(task._id?.toString());
        if (
          latestTaskReview &&
          latestTaskReview.percentage >= 100 &&
          latestTaskReview.status === "underReview"
        ) {
          taskIsUnderReview = true;
        }
      }

      let assignedActivities = [];
      if (task.activities?.length > 0) {
        assignedActivities = task.activities
          .filter(
            (activity) =>
              taskAliases.includes(activity.employee) ||
              activity.supportingPersons?.some(p => taskAliases.includes(p))
          )
          .map((activity) => {
            const latestActivityReview = latestActivityReviewMap.get(activity._id?.toString());
            const isUnderReview =
              latestActivityReview &&
              latestActivityReview.percentage >= 100 &&
              latestActivityReview.status === "underReview";

            const isActivitySupporting = activity.supportingPersons?.includes(employeeId);

            return {
              ...activity,
              isComplete: activity.percentage >= 100,
              isUnderReview: isUnderReview,
              isSupporting: isActivitySupporting,
            };
          })
          .filter(
            (activity) => !activity.isComplete && !activity.isUnderReview
          );
      }

      const isUserAssignedToTask = isTaskAssigned || isTaskSupporting;

      const shouldIncludeTask =
        (isUserAssignedToTask && taskPercentage < 100 && !taskIsUnderReview) ||
        assignedActivities.length > 0;

      if (!shouldIncludeTask) {
        return null;
      }

      return {
        taskId: task._id,
        taskName: task.taskName,
        taskDescription: task.description,
        taskPercentage: taskPercentage,
        taskStatus: task.status,
        taskBudget: task.budget,
        startDate: task.startDate,
        endDate: task.endDate,
        isTask: isUserAssignedToTask && taskPercentage < 100 && !taskIsUnderReview,
        isSupporting: isTaskSupporting,
        project: {
          projectId: projectDetails._id,
          projectName: projectDetails.projectName,
          colorCode: projectDetails.colorCode,
          priority: projectDetails.priority,
        },
        activities: assignedActivities,
        activityCount: assignedActivities.length,
      };
    });

    const filteredTasks = processedTasks.filter((task) => task !== null);

    const responsePayload = {
      success: true,
      count: filteredTasks.length,
      data: filteredTasks,
    };

    empTasksCache.set(employeeId, {
      data: responsePayload,
      timestamp: Date.now(),
    });

    res.status(200).json(responsePayload);
  } catch (err) {
    console.error("Error fetching employee tasks:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid employee ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch employee tasks",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.get("/employee-day-reports/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const dayReports = await DayReport.find({
      employeeID: employeeId,
      createdAt: {
        $gte: startOfToday,
        $lte: endOfToday,
      },
    }).lean();

    const todayItems = dayReports.map((report) => ({
      taskId: report.taskId,
      activityId: report.activityId,
      projectId: report.projectId,
    }));

    res.status(200).json({
      success: true,
      data: todayItems,
    });
  } catch (err) {
    console.error("Error fetching day reports:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch day reports",
      error: err.message,
    });
  }
});

router.get("/employee-calendar-tasks/:employeeId", async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { startDate, endDate } = req.query;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    let calendarAliases = [employeeId];
    try {
      const cleanId = String(employeeId).trim();
      const empRows = await queryWithRetry(
        `SELECT employee_id, intern_id FROM employees_details WHERE employee_id = ? OR intern_id = ? LIMIT 1`,
        [cleanId, cleanId]
      );
      if (empRows && empRows.length > 0) {
        const row = empRows[0];
        const s = new Set();
        if (row.employee_id) s.add(String(row.employee_id).trim());
        if (row.intern_id) s.add(String(row.intern_id).trim());
        calendarAliases = [...s];
      }
    } catch (err) {
      console.error("Error fetching aliases for employee-calendar-tasks:", err);
    }

    const concurrentProjects = await Project_Details.find()
      .select("_id")
      .lean();

    const projectIds = concurrentProjects.map((p) => p._id);

    let taskQuery = {
      projectId: { $in: projectIds },
      $or: [
        { employee: { $in: calendarAliases } },
        { "activities.employee": { $in: calendarAliases } }
      ],
    };

    if (startDate && endDate) {
      taskQuery.$and = [
        {
          $or: [
            {
              startDate: { $lte: new Date(endDate) },
              endDate: { $gte: new Date(startDate) },
            },
            {
              startDate: {
                $gte: new Date(startDate),
                $lte: new Date(endDate),
              },
            },
          ],
        },
      ];
    }

    const tasks = await Tasks.find(taskQuery).sort({ createdAt: -1 }).lean();

    if (tasks.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
        message: "No tasks found for this employee",
      });
    }

    const processedTasks = await Promise.all(
      tasks.map(async (task) => {
        const project = await Project_Details.findById(task.projectId).lean();

        let projectDetails = { ...project };

        const parseISTDate = (dateVal, timeStr, defaultH, defaultM) => {
          if (!dateVal) return new Date();
          let dStr = typeof dateVal === "string" ? dateVal.split("T")[0] : "";
          if (!dStr && dateVal instanceof Date) {
            const y = dateVal.getFullYear();
            const m = String(dateVal.getMonth() + 1).padStart(2, "0");
            const d = String(dateVal.getDate()).padStart(2, "0");
            dStr = `${y}-${m}-${d}`;
          }
          let h = defaultH;
          let min = defaultM;
          if (timeStr && typeof timeStr === "string" && timeStr.includes(":")) {
            const [hh, mm] = timeStr.split(":");
            h = parseInt(hh, 10);
            min = parseInt(mm, 10);
            if (isNaN(h)) h = defaultH;
            if (isNaN(min)) min = defaultM;
          }
          return new Date(`${dStr}T${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:59.999+05:30`);
        };
        const isTaskAssigned = calendarAliases.includes(task.employee);
        let taskPercentage = task.percentage || 0;
        let hasPendingReviewReport = false;
        if (taskPercentage < 100) {
          const latestReview = await TaskReportsReview.findOne({
            taskId: task._id,
            status: { $nin: ["verified", "approved", "rejected"] },
          })
            .sort({ createdAt: -1 })
            .lean();
          const reviewPct = Number(
            latestReview?.percentage ?? latestReview?.progress ?? 0,
          );
          if (latestReview && reviewPct >= 100) {
            taskPercentage = 100;
            hasPendingReviewReport = true;
          } else {
            const latestTaskReport = await TaskReports.findOne({ taskId: task._id })
              .sort({ createdAt: -1 })
              .lean();
            const reportPct = Number(
              latestTaskReport?.percentage ?? latestTaskReport?.progress ?? 0,
            );
            if (reportPct >= 100) {
              taskPercentage = 100;
              hasPendingReviewReport = true;
            }
          }
        }
        let taskEndDate = parseISTDate(task.endDate, task.endTime, 23, 59);

        const taskHoldMs = calculateHoldDuration(task.statusHistory);
        taskEndDate.setTime(taskEndDate.getTime() + taskHoldMs);

        const currentDate = new Date();

        let calculatedStatus = "Not Started";
        let completionInfo = null;

        if (["Hold", "Cancelled", "underReview", "Under Review"].includes(task.status)) {
          calculatedStatus =
            task.status === "underReview" ? "Under Review" : task.status;
        } else if (hasPendingReviewReport) {
          calculatedStatus = "Under Review";
        } else if (taskPercentage >= 100) {
          const latestReport = await TaskReports.findOne({
            taskId: task._id,
          })
            .sort({ createdAt: -1 })
            .lean();

          if (latestReport) {
            const reportDate = new Date(latestReport.createdAt);

            if (reportDate <= taskEndDate) {
              calculatedStatus = "Completed";
              completionInfo = {
                status: "ON_TIME",
                completedDate: latestReport.createdAt,
                daysEarly: Math.floor(
                  (taskEndDate - reportDate) / (1000 * 60 * 60 * 24),
                ),
              };
            } else {
              calculatedStatus = "Completed";
              completionInfo = {
                status: "DELAYED",
                completedDate: latestReport.createdAt,
                daysLate: Math.floor(
                  (reportDate - taskEndDate) / (1000 * 60 * 60 * 24),
                ),
              };
            }
          } else {
            calculatedStatus = "Completed";
          }
        } else if (currentDate > taskEndDate && taskPercentage < 100) {
          calculatedStatus = "Overdue";
        } else if (taskPercentage > 0 && currentDate <= taskEndDate) {
          calculatedStatus = "In Progress";
        } else if (taskPercentage === 0 && currentDate <= taskEndDate) {
          calculatedStatus = "Not Started";
        }

        let assignedActivities = [];
        if (task.activities?.length > 0) {
          assignedActivities = await Promise.all(
            task.activities
              .filter((activity) => calendarAliases.includes(activity.employee))
              .map(async (activity) => {
                let activityEndDate = parseISTDate(activity.endDate, activity.endTime, 23, 59);

                const activityHoldMs = calculateHoldDuration(activity.statusHistory);
                activityEndDate.setTime(activityEndDate.getTime() + activityHoldMs);

                const activityPercentage = activity.percentage || 0;
                let activityStatus = "Not Started";
                let activityCompletionInfo = null;

                if (["Hold", "Cancelled"].includes(activity.status)) {
                  activityStatus = activity.status;
                } else if (activityPercentage >= 100) {
                  const latestActivityReport = await TaskReports.findOne({
                    taskId: task._id,
                    activityId: activity._id,
                  })
                    .sort({ createdAt: -1 })
                    .lean();

                  if (latestActivityReport) {
                    const reportDate = new Date(latestActivityReport.createdAt);

                    if (reportDate <= activityEndDate) {
                      activityStatus = "Completed";
                      activityCompletionInfo = {
                        status: "ON_TIME",
                        completedDate: latestActivityReport.createdAt,
                        daysEarly: Math.floor(
                          (activityEndDate - reportDate) /
                          (1000 * 60 * 60 * 24),
                        ),
                      };
                    } else {
                      activityStatus = "Completed";
                      activityCompletionInfo = {
                        status: "DELAYED",
                        completedDate: latestActivityReport.createdAt,
                        daysLate: Math.floor(
                          (reportDate - activityEndDate) /
                          (1000 * 60 * 60 * 24),
                        ),
                      };
                    }
                  } else {
                    activityStatus = "Completed";
                  }
                } else if (
                  currentDate > activityEndDate &&
                  activityPercentage < 100
                ) {
                  activityStatus = "Overdue";
                } else if (
                  activityPercentage > 0 &&
                  currentDate <= activityEndDate
                ) {
                  activityStatus = "In Progress";
                } else if (
                  activityPercentage === 0 &&
                  currentDate <= activityEndDate
                ) {
                  activityStatus = "Not Started";
                }

                return {
                  ...activity,
                  isComplete: activityPercentage >= 100,
                  calculatedStatus: activityStatus,
                  completionInfo: activityCompletionInfo,
                  endDate: activityEndDate,
                };
              }),
          );
        }

        return {
          taskId: task._id,
          taskName: task.taskName,
          taskDescription: task.description,
          taskPercentage: taskPercentage,
          taskStatus: calculatedStatus,
          startDate: task.startDate,
          startTime: task.startTime,
          endDate: taskEndDate,
          endTime: task.endTime,
          isTask: isTaskAssigned,
          isComplete: taskPercentage >= 100,
          completionInfo: completionInfo,
          project: {
            projectId: projectDetails._id,
            projectName: projectDetails.projectName,
            colorCode: projectDetails.colorCode,
            priority: projectDetails.priority,
          },
          activities: assignedActivities,
          activityCount: assignedActivities.length,
        };
      }),
    );

    const filteredTasks = processedTasks.filter((task) => task !== null);

    res.status(200).json({
      success: true,
      count: filteredTasks.length,
      data: filteredTasks,
    });
  } catch (err) {
    console.error("Error fetching employee calendar tasks:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid employee ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch employee calendar tasks",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.get("/working-projects", async (req, res) => {
  try {
    const { employeeId } = req.query;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    let query = {
      createdAt: {
        $gte: startOfToday,
        $lte: endOfToday,
      },
    };

    if (employeeId) {
      query.employeeID = employeeId;
    }

    const dayReports = await DayReport.find(query).select("projectId").lean();

    const projectIds = [
      ...new Set(dayReports.map((report) => report.projectId)),
    ];

    res.status(200).json({
      success: true,
      count: projectIds.length,
      data: projectIds,
    });
  } catch (err) {
    console.error("Error fetching working projects:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch working projects",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

// Helper to enrich project tasks with batched MySQL employee lookups and MongoDB reviews/reports
const getProjectEnrichedTasks = async (projectId) => {
  const tasks = await Tasks.find({ projectId: projectId })
    .sort({ createdAt: -1 })
    .lean();

  if (!tasks || tasks.length === 0) {
    return { tasks: [], percentage: 0 };
  }

  // 1. Batch fetch all employee details for tasks (both assignedBy and assignedTo) in 1 SQL query
  const employeeIds = [...new Set([
    ...tasks.map((t) => t.employeeID).filter(Boolean),
    ...tasks.map((t) => t.employee).filter(Boolean),
    ...tasks.flatMap((t) => (t.activities || []).map((a) => a.employee)).filter(Boolean)
  ])];
  const employeeDetailsMap = {};
  if (employeeIds.length > 0) {
    const placeholders = employeeIds.map(() => "?").join(",");
    const empQuery = `
      SELECT 
        employee_id as id,
        intern_id,
        employee_name as name,
        profile_url as profile,
        designation as department
      FROM employees_details 
      WHERE employee_id IN (${placeholders}) OR intern_id IN (${placeholders})
    `;
    const empResults = await queryWithRetry(empQuery, [...employeeIds, ...employeeIds]);
    empResults.forEach((emp) => {
      if (emp.id) employeeDetailsMap[emp.id] = emp;
      if (emp.intern_id) employeeDetailsMap[emp.intern_id] = emp;
    });
  }

  // 2. Batch fetch all TaskReportsReview and TaskReports in 2 indexed Mongo queries
  const allTaskIds = [];
  tasks.forEach((t) => {
    allTaskIds.push(t._id.toString());
    if (mongoose.Types.ObjectId.isValid(t._id)) {
      allTaskIds.push(new mongoose.Types.ObjectId(t._id));
    }
  });

  const [reviews, reports] = await Promise.all([
    TaskReportsReview.find({
      taskId: { $in: allTaskIds },
      status: "underReview",
    })
      .sort({ createdAt: -1 })
      .select("taskId activityId status percentage budget createdAt")
      .lean(),
    TaskReports.find({
      taskId: { $in: allTaskIds },
    })
      .sort({ createdAt: -1 })
      .select("taskId activityId status percentage budget createdAt")
      .lean(),
  ]);

  // Index reviews and reports in Maps for O(1) lookup
  const reviewMap = new Map();
  reviews.forEach((r) => {
    const tId = r.taskId ? r.taskId.toString() : null;
    if (!tId) return;
    const actId = (r.activityId && r.activityId !== "undefined" && r.activityId !== "null") ? r.activityId.toString() : null;
    const key = actId ? `${tId}_${actId}` : tId;
    if (!reviewMap.has(key)) {
      reviewMap.set(key, r);
    }
  });

  const reportMap = new Map();
  reports.forEach((r) => {
    const tId = r.taskId ? r.taskId.toString() : null;
    if (!tId) return;
    const actId = (r.activityId && r.activityId !== "undefined" && r.activityId !== "null") ? r.activityId.toString() : null;
    const key = actId ? `${tId}_${actId}` : tId;
    if (!reportMap.has(key)) {
      reportMap.set(key, r);
    }
  });

  let tasksSum = 0;
  let activeTasksCount = 0;
  let completedTaskCount = 0;

  const tasksWithAssignedBy = tasks.map((task) => {
    const tIdStr = task._id.toString();
    const assignedBy = task.employeeID ? (employeeDetailsMap[task.employeeID] || null) : null;
    const assignedTo = task.employee ? (employeeDetailsMap[task.employee] || null) : null;

    let latestTaskReport = reviewMap.get(tIdStr) || reportMap.get(tIdStr) || null;
    if (latestTaskReport?.status === "underReview") {
      task.status = "underReview";
      task.percentage = latestTaskReport.percentage ?? task.percentage;
    }

    let activitiesWithReports = task.activities;
    if (task.activities?.length > 0) {
      activitiesWithReports = task.activities.map((activity) => {
        const actIdStr = activity._id ? activity._id.toString() : "";
        const key = `${tIdStr}_${actIdStr}`;
        let latestActivityReport = reviewMap.get(key) || reportMap.get(key) || null;

        if (latestActivityReport?.status === "underReview") {
          activity.status = "underReview";
          activity.percentage = latestActivityReport.percentage ?? activity.percentage;
        }

        const actAssignedTo = activity.employee ? (employeeDetailsMap[activity.employee] || null) : null;

        return {
          ...activity,
          assignedTo: actAssignedTo,
          assigned_to: actAssignedTo,
          latestReportDate: latestActivityReport?.createdAt || null,
        };
      });
    }

    if (task.activities && task.activities.length > 0) {
      const activeActivities = (activitiesWithReports || []).filter((act) => act && act.status !== "Cancelled");
      if (activeActivities.length > 0) {
        const activitiesSum = activeActivities.reduce((sum, act) => sum + (act.percentage || 0), 0);
        task.percentage = Math.round(activitiesSum / activeActivities.length);
      } else {
        task.percentage = 0;
      }
    }

    if (task && task.status !== "Cancelled") {
      tasksSum += (task.percentage || 0);
      activeTasksCount++;
      if ((task.percentage || 0) >= 100) {
        completedTaskCount++;
      }
    }

    return {
      ...task,
      activities: activitiesWithReports,
      assignedBy,
      assigned_by: assignedBy,
      assignedTo,
      assigned_to: assignedTo,
      latestReportDate: latestTaskReport?.createdAt || null,
    };
  });

  let calculatedPercentage = activeTasksCount > 0 ? Math.round(tasksSum / activeTasksCount) : 0;
  if (calculatedPercentage >= 100 && completedTaskCount < activeTasksCount) {
    calculatedPercentage = 99;
  }

  return {
    tasks: tasksWithAssignedBy,
    percentage: calculatedPercentage,
  };
};

// Route to get lightweight project metrics for concurrent progressive rendering
router.get("/metrics", async (req, res) => {
  try {
    const empID = req.query.empID || null;
    const role = req.query.role || null;
    const projectIdsQuery = req.query.projectIds ? req.query.projectIds.split(",") : null;

    let projectIds = [];
    if (projectIdsQuery && projectIdsQuery.length > 0) {
      projectIds = projectIdsQuery;
    } else {
      let searchQuery = {};
      if (
        empID &&
        empID !== "null" &&
        empID !== "" &&
        !["Admin", "SBU", "Project Head"].includes(role)
      ) {
        searchQuery.$or = [
          { employeeID: empID },
          { employees: empID },
          { "accessGrantedTo.employeeId": empID },
        ];
      }
      const projects = await Project_Details.find(searchQuery).select("_id").lean();
      projectIds = projects.map((p) => p._id);
    }

    if (projectIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: {},
      });
    }

    const pIdStrings = projectIds.map((id) => id.toString());

    // 1. Fetch tasks for projects
    const allTasks = await Tasks.find({ projectId: { $in: projectIds } })
      .select("projectId _id percentage activities status")
      .lean();

    const tasksByProjectId = {};
    const allTaskIds = [];
    allTasks.forEach((task) => {
      if (!task.projectId) return;
      const pId = task.projectId.toString();
      if (!tasksByProjectId[pId]) tasksByProjectId[pId] = [];
      tasksByProjectId[pId].push(task);
      if (task._id) allTaskIds.push(task._id);
    });

    // 2. Concurrently fetch underReview reviews and latest reports
    const [allUnderReviewDocs, latestReports] = await Promise.all([
      allTaskIds.length > 0
        ? TaskReportsReview.find({
            taskId: { $in: allTaskIds },
            status: "underReview",
          })
            .select("taskId activityId status")
            .lean()
        : [],
      pIdStrings.length > 0
        ? TaskReports.aggregate([
            { $match: { projectId: { $in: pIdStrings } } },
            { $sort: { createdAt: -1 } },
            { $group: { _id: "$projectId", latestReportDate: { $first: "$createdAt" } } },
          ])
        : [],
    ]);

    const reviewsByTaskId = {};
    allUnderReviewDocs.forEach((doc) => {
      if (!doc.taskId) return;
      const tId = doc.taskId.toString();
      if (!reviewsByTaskId[tId]) reviewsByTaskId[tId] = [];
      reviewsByTaskId[tId].push(doc);
    });

    const reportMap = {};
    latestReports.forEach((r) => {
      if (r._id) reportMap[r._id.toString()] = r.latestReportDate;
    });

    const metricsMap = {};
    projectIds.forEach((pId) => {
      const pIdStr = pId.toString();
      const projectTasks = tasksByProjectId[pIdStr] || [];

      let tasksSum = 0;
      let activeTasksCount = 0;
      let completedTaskCount = 0;

      for (const task of projectTasks) {
        if (!task) continue;
        let taskPercentage = task.percentage || 0;
        if (task.activities && Array.isArray(task.activities) && task.activities.length > 0) {
          const activeActivities = task.activities.filter((act) => act && act.status !== "Cancelled");
          if (activeActivities.length > 0) {
            const activitiesSum = activeActivities.reduce((sum, act) => sum + (act.percentage || 0), 0);
            taskPercentage = Math.round(activitiesSum / activeActivities.length);
          } else {
            taskPercentage = 0;
          }
        }

        if (task.status !== "Cancelled") {
          tasksSum += taskPercentage;
          activeTasksCount++;
          if (taskPercentage >= 100) {
            completedTaskCount++;
          }
        }
      }

      let calculatedPercentage = activeTasksCount > 0 ? Math.round(tasksSum / activeTasksCount) : 0;
      if (calculatedPercentage >= 100 && completedTaskCount < activeTasksCount) {
        calculatedPercentage = 99;
      }

      let underReviewCount = 0;
      if (projectTasks.length > 0) {
        const uniqueUnderReviewKeys = new Set();
        projectTasks.forEach((task) => {
          const reviews = reviewsByTaskId[task._id.toString()] || [];
          reviews.forEach((doc) => {
            const key = `${doc.taskId}_${doc.activityId || "null"}`;
            uniqueUnderReviewKeys.add(key);
          });
        });
        underReviewCount = uniqueUnderReviewKeys.size;
      }

      metricsMap[pIdStr] = {
        percentage: calculatedPercentage,
        taskCount: projectTasks.filter((t) => t && t.status !== "Cancelled").length,
        completedTaskCount,
        underReviewCount,
        latestReportDate: reportMap[pIdStr] || null,
      };
    });

    res.status(200).json({
      success: true,
      data: metricsMap,
    });
  } catch (err) {
    console.error("Error fetching project metrics:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch project metrics",
    });
  }
});

// Dedicated fast endpoint to fetch project tasks concurrently
router.get("/:projectId/tasks", async (req, res) => {
  try {
    const { tasks, percentage } = await getProjectEnrichedTasks(req.params.projectId);
    res.status(200).json({
      success: true,
      data: {
        tasks,
        percentage,
      },
    });
  } catch (err) {
    console.error("Error fetching project tasks:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch project tasks",
    });
  }
});

router.get("/:projectId", async (req, res) => {
  try {
    const includeTasks = req.query.includeTasks !== "false";

    let project = await Project_Details.findById(req.params.projectId)
      .select("-__v")
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Not Found",
        message: "Project not found",
      });
    }

    const originalEmployeeIds = project.employees ? [...project.employees] : [];

    // Parallelize MySQL lookups: creator, departments, employeesByDept, teamHeads
    const creatorPromise = (async () => {
      if (!project.employeeID) return null;
      const query = `
        SELECT 
          employee_id as id,
          employee_name as name,
          profile_url as profile,
          designation as department
        FROM employees_details 
        WHERE employee_id = ? OR (intern_id IS NOT NULL AND intern_id = ?)
        LIMIT 1
      `;
      const employees = await queryWithRetry(query, [project.employeeID, project.employeeID]);
      return employees.length > 0 ? employees[0] : null;
    })();

    const deptPromise = (async () => {
      if (!project.department || project.department.length === 0) return [];
      const deptPlaceholders = project.department.map(() => "?").join(",");
      const deptQuery = `
        SELECT id, designation as name
        FROM designations 
        WHERE id IN (${deptPlaceholders})
      `;
      return await queryWithRetry(deptQuery, project.department);
    })();

    const employeesByDeptPromise = (async () => {
      const deptPlaceholders = (project.department && project.department.length > 0)
        ? project.department.map(() => "?").join(",")
        : null;

      // Also gather any task assignees for this project
      let taskAssigneeIds = [];
      try {
        const projectTasks = await Tasks.find({ projectId: req.params.projectId })
          .select("employee employeeID activities.employee")
          .lean();
        if (projectTasks && projectTasks.length > 0) {
          projectTasks.forEach((t) => {
            if (t.employee) taskAssigneeIds.push(t.employee.toString().trim());
            if (t.employeeID) taskAssigneeIds.push(t.employeeID.toString().trim());
            if (t.activities && t.activities.length > 0) {
              t.activities.forEach((a) => {
                if (a.employee) taskAssigneeIds.push(a.employee.toString().trim());
              });
            }
          });
        }
      } catch (err) {
        // ignore task lookup failure
      }

      const explicitEmployeeIds = [
        ...originalEmployeeIds.map((id) => id.toString().trim()),
        ...(project.accessGrantedTo || []).map((item) => item.employeeId?.toString().trim()).filter(Boolean),
        ...taskAssigneeIds,
      ].filter(Boolean);
      const uniqueExplicitIds = [...new Set(explicitEmployeeIds)];

      let employeesByDeptQuery = `
        SELECT 
          e.employee_id AS id,
          e.intern_id,
          e.employee_name AS name,
          e.profile_url AS profile,
          COALESCE(d.designation, e.designation) AS department
        FROM employees_details e
        LEFT JOIN designations d 
          ON e.designation = d.designation
        WHERE 1=1
      `;
      const queryParams = [];

      const targetConditions = [];
      if (deptPlaceholders) {
        targetConditions.push(`d.id IN (${deptPlaceholders})`);
        queryParams.push(...project.department);
      }
      if (uniqueExplicitIds.length > 0) {
        const idPlaceholders = uniqueExplicitIds.map(() => "?").join(",");
        targetConditions.push(`(e.employee_id IN (${idPlaceholders}) OR e.intern_id IN (${idPlaceholders}))`);
        queryParams.push(...uniqueExplicitIds, ...uniqueExplicitIds);
      }

      employeesByDeptQuery += ` AND e.working_status = 'Active'`;
      if (targetConditions.length > 0) {
        employeesByDeptQuery += ` AND (${targetConditions.join(" OR ")})`;
      }
      return await queryWithRetry(employeesByDeptQuery, queryParams);
    })();

    const allProjectEmployeeIds = [];
    if (project.accessGrantedTo && project.accessGrantedTo.length > 0) {
      project.accessGrantedTo.forEach((item) => {
        if (item.employeeId) allProjectEmployeeIds.push(item.employeeId);
      });
    }
    if (originalEmployeeIds.length > 0) {
      originalEmployeeIds.forEach((empId) => allProjectEmployeeIds.push(empId.toString()));
    }
    const uniqueProjectEmployeeIds = [...new Set(allProjectEmployeeIds)];

    const teamHeadPromise = (async () => {
      if (uniqueProjectEmployeeIds.length === 0) return [];
      const placeholders = uniqueProjectEmployeeIds.map(() => "?").join(",");
      const teamHeadQuery = `
        SELECT 
          employee_id as id,
          employee_name as name,
          profile_url as profile,
          designation as department
        FROM employees_details 
        WHERE employee_id IN (${placeholders})
        AND team_head = 1
        AND working_status = 'Active'
      `;
      return await queryWithRetry(teamHeadQuery, uniqueProjectEmployeeIds);
    })();

    const allTeamHeadsPromise = (async () => {
      const allTeamHeadsQuery = `
        SELECT 
          employee_id as id,
          employee_name as name,
          profile_url as profile,
          designation as department
        FROM employees_details 
        WHERE team_head = 1
        AND working_status = 'Active'
      `;
      return await queryWithRetry(allTeamHeadsQuery);
    })();

    const [creator, departments, allEmployees, teamHeadResult, teamHeads] =
      await Promise.all([
        creatorPromise,
        deptPromise,
        employeesByDeptPromise,
        teamHeadPromise,
        allTeamHeadsPromise,
      ]);

    if (creator) project.creator = creator;
    project.departmentDetails = departments || [];

    if (allEmployees?.length > 0) {
      project.allEmployees = allEmployees.map((e) => ({
        id: e.id,
        intern_id: e.intern_id || null,
        name: e.name,
        profile: e.profile,
        department: e.department,
      }));
    } else {
      project.allEmployees = [];
    }

    if (originalEmployeeIds.length > 0 && project.allEmployees) {
      project.employees = originalEmployeeIds
        .map((empId) => {
          const clean = empId.toString().trim();
          return project.allEmployees.find((e) => 
            e.id?.toString().trim() === clean || 
            (e.intern_id && e.intern_id.toString().trim() === clean)
          );
        })
        .filter(Boolean);
    }

    if (teamHeadResult && teamHeadResult.length > 0) {
      project.teamHead = teamHeadResult;
    } else {
      project.teamHead = creator;
    }
    project.teamHeads = teamHeads;

    // Check correctionDate
    if (project.correctionDate && project.correctionDate.length > 0) {
      const projectTasks = await Tasks.find({ projectId: req.params.projectId })
        .select("createdAt")
        .lean();

      project.correctionDate = project.correctionDate.map((cd) => {
        let cdTime;
        try {
          if (cd.time) {
            const cdDateObj = new Date(cd.date);
            const datePart = cdDateObj.toISOString().split("T")[0];
            cdTime = new Date(`${datePart}T${cd.time}`).getTime();
          } else {
            cdTime = new Date(cd.date).getTime();
          }
        } catch (e) {
          cdTime = new Date(cd.date).getTime();
        }

        const hasNewTask = projectTasks.some(
          (task) => new Date(task.createdAt).getTime() > cdTime,
        );

        return {
          ...cd,
          isDelete: !hasNewTask,
        };
      });
    }

    // Fast-path: return basic project metadata immediately without loading tasks
    if (!includeTasks) {
      return res.status(200).json({
        success: true,
        data: project,
      });
    }

    // Otherwise attach batched tasks for backward compatibility
    const { tasks, percentage } = await getProjectEnrichedTasks(req.params.projectId);
    project.tasks = tasks;
    if (tasks.length > 0) {
      project.percentage = percentage;
    }

    // Ensure all employees assigned to tasks or activities are included in project.employees
    if (tasks.length > 0) {
      const taskEmpIds = new Set();
      tasks.forEach((t) => {
        if (t.employee) taskEmpIds.add(String(t.employee).trim());
        if (t.activities?.length > 0) {
          t.activities.forEach((act) => {
            if (act.employee) taskEmpIds.add(String(act.employee).trim());
          });
        }
      });

      const missingEmpIds = [];
      taskEmpIds.forEach((id) => {
        const found = project.allEmployees?.some(
          (e) =>
            String(e.id || "").trim() === id ||
            (e.intern_id && String(e.intern_id).trim() === id)
        );
        if (!found) {
          missingEmpIds.push(id);
        }
      });

      if (missingEmpIds.length > 0) {
        try {
          const placeholders = missingEmpIds.map(() => "?").join(",");
          const missingQuery = `
            SELECT 
              e.employee_id AS id,
              e.intern_id,
              e.employee_name AS name,
              e.profile_url AS profile,
              COALESCE(d.designation, e.designation) AS department
            FROM employees_details e
            LEFT JOIN designations d 
              ON e.designation = d.designation
            WHERE e.employee_id IN (${placeholders}) OR (e.intern_id IS NOT NULL AND e.intern_id IN (${placeholders}))
          `;
          const missingParams = [...missingEmpIds, ...missingEmpIds];
          const missingRows = await queryWithRetry(missingQuery, missingParams);
          if (missingRows && missingRows.length > 0) {
            missingRows.forEach((row) => {
              const formatted = {
                id: row.id,
                intern_id: row.intern_id || null,
                name: row.name,
                profile: row.profile,
                department: row.department,
              };
              project.allEmployees.push(formatted);
              if (!project.employees) project.employees = [];
              const alreadyInEmp = project.employees.some(
                (e) =>
                  String(e.id || "").trim() === String(row.id || "").trim() ||
                  (e.intern_id && row.intern_id && String(e.intern_id).trim() === String(row.intern_id).trim())
              );
              if (!alreadyInEmp) {
                project.employees.push(formatted);
              }
            });
          }
        } catch (missingErr) {
          console.error("Error fetching missing task employees:", missingErr);
        }
      }

      // Also ensure any existing project.allEmployees that match taskEmpIds are present in project.employees
      taskEmpIds.forEach((id) => {
        const matched = project.allEmployees?.find(
          (e) =>
            String(e.id || "").trim() === id ||
            (e.intern_id && String(e.intern_id).trim() === id)
        );
        if (matched) {
          if (!project.employees) project.employees = [];
          const already = project.employees.some(
            (e) =>
              String(e.id || "").trim() === String(matched.id || "").trim() ||
              (e.intern_id && matched.intern_id && String(e.intern_id).trim() === String(matched.intern_id).trim())
          );
          if (!already) {
            project.employees.push(matched);
          }
        }
      });
    }

    res.status(200).json({
      success: true,
      data: project,
    });
  } catch (err) {
    console.error("Error fetching project:", err);

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        error: "Bad Request",
        message: "Invalid project ID format",
      });
    }

    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch project",
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const search = req.query.search || "";
    const empID = req.query.empID || null;
    const role = req.query.role || null;

    let searchQuery = {};

    if (
      empID &&
      empID !== "null" &&
      empID !== "" &&
      !["Admin", "SBU", "Project Head"].includes(role)
    ) {
      searchQuery.$or = [
        { employeeID: empID },
        { employees: empID },
        { "accessGrantedTo.employeeId": empID },
      ];
    }

    let projects = await Project_Details.find(searchQuery)
      .sort({ createdAt: -1 })
      .select("-__v")
      .lean();

    if (!projects || projects.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
        message: "No projects found",
      });
    }

    const projectIds = projects.map((p) => p._id);
    const pIdStrings = projectIds.map((id) => id.toString());
    const employeeIds = [
      ...new Set(projects.map((p) => p.employeeID).filter(Boolean)),
    ];
    const allDeptIds = [
      ...new Set(projects.flatMap((p) => p.department || []).filter(Boolean)),
    ];

    // 1. Fetch employees in MySQL (parallel task)
    const fetchEmployeesPromise = (async () => {
      if (employeeIds.length === 0) return {};
      const placeholders = employeeIds.map(() => "?").join(",");
      const query = `
        SELECT 
          employee_id as id,
          employee_name as name,
          profile_url as profile,
          designation as department
        FROM employees_details 
        WHERE employee_id IN (${placeholders})
      `;
      const employees = await queryWithRetry(query, employeeIds);
      const employeeMap = {};
      employees.forEach((emp) => {
        employeeMap[emp.id] = emp;
      });
      return employeeMap;
    })();

    // 2. Fetch departments in MySQL (parallel task)
    const fetchDeptsPromise = (async () => {
      if (allDeptIds.length === 0) return {};
      const deptPlaceholders = allDeptIds.map(() => "?").join(",");
      const deptQuery = `
        SELECT id, designation as name
        FROM designations
        WHERE id IN (${deptPlaceholders})
      `;
      const deptRows = await queryWithRetry(deptQuery, allDeptIds);
      const deptMap = {};
      deptRows.forEach((d) => {
        deptMap[d.id] = d.name;
      });
      return deptMap;
    })();

    const includeMetrics = req.query.includeMetrics !== "false";

    // Fast-path: return projects list with basic employee and department info without scanning tasks or aggregations
    if (!includeMetrics) {
      const [employeeMap, deptMap] = await Promise.all([
        fetchEmployeesPromise,
        fetchDeptsPromise,
      ]);

      projects = projects.map((proj) => {
        if (proj.employeeID && employeeMap[proj.employeeID]) {
          proj.teamHead = employeeMap[proj.employeeID];
        } else {
          proj.teamHead = { id: null, name: "Unassigned", profile: null };
        }

        if (proj.department && proj.department.length > 0) {
          proj.departmentDetails = proj.department
            .map((dId) => (deptMap[dId] ? { id: dId, name: deptMap[dId] } : null))
            .filter(Boolean);
        } else {
          proj.departmentDetails = [];
        }

        return proj;
      });

      if (search) {
        projects = projects.filter(
          (proj) =>
            proj.projectName?.toLowerCase().includes(search.toLowerCase()) ||
            proj.companyName?.toLowerCase().includes(search.toLowerCase()),
        );
      }

      return res.status(200).json({
        success: true,
        count: projects.length,
        data: projects,
      });
    }

    // 3. Batch fetch all tasks and their reviews (parallel task)
    const fetchTasksAndReviewsPromise = (async () => {
      const allTasks = await Tasks.find({ projectId: { $in: projectIds } })
        .select("projectId _id percentage activities status")
        .lean();

      const tasksByProjectId = {};
      const allTaskIds = [];
      allTasks.forEach((task) => {
        if (!task.projectId) return;
        const pId = task.projectId.toString();
        if (!tasksByProjectId[pId]) {
          tasksByProjectId[pId] = [];
        }
        tasksByProjectId[pId].push(task);
        if (task._id) allTaskIds.push(task._id);
      });

      const reviewsByTaskId = {};
      if (allTaskIds.length > 0) {
        const allUnderReviewDocs = await TaskReportsReview.find({
          taskId: { $in: allTaskIds },
          status: "underReview",
        })
          .select("taskId activityId status percentage")
          .lean();

        allUnderReviewDocs.forEach((doc) => {
          if (!doc.taskId) return;
          const tId = doc.taskId.toString();
          if (!reviewsByTaskId[tId]) {
            reviewsByTaskId[tId] = [];
          }
          reviewsByTaskId[tId].push(doc);
        });
      }

      return { tasksByProjectId, reviewsByTaskId };
    })();

    // 4. Batch fetch latest report dates using index-backed aggregation (parallel task)
    const fetchReportsPromise = (async () => {
      if (pIdStrings.length === 0) return {};
      const latestReports = await TaskReports.aggregate([
        { $match: { projectId: { $in: pIdStrings } } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: "$projectId", latestReportDate: { $first: "$createdAt" } } },
      ]);

      const reportMap = {};
      latestReports.forEach((r) => {
        if (r._id) reportMap[r._id.toString()] = r.latestReportDate;
      });
      return reportMap;
    })();

    // Run all pipelines concurrently in parallel
    const [
      employeeMap,
      deptMap,
      { tasksByProjectId, reviewsByTaskId },
      reportMap,
    ] = await Promise.all([
      fetchEmployeesPromise,
      fetchDeptsPromise,
      fetchTasksAndReviewsPromise,
      fetchReportsPromise,
    ]);

    projects = projects.map((proj) => {
      if (proj.employeeID && employeeMap[proj.employeeID]) {
        proj.teamHead = employeeMap[proj.employeeID];
      } else {
        proj.teamHead = { id: null, name: "Unassigned", profile: null };
      }

      if (proj.department && proj.department.length > 0) {
        proj.departmentDetails = proj.department
          .map((dId) => (deptMap[dId] ? { id: dId, name: deptMap[dId] } : null))
          .filter(Boolean);
      } else {
        proj.departmentDetails = [];
      }

      const pIdStr = proj._id.toString();
      proj.latestReportDate = reportMap[pIdStr] || null;

      const projectTasks = tasksByProjectId[pIdStr] || [];

      let tasksSum = 0;
      let activeTasksCount = 0;
      let completedTaskCount = 0;

      for (const task of projectTasks) {
        if (!task) continue;
        let taskPercentage = task.percentage || 0;
        if (task.activities && Array.isArray(task.activities) && task.activities.length > 0) {
          const activeActivities = task.activities.filter((act) => act && act.status !== "Cancelled");
          if (activeActivities.length > 0) {
            const activitiesSum = activeActivities.reduce((sum, act) => sum + (act.percentage || 0), 0);
            taskPercentage = Math.round(activitiesSum / activeActivities.length);
          } else {
            taskPercentage = 0;
          }
        }

        if (task.status !== "Cancelled") {
          tasksSum += taskPercentage;
          activeTasksCount++;
          if (taskPercentage >= 100) {
            completedTaskCount++;
          }
        }
      }

      let calculatedPercentage = activeTasksCount > 0 ? Math.round(tasksSum / activeTasksCount) : (proj.percentage || 0);
      if (calculatedPercentage >= 100 && completedTaskCount < activeTasksCount) {
        calculatedPercentage = 99;
      }
      proj.percentage = calculatedPercentage;
      proj.taskCount = projectTasks.filter((t) => t && t.status !== "Cancelled").length;
      proj.completedTaskCount = completedTaskCount;

      if (projectTasks.length > 0) {
        const uniqueUnderReviewKeys = new Set();
        projectTasks.forEach((task) => {
          const reviews = reviewsByTaskId[task._id.toString()] || [];
          reviews.forEach((doc) => {
            const key = `${doc.taskId}_${doc.activityId || "null"}`;
            uniqueUnderReviewKeys.add(key);
          });
        });
        proj.underReviewCount = uniqueUnderReviewKeys.size;
      } else {
        proj.underReviewCount = 0;
      }

      return proj;
    });

    if (search) {
      projects = projects.filter(
        (proj) =>
          proj.projectName?.toLowerCase().includes(search.toLowerCase()) ||
          proj.companyName?.toLowerCase().includes(search.toLowerCase()),
      );
    }

    res.status(200).json({
      success: true,
      count: projects.length,
      data: projects,
    });
  } catch (err) {
    console.error("Error fetching projects:", err);
    res.status(500).json({
      success: false,
      error: "Internal Server Error",
      message: "Failed to fetch projects",
    });
  }
});

router.delete("/removeEmployeeTasks", async (req, res) => {
  try {
    const { projectId, employeeId } = req.body;

    if (!projectId || !employeeId) {
      return res.status(400).json({
        success: false,
        message: "Project ID and Employee ID are required",
      });
    }

    const tasks = await Tasks.find({
      projectId: projectId,
      $or: [{ employee: employeeId }, { "activities.employee": employeeId }],
    });

    let deletedTasks = 0;
    let updatedTasks = 0;

    for (const task of tasks) {
      if (!task.activities || task.activities.length === 0) {
        if (task.employee && task.employee.includes(employeeId)) {
          await Tasks.findByIdAndDelete(task._id);
          await TaskReports.deleteMany({ taskId: task._id });
          deletedTasks++;
        }
      } else {
        const updatedActivities = task.activities.filter(
          (activity) => activity.employee !== employeeId,
        );

        if (updatedActivities.length === 0) {
          await Tasks.findByIdAndDelete(task._id);
          await TaskReports.deleteMany({ taskId: task._id });
          deletedTasks++;
        } else {
          await Tasks.findByIdAndUpdate(task._id, {
            activities: updatedActivities,
            updatedAt: new Date(),
          });

          const removedActivityIds = task.activities
            .filter((activity) => activity.employee === employeeId)
            .map((activity) => activity._id);

          await TaskReports.deleteMany({
            taskId: task._id,
            activityId: { $in: removedActivityIds },
          });

          updatedTasks++;
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Successfully removed employee tasks`,
      data: {
        deletedTasks,
        updatedTasks,
      },
    });
  } catch (err) {
    console.error("Error removing employee tasks:", err);
    res.status(500).json({
      success: false,
      message: "Failed to remove employee tasks",
      ...(process.env.NODE_ENV === "development" && { details: err.message }),
    });
  }
});

router.delete("/deleteDate", async (req, res) => {
  try {
    const { projectId, correctionId } = req.body;

    if (!projectId || !correctionId) {
      return res.status(400).json({ success: false, message: "Missing IDs" });
    }

    const updatedProject = await Project_Details.findByIdAndUpdate(
      projectId,
      {
        $pull: { correctionDate: { _id: correctionId } },
      },
      { new: true },
    );

    res.json({
      success: true,
      message: "Correction date removed",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.patch("/request/:requestId/approve", async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await Project_Request.findById(requestId);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    const updated = await Project_Request.findByIdAndUpdate(
      requestId,
      { $set: { status: "Approved" } },
      { new: true },
    );

    const employeeQuery = `
      SELECT 
        employee_name as name,
        designation as department
      FROM employees_details
      WHERE employee_id = ? OR (intern_id IS NOT NULL AND intern_id = ?)
      LIMIT 1
    `;
    const employeeResult = await queryWithRetry(employeeQuery, [
      request.employeeID,
      request.employeeID,
    ]);
    const employeeName =
      employeeResult.length > 0 ? employeeResult[0].name : "Unknown";

    const storedUser = req.headers.authorization;
    let approverName = "Project Head";

    const io = req.app.get("io");
    if (io && request.employeeID) {
      const notificationData = {
        type: "project_request_approved",
        title: "Project Request Approved",
        message: `Your project request for "${request.projectName}" has been approved`,
        data: {
          id: request._id,
          companyName: request.companyName,
          projectName: request.projectName,
          category: request.category,
          approvedBy: approverName,
          timestamp: new Date().toISOString(),
        },
        receiverIds: [request.employeeID],
      };

      io.to(request.employeeID).emit(
        "project_request_approved",
        notificationData,
      );
      console.log(
        `📢 Socket.IO: Project approval notification sent to ${request.employeeID}`,
      );
    }

    res.status(200).json({
      success: true,
      message: "Request marked as Approved",
      data: updated,
    });
  } catch (err) {
    console.error("Error approving request:", err);
    res.status(500).json({
      success: false,
      message: "Failed to approve request",
      error: err.message,
    });
  }
});

router.patch("/request/:requestId/reject", async (req, res) => {
  try {
    const { requestId } = req.params;

    const request = await Project_Request.findById(requestId);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    const updated = await Project_Request.findByIdAndUpdate(
      requestId,
      { $set: { status: "Rejected" } },
      { new: true },
    );

    const employeeQuery = `
      SELECT 
        employee_name as name,
        designation as department
      FROM employees_details
      WHERE employee_id = ? OR (intern_id IS NOT NULL AND intern_id = ?)
      LIMIT 1
    `;
    const employeeResult = await queryWithRetry(employeeQuery, [
      request.employeeID,
      request.employeeID,
    ]);
    const employeeName =
      employeeResult.length > 0 ? employeeResult[0].name : "Unknown";

    let rejectorName = "Project Head";

    const io = req.app.get("io");
    if (io && request.employeeID) {
      const notificationData = {
        type: "project_request_rejected",
        title: "Project Request Rejected",
        message: `Your project request for "${request.projectName}" has been rejected`,
        data: {
          id: request._id,
          companyName: request.companyName,
          projectName: request.projectName,
          category: request.category,
          rejectedBy: rejectorName,
          timestamp: new Date().toISOString(),
        },
        receiverIds: [request.employeeID],
      };

      io.to(request.employeeID).emit(
        "project_request_rejected",
        notificationData,
      );
    }

    res.status(200).json({
      success: true,
      message: "Request marked as Rejected",
      data: updated,
    });
  } catch (err) {
    console.error("Error rejecting request:", err);
    res.status(500).json({
      success: false,
      message: "Failed to reject request",
      error: err.message,
    });
  }
});

router.delete("/deleteProject/:projectId", async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!projectId) {
      return res.status(400).json({
        success: false,
        message: "Project ID is required",
      });
    }

    const project = await Project_Details.findById(projectId);
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    // Delete project details
    await Project_Details.findByIdAndDelete(projectId);

    // Delete all related tasks
    await Tasks.deleteMany({ projectId });

    // Delete all related day reports
    await DayReport.deleteMany({ projectId });

    // Delete all related task reports
    await TaskReports.deleteMany({ projectId });

    // Delete all related task reports review
    await TaskReportsReview.deleteMany({ projectId });

    res.status(200).json({
      success: true,
      message: "Project and all associated data deleted successfully",
    });
  } catch (err) {
    console.error("Error deleting project:", err);
    res.status(500).json({
      success: false,
      message: "Failed to delete project",
      error: err.message,
    });
  }
});

module.exports = router;

