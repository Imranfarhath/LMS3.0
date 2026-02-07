import React, { useState, useMemo, useCallback, useEffect } from 'react';
import '../../Styles/SuperAdmin/AttendanceManagement.css';
import DynamicTable from '../Reusable/DynamicTable';
import * as XLSX from 'xlsx';

import { getAllAttendance } from '../../api/attendanceApi';
import { getAllInstitutions } from '../../api/institutionsApi';
import { getAllClasses, getClassesByTeacher } from '../../api/classesApi';
import { getCoursesByInstitution } from '../../api/coursesApi';
import { getLevelsByCourse } from '../../api/levelsApi';
import { getProgrammesByCourseLevel } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { supabase } from '../../config/supabaseClient';

const ATTENDANCE_COLUMNS = ['rollno', 'name', 'course', 'level', 'programme', 'batch', 'class', 'total_days', 'present_days', 'half_days', 'absent_days', 'attendance_percentage'];
const DISPLAY_AT_FIXED_RIGHT = ['actions'];

const TeacherAttendanceManagement = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData?.user_id;

    const [teacherClasses, setTeacherClasses] = useState([]);
    const [loadingTeacher, setLoadingTeacher] = useState(true);

    const [attendanceData, setAttendanceData] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(false);
    const [editingAttendanceId, setEditingAttendanceId] = useState(null);
    const [editFormData, setEditFormData] = useState({ total_days: '', present_days: '', half_days: '', absent_days: '' });

    const [institutions, setInstitutions] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);
    const [classes, setClasses] = useState([]);

    const [activeFilters, setActiveFilters] = useState({
        institution: '',
        course: '',
        level: '',
        programme: '',
        batch: '',
        class: ''
    });

    const teacherClassIds = useMemo(() => new Set((teacherClasses || []).map((c) => c.id)), [teacherClasses]);

    // Load teacher's assigned classes
    useEffect(() => {
        let cancelled = false;
        setLoadingTeacher(true);
        getClassesByTeacher(currentUserId)
            .then(({ data, error }) => {
                if (cancelled) return;
                if (!error && Array.isArray(data)) setTeacherClasses(data);
                else setTeacherClasses([]);
            })
            .catch((e) => {
                if (!cancelled) {
                    console.error('Error loading teacher classes:', e);
                    setTeacherClasses([]);
                }
            })
            .finally(() => { if (!cancelled) setLoadingTeacher(false); });
        return () => { cancelled = true; };
    }, [currentUserId]);

    // Fetch attendance and hierarchy (only for assigned classes)
    const fetchInitialData = useCallback(async () => {
        if (teacherClasses.length === 0) {
            setAttendanceData([]);
            setInstitutions([]);
            return;
        }
        setLoading(true);
        try {
            const ids = teacherClasses.map((c) => c.id);
            const [insData, attData] = await Promise.all([
                getAllInstitutions(),
                getAllAttendance({})
            ]);
            if (insData.error) throw new Error(insData.error?.message);
            if (attData.error) throw new Error(attData.error?.message);

            const allAtt = attData.data || [];
            const filteredAtt = allAtt.filter((att) => att.class_id && ids.includes(att.class_id));
            setAttendanceData(filteredAtt);

            const instIds = [...new Set(teacherClasses.map((c) => c.institute_id).filter(Boolean))];
            const allInst = insData.data || [];
            setInstitutions(allInst.filter((i) => instIds.includes(i.id)));
        } catch (err) {
            console.error('Error fetching data:', err.message);
            setAttendanceData([]);
        } finally {
            setLoading(false);
        }
    }, [teacherClasses]);

    useEffect(() => {
        if (loadingTeacher || teacherClasses.length === 0) {
            if (!loadingTeacher) {
                setAttendanceData([]);
                setInstitutions([]);
            }
            return;
        }
        fetchInitialData();
    }, [loadingTeacher, teacherClasses, fetchInitialData]);

    // Cascade: courses for selected institution (only from teacher's classes)
    useEffect(() => {
        if (!activeFilters.institution || teacherClasses.length === 0) {
            setCourses([]);
            return;
        }
        const classCourseIds = [...new Set(teacherClasses.filter((c) => c.institute_id === activeFilters.institution).map((c) => c.course_id).filter(Boolean))];
        if (classCourseIds.length === 0) { setCourses([]); return; }
        getCoursesByInstitution(activeFilters.institution).then(({ data, error }) => {
            if (error) setCourses([]);
            else setCourses((data || []).filter((c) => classCourseIds.includes(c.id)));
        });
    }, [activeFilters.institution, teacherClasses]);

    // Cascade: levels for selected course (only from teacher's classes)
    useEffect(() => {
        if (!activeFilters.course || teacherClasses.length === 0) {
            setLevels([]);
            return;
        }
        const classLevelIds = [...new Set(teacherClasses.filter((c) => c.course_id === activeFilters.course).map((c) => c.level_id).filter(Boolean))];
        if (classLevelIds.length === 0) { setLevels([]); return; }
        getLevelsByCourse(activeFilters.course).then(({ data, error }) => {
            if (error) setLevels([]);
            else setLevels((data || []).filter((l) => classLevelIds.includes(l.id)));
        });
    }, [activeFilters.course, teacherClasses]);

    // Cascade: programmes for selected course + level (only from teacher's classes; programme from batch)
    useEffect(() => {
        if (!activeFilters.course || !activeFilters.level || teacherClasses.length === 0) {
            setProgrammes([]);
            return;
        }
        const batchIds = [...new Set(teacherClasses.filter((c) => c.course_id === activeFilters.course && c.level_id === activeFilters.level).map((c) => c.batch_id).filter(Boolean))];
        if (batchIds.length === 0) { setProgrammes([]); return; }
        Promise.all([
            getProgrammesByCourseLevel(activeFilters.course, activeFilters.level),
            getAllBatches()
        ]).then(([progRes, batchRes]) => {
            if (progRes.error) { setProgrammes([]); return; }
            const batchesList = batchRes.data || [];
            const programmeIds = [...new Set(batchesList.filter((b) => batchIds.includes(b.id)).map((b) => b.programme_id).filter(Boolean))];
            setProgrammes((progRes.data || []).filter((p) => programmeIds.includes(p.id)));
        });
    }, [activeFilters.course, activeFilters.level, teacherClasses]);

    // Batches for selected programme (only from teacher's classes)
    useEffect(() => {
        if (!activeFilters.programme && !activeFilters.level) {
            setBatches([]);
            return;
        }
        getAllBatches().then(({ data, error }) => {
            if (error) { setBatches([]); return; }
            let list = data || [];
            const teacherBatchIds = [...new Set(teacherClasses.map((c) => c.batch_id).filter(Boolean))];
            list = list.filter((b) => teacherBatchIds.includes(b.id));
            if (activeFilters.programme) list = list.filter((b) => b.programme_id === activeFilters.programme);
            setBatches(list);
        });
    }, [activeFilters.programme, teacherClasses]);

    // Classes for selected batch (only from teacher's classes)
    useEffect(() => {
        if (!activeFilters.batch || teacherClasses.length === 0) {
            setClasses([]);
            return;
        }
        const teacherBatchClasses = teacherClasses.filter((c) => c.batch_id === activeFilters.batch);
        setClasses(teacherBatchClasses);
    }, [activeFilters.batch, teacherClasses]);

    const columnDisplayNameMap = useMemo(() => ({
        rollno: 'Roll No',
        name: 'Student Name',
        total_days: 'Total Days',
        present_days: 'Present',
        half_days: 'Half Day',
        absent_days: 'Absent',
        attendance_percentage: 'Attendance %'
    }), []);

    const attendanceFilterDefinitions = useMemo(() => {
        const defs = {};
        defs.institution = [
            { value: '', label: 'All Institution' },
            ...institutions.map((inst) => ({ value: inst.id, label: inst.institute_name }))
        ];
        defs.course = [
            { value: '', label: 'All Course' },
            ...courses.map((c) => ({ value: c.id, label: c.course_name }))
        ];
        defs.level = [
            { value: '', label: 'All Level' },
            ...levels.map((l) => ({ value: l.id, label: l.level_name }))
        ];
        defs.programme = [
            { value: '', label: 'All Programme' },
            ...programmes.map((p) => ({ value: p.id, label: p.programme_name }))
        ];
        defs.batch = [
            { value: '', label: 'All Batch' },
            ...batches.map((b) => ({ value: b.id, label: b.batch_name }))
        ];
        defs.class = [
            { value: '', label: 'All Class' },
            ...classes.map((cls) => ({ value: cls.id, label: cls.class_name }))
        ];
        return defs;
    }, [institutions, courses, levels, programmes, batches, classes]);

    const areAllFiltersSelected = useMemo(() => {
        return ['institution', 'course', 'level', 'programme', 'batch', 'class'].every(
            (key) => activeFilters[key] && activeFilters[key] !== ''
        );
    }, [activeFilters]);

    const handleFilterChange = useCallback((key, value) => {
        setActiveFilters((prev) => {
            const updated = { ...prev, [key]: value };
            if (key === 'institution') {
                updated.course = '';
                updated.level = '';
                updated.programme = '';
                updated.batch = '';
                updated.class = '';
            } else if (key === 'course') {
                updated.level = '';
                updated.programme = '';
                updated.batch = '';
                updated.class = '';
            } else if (key === 'level') {
                updated.programme = '';
                updated.batch = '';
                updated.class = '';
            } else if (key === 'programme') {
                updated.batch = '';
                updated.class = '';
            } else if (key === 'batch') {
                updated.class = '';
            }
            return updated;
        });
    }, []);

    const handleSearchChange = useCallback((query) => {
        setSearchQuery(query);
    }, []);

    const handleDataImport = useCallback(async (importedData) => {
        if (!importedData?.length) {
            alert('No data found in the uploaded file');
            return;
        }
        if (!areAllFiltersSelected) {
            alert('Please select all filters (Institution, Course, Level, Programme, Batch, Class) before importing');
            return;
        }
        const selectedClass = classes.find((c) => c.id === activeFilters.class);
        const selectedBatch = batches.find((b) => b.id === activeFilters.batch);
        const selectedInstitution = institutions.find((i) => i.id === activeFilters.institution);
        const selectedCourse = courses.find((c) => c.id === activeFilters.course);
        const selectedLevel = levels.find((l) => l.id === activeFilters.level);
        const selectedProgramme = programmes.find((p) => p.id === activeFilters.programme);

        if (!selectedClass || !selectedBatch || !selectedInstitution || !selectedCourse || !selectedLevel || !selectedProgramme) {
            alert('Could not find matching IDs for selected filters');
            return;
        }
        if (!teacherClassIds.has(selectedClass.id)) {
            alert('You can only import attendance for a class assigned to you.');
            return;
        }

        const metadata = {
            class_id: selectedClass.id,
            batch_id: selectedBatch.id,
            institute_id: selectedInstitution.id,
            course_id: selectedCourse.id,
            level_id: selectedLevel.id,
            programme_id: selectedProgramme.id,
            marked_by: currentUserId
        };

        try {
            setLoading(true);
            let successCount = 0;
            let failedCount = 0;
            const errors = [];

            for (const row of importedData) {
                try {
                    const rollNumber = row['Roll Number'] || row.rollnumber || row['roll_number'];
                    if (!rollNumber) {
                        errors.push(`Row ${importedData.indexOf(row) + 1}: Missing roll number`);
                        failedCount++;
                        continue;
                    }

                    const { data: studentData, error: studentError } = await supabase
                        .from('students')
                        .select('id, roll_number, class_id')
                        .eq('roll_number', rollNumber)
                        .single();

                    if (studentError || !studentData) {
                        errors.push(`Row ${importedData.indexOf(row) + 1}: Roll number "${rollNumber}" not found`);
                        failedCount++;
                        continue;
                    }
                    if (studentData.class_id !== selectedClass.id) {
                        errors.push(`Row ${importedData.indexOf(row) + 1}: Roll number "${rollNumber}" belongs to another class`);
                        failedCount++;
                        continue;
                    }

                    let totalDays = 0, presentDays = 0, absentDays = 0, halfDays = 0;
                    for (const [key, value] of Object.entries(row)) {
                        if (key.toLowerCase().includes('roll') || !value) continue;
                        const status = String(value).toUpperCase();
                        totalDays++;
                        if (status === 'P') presentDays++;
                        else if (status === 'A') absentDays++;
                        else if (status === 'H') halfDays++;
                    }

                    const { data: existing } = await supabase
                        .from('attendance_summary')
                        .select('*')
                        .eq('student_id', studentData.id)
                        .eq('class_id', selectedClass.id)
                        .maybeSingle();

                    const newTotalDays = (existing?.total_days || 0) + totalDays;
                    const newPresentDays = (existing?.present_days || 0) + presentDays;
                    const newHalfDays = (existing?.half_days || 0) + halfDays;
                    const attendancePercentage = newTotalDays > 0 ? ((newPresentDays + newHalfDays * 0.5) / newTotalDays) * 100 : 0;

                    const attendanceRecord = {
                        student_id: studentData.id,
                        class_id: selectedClass.id,
                        batch_id: selectedBatch.id,
                        institute_id: selectedInstitution.id,
                        course_id: selectedCourse.id,
                        level_id: selectedLevel.id,
                        programme_id: selectedProgramme.id,
                        total_days: newTotalDays,
                        present_days: newPresentDays,
                        absent_days: (existing?.absent_days || 0) + absentDays,
                        half_days: newHalfDays,
                        attendance_percentage: parseFloat(attendancePercentage.toFixed(2)),
                        marked_by: metadata.marked_by
                    };

                    if (existing) {
                        await supabase.from('attendance_summary').update(attendanceRecord).eq('id', existing.id);
                    } else {
                        await supabase.from('attendance_summary').insert(attendanceRecord);
                    }
                    successCount++;
                } catch (e) {
                    errors.push(`Row ${importedData.indexOf(row) + 1}: ${e.message}`);
                    failedCount++;
                }
            }

            setLoading(false);
            if (errors.length > 0) {
                alert(`Import completed.\nSuccess: ${successCount}\nFailed: ${failedCount}\n\n${errors.slice(0, 5).join('\n')}${errors.length > 5 ? '\n...' : ''}`);
            } else {
                alert(`Import completed successfully! (${successCount} records)`);
            }
            fetchInitialData();
        } catch (err) {
            setLoading(false);
            alert('Upload failed: ' + err.message);
        }
    }, [areAllFiltersSelected, activeFilters, classes, batches, institutions, courses, levels, programmes, teacherClassIds, currentUserId, fetchInitialData]);

    const handleDownloadExcelFormat = useCallback(() => {
        const templateData = [
            { 'Roll Number': '00001', '2024-01-01': 'P', '2024-01-02': 'P', '2024-01-03': 'A', '2024-01-04': 'H', '2024-01-05': '' },
            { 'Roll Number': '00002', '2024-01-01': 'P', '2024-01-02': 'A', '2024-01-03': 'P', '2024-01-04': 'P', '2024-01-05': 'H' },
            { 'Roll Number': '00003', '2024-01-01': 'H', '2024-01-02': 'P', '2024-01-03': 'P', '2024-01-04': '', '2024-01-05': 'A' }
        ];
        const ws = XLSX.utils.json_to_sheet(templateData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Attendance Template');
        XLSX.writeFile(wb, 'attendance_upload_template.xlsx');
    }, []);

    const getFilteredAttendanceData = useMemo(() => {
        if (!attendanceData?.length) return [];
        let filtered = attendanceData;
        if (activeFilters.institution) filtered = filtered.filter((r) => r.institutions?.id === activeFilters.institution);
        if (activeFilters.course) filtered = filtered.filter((r) => r.courses?.id === activeFilters.course);
        if (activeFilters.level) filtered = filtered.filter((r) => r.levels?.id === activeFilters.level);
        if (activeFilters.programme) filtered = filtered.filter((r) => r.programmes?.id === activeFilters.programme);
        if (activeFilters.batch) filtered = filtered.filter((r) => r.batches?.id === activeFilters.batch);
        if (activeFilters.class) filtered = filtered.filter((r) => r.classes?.id === activeFilters.class);

        let data = filtered.map((record) => ({
            id: record.id,
            rollno: record.students?.roll_number || 'N/A',
            name: record.students?.Users?.full_name || record.students?.Users?.username || 'Unknown',
            course: record.courses?.course_name || 'N/A',
            level: record.levels?.level_name || 'N/A',
            programme: record.programmes?.programme_name || 'N/A',
            batch: record.batches?.batch_name || 'N/A',
            class: record.classes?.class_name || 'N/A',
            total_days: record.total_days || 0,
            present_days: record.present_days || 0,
            half_days: record.half_days || 0,
            absent_days: record.absent_days || 0,
            attendance_percentage: record.attendance_percentage ? `${parseFloat(record.attendance_percentage).toFixed(2)}%` : '0%'
        }));

        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            data = data.filter((s) => s.name.toLowerCase().includes(q) || String(s.rollno).toLowerCase().includes(q));
        }
        return data;
    }, [attendanceData, searchQuery, activeFilters]);

    const handleEditAttendance = useCallback((attendanceRecord) => {
        setEditingAttendanceId(attendanceRecord.id);
        setEditFormData({
            total_days: attendanceRecord.total_days,
            present_days: attendanceRecord.present_days,
            half_days: attendanceRecord.half_days,
            absent_days: attendanceRecord.absent_days
        });
    }, []);

    const handleSaveEdit = useCallback(async (attendanceId) => {
        try {
            setLoading(true);
            const totalDays = parseInt(editFormData.total_days, 10);
            const presentDays = parseInt(editFormData.present_days, 10);
            const halfDays = parseInt(editFormData.half_days, 10);
            const absentDays = parseInt(editFormData.absent_days, 10);
            if ([totalDays, presentDays, halfDays, absentDays].some((n) => isNaN(n) || n < 0)) {
                alert('Please enter valid non-negative numbers');
                return;
            }
            const attendancePercentage = totalDays > 0 ? ((presentDays + halfDays * 0.5) / totalDays) * 100 : 0;
            const { error } = await supabase
                .from('attendance_summary')
                .update({
                    total_days: totalDays,
                    present_days: presentDays,
                    half_days: halfDays,
                    absent_days: absentDays,
                    attendance_percentage: parseFloat(attendancePercentage.toFixed(2))
                })
                .eq('id', attendanceId);
            if (error) throw error;
            alert('Attendance updated successfully!');
            setEditingAttendanceId(null);
            setEditFormData({ total_days: '', present_days: '', half_days: '', absent_days: '' });
            await fetchInitialData();
        } catch (err) {
            alert('Error updating attendance: ' + err.message);
        } finally {
            setLoading(false);
        }
    }, [editFormData, fetchInitialData]);

    const handleCancelEdit = useCallback(() => {
        setEditingAttendanceId(null);
        setEditFormData({ total_days: '', present_days: '', half_days: '', absent_days: '' });
    }, []);

    const handleDeleteAttendance = useCallback(async (attendanceId) => {
        if (!window.confirm('Are you sure you want to delete this attendance record?')) return;
        try {
            setLoading(true);
            const { error } = await supabase.from('attendance_summary').delete().eq('id', attendanceId);
            if (error) throw error;
            alert('Attendance record deleted successfully!');
            await fetchInitialData();
        } catch (err) {
            alert('Error deleting attendance: ' + err.message);
        } finally {
            setLoading(false);
        }
    }, [fetchInitialData]);

    if (!loadingTeacher && teacherClasses.length === 0) {
        return (
            <div className="atm_wrapper">
                <div className="title-and-export-row">
                    <h1 className="atm_section-title">Attendance (My Classes)</h1>
                </div>
                <p style={{ padding: '1rem', color: '#666' }}>No classes assigned to you. Contact Admin to get class assignments.</p>
            </div>
        );
    }

    if (loadingTeacher) {
        return (
            <div className="atm_wrapper">
                <div className="title-and-export-row">
                    <h1 className="atm_section-title">Attendance (My Classes)</h1>
                </div>
                <p style={{ padding: '1rem' }}>Loading…</p>
            </div>
        );
    }

    return (
        <div className="atm_wrapper">
            <div className="title-and-export-row">
                <h1 className="atm_section-title">Attendance (My Classes)</h1>
            </div>
            <div className="attendance-table-container">
                <DynamicTable
                    data={getFilteredAttendanceData}
                    columnOrder={ATTENDANCE_COLUMNS}
                    columnDisplayNameMap={columnDisplayNameMap}
                    title="Attendance Summary"
                    userRole={userRole}
                    displayAtFixed={DISPLAY_AT_FIXED_RIGHT}
                    onExcelFormat={handleDownloadExcelFormat}
                    customDescription="View and update attendance for your assigned classes only. Upload Excel to update records."
                    filterDefinitions={attendanceFilterDefinitions}
                    activeFilters={activeFilters}
                    onFilterChange={handleFilterChange}
                    onSearch={handleSearchChange}
                    searchQuery={searchQuery}
                    onDataImported={areAllFiltersSelected ? handleDataImport : undefined}
                    onEditRow={handleEditAttendance}
                    onDeleteRow={handleDeleteAttendance}
                    editingRowId={editingAttendanceId}
                    editFormData={editFormData}
                    onEditFormChange={setEditFormData}
                    onSaveEdit={handleSaveEdit}
                    onCancelEdit={handleCancelEdit}
                />
            </div>
        </div>
    );
};

export default TeacherAttendanceManagement;
