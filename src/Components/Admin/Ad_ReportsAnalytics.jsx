
import '../../Styles/SuperAdmin/ReportsAnalytics.css';
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Cell,
  PieChart, Pie, ResponsiveContainer
} from 'recharts';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
// API Imports
import { getAdminReportData, processReportData } from '../../api/reportsApi';
import { getAllInstitutions } from '../../api/institutionsApi';
import { getAllCourses } from '../../api/coursesApi';
import { getAllLevels } from '../../api/levelsApi';
import { getAllBatches } from '../../api/batchesApi';
import { getAllSubjects } from '../../api/subjectsApi';
import { getAllStudents, getAdminInstitutionIds } from '../../api/usersApi';
import { getAllClasses } from '../../api/classesApi';
import { getAllProgrammes, getProgrammesByCourseLevel } from '../../api/programmesApi';
import { supabase } from '../../config/supabaseClient';

// --- CHART COLORS: Optimized for better differentiation ---
const CHART_COLORS = {
    Marks: '#e91e63', // Pink - for marks
    Attendance: '#ff9800', // Orange - for attendance
    Pass: '#4caf50', // Green - for pass rate
    Fail: '#f44336', // Red - for fail rate
};

const PIE_COLORS = [CHART_COLORS.Pass, CHART_COLORS.Fail];

// Color palette for individual bars (students/subjects) - 20 distinct colors
const INDIVIDUAL_COLORS = [
    '#e91e63', '#2196f3', '#4caf50', '#ff9800', '#9c27b0',
    '#00bcd4', '#8bc34a', '#ff5722', '#3f51b5', '#009688',
    '#f44336', '#00acc1', '#cddc39', '#ff6f00', '#673ab7',
    '#795548', '#607d8b', '#e91e63', '#03a9f4', '#8bc34a'
];

// Function to get color for a specific index
const getColorForIndex = (index) => {
    return INDIVIDUAL_COLORS[index % INDIVIDUAL_COLORS.length];
};

// ===================================================================
// REACT COMPONENT WITH DATABASE API INTEGRATION
// ===================================================================

const Ad_ReportsAnalytics = ({ userRole }) => {
  const currentUserData = JSON.parse(sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}');
  const currentUserId = currentUserData?.user_id;

  const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
  const [loadingAdmin, setLoadingAdmin] = useState(true);

  // Ref for the analytics UI
  const analyticsRef = useRef(null);
  // Export the full analytics UI as PDF
  const exportAnalyticsAsPDF = async () => {
    const input = analyticsRef.current;
    if (!input) return;
    // Hide the export button before capture
    const exportBtn = input.querySelector('.sara-export-btn');
    if (exportBtn) exportBtn.style.visibility = 'hidden';
    // Recursively remove height/overflow restrictions from input and all parents
    const nodes = [];
    let node = input;
    while (node) {
      nodes.push(node);
      node = node.parentElement;
    }
    // Save original styles
    const originalStyles = nodes.map(n => ({
      height: n.style.height,
      overflow: n.style.overflow,
      transform: n.style.transform,
      transformOrigin: n.style.transformOrigin
    }));
    // Remove restrictions
    nodes.forEach(n => {
      n.style.height = 'auto';
      n.style.overflow = 'visible';
    });
    window.scrollTo(0, 0);
    await new Promise(res => setTimeout(res, 100));
    const canvas = await html2canvas(input, { scale: 2 });
    // Restore styles
    nodes.forEach((n, i) => {
      n.style.height = originalStyles[i].height;
      n.style.overflow = originalStyles[i].overflow;
      n.style.transform = originalStyles[i].transform;
      n.style.transformOrigin = originalStyles[i].transformOrigin;
    });
    if (exportBtn) exportBtn.style.visibility = 'visible';
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    // Calculate scale to fit image into PDF page
    let imgWidth = canvas.width;
    let imgHeight = canvas.height;
    const maxWidth = pageWidth - 40;
    const maxHeight = pageHeight - 40;
    let scale = Math.min(maxWidth / imgWidth, maxHeight / imgHeight, 1);
    imgWidth = imgWidth * scale;
    imgHeight = imgHeight * scale;
    pdf.addImage(imgData, 'PNG', 20, 20, imgWidth, imgHeight);
    pdf.save('analytics_report.pdf');
  };

  // State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [rawMarksData, setRawMarksData] = useState([]);
  const [rawAttendanceData, setRawAttendanceData] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [allCourses, setAllCourses] = useState([]);
  const [allLevels, setAllLevels] = useState([]);
  const [allBatches, setAllBatches] = useState([]);
  const [allSubjects, setAllSubjects] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [allProgrammes, setAllProgrammes] = useState([]);
  const [institutionCourses, setInstitutionCourses] = useState([]);
  
  // Filter State
  const [selectedInstituteId, setSelectedInstituteId] = useState('ALL');
  const [selectedCourseId, setSelectedCourseId] = useState('ALL');
  const [selectedLevelId, setSelectedLevelId] = useState('ALL');
  const [selectedProgrammeId, setSelectedProgrammeId] = useState('ALL');
  const [selectedBatchId, setSelectedBatchId] = useState('ALL');
  const [selectedClassId, setSelectedClassId] = useState('ALL');
  const [selectedSubjectId, setSelectedSubjectId] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState('ALL');
  const [allClasses, setAllClasses] = useState([]);

  // Load admin's assigned institution IDs
  useEffect(() => {
    let cancelled = false;
    setLoadingAdmin(true);
    getAdminInstitutionIds(currentUserId)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (!err && Array.isArray(data)) setAdminInstitutionIds(data);
        else setAdminInstitutionIds([]);
      })
      .catch((e) => {
        if (!cancelled) {
          console.error('Error loading admin institutions:', e);
          setAdminInstitutionIds([]);
        }
      })
      .finally(() => { if (!cancelled) setLoadingAdmin(false); });
    return () => { cancelled = true; };
  }, [currentUserId]);

  // Fetch institutions and hierarchy (only for assigned institutions)
  useEffect(() => {
    if (loadingAdmin || adminInstitutionIds.length === 0) return;
    const idSet = new Set(adminInstitutionIds);
    const fetchInitialData = async () => {
      try {
        // Fetch institutions - restrict to assigned only
        const { data: institutionsData, error: instError } = await getAllInstitutions();
        if (!instError && institutionsData) {
          setInstitutions(institutionsData.filter((i) => idSet.has(i.id)));
        }

        // Fetch all courses
        const { data: coursesData, error: coursesError } = await getAllCourses();
        if (!coursesError && coursesData) {
          setAllCourses(coursesData);
        }

        // Fetch all levels
        const { data: levelsData, error: levelsError } = await getAllLevels();
        if (!levelsError && levelsData) {
          setAllLevels(levelsData);
        }

        // Fetch all batches
        const { data: batchesData, error: batchesError } = await getAllBatches();
        if (!batchesError && batchesData) {
          setAllBatches(batchesData);
        }

        // Fetch all subjects
        const { data: subjectsData, error: subjectsError } = await getAllSubjects();
        if (!subjectsError && subjectsData) {
          setAllSubjects(subjectsData);
        }

        // Fetch all students
        const { data: studentsData, error: studentsError } = await getAllStudents();
        if (!studentsError && studentsData) {
          setAllStudents(studentsData);
        }

        // Fetch all classes
        const { data: classesData, error: classesError } = await getAllClasses();
        if (!classesError && classesData) {
          setAllClasses(classesData);
        }

        // Fetch all programmes
        const { data: programmesData, error: programmesError } = await getAllProgrammes();
        if (!programmesError && programmesData) {
          setAllProgrammes(programmesData);
        }

        // Fetch institution_courses junction table
        const { data: junctionData, error: junctionError } = await supabase
          .from('institution_courses')
          .select('*');
        
        if (!junctionError && junctionData) {
          setInstitutionCourses(junctionData);
        }
      } catch (err) {
        console.error('Error fetching initial data:', err);
      }
    };
    fetchInitialData();
  }, [loadingAdmin, adminInstitutionIds]);

  // Fetch report data when filters change (only for assigned institutions)
  useEffect(() => {
    if (adminInstitutionIds.length === 0) return;
    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        const filters = {};
        if (selectedInstituteId !== 'ALL') {
          filters.institution_id = selectedInstituteId;
        } else {
          filters.institution_ids = adminInstitutionIds;
        }

        console.log('📊 Fetching data with filters:', filters);
        const { data, error } = await getAdminReportData(filters);
        
        console.log('📊 API Response - data:', data);
        console.log('📊 API Response - error:', error);
        
        if (error) throw error;
        
        console.log('📊 Marks data received:', data?.marks?.length || 0);
        console.log('📊 Sample mark:', data?.marks?.[0]);
        console.log('📊 Attendance data received:', data?.attendance?.length || 0);
        
        setRawMarksData(data?.marks || []);
        setRawAttendanceData(data?.attendance || []);
      } catch (err) {
        console.error('Error fetching report data:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [selectedInstituteId, adminInstitutionIds]);

  // Process data based on current view level
  const { processedData, groupByLevel, processedMarksData } = useMemo(() => {
    let groupBy = 'institution';
    let attendanceGroupBy = 'institution';
    let filteredMarks = rawMarksData;
    let filteredAttendance = rawAttendanceData;

    console.log('📊 Processing data - Total marks:', rawMarksData.length);
    console.log('📊 Selected filters:', { selectedInstituteId, selectedCourseId, selectedLevelId, selectedProgrammeId, selectedBatchId, selectedClassId, selectedSubjectId, selectedStudentId });

    // Determine grouping based on selected filters
    // For marks: follow the hierarchy (institution -> course -> level -> batch -> class -> subject -> student)
    // For attendance: follow different hierarchy based on user requirements

    // Filter by institution
    if (selectedInstituteId !== 'ALL') {
      filteredMarks = filteredMarks.filter(m => m.institution_id === selectedInstituteId);
      filteredAttendance = filteredAttendance.filter(a => a.institute_id === selectedInstituteId);
      groupBy = 'course';
      attendanceGroupBy = 'course'; // When institution selected, attendance grouped by course

      // Filter by course
      if (selectedCourseId !== 'ALL') {
        filteredMarks = filteredMarks.filter(m => m.course_id === selectedCourseId);
        filteredAttendance = filteredAttendance.filter(a => a.course_id === selectedCourseId);
        groupBy = 'level';
        attendanceGroupBy = 'level'; // When course selected, attendance grouped by level

        // Filter by level
        if (selectedLevelId !== 'ALL') {
          filteredMarks = filteredMarks.filter(m => m.level_id === selectedLevelId);
          filteredAttendance = filteredAttendance.filter(a => a.level_id === selectedLevelId);
          groupBy = 'batch';
          attendanceGroupBy = 'programme'; // When level selected, attendance grouped by programme

          // Filter by programme (if selected)
          if (selectedProgrammeId !== 'ALL') {
            filteredMarks = filteredMarks.filter(m => m.programme_id === selectedProgrammeId);
            filteredAttendance = filteredAttendance.filter(a => a.programme_id === selectedProgrammeId);
            groupBy = 'batch';
            attendanceGroupBy = 'batch'; // When programme selected, continue to batch
          }

          // Filter by batch
          if (selectedBatchId !== 'ALL') {
            filteredMarks = filteredMarks.filter(m => m.batch_id === selectedBatchId);
            filteredAttendance = filteredAttendance.filter(a => a.batch_id === selectedBatchId);
            groupBy = 'class';
            attendanceGroupBy = 'class'; // When batch selected, attendance grouped by class

            // Filter by class
            if (selectedClassId !== 'ALL') {
              filteredMarks = filteredMarks.filter(m => m.class_id === selectedClassId);
              filteredAttendance = filteredAttendance.filter(a => a.class_id === selectedClassId);
              groupBy = 'subject';
              attendanceGroupBy = 'student'; // When class selected, attendance grouped by student

              // If student is selected but subject is not, group by subject for that student (for marks)
              if (selectedStudentId !== 'ALL' && selectedSubjectId === 'ALL') {
                filteredMarks = filteredMarks.filter(m => m.student_id === selectedStudentId);
                filteredAttendance = filteredAttendance.filter(a => a.student_id === selectedStudentId);
                groupBy = 'subject';
                attendanceGroupBy = 'student';
              } else if (selectedSubjectId !== 'ALL') {
                filteredMarks = filteredMarks.filter(m => m.subject_id === selectedSubjectId);
                filteredAttendance = filteredAttendance.filter(a => a.subject_id === selectedSubjectId);
                groupBy = 'student';
                attendanceGroupBy = 'student';

                // Filter by student
                if (selectedStudentId !== 'ALL') {
                  filteredMarks = filteredMarks.filter(m => m.student_id === selectedStudentId);
                  filteredAttendance = filteredAttendance.filter(a => a.student_id === selectedStudentId);
                  groupBy = 'student';
                  attendanceGroupBy = 'student';
                }
              }
            }
          }
        }
      }
    } else {
      // All institutions selected - attendance grouped by institution
      attendanceGroupBy = 'institution';
    }

    console.log('📊 Filtered marks:', filteredMarks.length);
    console.log('📊 Group by (marks):', groupBy);
    console.log('📊 Group by (attendance):', attendanceGroupBy);

    // Pass reference data to processReportData
    const referenceData = {
      institutions,
      courses: allCourses,
      levels: allLevels,
      batches: allBatches,
      classes: allClasses,
      subjects: allSubjects,
      students: allStudents,
      programmes: allProgrammes,
    };

    // Process marks data (always use marks data for marks chart)
    const processedMarks = processReportData(filteredMarks, [], groupBy, referenceData);
    
    // Process attendance data separately
    const processedAttendance = processReportData([], filteredAttendance, attendanceGroupBy, referenceData);
    
    console.log('📊 Processed marks data:', processedMarks);
    console.log('📊 Processed attendance data:', processedAttendance);
    
    // Return both - marks data for marks chart, attendance data for attendance chart
    return { 
      processedData: processedMarks, // For marks chart and overall metrics
      processedMarksData: processedMarks, // Keep separate reference
      groupByLevel: groupBy // For marks chart subtitle
    };
  }, [rawMarksData, rawAttendanceData, institutions, allCourses, allLevels, allBatches, allClasses, allSubjects, allStudents, allProgrammes, selectedInstituteId, selectedCourseId, selectedLevelId, selectedProgrammeId, selectedBatchId, selectedClassId, selectedSubjectId, selectedStudentId]);

  // Get available filter options based on data
  const {availableCourses, availableLevels, availableProgrammes, availableBatches, availableClasses, availableSubjects, availableStudents} = useMemo(() => {
    const courses = new Set(['ALL']);
    const levels = new Set(['ALL']);
    const programmes = new Set(['ALL']);
    const batches = new Set(['ALL']);
    const classes = new Set(['ALL']);
    const subjects = new Set(['ALL']);
    const students = new Set(['ALL']);

    console.log('📊 Computing available students - selectedSubjectId:', selectedSubjectId);
    console.log('📊 Raw marks data length:', rawMarksData.length);
    console.log('📊 Sample mark:', rawMarksData[0]);

    // Get courses for selected institution from junction table
    if (selectedInstituteId !== 'ALL') {
      const institutionCoursesIds = institutionCourses
        .filter(ic => ic.institution_id === selectedInstituteId)
        .map(ic => ic.course_id);
      
      allCourses.forEach(course => {
        if (institutionCoursesIds.includes(course.id)) {
          courses.add(JSON.stringify({ id: course.id, name: course.course_name, code: course.course_id }));
        }
      });
    }

    // Get levels for selected course
    if (selectedCourseId !== 'ALL') {
      // Filter levels by course_id from levels table
      allLevels.forEach(level => {
        if (level.course_id === selectedCourseId) {
          levels.add(JSON.stringify({ id: level.id, name: level.level_name, level_id: level.level_id }));
        }
      });
    }

    // Get programmes for selected course and level
    if (selectedCourseId !== 'ALL' && selectedLevelId !== 'ALL') {
      allProgrammes.forEach(programme => {
        if (programme.course_id === selectedCourseId && programme.level_id === selectedLevelId) {
          programmes.add(JSON.stringify({ id: programme.id, name: programme.programme_name }));
        }
      });
    }

    // Get batches for selected level
    if (selectedLevelId !== 'ALL' && selectedCourseId !== 'ALL' && selectedInstituteId !== 'ALL') {
      // Filter batches from batches table using institute_id, course_id, and level_id
      allBatches.forEach(batch => {
        if (batch.institute_id === selectedInstituteId && 
            batch.course_id === selectedCourseId && 
            batch.level_id === selectedLevelId) {
          batches.add(JSON.stringify({ id: batch.id, name: batch.batch_name }));
        }
      });
    }

    // Get classes for selected batch
    if (selectedBatchId !== 'ALL' && selectedInstituteId !== 'ALL' && selectedCourseId !== 'ALL' && selectedLevelId !== 'ALL') {
      // Filter classes from classes table using institute_id, course_id, level_id, and batch_id
      allClasses.forEach(cls => {
        if (cls.institute_id === selectedInstituteId && 
            cls.course_id === selectedCourseId && 
            cls.level_id === selectedLevelId && 
            cls.batch_id === selectedBatchId) {
          classes.add(JSON.stringify({ id: cls.id, name: cls.class_name }));
        }
      });
    }

    // Get subjects for selected level (subjects are linked to level_id in subjects table)
    if (selectedLevelId !== 'ALL') {
      // Filter subjects from subjects table using level_id
      allSubjects.forEach(subject => {
        if (subject.level_id === selectedLevelId) {
          subjects.add(JSON.stringify({ id: subject.id, name: subject.subject_name, code: subject.subject_code }));
        }
      });
    }

    // Get students - show all students if class is selected, or filter by subject
    if (selectedClassId !== 'ALL' && selectedInstituteId !== 'ALL') {
      // Show all students from the selected class
      console.log('📊 Selected Class ID:', selectedClassId);
      console.log('📊 Selected Institute ID:', selectedInstituteId);
      console.log('📊 Filtering students by class:', selectedClassId, 'and institute:', selectedInstituteId);
      console.log('📊 All students data:', allStudents);
      
      allStudents.forEach(student => {
        console.log('📊 Checking student:', student.id, 'class_id:', student.class_id, 'institute_id:', student.institute_id);
        if (student.class_id === selectedClassId && student.institute_id === selectedInstituteId) {
          students.add(JSON.stringify({ id: student.id, name: student.name || student.username || 'Unknown Student' }));
          console.log('📊 Added student:', student.name);
        }
      });
      console.log('📊 Students filtered by class:', Array.from(students));
    } else if (selectedSubjectId !== 'ALL') {
      // Filter by subject and marks data
      console.log('📊 Filtering students by subject:', selectedSubjectId);
      const uniqueStudentIds = new Set();
      rawMarksData.forEach(mark => {
        if (mark.subject_id === selectedSubjectId && mark.student_id) {
          uniqueStudentIds.add(mark.student_id);
        }
      });
      
      console.log('📊 Unique student IDs from marks:', Array.from(uniqueStudentIds));
      console.log('📊 All students available:', allStudents);
      
      allStudents.forEach(student => {
        if (uniqueStudentIds.has(student.id)) {
          students.add(JSON.stringify({ id: student.id, name: student.name || student.username || 'Unknown Student' }));
        }
      });
      
      console.log('📊 Students added to dropdown:', Array.from(students));
    } else {
      console.log('📊 No class or subject selected, showing only ALL');
    }

    return {
      availableCourses: Array.from(courses).map(c => c === 'ALL' ? 'ALL' : JSON.parse(c)),
      availableLevels: Array.from(levels).map(l => l === 'ALL' ? 'ALL' : JSON.parse(l)),
      availableProgrammes: Array.from(programmes).map(p => p === 'ALL' ? 'ALL' : JSON.parse(p)),
      availableBatches: Array.from(batches).map(b => b === 'ALL' ? 'ALL' : JSON.parse(b)),
      availableClasses: Array.from(classes).map(c => c === 'ALL' ? 'ALL' : JSON.parse(c)),
      availableSubjects: Array.from(subjects).map(s => s === 'ALL' ? 'ALL' : JSON.parse(s)),
      availableStudents: Array.from(students).map(s => s === 'ALL' ? 'ALL' : JSON.parse(s))
    };
  }, [institutionCourses, allCourses, allLevels, allProgrammes, allBatches, allClasses, allSubjects, allStudents, rawMarksData, selectedInstituteId, selectedCourseId, selectedLevelId, selectedBatchId, selectedClassId, selectedSubjectId]);

  // Calculate overall summary - use marks data for metrics
  const overallSummary = useMemo(() => {
    const dataToUse = processedMarksData || processedData;
    const totalStudents = dataToUse.reduce((sum, d) => sum + d.totalStudents, 0);
    const totalBatches = dataToUse.reduce((sum, d) => sum + d.totalBatches, 0);
    const totalSubjects = dataToUse.reduce((sum, d) => sum + d.totalSubjects, 0);
    const avgMarks = dataToUse.reduce((sum, d) => sum + d.avgMarks, 0) / (dataToUse.length || 1);
    
    // Calculate attendance from attendance data separately
    let filteredAttendance = rawAttendanceData;
    if (selectedInstituteId !== 'ALL') {
      filteredAttendance = filteredAttendance.filter(a => a.institute_id === selectedInstituteId);
      if (selectedCourseId !== 'ALL') {
        filteredAttendance = filteredAttendance.filter(a => a.course_id === selectedCourseId);
        if (selectedLevelId !== 'ALL') {
          filteredAttendance = filteredAttendance.filter(a => a.level_id === selectedLevelId);
          if (selectedProgrammeId !== 'ALL') {
            filteredAttendance = filteredAttendance.filter(a => a.programme_id === selectedProgrammeId);
          }
          if (selectedBatchId !== 'ALL') {
            filteredAttendance = filteredAttendance.filter(a => a.batch_id === selectedBatchId);
            if (selectedClassId !== 'ALL') {
              filteredAttendance = filteredAttendance.filter(a => a.class_id === selectedClassId);
            }
          }
        }
      }
    }
    const totalPresent = filteredAttendance.reduce((sum, a) => sum + (a.present_days || 0), 0);
    const totalDays = filteredAttendance.reduce((sum, a) => sum + (a.total_days || 0), 0);
    const avgAttendance = totalDays > 0 ? Math.round((totalPresent / totalDays) * 100) : 0;
    
    const totalPassed = dataToUse.reduce((sum, d) => sum + d.passedCount, 0);
    const totalFailed = dataToUse.reduce((sum, d) => sum + d.failedCount, 0);

    return {
      totalStudents: Math.max(totalStudents, 0),
      totalBatches: Math.max(totalBatches, 0),
      totalSubjects: Math.max(totalSubjects, 0),
      avgMarks: Math.round(avgMarks) || 0,
      avgAttendance: avgAttendance,
      totalPassed,
      totalFailed,
      passRate: (totalPassed + totalFailed) > 0 ? Math.round((totalPassed / (totalPassed + totalFailed)) * 100) : 0,
      hasAttendance: avgAttendance > 0
    };
  }, [processedData, processedMarksData, rawAttendanceData, selectedInstituteId, selectedCourseId, selectedLevelId, selectedProgrammeId, selectedBatchId, selectedClassId]);

  // Chart data

  const chartMarksData = useMemo(() => {
    return processedData.map((d, index) => ({
      name: d.name,
      'Avg Marks': d.avgMarks,
      'Pass Rate (%)': d.passRate,
      color: getColorForIndex(index)
    }));
  }, [processedData]);

  // Separate processing for attendance data with correct grouping
  const attendanceProcessedData = useMemo(() => {
    let filteredAttendance = rawAttendanceData;
    let attendanceGroupBy = 'institution';

    // Apply filters and determine grouping based on requirements:
    // All institutions -> institution
    // Course selected -> level
    // Level selected -> programme
    // Batch selected -> class
    // Class selected -> student

    if (selectedInstituteId !== 'ALL') {
      filteredAttendance = filteredAttendance.filter(a => a.institute_id === selectedInstituteId);
      attendanceGroupBy = 'course';
      
      if (selectedCourseId !== 'ALL') {
        filteredAttendance = filteredAttendance.filter(a => a.course_id === selectedCourseId);
        attendanceGroupBy = 'level'; // Course selected -> group by level
        
        if (selectedLevelId !== 'ALL') {
          filteredAttendance = filteredAttendance.filter(a => a.level_id === selectedLevelId);
          attendanceGroupBy = 'programme'; // Level selected -> group by programme
          
          if (selectedProgrammeId !== 'ALL') {
            filteredAttendance = filteredAttendance.filter(a => a.programme_id === selectedProgrammeId);
            attendanceGroupBy = 'batch';
          }
          
          if (selectedBatchId !== 'ALL') {
            filteredAttendance = filteredAttendance.filter(a => a.batch_id === selectedBatchId);
            attendanceGroupBy = 'class'; // Batch selected -> group by class
            
            if (selectedClassId !== 'ALL') {
              filteredAttendance = filteredAttendance.filter(a => a.class_id === selectedClassId);
              attendanceGroupBy = 'student'; // Class selected -> group by student
              
              if (selectedStudentId !== 'ALL') {
                filteredAttendance = filteredAttendance.filter(a => a.student_id === selectedStudentId);
                attendanceGroupBy = 'student';
              }
            }
          }
        }
      }
    } else {
      // All institutions selected -> group by institution
      attendanceGroupBy = 'institution';
    }

    const referenceData = {
      institutions,
      courses: allCourses,
      levels: allLevels,
      batches: allBatches,
      classes: allClasses,
      subjects: allSubjects,
      students: allStudents,
      programmes: allProgrammes,
    };

    return processReportData([], filteredAttendance, attendanceGroupBy, referenceData);
  }, [rawAttendanceData, institutions, allCourses, allLevels, allBatches, allClasses, allSubjects, allStudents, allProgrammes, selectedInstituteId, selectedCourseId, selectedLevelId, selectedProgrammeId, selectedBatchId, selectedClassId, selectedStudentId]);

  const chartAttendanceData = useMemo(() => {
    // Always use attendance-specific processed data
    return attendanceProcessedData.map((d, index) => ({
      name: d.name,
      'Attendance (%)': d.attendanceRate,
      color: getColorForIndex(index)
    }));
  }, [attendanceProcessedData]);

  const passFailPieData = [
    { name: 'Passed', value: overallSummary.totalPassed },
    { name: 'Failed', value: overallSummary.totalFailed }
  ].filter(d => d.value > 0);

  // Filter handlers
  const clearCourseFilter = useCallback(() => {
    setSelectedCourseId('ALL');
    setSelectedLevelId('ALL');
    setSelectedBatchId('ALL');
    setSelectedClassId('ALL');
    setSelectedSubjectId('ALL');
    setSelectedStudentId('ALL');
  }, []);

  const clearLevelFilter = useCallback(() => {
    setSelectedLevelId('ALL');
    setSelectedProgrammeId('ALL');
    setSelectedBatchId('ALL');
    setSelectedClassId('ALL');
    setSelectedSubjectId('ALL');
    setSelectedStudentId('ALL');
  }, []);

  const clearProgrammeFilter = useCallback(() => {
    setSelectedProgrammeId('ALL');
    setSelectedBatchId('ALL');
    setSelectedClassId('ALL');
    setSelectedSubjectId('ALL');
    setSelectedStudentId('ALL');
  }, []);

  const clearBatchFilter = useCallback(() => {
    setSelectedBatchId('ALL');
    setSelectedClassId('ALL');
    setSelectedSubjectId('ALL');
    setSelectedStudentId('ALL');
  }, []);

  const clearClassFilter = useCallback(() => {
    setSelectedClassId('ALL');
    setSelectedSubjectId('ALL');
    setSelectedStudentId('ALL');
  }, []);

  const clearSubjectFilter = useCallback(() => {
    setSelectedSubjectId('ALL');
    setSelectedStudentId('ALL');
  }, []);

  const clearStudentFilter = useCallback(() => {
    setSelectedStudentId('ALL');
  }, []);

  const instituteOptions = [
    { id: 'ALL', name: 'All My Institutes (Comparison View)' },
    ...institutions.map(inst => ({
      id: inst.id,
      name: inst.institute_name
    }))
  ];

  const isAllInstitutes = selectedInstituteId === 'ALL';
  const isAllCourses = selectedCourseId === 'ALL';
  const isAllLevels = selectedLevelId === 'ALL';
  const isAllProgrammes = selectedProgrammeId === 'ALL';
  const isAllBatches = selectedBatchId === 'ALL';
  const isAllClasses = selectedClassId === 'ALL';
  const isAllSubjects = selectedSubjectId === 'ALL';
  const isAllStudents = selectedStudentId === 'ALL';

  if (!loadingAdmin && adminInstitutionIds.length === 0) {
    return (
      <div className="SARA_dashboard-container">
        <h1 className="SARA_dashboard-title">Reports (Limited Scope)</h1>
        <p style={{ padding: '1rem', color: '#666' }}>No institutions assigned. Contact Super Admin to get access.</p>
      </div>
    );
  }

  if (loadingAdmin) {
    return (
      <div className="SARA_dashboard-container">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="SARA_dashboard-container">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <p>Loading report data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="SARA_dashboard-container">
        <div className="error-message" style={{ padding: '20px', color: 'red' }}>
          Error loading reports: {error}
        </div>
      </div>
    );
  }

  return (
    <div className="SARA_dashboard-container" ref={analyticsRef}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 className="SARA_dashboard-title">Reports (Limited Scope)</h1>
        <button
          className="sara-export-btn"
          onClick={exportAnalyticsAsPDF}
          style={{
            backgroundColor: '#e91e63',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            padding: '10px 20px',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'background-color 0.2s',
            marginLeft: 'auto'
          }}
          onMouseEnter={e => e.target.style.backgroundColor = '#c2185b'}
          onMouseLeave={e => e.target.style.backgroundColor = '#e91e63'}
        >
          Export as PDF
        </button>
      </div>

      {/* FILTER BOX */}
      <div className="SARA_filter-box">
        <div className="SARA_filter-row">
          {/* 1. Institute Filter */}
          <div className="SARA_filter-group">
            <label htmlFor="institute-select" className="SARA_filter-label">Institute:</label>
            <select
              id="institute-select"
              value={selectedInstituteId}
              onChange={(e) => {
                setSelectedInstituteId(e.target.value);
                clearCourseFilter();
              }}
              className="SARA_filter-select"
            >
              {instituteOptions.map(inst => (
                <option key={inst.id} value={inst.id}>{inst.name}</option>
              ))}
            </select>
          </div>

          {/* 2. Course Filter */}
          {!isAllInstitutes && (
            <div className="SARA_filter-group">
              <label htmlFor="course-select" className="SARA_filter-label">Course:</label>
              <select
                id="course-select"
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  clearLevelFilter();
                }}
                className="SARA_filter-select"
              >
                {availableCourses.map(course => (
                  <option key={course === 'ALL' ? 'ALL' : course.id} value={course === 'ALL' ? 'ALL' : course.id}>
                    {course === 'ALL' ? 'All Courses' : `${course.code} - ${course.name}`}
                  </option>
                ))}
              </select>
              {!isAllCourses && (
                <button className="SARA_clear-button" onClick={clearCourseFilter} title="Clear Course Filter">
                  &times;
                </button>
              )}
            </div>
          )}

          {/* 3. Level Filter */}
          {!isAllInstitutes && !isAllCourses && (
            <div className="SARA_filter-group">
              <label htmlFor="level-select" className="SARA_filter-label">Level:</label>
              <select
                id="level-select"
                value={selectedLevelId}
                onChange={(e) => {
                  setSelectedLevelId(e.target.value);
                  clearProgrammeFilter();
                }}
                className="SARA_filter-select"
              >
                {availableLevels.map(level => (
                  <option key={level === 'ALL' ? 'ALL' : level.id} value={level === 'ALL' ? 'ALL' : level.id}>
                    {level === 'ALL' ? 'All Levels' : level.name}
                  </option>
                ))}
              </select>
              {!isAllLevels && (
                <button className="SARA_clear-button" onClick={clearLevelFilter} title="Clear Level Filter">
                  &times;
                </button>
              )}
            </div>
          )}

          {/* 4. Programme Filter */}
          {!isAllInstitutes && !isAllCourses && !isAllLevels && (
            <div className="SARA_filter-group">
              <label htmlFor="programme-select" className="SARA_filter-label">Programme:</label>
              <select
                id="programme-select"
                value={selectedProgrammeId}
                onChange={(e) => {
                  setSelectedProgrammeId(e.target.value);
                  clearBatchFilter();
                }}
                className="SARA_filter-select"
              >
                {availableProgrammes.map(programme => (
                  <option key={programme === 'ALL' ? 'ALL' : programme.id} value={programme === 'ALL' ? 'ALL' : programme.id}>
                    {programme === 'ALL' ? 'All Programmes' : programme.name}
                  </option>
                ))}
              </select>
              {!isAllProgrammes && (
                <button className="SARA_clear-button" onClick={clearProgrammeFilter} title="Clear Programme Filter">
                  &times;
                </button>
              )}
            </div>
          )}

          {/* 5. Batch Filter */}
          {!isAllInstitutes && !isAllCourses && !isAllLevels && (isAllProgrammes || selectedProgrammeId !== 'ALL') && (
            <div className="SARA_filter-group">
              <label htmlFor="batch-select" className="SARA_filter-label">Batch:</label>
              <select
                id="batch-select"
                value={selectedBatchId}
                onChange={(e) => {
                  setSelectedBatchId(e.target.value);
                  clearClassFilter();
                }}
                className="SARA_filter-select"
              >
                {availableBatches.map(batch => (
                  <option key={batch === 'ALL' ? 'ALL' : batch.id} value={batch === 'ALL' ? 'ALL' : batch.id}>
                    {batch === 'ALL' ? 'All Batches' : batch.name}
                  </option>
                ))}
              </select>
              {!isAllBatches && (
                <button className="SARA_clear-button" onClick={clearBatchFilter} title="Clear Batch Filter">
                  &times;
                </button>
              )}
            </div>
          )}

          {/* 6. Class Filter */}
          {!isAllInstitutes && !isAllCourses && !isAllLevels && !isAllBatches && (
            <div className="SARA_filter-group">
              <label htmlFor="class-select" className="SARA_filter-label">Class:</label>
              <select
                id="class-select"
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  clearSubjectFilter();
                }}
                className="SARA_filter-select"
              >
                {availableClasses.map(cls => (
                  <option key={cls === 'ALL' ? 'ALL' : cls.id} value={cls === 'ALL' ? 'ALL' : cls.id}>
                    {cls === 'ALL' ? 'All Classes' : cls.name}
                  </option>
                ))}
              </select>
              {!isAllClasses && (
                <button className="SARA_clear-button" onClick={clearClassFilter} title="Clear Class Filter">
                  &times;
                </button>
              )}
            </div>
          )}

          {/* 7. Subject Filter */}
          {!isAllInstitutes && !isAllClasses && (
            <div className="SARA_filter-group">
              <label htmlFor="subject-select" className="SARA_filter-label">Subject:</label>
              <select
                id="subject-select"
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  clearStudentFilter();
                }}
                className="SARA_filter-select"
              >
                {availableSubjects.map(subject => (
                  <option key={subject === 'ALL' ? 'ALL' : subject.id} value={subject === 'ALL' ? 'ALL' : subject.id}>
                    {subject === 'ALL' ? 'All Subjects' : subject.name}
                  </option>
                ))}
              </select>
              {!isAllSubjects && (
                <button className="SARA_clear-button" onClick={clearSubjectFilter} title="Clear Subject Filter">
                  &times;
                </button>
              )}
            </div>
          )}

          {/* 8. Student Filter */}
          {!isAllInstitutes && !isAllClasses && (
            <div className="SARA_filter-group">
              <label htmlFor="student-select" className="SARA_filter-label">Student:</label>
              <select
                id="student-select"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="SARA_filter-select"
              >
                {availableStudents.map(student => (
                  <option key={student === 'ALL' ? 'ALL' : student.id} value={student === 'ALL' ? 'ALL' : student.id}>
                    {student === 'ALL' ? 'All Students' : student.name}
                  </option>
                ))}
              </select>
              {!isAllStudents && (
                <button className="SARA_clear-button" onClick={clearStudentFilter} title="Clear Student Filter">
                  &times;
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="SARA_two-column-grid">
        <div className="SARA_chart-card">
          <h3 className="SARA_card-title">1. Overall Aggregated Metrics</h3>
          <p className="SARA_card-subtitle">Summary indicators based on currently filtered data</p>
          <div className="SARA_summary-metrics-row">
            <div>
              <div className="SARA_summary-value SARA_marks-value">{overallSummary.avgMarks}</div>
              <div className="SARA_summary-label">Avg Marks</div>
            </div>
            {overallSummary.hasAttendance && (
              <div>
                <div className="SARA_summary-value SARA_attendance-value">{overallSummary.avgAttendance}%</div>
                <div className="SARA_summary-label">Avg Attendance</div>
              </div>
            )}
            <div>
              <div className="SARA_summary-value SARA_students-value">{overallSummary.totalStudents}</div>
              <div className="SARA_summary-label">Total Students</div>
            </div>
          </div>
        </div>

        <div className="SARA_chart-card">
          <h3 className="SARA_card-title">2. Overall Passed vs Failed Students</h3>
          <p className="SARA_card-subtitle">Pass rate: {overallSummary.passRate}%</p>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={passFailPieData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={90}
                dataKey="value"
                labelLine={false}
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
              >
                {passFailPieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `${value} Students`} />
              <Legend layout="horizontal" align="center" verticalAlign="bottom" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* HORIZONTAL CHARTS */}
      <div className={`SARA_horizontal-report-grid${(selectedClassId !== 'ALL' && selectedSubjectId === 'ALL' && selectedStudentId === 'ALL') ? ' SARA_centered-chart' : ''}`}> 
        <div className="SARA_chart-card" id="marks-report-chart">
          <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center' }}>
            <h3 className="SARA_card-title">3. Marks & Pass Rate Report</h3>
          </div>
          <p className="SARA_card-subtitle">Grouped by {groupByLevel}</p>
          <ResponsiveContainer width="100%" height={chartMarksData.length > 20 ? 400 : 280}>
            <BarChart data={chartMarksData} margin={{ top: 10, right: 30, left: 20, bottom: chartMarksData.length > 20 ? 100 : 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
              <XAxis 
                dataKey="name" 
                angle={chartMarksData.length > 20 ? -90 : -45} 
                textAnchor={chartMarksData.length > 20 ? 'end' : 'end'} 
                height={chartMarksData.length > 20 ? 120 : 80} 
                style={{ fontSize: chartMarksData.length > 20 ? '9px' : '11px' }}
                interval={chartMarksData.length > 50 ? 2 : 0}
              />
              <YAxis label={{ value: 'Marks', angle: -90, position: 'insideLeft' }} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #ccc', borderRadius: '4px' }}
                cursor={{ fill: 'rgba(233, 30, 99, 0.1)' }}
              />
              <Legend />
              <Bar dataKey="Avg Marks" radius={[4, 4, 0, 0]}>
                {chartMarksData.map((entry, index) => (
                  <Cell key={`cell-avg-marks-${index}`} fill={entry.color} />
                ))}
              </Bar>
              <Bar dataKey="Pass Rate (%)" radius={[4, 4, 0, 0]}>
                {chartMarksData.map((entry, index) => (
                  <Cell key={`cell-pass-rate-${index}`} fill={entry.color} opacity={0.7} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Show Attendance Report - always visible, data filtered by selected class */}
        <div className="SARA_chart-card">
            <h3 className="SARA_card-title">4. Attendance Report</h3>
            <p className="SARA_card-subtitle">
              Grouped by {
                selectedClassId !== 'ALL' ? 'student' :
                selectedBatchId !== 'ALL' ? 'class' :
                selectedProgrammeId !== 'ALL' ? 'programme' :
                selectedLevelId !== 'ALL' ? 'programme' :
                selectedCourseId !== 'ALL' ? 'level' :
                selectedInstituteId !== 'ALL' ? 'course' :
                'institution'
              }
            </p>
            <ResponsiveContainer width="100%" height={chartAttendanceData.length > 20 ? 400 : 280}>
              <BarChart data={chartAttendanceData} margin={{ top: 10, right: 30, left: 20, bottom: chartAttendanceData.length > 20 ? 100 : 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                <XAxis 
                  dataKey="name" 
                  angle={chartAttendanceData.length > 20 ? -90 : -45} 
                  textAnchor={chartAttendanceData.length > 20 ? 'end' : 'end'} 
                  height={chartAttendanceData.length > 20 ? 120 : 80} 
                  style={{ fontSize: chartAttendanceData.length > 20 ? '9px' : '11px' }}
                  interval={chartAttendanceData.length > 50 ? 2 : 0}
                />
                <YAxis label={{ value: 'Rate (%)', angle: -90, position: 'insideLeft' }} domain={[0, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #ccc', borderRadius: '4px' }}
                  cursor={{ fill: 'rgba(255, 152, 0, 0.1)' }}
                />
                <Legend />
                <Bar dataKey="Attendance (%)" radius={[4, 4, 0, 0]}>
                  {chartAttendanceData.map((entry, index) => (
                    <Cell key={`cell-attendance-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
      </div>
    </div>
  );
};

export default Ad_ReportsAnalytics;

