console.log("🚀 LOADING Salary Calculation route...");

const express = require("express");
const router = express.Router();

// Helper to validate date values
const isValidJoinDate = (d) => {
  if (!d) return false;
  const dateObj = new Date(d);
  const time = dateObj.getTime();
  if (isNaN(time)) return false;
  // Ignore dummy/default placeholder dates (e.g., 1899, 1970)
  return dateObj.getFullYear() >= 2000;
};

const getEarliestJoinDate = (joinDate, internStartDate) => {
  const validJoin = isValidJoinDate(joinDate) ? joinDate : null;
  const validIntern = isValidJoinDate(internStartDate) ? internStartDate : null;

  if (validJoin && validIntern) {
    const tJoin = new Date(validJoin).getTime();
    const tIntern = new Date(validIntern).getTime();
    return tJoin <= tIntern ? validJoin : validIntern;
  }
  return validJoin || validIntern || null;
};

// Helper to get effective job role (Intern vs On Role) in a given month and year
const getEffectiveJobRole = (emp, month, year) => {
  const currentRole = emp.employment_type || 'On Role';

  // If currently an Intern and not converted to On Role
  if (currentRole.toLowerCase().includes('intern')) {
    return 'Intern';
  }

  // If current role is 'On Role', check if they converted from Intern
  // If they have intern history and a join_date for on role:
  const hasInternHistory = isValidJoinDate(emp.intern_start_date);
  const hasOnRoleDate = isValidJoinDate(emp.join_date);

  if (hasInternHistory && hasOnRoleDate) {
    const targetYear = parseInt(year);
    const targetMonth = parseInt(month);
    // Month end in UTC
    const monthEnd = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));
    const onRoleStart = new Date(emp.join_date);

    // If the chosen month ended before the on-role start date, they were an Intern during that month
    if (monthEnd < onRoleStart) {
      return 'Intern';
    }
  }

  return currentRole;
};

// Helper to check if an employee is active/applicable for a given month and year
const isEmployeeActiveInMonth = (emp, month, year) => {
  // Target month range in UTC
  const targetYear = parseInt(year);
  const targetMonth = parseInt(month); // 1 - 12
  const monthStart = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

  // Determine effective earliest start date:
  // - If intern, consider intern start date first (fallback to join_date if any)
  // - If on role without intern date, consider join_date (fallback to intern_start_date if any)
  let startDate = null;
  const isIntern = (emp.employment_type || '').toLowerCase().includes('intern');
  if (isIntern) {
    if (isValidJoinDate(emp.intern_start_date)) {
      startDate = new Date(emp.intern_start_date);
    } else if (isValidJoinDate(emp.join_date)) {
      startDate = new Date(emp.join_date);
    }
  } else {
    // If they have intern history before on-role, their active employment started on intern_start_date
    if (isValidJoinDate(emp.intern_start_date) && isValidJoinDate(emp.join_date)) {
      const tIntern = new Date(emp.intern_start_date).getTime();
      const tJoin = new Date(emp.join_date).getTime();
      startDate = new Date(Math.min(tIntern, tJoin));
    } else if (isValidJoinDate(emp.join_date)) {
      startDate = new Date(emp.join_date);
    } else if (isValidJoinDate(emp.intern_start_date)) {
      startDate = new Date(emp.intern_start_date);
    }
  }

  const targetYM = targetYear * 12 + (targetMonth - 1);

  // If start date exists and the chosen month is before the employee's start month, do NOT show
  if (startDate) {
    const startYM = startDate.getFullYear() * 12 + startDate.getMonth();
    if (targetYM < startYM) {
      return false;
    }
  }

  // Determine effective end/relieved date:
  // Till relieved date... if relieved date is not mentioned, use intern end date (if intern)... if neither is present, they are currently working
  let endDate = null;
  if (isValidJoinDate(emp.relieving_date)) {
    endDate = new Date(emp.relieving_date);
  } else if (isIntern && isValidJoinDate(emp.intern_end_date)) {
    endDate = new Date(emp.intern_end_date);
  }

  // If end date exists and the chosen month is after the employee's relieved month, do NOT show
  if (endDate) {
    const endYM = endDate.getFullYear() * 12 + endDate.getMonth();
    if (targetYM > endYM) {
      return false;
    }
  }

  return true;
};

const { queryWithRetry } = require("../../dataBase/connection");

// ========== HELPER FUNCTION: Calculate Sundays in Month ==========
function getSundaysInMonth(month, year) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let sundays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month - 1, d);
    if (date.getDay() === 0) sundays++;
  }
  return sundays;
}

// ========== HELPER FUNCTION: Calculate Salary ==========
function calculateSalaryBreakdown(basicSalary, month, year, totalLeaveDays, paidLeaveDays) {
  const totalDaysInMonth = new Date(year, month, 0).getDate();
  const sundays = getSundaysInMonth(month, year);
  const workingDays = totalDaysInMonth - sundays;
  const perDaySalary = basicSalary / workingDays;
  
  // Calculate unpaid leave deduction (supports 0.5 increments)
  const unpaidLeaveDays = Math.max(0, totalLeaveDays - paidLeaveDays);
  const totalDeductionAmount = perDaySalary * unpaidLeaveDays;
  
  return {
    totalDaysInMonth,
    sundays,
    workingDays,
    perDaySalary,
    unpaidLeaveDays,
    totalDeductionAmount
  };
}

// ========== GET ALL MONTHS OF CURRENT YEAR ==========
router.get("/months/:year", async (req, res) => {
  console.log("✅ GET SALARY MONTHS HIT!");
  try {
    const { year } = req.params;
    const currentYear = year || new Date().getFullYear();

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const months = monthNames.map((monthName, index) => {
      const monthNumber = index + 1;
      
      return {
        sno: monthNumber,
        year: parseInt(currentYear),
        month: monthName,
        month_number: monthNumber
      };
    });

    console.log(`✅ Generated ${months.length} months for year ${currentYear}`);
    res.json({ success: true, months });
  } catch (err) {
    console.error("Get months error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch months" });
  }
});

// ========== GET EMPLOYEES WITH SALARY DATA FOR A SPECIFIC MONTH ==========
router.get("/employees/:month/:year", async (req, res) => {
  console.log("✅ GET EMPLOYEES WITH SALARY HIT!");
  try {
    const { month, year } = req.params;

    const query = `
      SELECT 
        ed.employee_id,
        ed.employee_name,
        ed.profile_url,
        ed.designation,
        ed.employment_type,
        ed.working_status,
        ed.join_date,
        ed.relieving_date,
        ed.intern_start_date,
        ed.intern_end_date,
        sc.id as salary_id,
        sc.basic_salary,
        sc.total_leave_days,
        sc.paid_leave_days,
        sc.deduction_amount,
        sc.total_deduction_days,
        sc.incentive,
        sc.bonus,
        sc.medical,
        sc.other_allowance,
        sc.total_salary,
        sc.created_at as salary_date
      FROM employees_details ed
      LEFT JOIN salary_calculation sc 
        ON ed.employee_id = sc.employee_id 
        AND sc.month = ? 
        AND sc.year = ?
      ORDER BY ed.employee_name ASC
    `;

    const results = await queryWithRetry(query, [month, year]);

    // Filter employees: Active always visible, Inactive/Relieved visible during their employment period
    const filteredResults = results.filter((row) =>
      isEmployeeActiveInMonth(row, month, year)
    );

    const employees = filteredResults.map((row) => ({
      employeeId: row.employee_id,
      employeeName: (row.employee_name || "").trim(),
      profile_url: row.profile_url || null,
      designation: row.designation,
      jobRole: getEffectiveJobRole(row, month, year),
      workingStatus: row.working_status,
      joinDate: getEarliestJoinDate(row.join_date, row.intern_start_date),
      hasSalary: row.salary_id ? true : false,
      date: row.salary_date ? new Date(row.salary_date).toLocaleDateString('en-IN') : '-',
      salaryData: row.salary_id ? {
        id: row.salary_id,
        basicSalary: parseFloat(row.basic_salary),
        totalLeaveDays: row.total_leave_days,
        paidLeaveDays: row.paid_leave_days,
        deductionAmount: parseFloat(row.deduction_amount),
        totalDeductionDays: row.total_deduction_days,
        incentive: parseFloat(row.incentive),
        bonus: parseFloat(row.bonus),
        medical: parseFloat(row.medical),
        otherAllowance: parseFloat(row.other_allowance),
        totalSalary: parseFloat(row.total_salary)
      } : null
    }));

    console.log(`✅ Found ${employees.length} employees for ${month}/${year}`);
    res.json({ success: true, employees });
  } catch (err) {
    console.error("Get employees with salary error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch employees" });
  }
});

// ========== SEARCH EMPLOYEE BY ID ==========
router.get("/search-employee/:employeeId", async (req, res) => {
  console.log("✅ SEARCH EMPLOYEE HIT!");
  try {
    const { employeeId } = req.params;

    const query = `
      SELECT 
        employee_id,
        employee_name,
        designation,
        employment_type,
        profile_url
      FROM employees_details
      WHERE employee_id = ? AND working_status = 'Active'
    `;

    const results = await queryWithRetry(query, [employeeId]);

    if (results.length === 0) {
      return res.json({ 
        success: false, 
        error: "Employee not found or inactive" 
      });
    }

    const employee = {
      employee_id: results[0].employee_id,
      employee_name: results[0].employee_name,
      designation: results[0].designation,
      job_role: results[0].employment_type || 'On Role',
      profile_url: results[0].profile_url
    };

    console.log(`✅ Found employee: ${employee.employee_name}`);
    res.json({ success: true, employee });
  } catch (err) {
    console.error("Search employee error:", err);
    res.status(500).json({ success: false, error: "Failed to search employee" });
  }
});

// ========== SEARCH EMPLOYEES BY NAME ==========
router.get("/search-employees-by-name/:searchTerm", async (req, res) => {
  console.log("✅ SEARCH EMPLOYEES BY NAME HIT!");
  try {
    const { searchTerm } = req.params;

    const query = `
      SELECT 
        employee_id,
        employee_name,
        designation,
        employment_type,
        profile_url
      FROM employees_details
      WHERE working_status = 'Active' 
        AND (employee_name LIKE ? OR employee_id LIKE ?)
      ORDER BY employee_name ASC
      LIMIT 10
    `;

    const searchPattern = `%${searchTerm}%`;
    const results = await queryWithRetry(query, [searchPattern, searchPattern]);

    const employees = results.map(row => ({
      employee_id: row.employee_id,
      employee_name: row.employee_name,
      designation: row.designation,
      job_role: row.employment_type || 'On Role',
      profile_url: row.profile_url
    }));

    console.log(`✅ Found ${employees.length} employees matching "${searchTerm}"`);
    res.json({ success: true, employees });
  } catch (err) {
    console.error("Search employees by name error:", err);
    res.status(500).json({ success: false, error: "Failed to search employees" });
  }
});

// ========== CREATE OR UPDATE SALARY ==========
router.post("/save-salary", async (req, res) => {
  console.log("✅ SAVE SALARY HIT!");
  try {
    const {
      employee_id,
      month,
      year,
      basic_salary,
      total_leave_days,
      paid_leave_days,
      incentive,
      bonus,
      medical,
      other_allowance,
      created_by
    } = req.body;

    // Validate required fields
    if (!employee_id || !month || !year || basic_salary === undefined) {
      return res.status(400).json({ 
        success: false, 
        error: "Employee ID, month, year, and basic salary are required" 
      });
    }

    // Validate leave days format (only 0.5 increments allowed)
    const validateHalfIncrement = (value) => {
      const num = parseFloat(value);
      return (num * 2) % 1 === 0; // Check if it's in 0.5 increments
    };

    if (!validateHalfIncrement(total_leave_days) || !validateHalfIncrement(paid_leave_days)) {
      return res.status(400).json({ 
        success: false, 
        error: "Leave days must be in 0.5 increments (e.g., 1, 1.5, 2, 2.5)" 
      });
    }

    // Calculate salary breakdown
    const breakdown = calculateSalaryBreakdown(
      parseFloat(basic_salary),
      parseInt(month),
      parseInt(year),
      parseFloat(total_leave_days || 0),
      parseFloat(paid_leave_days || 0)
    );

    // Calculate final total salary
    const totalSalary = 
      parseFloat(basic_salary) - 
      breakdown.totalDeductionAmount + 
      parseFloat(incentive || 0) + 
      parseFloat(bonus || 0) + 
      parseFloat(medical || 0) + 
      parseFloat(other_allowance || 0);

    // Check if salary record already exists
    const checkQuery = `
      SELECT id FROM salary_calculation 
      WHERE employee_id = ? AND month = ? AND year = ?
    `;
    const existing = await queryWithRetry(checkQuery, [employee_id, month, year]);

    let query;
    let params;

    if (existing.length > 0) {
      // Update existing record
      query = `
        UPDATE salary_calculation SET
          basic_salary = ?,
          total_leave_days = ?,
          paid_leave_days = ?,
          deduction_amount = ?,
          total_deduction_days = ?,
          incentive = ?,
          bonus = ?,
          medical = ?,
          other_allowance = ?,
          total_salary = ?,
          updated_by = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE employee_id = ? AND month = ? AND year = ?
      `;
      params = [
        basic_salary,
        total_leave_days || 0,
        paid_leave_days || 0,
        breakdown.totalDeductionAmount,
        breakdown.unpaidLeaveDays,
        incentive || 0,
        bonus || 0,
        medical || 0,
        other_allowance || 0,
        totalSalary,
        created_by || 'admin',
        employee_id,
        month,
        year
      ];
      console.log(`🔄 Updating salary for ${employee_id} - ${month}/${year} by ${created_by}`);
    } else {
      // Insert new record
      query = `
        INSERT INTO salary_calculation (
          employee_id, month, year, basic_salary,
          total_leave_days, paid_leave_days, deduction_amount,
          total_deduction_days, incentive, bonus, medical,
          other_allowance, total_salary, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      params = [
        employee_id,
        month,
        year,
        basic_salary,
        total_leave_days || 0,
        paid_leave_days || 0,
        breakdown.totalDeductionAmount,
        breakdown.unpaidLeaveDays,
        incentive || 0,
        bonus || 0,
        medical || 0,
        other_allowance || 0,
        totalSalary,
        created_by || 'admin'
      ];
      console.log(`➕ Creating new salary for ${employee_id} - ${month}/${year} by ${created_by}`);
    }

    await queryWithRetry(query, params);

    console.log(`✅ Salary ${existing.length > 0 ? 'updated' : 'created'} for employee ${employee_id}`);
    res.json({ 
      success: true, 
      message: `Salary ${existing.length > 0 ? 'updated' : 'created'} successfully`,
      breakdown // Return breakdown for frontend display
    });
  } catch (err) {
    console.error("Save salary error:", err);
    
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ 
        success: false, 
        error: "Employee ID does not exist in the system" 
      });
    }
    
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ 
        success: false, 
        error: "Salary record already exists for this employee and month" 
      });
    }
    
    res.status(500).json({ success: false, error: "Failed to save salary" });
  }
});

// ========== GET SALARY DETAILS BY ID ==========
router.get("/salary-details/:salaryId", async (req, res) => {
  console.log("✅ GET SALARY DETAILS HIT!");
  try {
    const { salaryId } = req.params;

    const query = `
      SELECT 
        sc.*,
        ed.employee_name,
        ed.designation,
        ed.employment_type,
        ed.profile_url
      FROM salary_calculation sc
      JOIN employees_details ed ON sc.employee_id = ed.employee_id
      WHERE sc.id = ?
    `;

    const results = await queryWithRetry(query, [salaryId]);

    if (results.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Salary record not found" 
      });
    }

    const salaryDetails = {
      id: results[0].id,
      employee_id: results[0].employee_id,
      employee_name: results[0].employee_name,
      designation: results[0].designation,
      job_role: results[0].employment_type || 'On Role',
      profile_url: results[0].profile_url,
      month: results[0].month,
      year: results[0].year,
      basic_salary: parseFloat(results[0].basic_salary),
      total_leave_days: results[0].total_leave_days,
      paid_leave_days: results[0].paid_leave_days,
      deduction_amount: parseFloat(results[0].deduction_amount),
      total_deduction_days: results[0].total_deduction_days,
      incentive: parseFloat(results[0].incentive),
      bonus: parseFloat(results[0].bonus),
      medical: parseFloat(results[0].medical),
      other_allowance: parseFloat(results[0].other_allowance),
      total_salary: parseFloat(results[0].total_salary),
      created_at: results[0].created_at,
      updated_at: results[0].updated_at
    };

    console.log(`✅ Salary details fetched for ID: ${salaryId}`);
    res.json({ success: true, salaryDetails });
  } catch (err) {
    console.error("Get salary details error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch salary details" });
  }
});

// ========== DELETE SALARY RECORD ==========
router.delete("/delete-salary/:salaryId", async (req, res) => {
  console.log("✅ DELETE SALARY HIT!");
  try {
    const { salaryId } = req.params;

    const checkQuery = `SELECT id FROM salary_calculation WHERE id = ?`;
    const existing = await queryWithRetry(checkQuery, [salaryId]);

    if (existing.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: "Salary record not found" 
      });
    }

    const query = `DELETE FROM salary_calculation WHERE id = ?`;
    await queryWithRetry(query, [salaryId]);

    console.log(`✅ Salary record ${salaryId} deleted`);
    res.json({ success: true, message: "Salary record deleted successfully" });
  } catch (err) {
    console.error("Delete salary error:", err);
    res.status(500).json({ success: false, error: "Failed to delete salary" });
  }
});

// ========== GET SALARY SUMMARY FOR MONTH ==========
router.get("/summary/:month/:year", async (req, res) => {
  console.log("✅ GET SALARY SUMMARY HIT!");
  try {
    const { month, year } = req.params;

    const query = `
      SELECT 
        ed.employee_id,
        ed.working_status,
        ed.employment_type,
        ed.join_date,
        ed.relieving_date,
        ed.intern_start_date,
        ed.intern_end_date,
        sc.id as salary_id,
        sc.basic_salary,
        sc.incentive,
        sc.bonus,
        sc.medical,
        sc.other_allowance,
        sc.deduction_amount,
        sc.total_salary
      FROM employees_details ed
      LEFT JOIN salary_calculation sc 
        ON ed.employee_id = sc.employee_id 
        AND sc.month = ? 
        AND sc.year = ?
    `;

    const results = await queryWithRetry(query, [month, year]);

    // Filter employees according to active month logic
    const activeEmployees = results.filter((row) =>
      isEmployeeActiveInMonth(row, month, year)
    );

    let employeesWithSalary = 0;
    let totalSalaryAmount = 0;
    let totalBasicSalary = 0;
    let totalAllowances = 0;
    let totalDeductions = 0;

    activeEmployees.forEach((row) => {
      if (row.salary_id) {
        employeesWithSalary++;
        totalSalaryAmount += parseFloat(row.total_salary || 0);
        totalBasicSalary += parseFloat(row.basic_salary || 0);
        totalAllowances +=
          parseFloat(row.incentive || 0) +
          parseFloat(row.bonus || 0) +
          parseFloat(row.medical || 0) +
          parseFloat(row.other_allowance || 0);
        totalDeductions += parseFloat(row.deduction_amount || 0);
      }
    });

    const totalEmployees = activeEmployees.length;
    const averageSalary =
      employeesWithSalary > 0 ? totalSalaryAmount / employeesWithSalary : 0;

    const summary = {
      total_employees: totalEmployees,
      employees_with_salary: employeesWithSalary,
      employees_pending: totalEmployees - employeesWithSalary,
      total_salary_amount: totalSalaryAmount,
      average_salary: averageSalary,
      total_basic_salary: totalBasicSalary,
      total_allowances: totalAllowances,
      total_deductions: totalDeductions,
    };

    console.log(`✅ Summary fetched for ${month}/${year}`);
    res.json({ success: true, summary });
  } catch (err) {
    console.error("Get summary error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch summary" });
  }
});

// ========== UPDATE LEAVE DAYS (For HR) - Auto-create if not exists ==========
router.post("/update-leave", async (req, res) => {
  console.log("✅ UPDATE LEAVE HIT!");
  try {
    const { employee_id, month, year, total_leave_days, paid_leave_days } = req.body;

    if (!employee_id || !month || !year) {
      return res.status(400).json({
        success: false,
        error: "Employee ID, month, and year are required",
      });
    }

    // Validate 0.5 increments
    const validateHalfIncrement = (value) => {
      const num = parseFloat(value);
      return (num * 2) % 1 === 0;
    };

    if (
      total_leave_days !== undefined &&
      !validateHalfIncrement(total_leave_days)
    ) {
      return res.status(400).json({
        success: false,
        error: "Leave days must be in 0.5 increments (e.g., 0.5, 1, 1.5, 2)",
      });
    }

    if (
      paid_leave_days !== undefined &&
      !validateHalfIncrement(paid_leave_days)
    ) {
      return res.status(400).json({
        success: false,
        error: "Leave days must be in 0.5 increments (e.g., 0.5, 1, 1.5, 2)",
      });
    }

    // Check if salary record exists
    const checkQuery = `
      SELECT id, basic_salary, incentive, bonus, medical, other_allowance 
      FROM salary_calculation 
      WHERE employee_id = ? AND month = ? AND year = ?
    `;
    const existing = await queryWithRetry(checkQuery, [
      employee_id,
      month,
      year,
    ]);

    let userName = "admin";
    try {
      const userDataString = sessionStorage?.getItem?.("user");
      if (userDataString) {
        const userData = JSON.parse(userDataString);
        userName = userData.userName || "admin";
      }
    } catch (error) {
      console.log("Using default user 'admin'");
    }

    if (existing.length === 0) {
      // 🆕 CREATE NEW RECORD if it doesn't exist
      console.log(
        `📝 Creating new salary record for ${employee_id} with leave data only`
      );

      // Get employee details
      const empQuery = `
        SELECT employee_name, designation, employment_type 
        FROM employees_details 
        WHERE employee_id = ?
      `;
      const empResult = await queryWithRetry(empQuery, [employee_id]);

      if (empResult.length === 0) {
        return res.status(404).json({
          success: false,
          error: "Employee not found",
        });
      }

      // Calculate unpaid leave
      const totalLeave = parseFloat(total_leave_days || 0);
      const paidLeave = parseFloat(paid_leave_days || 0);
      const unpaidLeave = Math.max(0, totalLeave - paidLeave);

      // Insert new record with default values for salary components
      const insertQuery = `
        INSERT INTO salary_calculation (
          employee_id, month, year, 
          basic_salary, total_leave_days, paid_leave_days,
          deduction_amount, total_deduction_days,
          incentive, bonus, medical, other_allowance,
          total_salary, created_by
        ) VALUES (?, ?, ?, 0, ?, ?, 0, ?, 0, 0, 0, 0, 0, ?)
      `;

      await queryWithRetry(insertQuery, [
        employee_id,
        month,
        year,
        totalLeave,
        paidLeave,
        unpaidLeave,
        userName,
      ]);

      console.log(
        `✅ New salary record created for ${employee_id} with leave data`
      );
      return res.json({
        success: true,
        message: "Leave data saved successfully",
        isNewRecord: true,
      });
    } else {
      // 🔄 UPDATE EXISTING RECORD
      console.log(`🔄 Updating existing salary record for ${employee_id}`);

      const updateFields = [];
      const updateValues = [];

      if (total_leave_days !== undefined) {
        updateFields.push("total_leave_days = ?");
        updateValues.push(parseFloat(total_leave_days));
      }

      if (paid_leave_days !== undefined) {
        updateFields.push("paid_leave_days = ?");
        updateValues.push(parseFloat(paid_leave_days));
      }

      if (updateFields.length === 0) {
        return res.status(400).json({
          success: false,
          error: "No leave data to update",
        });
      }

      // Get current leave values or use provided ones
      const currentTotal =
        total_leave_days !== undefined
          ? parseFloat(total_leave_days)
          : parseFloat(existing[0].total_leave_days || 0);
      const currentPaid =
        paid_leave_days !== undefined
          ? parseFloat(paid_leave_days)
          : parseFloat(existing[0].paid_leave_days || 0);

      // Calculate unpaid leave and deduction
      const unpaidLeave = Math.max(0, currentTotal - currentPaid);
      const basicSalary = parseFloat(existing[0].basic_salary || 0);

      let deductionAmount = 0;
      if (basicSalary > 0) {
        const totalDaysInMonth = new Date(year, month, 0).getDate();
        const sundays = getSundaysInMonth(month, year);
        const workingDays = totalDaysInMonth - sundays;
        const perDaySalary = basicSalary / workingDays;
        deductionAmount = perDaySalary * unpaidLeave;

        // Recalculate total salary
        const totalSalary =
          basicSalary -
          deductionAmount +
          parseFloat(existing[0].incentive || 0) +
          parseFloat(existing[0].bonus || 0) +
          parseFloat(existing[0].medical || 0) +
          parseFloat(existing[0].other_allowance || 0);

        updateFields.push("deduction_amount = ?");
        updateValues.push(deductionAmount);

        updateFields.push("total_salary = ?");
        updateValues.push(totalSalary);
      }

      updateFields.push("total_deduction_days = ?");
      updateValues.push(unpaidLeave);

      updateFields.push("updated_at = CURRENT_TIMESTAMP");
      updateValues.push(employee_id, month, year);

      const updateQuery = `
        UPDATE salary_calculation 
        SET ${updateFields.join(", ")}
        WHERE employee_id = ? AND month = ? AND year = ?
      `;

      await queryWithRetry(updateQuery, updateValues);

      console.log(`✅ Leave data updated for ${employee_id}`);
      return res.json({
        success: true,
        message: "Leave data updated successfully",
        isNewRecord: false,
      });
    }
  } catch (err) {
    console.error("Update leave error:", err);
    res.status(500).json({
      success: false,
      error: "Failed to update leave data",
    });
  }
});


// ========== GET SALARY REPORTS ==========
router.get("/reports", async (req, res) => {
  console.log("✅ GET SALARY REPORTS HIT!");
  try {
    const { employeeId, fromMonth, fromYear, toMonth, toYear, status } = req.query;

    let joinOnConditions = [];
    let joinQueryParams = [];

    if (fromYear && fromMonth && toYear && toMonth) {
      joinOnConditions.push("(sc.year > ? OR (sc.year = ? AND sc.month >= ?))");
      joinQueryParams.push(parseInt(fromYear), parseInt(fromYear), parseInt(fromMonth));

      joinOnConditions.push("(sc.year < ? OR (sc.year = ? AND sc.month <= ?))");
      joinQueryParams.push(parseInt(toYear), parseInt(toYear), parseInt(toMonth));
    } else if (fromYear && fromMonth) {
      joinOnConditions.push("sc.year = ? AND sc.month = ?");
      joinQueryParams.push(parseInt(fromYear), parseInt(fromMonth));
    } else if (toYear && toMonth) {
      joinOnConditions.push("(sc.year < ? OR (sc.year = ? AND sc.month <= ?))");
      joinQueryParams.push(parseInt(toYear), parseInt(toYear), parseInt(toMonth));
    }

    const joinClause = joinOnConditions.length > 0 
      ? `AND ${joinOnConditions.join(" AND ")}` 
      : "";

    let whereClause = "WHERE 1=1";
    if (status === "Inactive") {
      whereClause += " AND ed.working_status != 'Active'";
    } else if (status === "all") {
      // No working_status filter
    } else {
      // Default: Active (plus any relieved/inactive employee who has a salary record for that period)
      whereClause += " AND (ed.working_status = 'Active' OR sc.id IS NOT NULL)";
    }

    let whereQueryParams = [];

    if (employeeId && employeeId !== "all") {
      whereClause += " AND ed.employee_id = ?";
      whereQueryParams.push(employeeId);
    }

    const query = `
      SELECT 
        ed.employee_id,
        ed.employee_name,
        ed.profile_url,
        ed.designation,
        ed.employment_type,
        ed.working_status,
        ed.join_date,
        ed.intern_start_date,
        sc.id as salary_id,
        sc.month,
        sc.year,
        sc.basic_salary,
        sc.total_leave_days,
        sc.paid_leave_days,
        sc.deduction_amount,
        sc.total_deduction_days,
        sc.incentive,
        sc.bonus,
        sc.medical,
        sc.other_allowance,
        sc.total_salary,
        sc.created_at as salary_date
      FROM employees_details ed
      INNER JOIN salary_calculation sc ON ed.employee_id = sc.employee_id ${joinClause}
      ${whereClause}
      ORDER BY sc.year DESC, sc.month DESC, ed.employee_name ASC
    `;

    const allParams = [...joinQueryParams, ...whereQueryParams];
    const results = await queryWithRetry(query, allParams);

    const reports = results.map((row) => ({
      employeeId: row.employee_id,
      employeeName: (row.employee_name || "").trim(),
      profile_url: row.profile_url || null,
      designation: row.designation,
      jobRole: getEffectiveJobRole(row, row.month, row.year),
      workingStatus: row.working_status,
      joinDate: getEarliestJoinDate(row.join_date, row.intern_start_date),
      month: row.month || null,
      year: row.year || null,
      hasSalary: row.salary_id ? true : false,
      salaryData: row.salary_id ? {
        id: row.salary_id,
        basicSalary: parseFloat(row.basic_salary || 0),
        totalLeaveDays: row.total_leave_days !== null ? parseFloat(row.total_leave_days) : 0,
        paidLeaveDays: row.paid_leave_days !== null ? parseFloat(row.paid_leave_days) : 0,
        deductionAmount: parseFloat(row.deduction_amount || 0),
        totalDeductionDays: row.total_deduction_days || 0,
        incentive: parseFloat(row.incentive || 0),
        bonus: parseFloat(row.bonus || 0),
        medical: parseFloat(row.medical || 0),
        otherAllowance: parseFloat(row.other_allowance || 0),
        totalSalary: parseFloat(row.total_salary || 0)
      } : null
    }));

    console.log(`✅ Reports fetched: ${reports.length} records`);
    res.json({ success: true, reports });
  } catch (err) {
    console.error("Get reports error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch salary reports" });
  }
});

// ========== EMPLOYEE BASIC PAY & HISTORY ==========
const ensureBasicPayTables = async () => {
  await queryWithRetry(`
    CREATE TABLE IF NOT EXISTS employee_basic_salary (
      employee_id VARCHAR(50) PRIMARY KEY,
      basic_pay DECIMAL(12, 2) NOT NULL DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await queryWithRetry(`
    CREATE TABLE IF NOT EXISTS employee_basic_salary_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      employee_id VARCHAR(50) NOT NULL,
      previous_basic_pay DECIMAL(12, 2) DEFAULT 0,
      new_basic_pay DECIMAL(12, 2) NOT NULL,
      updated_by VARCHAR(100) DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
};

router.get("/employee-basic-pay", async (req, res) => {
  try {
    await ensureBasicPayTables();
    const employees = await queryWithRetry(`
      SELECT
        e.employee_id,
        e.employee_name,
        e.designation,
        e.employment_type,
        e.working_status,
        e.join_date,
        e.intern_start_date,
        e.profile_url,
        COALESCE(b.basic_pay, 0) AS basic_pay,
        b.updated_at AS basic_pay_updated_at
      FROM employees_details e
      LEFT JOIN employee_basic_salary b ON e.employee_id = b.employee_id
      WHERE e.working_status = 'Active'
    `);

    const historyRows = await queryWithRetry(`
      SELECT id, employee_id, previous_basic_pay, new_basic_pay, updated_by, updated_at
      FROM employee_basic_salary_history
      ORDER BY updated_at DESC, id DESC
    `);

    const historyMap = new Map();
    for (const row of historyRows) {
      if (!historyMap.has(row.employee_id)) {
        historyMap.set(row.employee_id, []);
      }
      historyMap.get(row.employee_id).push({
        id: row.id,
        previous_basic_pay: parseFloat(row.previous_basic_pay || 0),
        new_basic_pay: parseFloat(row.new_basic_pay || 0),
        updated_by: row.updated_by || "",
        updated_at: row.updated_at,
      });
    }

    const data = employees
      .map((emp) => {
        const effectiveJoinDate = getEarliestJoinDate(
          emp.join_date,
          emp.intern_start_date,
        );
        return {
          employee_id: emp.employee_id,
          employee_name: emp.employee_name,
          designation: emp.designation,
          employment_type: emp.employment_type,
          working_status: emp.working_status,
          join_date: effectiveJoinDate,
          profile_url: emp.profile_url || "",
          basic_pay: parseFloat(emp.basic_pay || 0),
          updated_at: emp.basic_pay_updated_at,
          history: historyMap.get(emp.employee_id) || [],
        };
      })
      .sort((a, b) => {
        const ta = a.join_date ? new Date(a.join_date).getTime() : Infinity;
        const tb = b.join_date ? new Date(b.join_date).getTime() : Infinity;
        if (ta !== tb) return ta - tb;
        return (a.employee_name || "").localeCompare(b.employee_name || "");
      });

    res.json({ success: true, employees: data });
  } catch (err) {
    console.error("Get employee basic pay error:", err);
    res.status(500).json({ success: false, message: "Failed to fetch employee basic pay" });
  }
});

router.post("/employee-basic-pay", async (req, res) => {
  try {
    await ensureBasicPayTables();
    const { employee_id, basic_pay, updated_by } = req.body;
    if (!employee_id || basic_pay === undefined || basic_pay === null || isNaN(Number(basic_pay))) {
      return res.status(400).json({ success: false, message: "Valid employee_id and basic_pay are required" });
    }

    const newPay = parseFloat(basic_pay);
    const existing = await queryWithRetry(
      "SELECT basic_pay FROM employee_basic_salary WHERE employee_id = ?",
      [employee_id]
    );
    const prevPay = existing.length > 0 ? parseFloat(existing[0].basic_pay || 0) : 0;

    await queryWithRetry(
      `INSERT INTO employee_basic_salary (employee_id, basic_pay)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE basic_pay = VALUES(basic_pay)`,
      [employee_id, newPay]
    );

    await queryWithRetry(
      `INSERT INTO employee_basic_salary_history (employee_id, previous_basic_pay, new_basic_pay, updated_by)
       VALUES (?, ?, ?, ?)`,
      [employee_id, prevPay, newPay, updated_by || ""]
    );

    res.json({ success: true, message: "Basic pay saved successfully" });
  } catch (err) {
    console.error("Save employee basic pay error:", err);
    res.status(500).json({ success: false, message: "Failed to save basic pay" });
  }
});

router.delete("/employee-basic-pay/history/:id", async (req, res) => {
  try {
    await ensureBasicPayTables();
    const { id } = req.params;
    await queryWithRetry("DELETE FROM employee_basic_salary_history WHERE id = ?", [id]);
    res.json({ success: true, message: "History entry deleted" });
  } catch (err) {
    console.error("Delete basic pay history error:", err);
    res.status(500).json({ success: false, message: "Failed to delete history entry" });
  }
});

// ========== TEST ROUTE ==========
router.get("/test", (req, res) => {
  console.log("✅ SALARY CALCULATION TEST ROUTE WORKS!");
  res.json({ success: true, message: "Salary Calculation route is working!" });
});

module.exports = router;
console.log("✅ Salary Calculation Route EXPORTED!");

