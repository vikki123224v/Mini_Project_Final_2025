const express = require('express');
const { pool } = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const router = express.Router();

// Get all breaks (can be filtered by classId)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { classId } = req.query;
    let query = `
      SELECT 
        b._id,
        b.classId,
        b.breakType,
        b.day,
        b.timeSlot,
        b.description,
        b.createdAt,
        c.name as className,
        c.section,
        br.name as branchName,
        br.code as branchCode
      FROM breaks b
      JOIN classrooms c ON b.classId = c._id
      LEFT JOIN branches br ON c.branchId = br._id
    `;
    
    const params = [];
    if (classId) {
      query += ' WHERE b.classId = ?';
      params.push(classId);
    }
    
    query += ' ORDER BY b.day, b.timeSlot';
    
    const [breaks] = await pool.query(query, params);
    res.json(breaks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get breaks for a specific class
router.get('/class/:classId', authMiddleware, async (req, res) => {
  try {
    const [breaks] = await pool.query(`
      SELECT 
        b._id,
        b.classId,
        b.breakType,
        b.day,
        b.timeSlot,
        b.description,
        b.createdAt,
        c.name as className,
        c.section,
        br.name as branchName,
        br.code as branchCode
      FROM breaks b
      JOIN classrooms c ON b.classId = c._id
      LEFT JOIN branches br ON c.branchId = br._id
      WHERE b.classId = ?
      ORDER BY b.day, b.timeSlot
    `, [req.params.classId]);
    res.json(breaks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student's class breaks
router.get('/my-class', authMiddleware, roleMiddleware(['student']), async (req, res) => {
  try {
    const studentId = req.user.studentId;
    if (!studentId) {
      return res.status(404).json({ error: 'Student information not found' });
    }

    const [students] = await pool.query('SELECT classroomId FROM students WHERE _id = ?', [studentId]);
    if (students.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const classroomId = students[0].classroomId;

    const [breaks] = await pool.query(`
      SELECT 
        b._id,
        b.classId,
        b.breakType,
        b.day,
        b.timeSlot,
        b.description,
        b.createdAt
      FROM breaks b
      WHERE b.classId = ?
      ORDER BY b.day, b.timeSlot
    `, [classroomId]);
    res.json(breaks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add break (Admin only)
router.post('/', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { classId, breakType, day, timeSlot, description, applyToAllDays, days } = req.body;

    if (!classId || !breakType || !timeSlot) {
      return res.status(400).json({ error: 'Missing required fields (classId, breakType, timeSlot)' });
    }

    // If applyToAllDays is set, insert a break row for each day in the days list (default Mon-Fri)
    if (applyToAllDays) {
      const daysList = Array.isArray(days) && days.length > 0 ? days : ['Monday','Tuesday','Wednesday','Thursday','Friday'];
      const inserted = [];
      const errors = [];

      for (const d of daysList) {
        try {
          const [result] = await pool.query(
            'INSERT INTO breaks (classId, breakType, day, timeSlot, description) VALUES (?, ?, ?, ?, ?)',
            [classId, breakType, d, timeSlot, description || null]
          );
          inserted.push(result.insertId);
        } catch (err) {
          if (err.code !== 'ER_DUP_ENTRY') {
            errors.push({ day: d, error: err.message });
          }
        }
      }

      return res.status(201).json({ message: `Added break to ${inserted.length} day(s) for the class`, inserted: inserted.length, errors: errors.length > 0 ? errors : undefined });
    }

    if (!day) {
      return res.status(400).json({ error: 'Missing required field: day' });
    }

    const [result] = await pool.query(
      'INSERT INTO breaks (classId, breakType, day, timeSlot, description) VALUES (?, ?, ?, ?, ?)',
      [classId, breakType, day, timeSlot, description || null]
    );

    const [newBreak] = await pool.query(`
      SELECT 
        b._id,
        b.classId,
        b.breakType,
        b.day,
        b.timeSlot,
        b.description,
        b.createdAt,
        c.name as className,
        c.section,
        br.name as branchName,
        br.code as branchCode
      FROM breaks b
      JOIN classrooms c ON b.classId = c._id
      LEFT JOIN branches br ON c.branchId = br._id
      WHERE b._id = ?
    `, [result.insertId]);
    
    res.status(201).json(newBreak[0]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'A break or class already exists for this time slot' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Update break (Admin only)
router.put('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { classId, breakType, day, timeSlot, description } = req.body;

    const [result] = await pool.query(
      'UPDATE breaks SET classId = ?, breakType = ?, day = ?, timeSlot = ?, description = ? WHERE _id = ?',
      [classId, breakType, day, timeSlot, description || null, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Break not found' });
    }

    const [updatedBreak] = await pool.query(`
      SELECT 
        b._id,
        b.classId,
        b.breakType,
        b.day,
        b.timeSlot,
        b.description,
        b.createdAt,
        c.name as className,
        c.section,
        br.name as branchName,
        br.code as branchCode
      FROM breaks b
      JOIN classrooms c ON b.classId = c._id
      LEFT JOIN branches br ON c.branchId = br._id
      WHERE b._id = ?
    `, [req.params.id]);
    
    res.json(updatedBreak[0]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'A break or class already exists for this time slot' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Delete break (Admin only)
router.delete('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM breaks WHERE _id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Break not found' });
    }

    res.json({ message: 'Break deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add breaks to multiple classes at once (Admin only)
// Supports optional `days` array to add breaks across multiple days for each class
router.post('/bulk', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { classIds, breakType, day, timeSlot, description, days } = req.body;

    if (!classIds || !Array.isArray(classIds) || classIds.length === 0) {
      return res.status(400).json({ error: 'classIds must be a non-empty array' });
    }

    if (!breakType || !timeSlot) {
      return res.status(400).json({ error: 'Missing required fields (breakType, timeSlot)' });
    }

    const daysList = Array.isArray(days) && days.length > 0 ? days : (day ? [day] : ['Monday','Tuesday','Wednesday','Thursday','Friday']);

    const inserted = [];
    const errors = [];

    for (const classId of classIds) {
      for (const d of daysList) {
        try {
          const [result] = await pool.query(
            'INSERT INTO breaks (classId, breakType, day, timeSlot, description) VALUES (?, ?, ?, ?, ?)',
            [classId, breakType, d, timeSlot, description || null]
          );
          inserted.push(result.insertId);
        } catch (err) {
          if (err.code !== 'ER_DUP_ENTRY') {
            errors.push({ classId, day: d, error: err.message });
          }
        }
      }
    }

    res.status(201).json({
      message: `Added break to ${inserted.length} entry(ies)`,
      inserted: inserted.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

