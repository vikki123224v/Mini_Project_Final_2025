const express = require('express');
const { pool } = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const router = express.Router();

// Get all teachers
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [teachers] = await pool.query(`
      SELECT 
        t._id,
        t.name,
        t.department,
        t.email,
        t.branchId,
        b.name as branchName,
        b.code as branchCode,
        t.primarySubjectId,
        s.name as primarySubjectName,
        t.createdAt
      FROM teachers t
      LEFT JOIN branches b ON t.branchId = b._id
      LEFT JOIN subjects s ON t.primarySubjectId = s._id
      ORDER BY t.createdAt DESC
    `);
    // attach extra subjects for each teacher
    const teacherIds = teachers.map(t => t._id);
    if (teacherIds.length > 0) {
      const [rows] = await pool.query(`
        SELECT tes.teacherId, s._id as subjectId, s.name as subjectName
        FROM teacher_extra_subjects tes
        JOIN subjects s ON tes.subjectId = s._id
        WHERE tes.teacherId IN (${teacherIds.map(() => '?').join(',')})
      `, teacherIds);
      const map = {};
      for (const r of rows) {
        map[r.teacherId] = map[r.teacherId] || [];
        map[r.teacherId].push({ _id: r.subjectId, name: r.subjectName });
      }
      teachers.forEach(t => t.extraSubjects = map[t._id] || []);
    } else {
      teachers.forEach(t => t.extraSubjects = []);
    }

    res.json(teachers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single teacher
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const [teachers] = await pool.query(`
      SELECT 
        t._id,
        t.name,
        t.department,
        t.email,
        t.branchId,
        b.name as branchName,
        b.code as branchCode,
        t.primarySubjectId,
        s.name as primarySubjectName,
        t.createdAt
      FROM teachers t
      LEFT JOIN branches b ON t.branchId = b._id
      LEFT JOIN subjects s ON t.primarySubjectId = s._id
      WHERE t._id = ?
    `, [req.params.id]);
    
    if (teachers.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacher = teachers[0];
    // fetch extra subjects
    const [extraRows] = await pool.query(`
      SELECT s._id as subjectId, s.name as subjectName
      FROM teacher_extra_subjects tes
      JOIN subjects s ON tes.subjectId = s._id
      WHERE tes.teacherId = ?
    `, [teacher._id]);
    teacher.extraSubjects = extraRows.map(r => ({ _id: r.subjectId, name: r.subjectName }));

    res.json(teacher);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add teacher (Admin only)
router.post('/', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { name, department, email, branchId, primarySubjectId } = req.body;

    if (!name || !department || !email || !branchId) {
      return res.status(400).json({ error: 'Missing required fields (name, department, email, branchId)' });
    }

    const [result] = await pool.query(
      'INSERT INTO teachers (name, department, email, branchId, primarySubjectId) VALUES (?, ?, ?, ?, ?)',
      [name, department, email, branchId, primarySubjectId || null]
    );

    // handle extraSubjectIds array (optional)
    if (Array.isArray(req.body.extraSubjectIds) && req.body.extraSubjectIds.length > 0) {
      const extras = req.body.extraSubjectIds.map(sid => [result.insertId, sid]);
      await pool.query('INSERT INTO teacher_extra_subjects (teacherId, subjectId) VALUES ?',[extras]);
    }

    const [newTeacher] = await pool.query(`
      SELECT 
        t._id,
        t.name,
        t.department,
        t.email,
        t.branchId,
        b.name as branchName,
        b.code as branchCode,
        t.createdAt
      FROM teachers t
      LEFT JOIN branches b ON t.branchId = b._id
      WHERE t._id = ?
    `, [result.insertId]);
    res.status(201).json(newTeacher[0]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Update teacher (Admin only)
router.put('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { name, department, email, branchId, primarySubjectId } = req.body;

    const [result] = await pool.query(
      'UPDATE teachers SET name = ?, department = ?, email = ?, branchId = ?, primarySubjectId = ? WHERE _id = ?',
      [name, department, email, branchId, primarySubjectId || null, req.params.id]
    );

    // update extra subjects: delete existing and insert new
    if (Array.isArray(req.body.extraSubjectIds)) {
      await pool.query('DELETE FROM teacher_extra_subjects WHERE teacherId = ?', [req.params.id]);
      if (req.body.extraSubjectIds.length > 0) {
        const extras = req.body.extraSubjectIds.map(sid => [req.params.id, sid]);
        await pool.query('INSERT INTO teacher_extra_subjects (teacherId, subjectId) VALUES ?', [extras]);
      }
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const [updatedTeacher] = await pool.query(`
      SELECT 
        t._id,
        t.name,
        t.department,
        t.email,
        t.branchId,
        b.name as branchName,
        b.code as branchCode,
        t.primarySubjectId,
        s.name as primarySubjectName,
        t.createdAt
      FROM teachers t
      LEFT JOIN branches b ON t.branchId = b._id
      LEFT JOIN subjects s ON t.primarySubjectId = s._id
      WHERE t._id = ?
    `, [req.params.id]);
    res.json(updatedTeacher[0]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Delete teacher (Admin only)
router.delete('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM teachers WHERE _id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    res.json({ message: 'Teacher deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


