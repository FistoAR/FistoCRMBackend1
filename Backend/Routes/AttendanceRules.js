const express = require("express");
const router = express.Router();
const db = require("../dataBase/connection");

const DEFAULT_RULES = {
  id: 1,
  shift_start: "09:30",
  grace_until: "09:43",
  weekday_target_minutes: 480,
  weekday_cutoff_time: "18:45",
  saturday_half_day: 1,
  saturday_target_minutes: 300,
  saturday_cutoff_time: "14:30",
  permission_auto_tally: 0,
};

let tableReadyPromise = null;

function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.pool.query(sql, params, (err, results) => {
      if (err) return reject(err);
      resolve(results);
    });
  });
}

function ensureTables() {
  if (!tableReadyPromise) {
    tableReadyPromise = (async () => {
      try {
        await query(`
          CREATE TABLE IF NOT EXISTS attendance_rules (
            id INT PRIMARY KEY DEFAULT 1,
            shift_start VARCHAR(8) NOT NULL DEFAULT '09:30',
            grace_until VARCHAR(8) NOT NULL DEFAULT '09:43',
            weekday_target_minutes INT NOT NULL DEFAULT 480,
            weekday_cutoff_time VARCHAR(8) NOT NULL DEFAULT '18:45',
            saturday_half_day TINYINT(1) NOT NULL DEFAULT 1,
            saturday_target_minutes INT NOT NULL DEFAULT 300,
            saturday_cutoff_time VARCHAR(8) NOT NULL DEFAULT '14:30',
            permission_auto_tally TINYINT(1) NOT NULL DEFAULT 0,
            updated_by VARCHAR(64) DEFAULT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          )
        `);
        await query(`
          INSERT IGNORE INTO attendance_rules
            (id, shift_start, grace_until, weekday_target_minutes, weekday_cutoff_time, saturday_half_day, saturday_target_minutes, saturday_cutoff_time, permission_auto_tally)
          VALUES (1, '09:30', '09:43', 480, '18:45', 1, 300, '14:30', 0)
        `);

        await query(`
          CREATE TABLE IF NOT EXISTS attendance_rule_date_overrides (
            id INT AUTO_INCREMENT PRIMARY KEY,
            override_date DATE NOT NULL UNIQUE,
            shift_start VARCHAR(8) NOT NULL DEFAULT '09:30',
            grace_until VARCHAR(8) NOT NULL DEFAULT '09:43',
            target_minutes INT NOT NULL DEFAULT 480,
            cutoff_time VARCHAR(8) NOT NULL DEFAULT '18:00',
            reason VARCHAR(255) DEFAULT NULL,
            created_by VARCHAR(64) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          )
        `);

        await query(`
          CREATE TABLE IF NOT EXISTS attendance_rule_employee_overrides (
            id INT AUTO_INCREMENT PRIMARY KEY,
            employee_id VARCHAR(64) NOT NULL,
            employee_name VARCHAR(128) DEFAULT NULL,
            shift_start VARCHAR(8) NOT NULL DEFAULT '21:00',
            grace_until VARCHAR(8) NOT NULL DEFAULT '21:15',
            target_minutes INT NOT NULL DEFAULT 480,
            cutoff_time VARCHAR(8) NOT NULL DEFAULT '06:00',
            is_night_shift TINYINT(1) NOT NULL DEFAULT 0,
            from_date DATE DEFAULT NULL,
            to_date DATE DEFAULT NULL,
            note VARCHAR(255) DEFAULT NULL,
            created_by VARCHAR(64) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_emp_override (employee_id)
          )
        `);
      } catch (err) {
        console.error("attendance_rules ensureTables error:", err);
      }
    })();
  }
  return tableReadyPromise;
}

const isValidTimeHHMM = (val) =>
  /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(val || "").trim());

const isValidDate = (val) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());

// GET /api/attendance-rules
router.get("/", async (req, res) => {
  try {
    await ensureTables();
    const [rulesRows, dateOverrides, employeeOverrides] = await Promise.all([
      query(
        "SELECT id, shift_start, grace_until, weekday_target_minutes, weekday_cutoff_time, saturday_half_day, saturday_target_minutes, saturday_cutoff_time, permission_auto_tally, updated_by, updated_at FROM attendance_rules WHERE id = 1 LIMIT 1"
      ),
      query(
        "SELECT id, DATE_FORMAT(override_date, '%Y-%m-%d') AS override_date, shift_start, grace_until, target_minutes, cutoff_time, reason, created_by, created_at FROM attendance_rule_date_overrides ORDER BY override_date DESC"
      ),
      query(
        "SELECT id, employee_id, employee_name, shift_start, grace_until, target_minutes, cutoff_time, is_night_shift, DATE_FORMAT(from_date, '%Y-%m-%d') AS from_date, DATE_FORMAT(to_date, '%Y-%m-%d') AS to_date, note, created_by, created_at FROM attendance_rule_employee_overrides ORDER BY id DESC"
      ),
    ]);

    return res.json({
      success: true,
      message: "Attendance rules fetched successfully",
      data: rulesRows && rulesRows[0] ? rulesRows[0] : DEFAULT_RULES,
      dateOverrides: dateOverrides || [],
      employeeOverrides: employeeOverrides || [],
    });
  } catch (err) {
    console.error("GET /attendance-rules error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch attendance rules",
    });
  }
});

// PUT /api/attendance-rules (default weekday / saturday rules)
router.put("/", async (req, res) => {
  try {
    await ensureTables();
    const {
      shift_start,
      grace_until,
      weekday_target_minutes,
      weekday_cutoff_time,
      saturday_half_day,
      saturday_target_minutes,
      saturday_cutoff_time,
      permission_auto_tally,
      updated_by,
    } = req.body || {};

    if (!isValidTimeHHMM(shift_start) || !isValidTimeHHMM(grace_until)) {
      return res.status(400).json({
        success: false,
        message: "Shift start and grace time must be in HH:mm format",
      });
    }
    if (!isValidTimeHHMM(weekday_cutoff_time) || !isValidTimeHHMM(saturday_cutoff_time)) {
      return res.status(400).json({
        success: false,
        message: "Cutoff times must be in HH:mm format",
      });
    }

    const wdMins = Number(weekday_target_minutes);
    const satMins = Number(saturday_target_minutes);
    if (!Number.isFinite(wdMins) || wdMins < 60 || wdMins > 960) {
      return res.status(400).json({
        success: false,
        message: "Weekday target minutes must be between 60 and 960",
      });
    }
    if (!Number.isFinite(satMins) || satMins < 60 || satMins > 960) {
      return res.status(400).json({
        success: false,
        message: "Saturday target minutes must be between 60 and 960",
      });
    }

    const satFlag = saturday_half_day ? 1 : 0;
    const permFlag = permission_auto_tally ? 1 : 0;
    const editor = updated_by ? String(updated_by).slice(0, 64) : null;

    await query(
      `INSERT INTO attendance_rules
        (id, shift_start, grace_until, weekday_target_minutes, weekday_cutoff_time, saturday_half_day, saturday_target_minutes, saturday_cutoff_time, permission_auto_tally, updated_by)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        shift_start = VALUES(shift_start),
        grace_until = VALUES(grace_until),
        weekday_target_minutes = VALUES(weekday_target_minutes),
        weekday_cutoff_time = VALUES(weekday_cutoff_time),
        saturday_half_day = VALUES(saturday_half_day),
        saturday_target_minutes = VALUES(saturday_target_minutes),
        saturday_cutoff_time = VALUES(saturday_cutoff_time),
        permission_auto_tally = VALUES(permission_auto_tally),
        updated_by = VALUES(updated_by)`,
      [
        shift_start.trim(),
        grace_until.trim(),
        Math.round(wdMins),
        weekday_cutoff_time.trim(),
        satFlag,
        Math.round(satMins),
        saturday_cutoff_time.trim(),
        permFlag,
        editor,
      ]
    );

    return res.json({
      success: true,
      message: "Attendance rules updated successfully",
      data: {
        id: 1,
        shift_start: shift_start.trim(),
        grace_until: grace_until.trim(),
        weekday_target_minutes: Math.round(wdMins),
        weekday_cutoff_time: weekday_cutoff_time.trim(),
        saturday_half_day: satFlag,
        saturday_target_minutes: Math.round(satMins),
        saturday_cutoff_time: saturday_cutoff_time.trim(),
        permission_auto_tally: permFlag,
        updated_by: editor,
      },
    });
  } catch (err) {
    console.error("PUT /attendance-rules error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to update attendance rules",
    });
  }
});

// POST /api/attendance-rules/date-overrides
router.post("/date-overrides", async (req, res) => {
  try {
    await ensureTables();
    const { override_date, shift_start, grace_until, target_minutes, cutoff_time, reason, created_by } = req.body || {};
    if (!isValidDate(override_date)) {
      return res.status(400).json({ success: false, message: "Valid date (YYYY-MM-DD) is required" });
    }
    if (!isValidTimeHHMM(shift_start) || !isValidTimeHHMM(grace_until) || !isValidTimeHHMM(cutoff_time)) {
      return res.status(400).json({ success: false, message: "Times must be in HH:mm format" });
    }
    const mins = Number(target_minutes);
    if (!Number.isFinite(mins) || mins < 60 || mins > 960) {
      return res.status(400).json({ success: false, message: "Target minutes must be between 60 and 960" });
    }

    await query(
      `INSERT INTO attendance_rule_date_overrides
        (override_date, shift_start, grace_until, target_minutes, cutoff_time, reason, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        shift_start = VALUES(shift_start),
        grace_until = VALUES(grace_until),
        target_minutes = VALUES(target_minutes),
        cutoff_time = VALUES(cutoff_time),
        reason = VALUES(reason),
        created_by = VALUES(created_by)`,
      [
        override_date.trim(),
        shift_start.trim(),
        grace_until.trim(),
        Math.round(mins),
        cutoff_time.trim(),
        reason ? String(reason).slice(0, 255) : null,
        created_by ? String(created_by).slice(0, 64) : null,
      ]
    );

    const rows = await query(
      "SELECT id, DATE_FORMAT(override_date, '%Y-%m-%d') AS override_date, shift_start, grace_until, target_minutes, cutoff_time, reason, created_by, created_at FROM attendance_rule_date_overrides ORDER BY override_date DESC"
    );
    return res.status(201).json({
      success: true,
      message: "Special day override saved successfully",
      data: rows,
    });
  } catch (err) {
    console.error("POST /date-overrides error:", err);
    return res.status(500).json({ success: false, message: "Failed to save special day override" });
  }
});

// PUT /api/attendance-rules/date-overrides/:id
router.put("/date-overrides/:id", async (req, res) => {
  try {
    await ensureTables();
    const { override_date, shift_start, grace_until, target_minutes, cutoff_time, reason } = req.body || {};
    if (!isValidDate(override_date)) {
      return res.status(400).json({ success: false, message: "Valid date (YYYY-MM-DD) is required" });
    }
    if (!isValidTimeHHMM(shift_start) || !isValidTimeHHMM(grace_until) || !isValidTimeHHMM(cutoff_time)) {
      return res.status(400).json({ success: false, message: "Times must be in HH:mm format" });
    }
    const mins = Number(target_minutes);
    if (!Number.isFinite(mins) || mins < 60 || mins > 960) {
      return res.status(400).json({ success: false, message: "Target minutes must be between 60 and 960" });
    }

    await query(
      `UPDATE attendance_rule_date_overrides
       SET override_date = ?, shift_start = ?, grace_until = ?, target_minutes = ?, cutoff_time = ?, reason = ?
       WHERE id = ?`,
      [
        override_date.trim(),
        shift_start.trim(),
        grace_until.trim(),
        Math.round(mins),
        cutoff_time.trim(),
        reason ? String(reason).slice(0, 255) : null,
        req.params.id,
      ]
    );

    const rows = await query(
      "SELECT id, DATE_FORMAT(override_date, '%Y-%m-%d') AS override_date, shift_start, grace_until, target_minutes, cutoff_time, reason, created_by, created_at FROM attendance_rule_date_overrides ORDER BY override_date DESC"
    );
    return res.json({ success: true, message: "Special day override updated successfully", data: rows });
  } catch (err) {
    console.error("PUT /date-overrides error:", err);
    return res.status(500).json({ success: false, message: "Failed to update special day override" });
  }
});

// DELETE /api/attendance-rules/date-overrides/:id
router.delete("/date-overrides/:id", async (req, res) => {
  try {
    await ensureTables();
    await query("DELETE FROM attendance_rule_date_overrides WHERE id = ?", [req.params.id]);
    return res.json({ success: true, message: "Special day override deleted successfully" });
  } catch (err) {
    console.error("DELETE /date-overrides error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete special day override" });
  }
});

// POST /api/attendance-rules/employee-overrides
router.post("/employee-overrides", async (req, res) => {
  try {
    await ensureTables();
    const {
      employee_id,
      employee_name,
      shift_start,
      grace_until,
      target_minutes,
      cutoff_time,
      is_night_shift,
      from_date,
      to_date,
      note,
      created_by,
    } = req.body || {};

    if (!employee_id || !String(employee_id).trim()) {
      return res.status(400).json({ success: false, message: "Employee is required" });
    }
    if (!isValidTimeHHMM(shift_start) || !isValidTimeHHMM(grace_until) || !isValidTimeHHMM(cutoff_time)) {
      return res.status(400).json({ success: false, message: "Times must be in HH:mm format" });
    }
    const mins = Number(target_minutes);
    if (!Number.isFinite(mins) || mins < 60 || mins > 960) {
      return res.status(400).json({ success: false, message: "Target minutes must be between 60 and 960" });
    }

    const fromVal = from_date && isValidDate(from_date) ? from_date.trim() : null;
    const toVal = to_date && isValidDate(to_date) ? to_date.trim() : null;

    await query(
      `INSERT INTO attendance_rule_employee_overrides
        (employee_id, employee_name, shift_start, grace_until, target_minutes, cutoff_time, is_night_shift, from_date, to_date, note, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(employee_id).trim(),
        employee_name ? String(employee_name).slice(0, 128) : null,
        shift_start.trim(),
        grace_until.trim(),
        Math.round(mins),
        cutoff_time.trim(),
        is_night_shift ? 1 : 0,
        fromVal,
        toVal,
        note ? String(note).slice(0, 255) : null,
        created_by ? String(created_by).slice(0, 64) : null,
      ]
    );

    const rows = await query(
      "SELECT id, employee_id, employee_name, shift_start, grace_until, target_minutes, cutoff_time, is_night_shift, DATE_FORMAT(from_date, '%Y-%m-%d') AS from_date, DATE_FORMAT(to_date, '%Y-%m-%d') AS to_date, note, created_by, created_at FROM attendance_rule_employee_overrides ORDER BY id DESC"
    );
    return res.status(201).json({
      success: true,
      message: "Employee override saved successfully",
      data: rows,
    });
  } catch (err) {
    console.error("POST /employee-overrides error:", err);
    return res.status(500).json({ success: false, message: "Failed to save employee override" });
  }
});

// PUT /api/attendance-rules/employee-overrides/:id
router.put("/employee-overrides/:id", async (req, res) => {
  try {
    await ensureTables();
    const {
      employee_id,
      employee_name,
      shift_start,
      grace_until,
      target_minutes,
      cutoff_time,
      is_night_shift,
      from_date,
      to_date,
      note,
    } = req.body || {};

    if (!employee_id || !String(employee_id).trim()) {
      return res.status(400).json({ success: false, message: "Employee is required" });
    }
    if (!isValidTimeHHMM(shift_start) || !isValidTimeHHMM(grace_until) || !isValidTimeHHMM(cutoff_time)) {
      return res.status(400).json({ success: false, message: "Times must be in HH:mm format" });
    }
    const mins = Number(target_minutes);
    if (!Number.isFinite(mins) || mins < 60 || mins > 960) {
      return res.status(400).json({ success: false, message: "Target minutes must be between 60 and 960" });
    }

    const fromVal = from_date && isValidDate(from_date) ? from_date.trim() : null;
    const toVal = to_date && isValidDate(to_date) ? to_date.trim() : null;

    await query(
      `UPDATE attendance_rule_employee_overrides
       SET employee_id = ?, employee_name = ?, shift_start = ?, grace_until = ?, target_minutes = ?, cutoff_time = ?, is_night_shift = ?, from_date = ?, to_date = ?, note = ?
       WHERE id = ?`,
      [
        String(employee_id).trim(),
        employee_name ? String(employee_name).slice(0, 128) : null,
        shift_start.trim(),
        grace_until.trim(),
        Math.round(mins),
        cutoff_time.trim(),
        is_night_shift ? 1 : 0,
        fromVal,
        toVal,
        note ? String(note).slice(0, 255) : null,
        req.params.id,
      ]
    );

    const rows = await query(
      "SELECT id, employee_id, employee_name, shift_start, grace_until, target_minutes, cutoff_time, is_night_shift, DATE_FORMAT(from_date, '%Y-%m-%d') AS from_date, DATE_FORMAT(to_date, '%Y-%m-%d') AS to_date, note, created_by, created_at FROM attendance_rule_employee_overrides ORDER BY id DESC"
    );
    return res.json({ success: true, message: "Employee override updated successfully", data: rows });
  } catch (err) {
    console.error("PUT /employee-overrides error:", err);
    return res.status(500).json({ success: false, message: "Failed to update employee override" });
  }
});

// DELETE /api/attendance-rules/employee-overrides/:id
router.delete("/employee-overrides/:id", async (req, res) => {
  try {
    await ensureTables();
    await query("DELETE FROM attendance_rule_employee_overrides WHERE id = ?", [req.params.id]);
    return res.json({ success: true, message: "Employee override deleted successfully" });
  } catch (err) {
    console.error("DELETE /employee-overrides error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete employee override" });
  }
});

module.exports = router;
