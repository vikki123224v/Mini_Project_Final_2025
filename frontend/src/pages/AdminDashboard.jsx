import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { teachersAPI, subjectsAPI, branchesAPI, classroomsAPI, timetableAPI, studentsAPI, breaksAPI, authAPI } from '../api';
import Card from '../components/Card';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [branches, setBranches] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [students, setStudents] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [breaks, setBreaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState(null);

  // Modal state
  const [teacherForm, setTeacherForm] = useState({ name: '', department: '', email: '', branchId: '', primarySubjectId: '', extraSubjectIds: [], username: '', password: '' });
  const [subjectForm, setSubjectForm] = useState({ name: '', credits: '', hoursPerWeek: '' });
  const [branchForm, setBranchForm] = useState({ name: '', code: '', description: '' });
  const [classroomForm, setClassroomForm] = useState({ name: '', branchId: '', section: '', capacity: '' });
  const [studentForm, setStudentForm] = useState({ name: '', email: '', studentId: '', classroomId: '', username: '', password: '' });
  const [timetableForm, setTimetableForm] = useState({ _id: null, classId: '', subjectId: '', teacherId: '', day: 'Monday', timeSlot: '09:00-10:00' });
  const [breakForm, setBreakForm] = useState({ _id: null, classId: '', breakType: 'Lunch Break', day: 'Monday', timeSlot: '12:00-13:00', description: '', applyToAll: false, applyToAllDays: false, customTimeSlot: '' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [teachersRes, subjectsRes, branchesRes, classroomsRes, studentsRes, timetableRes, breaksRes] = await Promise.all([
        teachersAPI.getAll(),
        subjectsAPI.getAll(),
        branchesAPI.getAll(),
        classroomsAPI.getAll(),
        studentsAPI.getAll(),
        timetableAPI.getAll(),
        breaksAPI.getAll()
      ]);
      setTeachers(teachersRes.data);
      setSubjects(subjectsRes.data);
      setBranches(branchesRes.data);
      setClassrooms(classroomsRes.data);
      setStudents(studentsRes.data);
      setTimetable(timetableRes.data);
      setBreaks(breaksRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateTimetable = async () => {
    try {
      const response = await timetableAPI.generate();
      alert(response.data.message);
      // reload timetable after generation
      const res = await timetableAPI.getAll();
      setTimetable(res.data);
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to generate timetable');
    }
  };

  const openCreateTimetable = () => {
    setTimetableForm({ _id: null, classId: '', subjectId: '', teacherId: '', day: 'Monday', timeSlot: '09:00-10:00' });
    setActiveModal('timetable');
    // Reload classrooms to ensure we have the latest data
    classroomsAPI.getAll().then(res => setClassrooms(res.data));
  };

  const openEditTimetable = (entry) => {
    setTimetableForm({ _id: entry._id, classId: entry.classroomId, subjectId: entry.subjectId, teacherId: entry.teacherId, day: entry.day, timeSlot: entry.timeSlot });
    setActiveModal('timetable');
  };

  const handleSaveTimetable = async (e) => {
    e.preventDefault();
    try {
      const payload = { classId: Number(timetableForm.classId), subjectId: Number(timetableForm.subjectId), teacherId: Number(timetableForm.teacherId), day: timetableForm.day, timeSlot: timetableForm.timeSlot };
      if (timetableForm._id) {
        await timetableAPI.update(timetableForm._id, payload);
      } else {
        await timetableAPI.create(payload);
      }
      setActiveModal(null);
      const res = await timetableAPI.getAll();
      setTimetable(res.data);
      alert('Timetable saved successfully');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to save timetable');
    }
  };

  const handleDeleteTimetable = async (id) => {
    if (!confirm('Delete this timetable entry?')) return;
    try {
      await timetableAPI.delete(id);
      setTimetable((prev) => prev.filter((t) => t._id !== id));
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to delete timetable entry');
    }
  };

  const handleAddTeacher = async (e) => {
    e.preventDefault();
    try {
      // First create the teacher record
      const teacherRes = await teachersAPI.create({
        name: teacherForm.name,
        department: teacherForm.department,
        email: teacherForm.email,
        branchId: teacherForm.branchId,
        primarySubjectId: teacherForm.primarySubjectId || null,
        extraSubjectIds: teacherForm.extraSubjectIds || []
      });

      // Then create the user account for login
      if (teacherRes.data && teacherRes.data._id) {
        await authAPI.register({
          username: teacherForm.username,
          password: teacherForm.password,
          role: 'teacher',
          teacherId: teacherRes.data._id
        });
      }

      setActiveModal(null);
      setTeacherForm({ name: '', department: '', email: '', branchId: '', primarySubjectId: '', extraSubjectIds: [], username: '', password: '' });
      loadData();
      alert('Teacher added successfully! They can now login with their username and password.');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add teacher');
    }
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    try {
      await subjectsAPI.create(subjectForm);
      setActiveModal(null);
      setSubjectForm({ name: '', credits: '', hoursPerWeek: '' });
      loadData();
      alert('Subject added successfully!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add subject');
    }
  };

  const handleAddBranch = async (e) => {
    e.preventDefault();
    try {
      await branchesAPI.create(branchForm);
      setActiveModal(null);
      setBranchForm({ name: '', code: '', description: '' });
      loadData();
      alert('Branch added successfully!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add branch');
    }
  };

  const handleDeleteBranch = async (id) => {
    if (!confirm('Delete this branch? This will also delete all associated classrooms and timetables.')) return;
    try {
      await branchesAPI.delete(id);
      setBranches((prev) => prev.filter((b) => b._id !== id));
      loadData();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to delete branch');
    }
  };

  const handleAddClassroom = async (e) => {
    e.preventDefault();
    try {
      await classroomsAPI.create(classroomForm);
      setActiveModal(null);
      setClassroomForm({ name: '', branchId: '', section: '', capacity: '' });
      loadData();
      alert('Classroom added successfully!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add classroom');
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    try {
      // First create the student record
      const studentRes = await studentsAPI.create({
        name: studentForm.name,
        email: studentForm.email,
        studentId: studentForm.studentId,
        classroomId: studentForm.classroomId
      });

      // Then create the user account for login
      if (studentRes.data && studentRes.data._id) {
        await authAPI.register({
          username: studentForm.username,
          password: studentForm.password,
          role: 'student',
          studentId: studentRes.data._id
        });
      }

      setActiveModal(null);
      setStudentForm({ name: '', email: '', studentId: '', classroomId: '', username: '', password: '' });
      loadData();
      alert('Student added successfully! They can now login with their username and password.');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add student');
    }
  };

  const handleDeleteStudent = async (id) => {
    if (!confirm('Delete this student?')) return;
    try {
      await studentsAPI.delete(id);
      setStudents((prev) => prev.filter((s) => s._id !== id));
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to delete student');
    }
  };

  const handleAddBreak = async (e) => {
    e.preventDefault();
    
    // Validate time slot
    const timeSlot = breakForm.customTimeSlot || breakForm.timeSlot;
    if (!timeSlot) {
      alert('Please select or enter a time slot');
      return;
    }
    
    try {
      const breakData = {
        ...breakForm,
        timeSlot: timeSlot
      };
      // default days list for "all days"
      const defaultDays = ['Monday','Tuesday','Wednesday','Thursday','Friday'];

      if (breakForm.applyToAll && !breakForm.classId) {
        // Apply to all classes
        const classIds = classrooms.map(c => c._id);
        if (breakForm.applyToAllDays) {
          const daysList = breakForm.days && breakForm.days.length > 0 ? breakForm.days : defaultDays;
          await breaksAPI.createBulk({
            classIds,
            breakType: breakData.breakType,
            timeSlot: breakData.timeSlot,
            description: breakData.description,
            days: daysList
          });
        } else {
          await breaksAPI.createBulk({
            classIds,
            breakType: breakData.breakType,
            day: breakData.day,
            timeSlot: breakData.timeSlot,
            description: breakData.description
          });
        }
      } else {
        // Apply to single class
        if (breakForm.applyToAllDays) {
          const daysList = breakForm.days && breakForm.days.length > 0 ? breakForm.days : defaultDays;
          await breaksAPI.create({
            classId: breakData.classId,
            breakType: breakData.breakType,
            timeSlot: breakData.timeSlot,
            description: breakData.description,
            applyToAllDays: true,
            days: daysList
          });
        } else {
          await breaksAPI.create({
            classId: breakData.classId,
            breakType: breakData.breakType,
            day: breakData.day,
            timeSlot: breakData.timeSlot,
            description: breakData.description
          });
        }
      }
      setActiveModal(null);
      setBreakForm({ _id: null, classId: '', breakType: 'Lunch Break', day: 'Monday', timeSlot: '12:00-13:00', description: '', applyToAll: false, applyToAllDays: false, customTimeSlot: '' });
      loadData();
      alert('Break added successfully!');
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to add break');
    }
  };

  const handleDeleteBreak = async (id) => {
    if (!confirm('Delete this break?')) return;
    try {
      await breaksAPI.delete(id);
      setBreaks((prev) => prev.filter((b) => b._id !== id));
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to delete break');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">
          Welcome, Admin 👨‍💼
        </h1>
        <p className="text-gray-600 mb-8">Manage your timetable system</p>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : (
          <>
            {/* Action Buttons */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              <button
                onClick={() => setActiveModal('teacher')}
                className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">👨‍🏫</div>
                <div className="text-xl font-bold">Add Teacher</div>
                <div className="text-blue-100 text-sm mt-2">Register a new teacher</div>
              </button>

              <button
                onClick={() => setActiveModal('subject')}
                className="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">📚</div>
                <div className="text-xl font-bold">Add Subject</div>
                <div className="text-purple-100 text-sm mt-2">Create a new subject</div>
              </button>

              <button
                onClick={() => setActiveModal('branch')}
                className="bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">🌿</div>
                <div className="text-xl font-bold">Add Branch</div>
                <div className="text-cyan-100 text-sm mt-2">Create a new branch</div>
              </button>

              <button
                onClick={() => setActiveModal('classroom')}
                className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">🏫</div>
                <div className="text-xl font-bold">Add Classroom</div>
                <div className="text-green-100 text-sm mt-2">Register a new class</div>
              </button>

              <button
                onClick={handleGenerateTimetable}
                className="bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">⏰</div>
                <div className="text-xl font-bold">Generate Timetable</div>
                <div className="text-orange-100 text-sm mt-2">Auto-generate schedule</div>
              </button>

              <button
                onClick={() => navigate('/admin/timetable')}
                className="bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">📅</div>
                <div className="text-xl font-bold">View Timetable</div>
                <div className="text-indigo-100 text-sm mt-2">View full schedule</div>
              </button>

              <button
                onClick={() => setActiveModal('student')}
                className="bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">👨‍🎓</div>
                <div className="text-xl font-bold">Add Student</div>
                <div className="text-teal-100 text-sm mt-2">Register a new student</div>
              </button>

              <button
                onClick={() => setActiveModal('break')}
                className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white p-6 rounded-xl shadow-lg transition transform hover:scale-105 text-left"
              >
                <div className="text-4xl mb-2">☕</div>
                <div className="text-xl font-bold">Add Break</div>
                <div className="text-amber-100 text-sm mt-2">Add tea/lunch break</div>
              </button>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
              <Card>
                <h3 className="text-2xl font-bold text-blue-600">{teachers.length}</h3>
                <p className="text-gray-600 mt-1">Total Teachers</p>
              </Card>
              <Card>
                <h3 className="text-2xl font-bold text-purple-600">{subjects.length}</h3>
                <p className="text-gray-600 mt-1">Total Subjects</p>
              </Card>
              <Card>
                <h3 className="text-2xl font-bold text-cyan-600">{branches.length}</h3>
                <p className="text-gray-600 mt-1">Total Branches</p>
              </Card>
              <Card>
                <h3 className="text-2xl font-bold text-green-600">{classrooms.length}</h3>
                <p className="text-gray-600 mt-1">Total Classrooms</p>
              </Card>
              <Card>
                <h3 className="text-2xl font-bold text-teal-600">{students.length}</h3>
                <p className="text-gray-600 mt-1">Total Students</p>
              </Card>
            </div>

            {/* Timetable Management */}
            <Card className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-gray-800">Timetable</h2>
                <div className="flex gap-2">
                  <button onClick={openCreateTimetable} className="px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700">+ Add Entry</button>
                  <button onClick={() => navigate('/admin/timetable')} className="px-4 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700">View Grid</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Day</th>
                      <th className="px-4 py-3 text-left">Time Slot</th>
                      <th className="px-4 py-3 text-left">Subject</th>
                      <th className="px-4 py-3 text-left">Teacher</th>
                      <th className="px-4 py-3 text-left">Classroom</th>
                      <th className="px-4 py-3 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timetable.map((entry) => (
                      <tr key={entry._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">{entry.day}</td>
                        <td className="px-4 py-3">{entry.timeSlot}</td>
                        <td className="px-4 py-3">{entry.subjectName}</td>
                        <td className="px-4 py-3">{entry.teacherName}</td>
                        <td className="px-4 py-3">
                          {entry.branchName ? `${entry.branchCode} - ${entry.classroomName} (Sec ${entry.section || 'N/A'})` : entry.classroomName}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <button onClick={() => openEditTimetable(entry)} className="px-3 py-1 rounded-md bg-yellow-500 text-white hover:bg-yellow-600">Edit</button>
                            <button onClick={() => handleDeleteTimetable(entry._id)} className="px-3 py-1 rounded-md bg-red-600 text-white hover:bg-red-700">Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {timetable.length === 0 && (
                      <tr className="border-t"><td className="px-4 py-3 text-gray-500" colSpan="6">No entries. Click "Add Entry" to create one.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Teachers Table */}
            <Card className="mb-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Teachers</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Name</th>
                      <th className="px-4 py-3 text-left">Department</th>
                      <th className="px-4 py-3 text-left">Email</th>
                      <th className="px-4 py-3 text-left">Branch</th>
                      <th className="px-4 py-3 text-left">Primary Subject</th>
                      <th className="px-4 py-3 text-left">Extra Subjects</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teachers.map((teacher) => (
                      <tr key={teacher._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">{teacher.name}</td>
                        <td className="px-4 py-3">{teacher.department}</td>
                        <td className="px-4 py-3">{teacher.email}</td>
                        <td className="px-4 py-3">
                          {teacher.branchCode ? `${teacher.branchCode} - ${teacher.branchName}` : 'N/A'}
                        </td>
                        <td className="px-4 py-3">{teacher.primarySubjectName || '-'}</td>
                        <td className="px-4 py-3">{(teacher.extraSubjects || []).map(s => s.name).join(', ') || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Subjects Table */}
            <Card className="mb-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Subjects</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Name</th>
                      <th className="px-4 py-3 text-left">Credits</th>
                      <th className="px-4 py-3 text-left">Hours/Week</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjects.map((subject) => (
                      <tr key={subject._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">{subject.name}</td>
                        <td className="px-4 py-3">{subject.credits}</td>
                        <td className="px-4 py-3">{subject.hoursPerWeek}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Branches Table */}
            <Card className="mb-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Branches</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Name</th>
                      <th className="px-4 py-3 text-left">Code</th>
                      <th className="px-4 py-3 text-left">Description</th>
                      <th className="px-4 py-3 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {branches.map((branch) => (
                      <tr key={branch._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">{branch.name}</td>
                        <td className="px-4 py-3">{branch.code}</td>
                        <td className="px-4 py-3">{branch.description || '-'}</td>
                        <td className="px-4 py-3">
                          <button 
                            onClick={() => handleDeleteBranch(branch._id)} 
                            className="px-3 py-1 rounded-md bg-red-600 text-white hover:bg-red-700"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Classrooms Table */}
            <Card className="mb-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Classrooms</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Name</th>
                      <th className="px-4 py-3 text-left">Branch</th>
                      <th className="px-4 py-3 text-left">Section</th>
                      <th className="px-4 py-3 text-left">Capacity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classrooms.map((classroom) => (
                      <tr key={classroom._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">{classroom.name}</td>
                        <td className="px-4 py-3">{classroom.branchName ? `${classroom.branchCode} - ${classroom.branchName}` : 'N/A'}</td>
                        <td className="px-4 py-3">{classroom.section || 'N/A'}</td>
                        <td className="px-4 py-3">{classroom.capacity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Students Table */}
            <Card className="mb-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Students</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Name</th>
                      <th className="px-4 py-3 text-left">Student ID</th>
                      <th className="px-4 py-3 text-left">Email</th>
                      <th className="px-4 py-3 text-left">Class</th>
                      <th className="px-4 py-3 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">{student.name}</td>
                        <td className="px-4 py-3">{student.studentId}</td>
                        <td className="px-4 py-3">{student.email}</td>
                        <td className="px-4 py-3">
                          {student.branchName ? `${student.branchCode} - ${student.className} (Sec ${student.section || 'N/A'})` : student.className}
                        </td>
                        <td className="px-4 py-3">
                          <button 
                            onClick={() => handleDeleteStudent(student._id)} 
                            className="px-3 py-1 rounded-md bg-red-600 text-white hover:bg-red-700"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Breaks Table */}
            <Card>
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Breaks</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 text-left">Class</th>
                      <th className="px-4 py-3 text-left">Break Type</th>
                      <th className="px-4 py-3 text-left">Day</th>
                      <th className="px-4 py-3 text-left">Time Slot</th>
                      <th className="px-4 py-3 text-left">Description</th>
                      <th className="px-4 py-3 text-left">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {breaks.map((breakItem) => (
                      <tr key={breakItem._id} className="border-t hover:bg-gray-50">
                        <td className="px-4 py-3">
                          {breakItem.branchName ? `${breakItem.branchCode} - ${breakItem.className} (Sec ${breakItem.section})` : breakItem.className}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 rounded bg-amber-100 text-amber-800 font-semibold">
                            {breakItem.breakType}
                          </span>
                        </td>
                        <td className="px-4 py-3">{breakItem.day}</td>
                        <td className="px-4 py-3">{breakItem.timeSlot}</td>
                        <td className="px-4 py-3">{breakItem.description || '-'}</td>
                        <td className="px-4 py-3">
                          <button 
                            onClick={() => handleDeleteBreak(breakItem._id)} 
                            className="px-3 py-1 rounded-md bg-red-600 text-white hover:bg-red-700"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {breaks.length === 0 && (
                      <tr className="border-t"><td className="px-4 py-3 text-gray-500" colSpan="6">No breaks added. Click "Add Break" to create one.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>

      {/* Teacher Modal */}
      {activeModal === 'teacher' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full max-h-full overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Add Teacher</h2>
            <form onSubmit={handleAddTeacher} className="space-y-3">
              <input
                type="text"
                placeholder="Teacher Name"
                className="w-full px-4 py-2 border rounded-lg text-sm"
                value={teacherForm.name}
                onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Department"
                className="w-full px-4 py-2 border rounded-lg text-sm"
                value={teacherForm.department}
                onChange={(e) => setTeacherForm({ ...teacherForm, department: e.target.value })}
                required
              />
              <input
                type="email"
                placeholder="Email"
                className="w-full px-4 py-2 border rounded-lg text-sm"
                value={teacherForm.email}
                onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                required
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg text-sm"
                  value={teacherForm.branchId}
                  onChange={(e) => setTeacherForm({ ...teacherForm, branchId: e.target.value })}
                  required
                >
                  <option value="" disabled>Select branch</option>
                  {branches.map(b => (
                    <option key={b._id} value={b._id}>
                      {b.code} - {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Primary Subject (optional)</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg text-sm"
                  value={teacherForm.primarySubjectId || ''}
                  onChange={(e) => setTeacherForm({ ...teacherForm, primarySubjectId: e.target.value || '' })}
                >
                  <option value="">(No restriction) - can teach any subject</option>
                  {subjects.map(s => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="mt-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Extra Subjects (optional)</label>
                <select
                  multiple
                  className="w-full px-4 py-2 border rounded-lg text-sm h-32"
                  value={teacherForm.extraSubjectIds}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions).map(o => o.value);
                    setTeacherForm({ ...teacherForm, extraSubjectIds: selected });
                  }}
                >
                  {subjects.map(s => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple subjects</p>
              </div>

              <div className="border-t pt-3 mt-3">
                <p className="text-xs font-semibold text-gray-700 mb-2">Login Credentials</p>
                <input
                  type="text"
                  placeholder="Username (for login)"
                  className="w-full px-4 py-2 border rounded-lg text-sm"
                  value={teacherForm.username}
                  onChange={(e) => setTeacherForm({ ...teacherForm, username: e.target.value })}
                  required
                />
                <input
                  type="password"
                  placeholder="Password (for login)"
                  className="w-full px-4 py-2 border rounded-lg text-sm mt-2"
                  value={teacherForm.password}
                  onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                  required
                />
              </div>

              <div className="flex gap-4 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 text-sm"
                >
                  Add Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Timetable Modal */}
      {activeModal === 'timetable' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">{timetableForm._id ? 'Edit' : 'Add'} Timetable Entry</h2>
            <form onSubmit={handleSaveTimetable} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Classroom</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg"
                  value={timetableForm.classId}
                  onChange={(e) => setTimetableForm({ ...timetableForm, classId: e.target.value })}
                  required
                >
                  <option value="" disabled>Select classroom</option>
                  {classrooms.map(c => (
                    <option key={c._id} value={c._id}>
                      {c.branchName ? `${c.branchCode} - ${c.name} (Sec ${c.section})` : c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg"
                  value={timetableForm.subjectId}
                  onChange={(e) => setTimetableForm({ ...timetableForm, subjectId: e.target.value })}
                  required
                >
                  <option value="" disabled>Select subject</option>
                  {subjects.map(s => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Teacher</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg"
                  value={timetableForm.teacherId}
                  onChange={(e) => setTimetableForm({ ...timetableForm, teacherId: e.target.value })}
                  required
                >
                  <option value="" disabled>Select teacher</option>
                  {teachers.map(t => (
                    <option key={t._id} value={t._id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Day</label>
                  <select
                    className="w-full px-4 py-2 border rounded-lg"
                    value={timetableForm.day}
                    onChange={(e) => setTimetableForm({ ...timetableForm, day: e.target.value })}
                  >
                    {['Monday','Tuesday','Wednesday','Thursday','Friday'].map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time Slot</label>
                  <select
                    className="w-full px-4 py-2 border rounded-lg"
                    value={timetableForm.timeSlot}
                    onChange={(e) => setTimetableForm({ ...timetableForm, timeSlot: e.target.value })}
                  >
                    {['09:00-10:00','10:00-11:00','11:00-12:00','14:00-15:00','15:00-16:00'].map(ts => (
                      <option key={ts} value={ts}>{ts}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700"
                >
                  {timetableForm._id ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Subject Modal */}
      {activeModal === 'subject' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">Add Subject</h2>
            <form onSubmit={handleAddSubject} className="space-y-4">
              <input
                type="text"
                placeholder="Subject Name"
                className="w-full px-4 py-2 border rounded-lg"
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                required
              />
              <input
                type="number"
                placeholder="Credits"
                className="w-full px-4 py-2 border rounded-lg"
                value={subjectForm.credits}
                onChange={(e) => setSubjectForm({ ...subjectForm, credits: e.target.value })}
                required
              />
              <input
                type="number"
                placeholder="Hours Per Week"
                className="w-full px-4 py-2 border rounded-lg"
                value={subjectForm.hoursPerWeek}
                onChange={(e) => setSubjectForm({ ...subjectForm, hoursPerWeek: e.target.value })}
                required
              />
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-purple-600 text-white py-2 rounded-lg font-semibold hover:bg-purple-700"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Branch Modal */}
      {activeModal === 'branch' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">Add Branch</h2>
            <form onSubmit={handleAddBranch} className="space-y-4">
              <input
                type="text"
                placeholder="Branch Name (e.g., Computer Science)"
                className="w-full px-4 py-2 border rounded-lg"
                value={branchForm.name}
                onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Branch Code (e.g., CS)"
                className="w-full px-4 py-2 border rounded-lg"
                value={branchForm.code}
                onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })}
                required
              />
              <textarea
                placeholder="Description (optional)"
                className="w-full px-4 py-2 border rounded-lg"
                value={branchForm.description}
                onChange={(e) => setBranchForm({ ...branchForm, description: e.target.value })}
                rows="3"
              />
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-cyan-600 text-white py-2 rounded-lg font-semibold hover:bg-cyan-700"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Classroom Modal */}
      {activeModal === 'classroom' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4">Add Classroom</h2>
            <form onSubmit={handleAddClassroom} className="space-y-4">
              <input
                type="text"
                placeholder="Classroom Name"
                className="w-full px-4 py-2 border rounded-lg"
                value={classroomForm.name}
                onChange={(e) => setClassroomForm({ ...classroomForm, name: e.target.value })}
                required
              />
              {branches.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
                  <select
                    className="w-full px-4 py-2 border rounded-lg"
                    value={classroomForm.branchId}
                    onChange={(e) => setClassroomForm({ ...classroomForm, branchId: e.target.value })}
                    required
                  >
                    <option value="" disabled>Select branch</option>
                    {branches.map(b => (
                      <option key={b._id} value={b._id}>{b.code} - {b.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <input
                type="text"
                placeholder="Section (e.g., A, B, C)"
                className="w-full px-4 py-2 border rounded-lg"
                value={classroomForm.section}
                onChange={(e) => setClassroomForm({ ...classroomForm, section: e.target.value.toUpperCase() })}
                required
              />
              <input
                type="number"
                placeholder="Capacity"
                className="w-full px-4 py-2 border rounded-lg"
                value={classroomForm.capacity}
                onChange={(e) => setClassroomForm({ ...classroomForm, capacity: e.target.value })}
                required
              />
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-green-600 text-white py-2 rounded-lg font-semibold hover:bg-green-700"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Break Modal */}
      {activeModal === 'break' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Add Break</h2>
            <form onSubmit={handleAddBreak} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Break Type</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg"
                  value={breakForm.breakType}
                  onChange={(e) => setBreakForm({ ...breakForm, breakType: e.target.value })}
                  required
                >
                  <option value="Tea Break">Tea Break</option>
                  <option value="Lunch Break">Lunch Break</option>
                  <option value="Short Break">Short Break</option>
                  <option value="Recess">Recess</option>
                  <option value="Prayer Break">Prayer Break</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="applyToAll"
                  checked={breakForm.applyToAll}
                  onChange={(e) => setBreakForm({ ...breakForm, applyToAll: e.target.checked, classId: e.target.checked ? '' : breakForm.classId })}
                  className="w-4 h-4"
                />
                <label htmlFor="applyToAll" className="text-sm font-medium text-gray-700">
                  Apply to all classes
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="applyToAllDays"
                  checked={breakForm.applyToAllDays}
                  onChange={(e) => setBreakForm({ ...breakForm, applyToAllDays: e.target.checked })}
                  className="w-4 h-4"
                />
                <label htmlFor="applyToAllDays" className="text-sm font-medium text-gray-700">
                  Apply to all days (Mon–Fri)
                </label>
              </div>

              {!breakForm.applyToAll && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                  <select
                    className="w-full px-4 py-2 border rounded-lg"
                    value={breakForm.classId}
                    onChange={(e) => setBreakForm({ ...breakForm, classId: e.target.value })}
                    required={!breakForm.applyToAll}
                  >
                    <option value="" disabled>Select class</option>
                    {classrooms.map(c => (
                      <option key={c._id} value={c._id}>
                        {c.branchName ? `${c.branchCode} - ${c.name} (Sec ${c.section})` : c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {!breakForm.applyToAllDays && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Day</label>
                    <select
                      className="w-full px-4 py-2 border rounded-lg"
                      value={breakForm.day}
                      onChange={(e) => setBreakForm({ ...breakForm, day: e.target.value })}
                      required={!breakForm.applyToAllDays}
                    >
                      {['Monday','Tuesday','Wednesday','Thursday','Friday'].map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time Slot</label>
                  <select
                    className="w-full px-4 py-2 border rounded-lg mb-2"
                    value={breakForm.customTimeSlot ? '' : (breakForm.timeSlot || '')}
                    onChange={(e) => {
                      if (e.target.value) {
                        setBreakForm({ ...breakForm, timeSlot: e.target.value, customTimeSlot: '' });
                      }
                    }}
                  >
                    <option value="">Select from list or type custom below</option>
                    <option value="08:00-08:15">08:00-08:15 (15 min)</option>
                    <option value="09:00-09:15">09:00-09:15 (15 min)</option>
                    <option value="09:15-09:30">09:15-09:30 (15 min)</option>
                    <option value="10:00-10:15">10:00-10:15 (15 min)</option>
                    <option value="10:15-10:30">10:15-10:30 (15 min)</option>
                    <option value="11:00-11:15">11:00-11:15 (15 min)</option>
                    <option value="11:15-11:30">11:15-11:30 (15 min)</option>
                    <option value="11:30-12:00">11:30-12:00 (30 min)</option>
                    <option value="12:00-13:00">12:00-13:00 (1 hour - Lunch)</option>
                    <option value="12:30-13:30">12:30-13:30 (1 hour - Lunch)</option>
                    <option value="13:00-13:15">13:00-13:15 (15 min)</option>
                    <option value="13:15-13:30">13:15-13:30 (15 min)</option>
                    <option value="14:00-14:15">14:00-14:15 (15 min)</option>
                    <option value="14:15-14:30">14:15-14:30 (15 min)</option>
                    <option value="15:00-15:15">15:00-15:15 (15 min)</option>
                    <option value="15:15-15:30">15:15-15:30 (15 min)</option>
                    <option value="16:00-16:15">16:00-16:15 (15 min)</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Or enter custom time slot (e.g., 10:30-10:45)"
                    className="w-full px-4 py-2 border rounded-lg"
                    value={breakForm.customTimeSlot || ''}
                    onChange={(e) => {
                      const customValue = e.target.value;
                      setBreakForm({ 
                        ...breakForm, 
                        timeSlot: customValue || breakForm.timeSlot,
                        customTimeSlot: customValue 
                      });
                    }}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Format: HH:MM-HH:MM (e.g., 10:30-10:45)
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
                <textarea
                  className="w-full px-4 py-2 border rounded-lg"
                  value={breakForm.description}
                  onChange={(e) => setBreakForm({ ...breakForm, description: e.target.value })}
                  rows="2"
                  placeholder="Additional notes about the break"
                />
              </div>

              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-amber-600 text-white py-2 rounded-lg font-semibold hover:bg-amber-700"
                >
                  Add Break
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Modal */}
      {activeModal === 'student' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl p-8 max-w-md w-full max-h-full overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Add Student</h2>
            <form onSubmit={handleAddStudent} className="space-y-3">
              <input
                type="text"
                placeholder="Student Name"
                className="w-full px-4 py-2 border rounded-lg text-sm"
                value={studentForm.name}
                onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                required
              />
              <input
                type="email"
                placeholder="Email"
                className="w-full px-4 py-2 border rounded-lg text-sm"
                value={studentForm.email}
                onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Student ID"
                className="w-full px-4 py-2 border rounded-lg text-sm"
                value={studentForm.studentId}
                onChange={(e) => setStudentForm({ ...studentForm, studentId: e.target.value })}
                required
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Class</label>
                <select
                  className="w-full px-4 py-2 border rounded-lg text-sm"
                  value={studentForm.classroomId}
                  onChange={(e) => setStudentForm({ ...studentForm, classroomId: e.target.value })}
                  required
                >
                  <option value="" disabled>Select class</option>
                  {classrooms.map(c => (
                    <option key={c._id} value={c._id}>
                      {c.branchCode ? `${c.branchCode} - ${c.name} (Sec ${c.section})` : c.name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="border-t pt-3 mt-3">
                <p className="text-xs font-semibold text-gray-700 mb-2">Login Credentials</p>
                <input
                  type="text"
                  placeholder="Username (for login)"
                  className="w-full px-4 py-2 border rounded-lg text-sm"
                  value={studentForm.username}
                  onChange={(e) => setStudentForm({ ...studentForm, username: e.target.value })}
                  required
                />
                <input
                  type="password"
                  placeholder="Password (for login)"
                  className="w-full px-4 py-2 border rounded-lg text-sm mt-2"
                  value={studentForm.password}
                  onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                  required
                />
              </div>

              <div className="flex gap-4 pt-3">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 rounded-lg font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-teal-600 text-white py-2 rounded-lg font-semibold hover:bg-teal-700 text-sm"
                >
                  Add Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;

