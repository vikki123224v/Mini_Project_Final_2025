const mysql = require('mysql2');
require('dotenv').config();

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'timetable_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

const promisePool = pool.promise();

// Initialize database tables
const initializeDB = async () => {
  try {
        // Teachers table - MUST be created FIRST (before users table references it)
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS teachers (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        department VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Branches table - MUST be created before classrooms table
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS branches (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        code VARCHAR(50) NOT NULL UNIQUE,
        description TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Classrooms table - MUST be created before students table
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS classrooms (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        branchId INT NOT NULL,
        section VARCHAR(50) NOT NULL,
        capacity INT NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (branchId) REFERENCES branches(_id) ON DELETE CASCADE,
        UNIQUE KEY unique_class (branchId, section)
      )
    `);

    // Students table - MUST be created before users table (users references it)
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS students (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        studentId VARCHAR(255) NOT NULL UNIQUE,
        classroomId INT NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (classroomId) REFERENCES classrooms(_id) ON DELETE CASCADE
      )
    `);

    // Users table - references teachers and students
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS users (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role ENUM('admin', 'teacher', 'student') NOT NULL,
        teacherId INT DEFAULT NULL,
        studentId INT DEFAULT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (teacherId) REFERENCES teachers(_id) ON DELETE SET NULL,
        FOREIGN KEY (studentId) REFERENCES students(_id) ON DELETE SET NULL
      )
    `);

    // Migration: Add branches table and update classrooms if needed
    try {
      // Check if branches table exists
      const [branchTables] = await promisePool.query(`
        SELECT TABLE_NAME 
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'branches'
      `);
      
      if (branchTables.length === 0) {
        // Create branches table
    await promisePool.query(`
          CREATE TABLE branches (
        _id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL UNIQUE,
            code VARCHAR(50) NOT NULL UNIQUE,
            description TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
        `);
        console.log('✅ Created branches table');
        
        // Create a default branch
        await promisePool.query(
          'INSERT INTO branches (name, code, description) VALUES (?, ?, ?)',
          ['Computer Science', 'CS', 'Computer Science and Engineering']
        );
      }
      
      // Check if classrooms table has branchId and section columns
      const [classroomColumns] = await promisePool.query(`
        SELECT COLUMN_NAME 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'classrooms'
      `);
      
      const columnNames = classroomColumns.map(col => col.COLUMN_NAME);
      
      if (!columnNames.includes('branchId')) {
        // Get default branch ID
        const [defaultBranch] = await promisePool.query('SELECT _id FROM branches LIMIT 1');
        const defaultBranchId = defaultBranch.length > 0 ? defaultBranch[0]._id : null;
        
        if (defaultBranchId) {
          // Add branchId column (first as nullable, then update, then make not null)
          await promisePool.query('ALTER TABLE classrooms ADD COLUMN branchId INT NULL');
          
          // Update all existing classrooms to use default branch
          await promisePool.query('UPDATE classrooms SET branchId = ? WHERE branchId IS NULL', [defaultBranchId]);
          
          // Make branchId NOT NULL
          await promisePool.query('ALTER TABLE classrooms MODIFY COLUMN branchId INT NOT NULL');
          
          // Add section column
          await promisePool.query('ALTER TABLE classrooms ADD COLUMN section VARCHAR(50) NOT NULL DEFAULT "A"');
          
          // Update existing classrooms to have unique sections
          const [existingClassrooms] = await promisePool.query('SELECT _id, name FROM classrooms');
          for (let i = 0; i < existingClassrooms.length; i++) {
            await promisePool.query(
              'UPDATE classrooms SET section = ? WHERE _id = ?',
              [String.fromCharCode(65 + i), existingClassrooms[i]._id]
            );
          }
          
          // Add foreign key constraint
          await promisePool.query(`
            ALTER TABLE classrooms 
            ADD CONSTRAINT fk_classrooms_branchId 
            FOREIGN KEY (branchId) REFERENCES branches(_id) ON DELETE CASCADE
          `);
          
          // Add unique constraint for branchId and section
          await promisePool.query(`
            ALTER TABLE classrooms 
            ADD UNIQUE KEY unique_class (branchId, section)
          `);
          
          console.log('✅ Added branchId and section columns to classrooms table');
        }
      }
    } catch (error) {
      if (!error.message.includes('Duplicate') && !error.message.includes('already exists')) {
        console.log('⚠️  Migration warning:', error.message);
      }
    }

    // Migration: Add branchId column to teachers table if it doesn't exist
    try {
      const [teacherColumns] = await promisePool.query(`
        SELECT COLUMN_NAME 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'teachers' 
        AND COLUMN_NAME = 'branchId'
      `);
      
      if (teacherColumns.length === 0) {
        // Get default branch ID
        const [defaultBranch] = await promisePool.query('SELECT _id FROM branches LIMIT 1');
        const defaultBranchId = defaultBranch.length > 0 ? defaultBranch[0]._id : null;
        
        if (defaultBranchId) {
          // Add branchId column (first as nullable, then update, then make not null)
          await promisePool.query('ALTER TABLE teachers ADD COLUMN branchId INT NULL');
          
          // Update all existing teachers to use default branch
          await promisePool.query('UPDATE teachers SET branchId = ? WHERE branchId IS NULL', [defaultBranchId]);
          
          // Make branchId NOT NULL
          await promisePool.query('ALTER TABLE teachers MODIFY COLUMN branchId INT NOT NULL');
          
          // Add foreign key constraint
          await promisePool.query(`
            ALTER TABLE teachers 
            ADD CONSTRAINT fk_teachers_branchId 
            FOREIGN KEY (branchId) REFERENCES branches(_id) ON DELETE CASCADE
          `);
          
          console.log('✅ Added branchId column to teachers table');
        }
      } else {
        // Column exists, but update any teachers without a branchId
        try {
          const [defaultBranch] = await promisePool.query('SELECT _id FROM branches LIMIT 1');
          const defaultBranchId = defaultBranch.length > 0 ? defaultBranch[0]._id : null;
          
          if (defaultBranchId) {
            const [teachersWithoutBranch] = await promisePool.query('SELECT COUNT(*) AS count FROM teachers WHERE branchId IS NULL');
            if (teachersWithoutBranch[0].count > 0) {
              await promisePool.query('UPDATE teachers SET branchId = ? WHERE branchId IS NULL', [defaultBranchId]);
              console.log(`✅ Updated ${teachersWithoutBranch[0].count} teachers to default branch`);
            }
          }
        } catch (error) {
          // Silently ignore
        }
      }
    } catch (error) {
      if (!error.message.includes('Duplicate') && !error.message.includes('already exists')) {
        console.log('⚠️  Migration warning (teachers branchId):', error.message);
      }
    }

    // Migration: Add primarySubjectId column to teachers table if it doesn't exist
    try {
      const [cols] = await promisePool.query(`
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'teachers'
        AND COLUMN_NAME = 'primarySubjectId'
      `);

      if (cols.length === 0) {
        // Add as nullable (admins can set later)
        await promisePool.query('ALTER TABLE teachers ADD COLUMN primarySubjectId INT NULL');
        // If subjects table exists, add FK constraint
        try {
          await promisePool.query(`
            ALTER TABLE teachers
            ADD CONSTRAINT fk_teachers_primarySubjectId
            FOREIGN KEY (primarySubjectId) REFERENCES subjects(_id) ON DELETE SET NULL
          `);
        } catch (err) {
          // ignore fk errors
        }
        console.log('✅ Added primarySubjectId column to teachers table');
      } else {
        // Ensure any NULL primarySubjectId stays NULL (no-op), nothing else to do
      }
    } catch (error) {
      // ignore
    }

    // Migration: Add studentId column if it doesn't exist
    try {
      const [columns] = await promisePool.query(`
        SELECT COLUMN_NAME 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'users' 
        AND COLUMN_NAME = 'studentId'
      `);
      
      if (columns.length === 0) {
        await promisePool.query('ALTER TABLE users ADD COLUMN studentId INT DEFAULT NULL');
        console.log('✅ Added studentId column to users table');
      }
    } catch (error) {
      // Column might already exist, ignore error
    }

    // Migration: Update role enum to include 'student' if needed
    try {
      const [roleInfo] = await promisePool.query(`
        SELECT COLUMN_TYPE 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'users' 
        AND COLUMN_NAME = 'role'
      `);
      
      if (roleInfo.length > 0 && !roleInfo[0].COLUMN_TYPE.includes('student')) {
        await promisePool.query(`
          ALTER TABLE users 
          MODIFY COLUMN role ENUM('admin', 'teacher', 'student') NOT NULL
        `);
        console.log('✅ Updated role enum to include student');
      }
    } catch (error) {
      // Enum might already be correct, ignore error
    }

    // Subjects table
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS subjects (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        credits INT NOT NULL,
        hoursPerWeek INT NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Teacher extra subjects mapping table (teacher can have 0..N extra subjects)
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS teacher_extra_subjects (
        teacherId INT NOT NULL,
        subjectId INT NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (teacherId, subjectId),
        FOREIGN KEY (teacherId) REFERENCES teachers(_id) ON DELETE CASCADE,
        FOREIGN KEY (subjectId) REFERENCES subjects(_id) ON DELETE CASCADE
      )
    `);

    // Breaks table - for managing break periods (tea break, lunch break, etc.)
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS breaks (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        classId INT NOT NULL,
        breakType VARCHAR(50) NOT NULL,
        day VARCHAR(50) NOT NULL,
        timeSlot VARCHAR(50) NOT NULL,
        description TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (classId) REFERENCES classrooms(_id) ON DELETE CASCADE,
        UNIQUE KEY unique_break_slot (classId, day, timeSlot)
      )
    `);

    // Timetable table
    await promisePool.query(`
      CREATE TABLE IF NOT EXISTS timetable (
        _id INT AUTO_INCREMENT PRIMARY KEY,
        classId INT NOT NULL,
        subjectId INT NOT NULL,
        teacherId INT NOT NULL,
        day VARCHAR(50) NOT NULL,
        timeSlot VARCHAR(50) NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (classId) REFERENCES classrooms(_id) ON DELETE CASCADE,
        FOREIGN KEY (subjectId) REFERENCES subjects(_id) ON DELETE CASCADE,
        FOREIGN KEY (teacherId) REFERENCES teachers(_id) ON DELETE CASCADE,
        UNIQUE KEY unique_slot (classId, day, timeSlot)
      )
    `);

    console.log('✅ Database initialized successfully');

    // Migration: Add foreign key constraint for studentId if it doesn't exist
    // This must be done after all tables are created
    try {
      // First, check if students table exists
      const [tables] = await promisePool.query(`
        SELECT TABLE_NAME 
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'students'
      `);
      
      if (tables.length > 0) {
        const [constraints] = await promisePool.query(`
          SELECT CONSTRAINT_NAME 
          FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE 
          WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = 'users' 
          AND COLUMN_NAME = 'studentId' 
          AND REFERENCED_TABLE_NAME = 'students'
        `);
        
        if (constraints.length === 0) {
          // Check if studentId column exists first
          const [colCheck] = await promisePool.query(`
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_SCHEMA = DATABASE() 
            AND TABLE_NAME = 'users' 
            AND COLUMN_NAME = 'studentId'
          `);
          
          if (colCheck.length > 0) {
            await promisePool.query(`
              ALTER TABLE users 
              ADD CONSTRAINT fk_users_studentId 
              FOREIGN KEY (studentId) REFERENCES students(_id) ON DELETE SET NULL
            `);
            console.log('✅ Added foreign key constraint for studentId');
          }
        }
      }
    } catch (error) {
      // Constraint might already exist with different name, or table structure issue
      if (!error.message.includes('Duplicate') && !error.message.includes('already exists')) {
        // Silently ignore - constraint might already exist
      }
    }

    // Create default admin user if not exists
    const [users] = await promisePool.query('SELECT * FROM users WHERE role = "admin"');
    if (users.length === 0) {
      const bcrypt = require('bcrypt');
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await promisePool.query(
        'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
        ['admin', hashedPassword, 'admin']
      );
      console.log('✅ Default admin user created: username=admin, password=admin123');
    }

    // Create a sample branch if not exist
    const [branchCount] = await promisePool.query('SELECT COUNT(*) AS count FROM branches');
    let sampleBranchId = null;
    if (branchCount[0].count === 0) {
      const [result] = await promisePool.query(
        'INSERT INTO branches (name, code, description) VALUES (?, ?, ?)',
        ['Computer Science', 'CS', 'Computer Science and Engineering']
      );
      sampleBranchId = result.insertId;
      console.log('✅ Sample branch created: Computer Science (CS)');
    } else {
      const [existingBranch] = await promisePool.query('SELECT _id FROM branches LIMIT 1');
      sampleBranchId = existingBranch[0]._id;
    }

    // Create a sample teacher and default teacher user if not exist
    const [teacherCount] = await promisePool.query('SELECT COUNT(*) AS count FROM teachers');
    let sampleTeacherId = null;
    if (teacherCount[0].count === 0) {
      const [result] = await promisePool.query(
        'INSERT INTO teachers (name, department, email, branchId) VALUES (?, ?, ?, ?)',
        ['John Doe', 'Mathematics', 'teacher@example.com', sampleBranchId]
      );
      sampleTeacherId = result.insertId;
      console.log('✅ Sample teacher created: John Doe (Mathematics) - Branch: CS');
    } else {
      const [existingTeacher] = await promisePool.query('SELECT _id FROM teachers LIMIT 1');
      sampleTeacherId = existingTeacher[0]._id;
    }

    const [teacherUsers] = await promisePool.query('SELECT * FROM users WHERE role = "teacher"');
    if (teacherUsers.length === 0) {
      const bcrypt = require('bcrypt');
      const hashedPassword = await bcrypt.hash('teacher123', 10);
      await promisePool.query(
        'INSERT INTO users (username, password, role, teacherId) VALUES (?, ?, ?, ?)',
        ['teacher', hashedPassword, 'teacher', sampleTeacherId]
      );
      console.log('✅ Default teacher user created: username=teacher, password=teacher123');
    }

    // Create a sample classroom and student if not exist
    const [classroomCount] = await promisePool.query('SELECT COUNT(*) AS count FROM classrooms');
    let sampleClassroomId = null;
    if (classroomCount[0].count === 0) {
      // Check if classrooms table has branchId column
      const [columns] = await promisePool.query(`
        SELECT COLUMN_NAME 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
        AND TABLE_NAME = 'classrooms' 
        AND COLUMN_NAME = 'branchId'
      `);
      
      if (columns.length > 0) {
        // New schema with branchId and section
        const [result] = await promisePool.query(
          'INSERT INTO classrooms (name, branchId, section, capacity) VALUES (?, ?, ?, ?)',
          ['CS First Year', sampleBranchId, 'A', 30]
        );
        sampleClassroomId = result.insertId;
        console.log('✅ Sample classroom created: CS First Year - Section A');
      } else {
        // Old schema without branchId
        const [result] = await promisePool.query(
          'INSERT INTO classrooms (name, capacity) VALUES (?, ?)',
          ['Class A', 30]
        );
        sampleClassroomId = result.insertId;
        console.log('✅ Sample classroom created: Class A');
      }
    } else {
      const [existingClassroom] = await promisePool.query('SELECT _id FROM classrooms LIMIT 1');
      sampleClassroomId = existingClassroom[0]._id;
    }

    const [studentCount] = await promisePool.query('SELECT COUNT(*) AS count FROM students');
    let sampleStudentId = null;
    if (studentCount[0].count === 0) {
      const [result] = await promisePool.query(
        'INSERT INTO students (name, email, studentId, classroomId) VALUES (?, ?, ?, ?)',
        ['John Student', 'student@example.com', 'STU001', sampleClassroomId]
      );
      sampleStudentId = result.insertId;
      console.log('✅ Sample student created: John Student (STU001)');
    } else {
      const [existingStudent] = await promisePool.query('SELECT _id FROM students LIMIT 1');
      sampleStudentId = existingStudent[0]._id;
    }

    const [studentUsers] = await promisePool.query('SELECT * FROM users WHERE role = "student"');
    if (studentUsers.length === 0 && sampleStudentId) {
      const bcrypt = require('bcrypt');
      const hashedPassword = await bcrypt.hash('student123', 10);
      await promisePool.query(
        'INSERT INTO users (username, password, role, studentId) VALUES (?, ?, ?, ?)',
        ['student', hashedPassword, 'student', sampleStudentId]
      );
      console.log('✅ Default student user created: username=student, password=student123');
    }

  } catch (error) {
    console.error('❌ Database initialization error:', error.message);
  }
};

module.exports = { pool: promisePool, initializeDB };


