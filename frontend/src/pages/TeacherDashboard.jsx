import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { timetableAPI, teachersAPI } from '../api';
import Card from '../components/Card';

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teachers, setTeachers] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredTeachers, setFilteredTeachers] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    loadTeachers();
    loadTimetable();
  }, []);

  const loadTeachers = async () => {
    try {
      const response = await teachersAPI.getAll();
      setTeachers(response.data);
      if (user.teacherId) {
        setSelectedTeacherId(user.teacherId);
      }
    } catch (error) {
      console.error('Error loading teachers:', error);
    }
  };

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    
    if (query.trim() === '') {
      setFilteredTeachers([]);
    } else {
      const filtered = teachers.filter(teacher =>
        teacher.name.toLowerCase().includes(query.toLowerCase())
      );
      setFilteredTeachers(filtered);
    }
  };

  const handleSelectTeacher = (teacherId) => {
    setSelectedTeacherId(teacherId);
    setSearchQuery('');
    setShowDropdown(false);
    loadTimetableForTeacher(teacherId);
  };

  const loadTimetable = async () => {
    try {
      if (user.teacherId) {
        const response = await timetableAPI.getByTeacher(user.teacherId);
        setTimetable(response.data);
        setSelectedTeacherId(user.teacherId);
      } else {
        // Load all timetable if no teacherId
        const response = await timetableAPI.getAll();
        setTimetable(response.data);
      }
    } catch (error) {
      console.error('Error loading timetable:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTimetableForTeacher = async (teacherId) => {
    setLoading(true);
    try {
      const response = await timetableAPI.getByTeacher(teacherId);
      setTimetable(response.data);
    } catch (error) {
      console.error('Error loading timetable:', error);
    } finally {
      setLoading(false);
    }
  };

  // Organize timetable by day
  const organizedTimetable = timetable.reduce((acc, entry) => {
    if (!acc[entry.day]) {
      acc[entry.day] = [];
    }
    acc[entry.day].push(entry);
    return acc;
  }, {});

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2">
              Welcome, Professor 👩‍🏫
            </h1>
            <p className="text-gray-600">View your teaching schedule</p>
          </div>
          <button
            onClick={() => navigate('/teacher/timetable')}
            className="bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white px-6 py-3 rounded-xl shadow-lg transition transform hover:scale-105"
          >
            📅 View Full Timetable
          </button>
        </div>

        {/* Teacher Search Section */}
        <Card className="mb-8">
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">
              🔍 Search Teacher
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Type teacher name (e.g., Teacher 1)"
                value={searchQuery}
                onChange={handleSearchChange}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
              
              {/* Dropdown Results */}
              {showDropdown && searchQuery.trim() !== '' && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-10">
                  {filteredTeachers.length > 0 ? (
                    <ul className="max-h-64 overflow-y-auto">
                      {filteredTeachers.map((teacher) => (
                        <li
                          key={teacher._id}
                          onClick={() => handleSelectTeacher(teacher._id)}
                          className="px-4 py-3 hover:bg-indigo-50 cursor-pointer border-b last:border-b-0 transition"
                        >
                          <div className="font-medium text-gray-800">{teacher.name}</div>
                          <div className="text-xs text-gray-500">ID: {teacher._id}</div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-4 py-3 text-gray-500 text-center">
                      No teachers found
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Selected Teacher Display */}
            {selectedTeacherId && teachers.length > 0 && (
              <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-200">
                <div className="text-sm font-medium text-indigo-900">
                  📌 Selected: {teachers.find(t => t._id === selectedTeacherId)?.name || 'Unknown'}
                </div>
              </div>
            )}
          </div>
        </Card>

        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : timetable.length === 0 ? (
          <Card>
            <div className="text-center py-12">
              <div className="text-6xl mb-4">📅</div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">No Timetable Yet</h3>
              <p className="text-gray-600">Your schedule will appear here once it's generated.</p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {days.map((day) => (
              <Card key={day}>
                <h2 className="text-xl font-bold mb-4 text-center border-b pb-3">
                  {day}
                </h2>
                {organizedTimetable[day] ? (
                  <div className="space-y-3">
                    {organizedTimetable[day]
                      .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))
                      .map((entry) => (
                        <div
                          key={entry._id}
                          className="bg-gradient-to-br from-blue-50 to-purple-50 p-4 rounded-lg border-l-4 border-blue-500"
                        >
                          <div className="font-semibold text-blue-600 mb-1">
                            {entry.timeSlot}
                          </div>
                          <div className="text-gray-800 font-medium">
                            {entry.subjectName}
                          </div>
                          <div className="text-sm text-gray-600 mt-1">
                            📍 {entry.classroomName} (Capacity: {entry.capacity})
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-400">
                    No classes scheduled
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}

        {/* Weekly Overview */}
        {timetable.length > 0 && (
          <Card className="mt-6">
            <h2 className="text-2xl font-bold mb-4">Weekly Overview</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="text-3xl font-bold text-blue-600">
                  {timetable.length}
                </div>
                <div className="text-gray-600 mt-1">Total Classes</div>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg">
                <div className="text-3xl font-bold text-purple-600">
                  {new Set(timetable.map((e) => e.subjectId)).size}
                </div>
                <div className="text-gray-600 mt-1">Different Subjects</div>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="text-3xl font-bold text-green-600">
                  {new Set(timetable.map((e) => e.classroomId)).size}
                </div>
                <div className="text-gray-600 mt-1">Different Classrooms</div>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default TeacherDashboard;

