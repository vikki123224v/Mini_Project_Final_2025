const express = require('express');
const { pool } = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const router = express.Router();

// Get all timetable entries (can be filtered by classId or branchId)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { classId, branchId } = req.query;
    let query = `
      SELECT 
        t._id,
        t.day,
        t.timeSlot,
        c._id as classroomId,
        c.name as classroomName,
        c.section,
        c.capacity,
        b._id as branchId,
        b.name as branchName,
        b.code as branchCode,
        s._id as subjectId,
        s.name as subjectName,
        s.credits,
        s.hoursPerWeek,
        te._id as teacherId,
        te.name as teacherName,
        te.department,
        te.email
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      LEFT JOIN branches b ON c.branchId = b._id
      JOIN subjects s ON t.subjectId = s._id
      JOIN teachers te ON t.teacherId = te._id
    `;
    
    const params = [];
    const conditions = [];
    if (classId) {
      conditions.push('t.classId = ?');
      params.push(classId);
    }
    if (branchId) {
      conditions.push('c.branchId = ?');
      params.push(branchId);
    }
    
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' ORDER BY t.day, t.timeSlot';
    
    const [timetable] = await pool.query(query, params);
    res.json(timetable);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Download timetable as CSV
router.get('/download', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT 
        t.day AS day,
        t.timeSlot AS timeSlot,
        s.name AS subjectName,
        te.name AS teacherName,
        c.name AS classroomName
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      JOIN subjects s ON t.subjectId = s._id
      JOIN teachers te ON t.teacherId = te._id
      ORDER BY t.day, t.timeSlot
    `);

    const header = ['Day', 'Time Slot', 'Subject', 'Teacher', 'Classroom'];
    const escapeCsv = (value) => {
      if (value == null) return '';
      const str = String(value);
      return /[",\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    };

    const csvLines = [header.join(',')].concat(
      rows.map(r => [r.day, r.timeSlot, r.subjectName, r.teacherName, r.classroomName].map(escapeCsv).join(','))
    );
    const csv = csvLines.join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="timetable.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get timetable by teacher
router.get('/teacher/:teacherId', authMiddleware, async (req, res) => {
  try {
    const [timetable] = await pool.query(`
      SELECT 
        t._id,
        t.day,
        t.timeSlot,
        c._id as classroomId,
        c.name as classroomName,
        c.capacity,
        s._id as subjectId,
        s.name as subjectName,
        s.credits,
        s.hoursPerWeek
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      JOIN subjects s ON t.subjectId = s._id
      WHERE t.teacherId = ?
      ORDER BY t.day, t.timeSlot
    `, [req.params.teacherId]);
    res.json(timetable);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get timetable by class/classroom
router.get('/class/:classId', authMiddleware, async (req, res) => {
  try {
    const [timetable] = await pool.query(`
      SELECT 
        t._id,
        t.day,
        t.timeSlot,
        c._id as classroomId,
        c.name as classroomName,
        c.section,
        c.capacity,
        b._id as branchId,
        b.name as branchName,
        b.code as branchCode,
        s._id as subjectId,
        s.name as subjectName,
        s.credits,
        s.hoursPerWeek,
        te._id as teacherId,
        te.name as teacherName,
        te.department,
        te.email
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      LEFT JOIN branches b ON c.branchId = b._id
      JOIN subjects s ON t.subjectId = s._id
      JOIN teachers te ON t.teacherId = te._id
      WHERE t.classId = ?
      ORDER BY t.day, t.timeSlot
    `, [req.params.classId]);
    res.json(timetable);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student's class timetable
router.get('/my-class', authMiddleware, roleMiddleware(['student']), async (req, res) => {
  try {
    // Get student's classroomId
    const studentId = req.user.studentId;
    if (!studentId) {
      return res.status(404).json({ error: 'Student information not found' });
    }

    const [students] = await pool.query('SELECT classroomId FROM students WHERE _id = ?', [studentId]);
    if (students.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const classroomId = students[0].classroomId;

    const [timetable] = await pool.query(`
      SELECT 
        t._id,
        t.day,
        t.timeSlot,
        c._id as classroomId,
        c.name as classroomName,
        c.section,
        c.capacity,
        b._id as branchId,
        b.name as branchName,
        b.code as branchCode,
        s._id as subjectId,
        s.name as subjectName,
        s.credits,
        s.hoursPerWeek,
        te._id as teacherId,
        te.name as teacherName,
        te.department,
        te.email
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      LEFT JOIN branches b ON c.branchId = b._id
      JOIN subjects s ON t.subjectId = s._id
      JOIN teachers te ON t.teacherId = te._id
      WHERE t.classId = ?
      ORDER BY t.day, t.timeSlot
    `, [classroomId]);
    res.json(timetable);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add timetable entry (Admin only)
router.post('/', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { classId, subjectId, teacherId, day, timeSlot } = req.body;

    if (!classId || !subjectId || !teacherId || !day || !timeSlot) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate teacher/branch/subject constraints
    const [classRows] = await pool.query('SELECT _id, branchId FROM classrooms WHERE _id = ?', [classId]);
    const [teacherRows] = await pool.query('SELECT _id, branchId, primarySubjectId FROM teachers WHERE _id = ?', [teacherId]);
    const classroom = classRows[0];
    const teacher = teacherRows[0];
    if (!classroom) return res.status(400).json({ error: 'Classroom not found' });
    if (!teacher) return res.status(400).json({ error: 'Teacher not found' });

    // teacher must belong to same branch as classroom
    if (teacher.branchId && classroom.branchId && Number(teacher.branchId) !== Number(classroom.branchId)) {
      return res.status(400).json({ error: 'Teacher does not belong to the classroom branch' });
    }

    // if teacher has a primarySubjectId, enforce it
    if (teacher.primarySubjectId && Number(teacher.primarySubjectId) !== Number(subjectId)) {
      return res.status(400).json({ error: 'Teacher is not assigned to teach this subject' });
    }

    const [result] = await pool.query(
      'INSERT INTO timetable (classId, subjectId, teacherId, day, timeSlot) VALUES (?, ?, ?, ?, ?)',
      [classId, subjectId, teacherId, day, timeSlot]
    );

    const [newEntry] = await pool.query(`
      SELECT 
        t._id,
        t.day,
        t.timeSlot,
        c._id as classroomId,
        c.name as classroomName,
        c.capacity,
        s._id as subjectId,
        s.name as subjectName,
        s.credits,
        s.hoursPerWeek,
        te._id as teacherId,
        te.name as teacherName,
        te.department,
        te.email
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      JOIN subjects s ON t.subjectId = s._id
      JOIN teachers te ON t.teacherId = te._id
      WHERE t._id = ?
    `, [result.insertId]);

    res.status(201).json(newEntry[0]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'This time slot is already booked for this classroom' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Generate basic timetable (Admin only)
router.post('/generate', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    // Get all subjects, teachers, and classrooms
    const [subjects] = await pool.query('SELECT * FROM subjects');
    const [teachers] = await pool.query('SELECT * FROM teachers');
    const [classrooms] = await pool.query('SELECT * FROM classrooms');

    // attach extraSubjectIds to teacher objects
    const teacherIds = teachers.map(t => t._id);
    if (teacherIds.length > 0) {
      const [extraRows] = await pool.query(`
        SELECT teacherId, subjectId
        FROM teacher_extra_subjects
        WHERE teacherId IN (${teacherIds.map(() => '?').join(',')})
      `, teacherIds);
      const extrasMap = {};
      for (const r of extraRows) {
        extrasMap[r.teacherId] = extrasMap[r.teacherId] || [];
        extrasMap[r.teacherId].push(r.subjectId);
      }
      teachers.forEach(t => t.extraSubjectIds = extrasMap[t._id] || []);
    } else {
      teachers.forEach(t => t.extraSubjectIds = []);
    }

    if (subjects.length === 0 || teachers.length === 0 || classrooms.length === 0) {
      return res.status(400).json({ error: 'Need at least one subject, teacher, and classroom to generate timetable' });
    }

    // Clear existing timetable
    await pool.query('DELETE FROM timetable');

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const timeSlots = ['09:00-10:00', '10:00-11:00', '11:00-12:00', '14:00-15:00', '15:00-16:00'];
    
    const entries = [];

    // Generate timetable for each classroom
    for (const classroom of classrooms) {
      let subjectIndex = 0;
      // Distribute subjects across all days and time slots for this classroom
      for (const day of days) {
        for (const timeSlot of timeSlots) {
          if (subjects.length > 0) {
            const subject = subjects[subjectIndex % subjects.length];

            // Find eligible teachers: same branch AND either no primarySubject restriction or matches subject
            const eligible = teachers.filter(t => {
              // ensure t.branchId is present and matches classroom branch
              if (!t.branchId || !classroom.branchId) return false;
              if (Number(t.branchId) !== Number(classroom.branchId)) return false;
              // allow if primarySubject matches OR subject is in extraSubjectIds, or no primary restriction
              if (t.primarySubjectId && Number(t.primarySubjectId) !== Number(subject._id)) {
                // check extras
                if (!Array.isArray(t.extraSubjectIds) || !t.extraSubjectIds.map(Number).includes(Number(subject._id))) {
                  return false;
                }
              }
              return true;
            });

            // If no teacher with primarySubject match, allow teachers with same branch and no primarySubject
            let chosenTeacher = null;
            if (eligible.length > 0) {
              chosenTeacher = eligible[subjectIndex % eligible.length];
            } else {
              const fallback = teachers.filter(t => t.branchId && classroom.branchId && Number(t.branchId) === Number(classroom.branchId) && !t.primarySubjectId);
              if (fallback.length > 0) chosenTeacher = fallback[subjectIndex % fallback.length];
            }

            // If still no teacher found, skip this assignment (do not create entry)
            if (!chosenTeacher) {
              subjectIndex++;
              continue;
            }

            entries.push({
              classId: classroom._id,
              subjectId: subject._id,
              teacherId: chosenTeacher._id,
              day,
              timeSlot
            });

            subjectIndex++;
          }
        }
      }
    }

    // Insert entries
    for (const entry of entries) {
      try {
        await pool.query(
          'INSERT INTO timetable (classId, subjectId, teacherId, day, timeSlot) VALUES (?, ?, ?, ?, ?)',
          [entry.classId, entry.subjectId, entry.teacherId, entry.day, entry.timeSlot]
        );
      } catch (err) {
        // Skip duplicate entries
        continue;
      }
    }

    res.json({ message: 'Timetable generated successfully', entriesCreated: entries.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update timetable entry (Admin only)
router.put('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const { classId, subjectId, teacherId, day, timeSlot } = req.body;

    // Validate teacher/branch/subject constraints
    const [classRows] = await pool.query('SELECT _id, branchId FROM classrooms WHERE _id = ?', [classId]);
    const [teacherRows] = await pool.query('SELECT _id, branchId, primarySubjectId FROM teachers WHERE _id = ?', [teacherId]);
    const classroom = classRows[0];
    const teacher = teacherRows[0];
    if (!classroom) return res.status(400).json({ error: 'Classroom not found' });
    if (!teacher) return res.status(400).json({ error: 'Teacher not found' });

    // teacher must belong to same branch as classroom
    if (teacher.branchId && classroom.branchId && Number(teacher.branchId) !== Number(classroom.branchId)) {
      return res.status(400).json({ error: 'Teacher does not belong to the classroom branch' });
    }

    // if teacher has a primarySubjectId, enforce it
    if (teacher.primarySubjectId && Number(teacher.primarySubjectId) !== Number(subjectId)) {
      return res.status(400).json({ error: 'Teacher is not assigned to teach this subject' });
    }

    const [result] = await pool.query(
      'UPDATE timetable SET classId = ?, subjectId = ?, teacherId = ?, day = ?, timeSlot = ? WHERE _id = ?',
      [classId, subjectId, teacherId, day, timeSlot, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Timetable entry not found' });
    }

    const [updatedEntry] = await pool.query(`
      SELECT 
        t._id,
        t.day,
        t.timeSlot,
        c._id as classroomId,
        c.name as classroomName,
        c.capacity,
        s._id as subjectId,
        s.name as subjectName,
        s.credits,
        s.hoursPerWeek,
        te._id as teacherId,
        te.name as teacherName,
        te.department,
        te.email
      FROM timetable t
      JOIN classrooms c ON t.classId = c._id
      JOIN subjects s ON t.subjectId = s._id
      JOIN teachers te ON t.teacherId = te._id
      WHERE t._id = ?
    `, [req.params.id]);

    res.json(updatedEntry[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete timetable entry (Admin only)
router.delete('/:id', authMiddleware, roleMiddleware(['admin']), async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM timetable WHERE _id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Timetable entry not found' });
    }

    res.json({ message: 'Timetable entry deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;


