const express = require("express");
const router = express.Router();
const { queryWithRetry, getConnectionWithRetry } = require("../../dataBase/connection");

// Ensure mapping table exists on first load
const ensureTable = async () => {
  try {
    await queryWithRetry(`
      CREATE TABLE IF NOT EXISTS team_head_members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        team_head_id VARCHAR(50) NOT NULL,
        employee_id VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_mapping (team_head_id, employee_id),
        INDEX idx_team_head (team_head_id),
        INDEX idx_employee (employee_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } catch (err) {
    console.error("Error ensuring team_head_members table:", err);
  }
};
ensureTable();

// GET /api/team-mapping - fetch all mappings grouped or flat
router.get("/", async (req, res) => {
  try {
    const rows = await queryWithRetry(
      `SELECT team_head_id, employee_id FROM team_head_members`,
    );
    const map = {};
    rows.forEach((r) => {
      if (!map[r.team_head_id]) map[r.team_head_id] = [];
      map[r.team_head_id].push(r.employee_id);
    });
    res.status(200).json({
      success: true,
      message: "Team mappings fetched successfully",
      data: map,
    });
  } catch (err) {
    console.error("GET /team-mapping error:", err);
    res.status(500).json({ success: false, message: "Failed to fetch team mappings" });
  }
});

// GET /api/team-mapping/:teamHeadId - fetch mapped employee IDs for one team head
router.get("/:teamHeadId", async (req, res) => {
  try {
    const { teamHeadId } = req.params;
    if (!teamHeadId) {
      return res.status(400).json({ success: false, message: "teamHeadId is required" });
    }
    const rows = await queryWithRetry(
      `SELECT employee_id FROM team_head_members WHERE team_head_id = ?`,
      [teamHeadId],
    );
    res.status(200).json({
      success: true,
      message: "Team members fetched successfully",
      data: rows.map((r) => r.employee_id),
    });
  } catch (err) {
    console.error("GET /team-mapping/:teamHeadId error:", err);
    res.status(500).json({ success: false, message: "Failed to fetch team members" });
  }
});

// POST /api/team-mapping - replace mapped employees for a team head
router.post("/", async (req, res) => {
  let connection;
  try {
    const { teamHeadId, employeeIds } = req.body;
    if (!teamHeadId || !Array.isArray(employeeIds)) {
      return res.status(400).json({
        success: false,
        message: "teamHeadId and employeeIds array are required",
      });
    }

    const uniqueIds = [...new Set(employeeIds.filter((id) => id && id !== teamHeadId))];

    connection = await getConnectionWithRetry();
    await connection.promise().beginTransaction();

    await connection
      .promise()
      .query(`DELETE FROM team_head_members WHERE team_head_id = ?`, [teamHeadId]);

    if (uniqueIds.length > 0) {
      const values = uniqueIds.map((empId) => [teamHeadId, empId]);
      await connection
        .promise()
        .query(`INSERT INTO team_head_members (team_head_id, employee_id) VALUES ?`, [values]);
    }

    await connection.promise().commit();

    res.status(200).json({
      success: true,
      message: "Team mapping saved successfully",
      data: { teamHeadId, employeeIds: uniqueIds },
    });
  } catch (err) {
    if (connection) {
      try {
        await connection.promise().rollback();
      } catch {}
    }
    console.error("POST /team-mapping error:", err);
    res.status(500).json({ success: false, message: "Failed to save team mapping" });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;

