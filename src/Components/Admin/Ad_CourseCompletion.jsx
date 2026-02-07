import React, { useState, useMemo, useCallback, useEffect } from 'react';
import DynamicTable from "../Reusable/DynamicTable";
import '../../Styles/SuperAdmin/CourseCompletion.css';

import { getCourseCompletionsByInstitution, updateCourseCompletionStatus } from '../../api/courseCompletionApi';
import { getAllInstitutions } from '../../api/institutionsApi';
import { getAllClasses } from '../../api/classesApi';
import { getAdminInstitutionIds } from '../../api/usersApi';
import { getAllProgrammes } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { getAllCourses, getCoursesByInstitution } from '../../api/coursesApi';
import { getAllLevels, getLevelsByCourse } from '../../api/levelsApi';
import { getAllSubjects } from '../../api/subjectsApi';

const Ad_CourseCompletion = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData?.user_id;

    const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
    const [loadingAdmin, setLoadingAdmin] = useState(true);

    const [completions, setCompletions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [institutions, setInstitutions] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);
    const [allClasses, setAllClasses] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [teachers, setTeachers] = useState([]);

    const [selectedSubjectId, setSelectedSubjectId] = useState(null);
    const [activeFilters, setActiveFilters] = useState({
        institution: '',
        course: '',
        level: '',
        programme: '',
        batch: '',
        class: ''
    });
    const [subjectSearchTerm, setSubjectSearchTerm] = useState('');
    const [completionListStatusFilter, setCompletionListStatusFilter] = useState('');
    // API-fetched options for cascade: courses for selected institution, levels for selected course (assigned institutions only)
    const [adminFilterCourses, setAdminFilterCourses] = useState([]);
    const [adminFilterLevels, setAdminFilterLevels] = useState([]);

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

    useEffect(() => {
        if (loadingAdmin || adminInstitutionIds.length === 0) return;
        const idSet = new Set(adminInstitutionIds.map((id) => String(id)));
        const fetchHierarchy = async () => {
            const [insRes, classesRes, teachersRes, subjectsRes, progRes, coursesRes, levelsRes, batchesRes] = await Promise.all([
                getAllInstitutions(),
                getAllClasses(),
                getAllTeachers(),
                getAllSubjects(),
                getAllProgrammes(),
                getAllCourses(),
                getAllLevels(),
                getAllBatches()
            ]);
            setInstitutions((insRes.data || []).filter((i) => idSet.has(String(i.id))));
            setAllClasses(classesRes.data || []);
            setTeachers(teachersRes.data || []);
            setSubjects(subjectsRes.data || []);
            setProgrammes(progRes.data || []);
            setCourses(coursesRes.data || []);
            setLevels(levelsRes.data || []);
            const batchList = (batchesRes.data || []).filter((b) => b.institute_id && idSet.has(String(b.institute_id)));
            setBatches(batchList);
        };
        fetchHierarchy();
    }, [loadingAdmin, adminInstitutionIds]);

    // Fetch completions for Admin: load per assigned institution so all created records show (for approve/reject)
    useEffect(() => {
        if (loadingAdmin || adminInstitutionIds.length === 0) {
            setCompletions([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        const idSet = new Set(adminInstitutionIds.map((id) => String(id)));
        Promise.all(adminInstitutionIds.map((instId) => getCourseCompletionsByInstitution(instId)))
            .then((results) => {
                const merged = [];
                const seen = new Set();
                results.forEach((result) => {
                    if (result.error) {
                        setError(result.error);
                        return;
                    }
                    (result.data || []).forEach((c) => {
                        if (c.id && !seen.has(c.id)) {
                            seen.add(c.id);
                            if (c.institution_id && idSet.has(String(c.institution_id))) merged.push(c);
                        }
                    });
                });
                setCompletions(merged);
                setError(null);
            })
            .catch((err) => {
                setError(err?.message || 'Failed to load completions');
                setCompletions([]);
            })
            .finally(() => setLoading(false));
    }, [loadingAdmin, adminInstitutionIds]);

    // Admin: when institution (assigned) is selected, fetch ALL courses for that institution (API)
    useEffect(() => {
        if (!activeFilters.institution || !institutions.length) {
            setAdminFilterCourses([]);
            return;
        }
        const inst = institutions.find((i) => i.institute_name === activeFilters.institution);
        if (!inst) {
            setAdminFilterCourses([]);
            return;
        }
        const instId = inst.id ?? inst.institution_id;
        getCoursesByInstitution(instId).then(({ data, error: err }) => {
            if (err) setAdminFilterCourses([]);
            else setAdminFilterCourses(data || []);
        });
    }, [activeFilters.institution, institutions]);

    // Admin: when course is selected, fetch ALL levels for that course (API)
    useEffect(() => {
        if (!activeFilters.course) {
            setAdminFilterLevels([]);
            return;
        }
        const course = adminFilterCourses.find((c) => c.course_name === activeFilters.course)
            || courses.find((c) => c.course_name === activeFilters.course);
        if (!course) {
            setAdminFilterLevels([]);
            return;
        }
        const courseId = course.id ?? course.course_id;
        getLevelsByCourse(courseId).then(({ data, error: err }) => {
            if (err) setAdminFilterLevels([]);
            else setAdminFilterLevels(data || []);
        });
    }, [activeFilters.course, adminFilterCourses, courses]);

    const adminIdSet = useMemo(() => new Set(adminInstitutionIds.map((id) => String(id))), [adminInstitutionIds]);

    const handleFilterChange = useCallback((column, value) => {
        setActiveFilters((prev) => {
            const next = { ...prev, [column]: value };
            if (column === 'institution') {
                next.course = '';
                next.level = '';
                next.programme = '';
                next.batch = '';
                next.class = '';
            } else if (column === 'course') {
                next.level = '';
                next.programme = '';
                next.batch = '';
                next.class = '';
            } else if (column === 'level') {
                next.programme = '';
                next.batch = '';
                next.class = '';
            } else if (column === 'programme') {
                next.batch = '';
                next.class = '';
            } else if (column === 'batch') {
                next.class = '';
            }
            return next;
        });
    }, []);

    // First table: institute, class, individual subjects (same structure as Teacher) — only admin's assigned institutions
    const subjectList = useMemo(() => {
        const norm = (v) => (v == null ? '' : String(v));
        let filteredClasses = (allClasses || []).filter((c) => c.institute_id && adminIdSet.has(norm(c.institute_id)));
        const selectedInst = activeFilters.institution ? institutions.find((i) => i.institute_name === activeFilters.institution) : null;
        const selectedCourse = activeFilters.course ? courses.find((c) => c.course_name === activeFilters.course) : null;
        const selectedLevel = activeFilters.level ? levels.find((l) => l.level_name === activeFilters.level) : null;
        const selectedProgramme = activeFilters.programme ? programmes.find((p) => p.programme_name === activeFilters.programme) : null;
        const selectedBatch = activeFilters.batch ? batches.find((b) => b.batch_name === activeFilters.batch) : null;
        if (selectedInst) filteredClasses = filteredClasses.filter((c) => c.institute_id === selectedInst.id);
        if (selectedCourse) filteredClasses = filteredClasses.filter((c) => c.course_id === selectedCourse.id);
        if (selectedLevel) filteredClasses = filteredClasses.filter((c) => c.level_id === selectedLevel.id);
        if (selectedProgramme) filteredClasses = filteredClasses.filter((c) => c.programme_id === selectedProgramme.id);
        if (selectedBatch) filteredClasses = filteredClasses.filter((c) => c.batch_id === selectedBatch.id);
        if (activeFilters.class) filteredClasses = filteredClasses.filter((c) => c.class_name === activeFilters.class);

        const rows = [];
        filteredClasses.forEach((classItem) => {
            const programme = programmes.find((p) => p.id === classItem.programme_id || p.programme_id === classItem.programme_id);
            const institution = institutions.find((i) => i.id === classItem.institute_id || i.institution_id === classItem.institute_id);
            const course = courses.find((c) => c.id === classItem.course_id || c.course_id === classItem.course_id);
            const level = levels.find((l) => l.id === classItem.level_id || l.level_id === classItem.level_id);
            const batch = batches.find((b) => b.id === classItem.batch_id || b.batch_id === classItem.batch_id);
            if (!programme || !programme.programme_subjects || programme.programme_subjects.length === 0) return;
            programme.programme_subjects.forEach((ps) => {
                const subject = ps.subjects || subjects.find((s) => s.id === ps.subject_id);
                if (!subject) return;
                const subjectCompletions = completions.filter(
                    (comp) => norm(comp.class_id) === norm(classItem.id ?? classItem.class_id) && norm(comp.subject_id) === norm(subject.id ?? subject.subject_id)
                );
                const totalTaken = subjectCompletions.reduce((sum, comp) => sum + (comp.hours_taken || 0), 0);
                const pendingRequests = subjectCompletions.filter((c) => (c.status || 'Pending') === 'Pending').length;
                const approvedRequests = subjectCompletions.filter((c) => c.status === 'Approved').length;
                const rejectedRequests = subjectCompletions.filter((c) => c.status === 'Rejected').length;
                const totalRequests = subjectCompletions.length;
                const fullSubject = subjects.find((s) => s.id === subject.id || s.subject_id === subject.id) || subject;
                const totalActual = fullSubject.chapters && fullSubject.chapters.length > 0
                    ? fullSubject.chapters.reduce((sum, ch) => sum + (parseFloat(ch.estimated_hours) || 0), 0)
                    : (subject.estimated_hours || 0);
                const percent = totalActual > 0 ? Math.round((totalTaken / totalActual) * 100) : 0;
                const rowClassId = classItem.id ?? classItem.class_id;
                const rowSubjectId = subject.id ?? subject.subject_id;
                rows.push({
                    id: `${rowClassId}_${rowSubjectId}`,
                    class_id: rowClassId,
                    subject_id: rowSubjectId,
                    institution: institution?.institute_name || 'N/A',
                    course: course?.course_name || 'N/A',
                    level: level?.level_name || 'N/A',
                    programme: programme?.programme_name || 'N/A',
                    batch: batch?.batch_name || 'N/A',
                    class_name: classItem.class_name,
                    subject: subject.subject_name,
                    total_actual_hours: `${totalActual} Hrs`,
                    total_taken_hours: `${totalTaken} Hrs`,
                    percent_completed: (
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold w-8 text-right">{percent}%</span>
                            <div className="w-16 bg-gray-200 rounded-full h-1.5">
                                <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${percent}%` }}></div>
                            </div>
                        </div>
                    ),
                    pending_requests: pendingRequests,
                    total_requests: totalRequests,
                    approved_requests: approvedRequests,
                    rejected_requests: rejectedRequests
                });
            });
        });
        if (subjectSearchTerm) {
            const q = subjectSearchTerm.toLowerCase();
            return rows.filter((r) =>
                r.subject.toLowerCase().includes(q) ||
                r.class_name.toLowerCase().includes(q) ||
                r.institution.toLowerCase().includes(q)
            );
        }
        return rows;
    }, [allClasses, adminIdSet, institutions, courses, levels, programmes, batches, subjects, completions, activeFilters, subjectSearchTerm]);

    const filterDefs = useMemo(() => {
        const idSet = new Set(adminIdSet);
        const scopeClasses = (allClasses || []).filter((c) => c.institute_id && idSet.has(String(c.institute_id)));
        const selectedInst = activeFilters.institution ? institutions.find((i) => i.institute_name === activeFilters.institution) : null;
        const selectedCourse = activeFilters.course ? (adminFilterCourses.find((c) => c.course_name === activeFilters.course) || courses.find((c) => c.course_name === activeFilters.course)) : null;
        const selectedLevel = activeFilters.level ? (adminFilterLevels.find((l) => l.level_name === activeFilters.level) || levels.find((l) => l.level_name === activeFilters.level)) : null;
        const selectedProgramme = activeFilters.programme ? programmes.find((p) => p.programme_name === activeFilters.programme) : null;
        const selectedBatch = activeFilters.batch ? batches.find((b) => b.batch_name === activeFilters.batch) : null;

        // Institution: only assigned institutions (institutions state is already filtered to admin's)
        const institutionOptions = [{ value: '', label: 'All Institution' }, ...(institutions || []).map((i) => ({ value: i.institute_name, label: i.institute_name }))];

        // Course: when institution selected use API-fetched courses (adminFilterCourses); else courses that exist in admin's scope
        const courseList = selectedInst ? adminFilterCourses : courses.filter((c) => scopeClasses.some((cl) => cl.course_id === c.id));
        const courseOptions = [{ value: '', label: 'All Course' }, ...(Array.isArray(courseList) ? courseList : []).map((c) => ({ value: c.course_name, label: c.course_name }))];

        // Level: when course selected use API-fetched levels (adminFilterLevels); else levels that exist in admin's scope
        const levelList = selectedCourse ? adminFilterLevels : levels.filter((l) => scopeClasses.some((cl) => cl.level_id === l.id));
        const levelOptions = [{ value: '', label: 'All Level' }, ...(Array.isArray(levelList) ? levelList : []).map((l) => ({ value: l.level_name, label: l.level_name }))];

        // Programme: only those that exist in scope (filtered by institution, course, level when selected)
        let progScope = scopeClasses;
        if (selectedInst) progScope = progScope.filter((c) => c.institute_id === selectedInst.id);
        if (selectedCourse) progScope = progScope.filter((c) => c.course_id === (selectedCourse.id ?? selectedCourse.course_id));
        if (selectedLevel) progScope = progScope.filter((c) => c.level_id === (selectedLevel.id ?? selectedLevel.level_id));
        const progIds = [...new Set(progScope.map((c) => c.programme_id).filter(Boolean))];
        const programmeOptions = [{ value: '', label: 'All Programme' }, ...programmes.filter((p) => progIds.includes(p.id)).map((p) => ({ value: p.programme_name, label: p.programme_name }))];

        // Batch: only batches for selected programme/institution (batches already filtered by admin inst)
        let batchList = batches;
        if (selectedProgramme) batchList = batchList.filter((b) => b.programme_id === selectedProgramme.id);
        if (selectedInst) batchList = batchList.filter((b) => b.institute_id === selectedInst.id);
        const batchOptions = [{ value: '', label: 'All Batch' }, ...batchList.map((b) => ({ value: b.batch_name, label: b.batch_name }))];

        // Class: only classes in scope (filtered by batch when selected)
        let classScope = scopeClasses;
        if (selectedInst) classScope = classScope.filter((c) => c.institute_id === selectedInst.id);
        if (selectedBatch) classScope = classScope.filter((c) => c.batch_id === selectedBatch.id);
        const uniqueClassNames = [...new Set(classScope.map((c) => c.class_name).filter(Boolean))];
        const classOptions = [{ value: '', label: 'All Class' }, ...uniqueClassNames.map((name) => ({ value: name, label: name }))];

        return {
            institution: institutionOptions,
            course: courseOptions,
            level: levelOptions,
            programme: programmeOptions,
            batch: batchOptions,
            class: classOptions
        };
    }, [adminIdSet, allClasses, institutions, courses, levels, programmes, batches, activeFilters, adminFilterCourses, adminFilterLevels]);

    // Second table: completion records for selected class+subject (for approve/reject)
    const completionList = useMemo(() => {
        if (!selectedSubjectId) return [];
        const parts = selectedSubjectId.split('_');
        const classId = parts[0];
        const subjectId = parts.length >= 2 ? parts.slice(1).join('_') : '';
        if (!classId || !subjectId) return [];
        const norm = (v) => (v == null ? '' : String(v));
        let list = completions.filter(
            (comp) => norm(comp.class_id) === norm(classId) && norm(comp.subject_id) === norm(subjectId)
        );
        if (completionListStatusFilter) list = list.filter((c) => c.status === completionListStatusFilter);
        return list.map((completion) => {
            const chapter = completion.chapters || { chapter_number: '?', chapter_name: 'Unknown' };
            return {
                id: completion.id,
                chapterNo: `Ch-${chapter.chapter_number}`,
                chapterName: chapter.chapter_name,
                hoursTaken: `${completion.hours_taken || 0} hrs`,
                status: completion.status || 'Pending',
                submittedDate: completion.submitted_date ? new Date(completion.submitted_date).toLocaleDateString() : '--',
                approvedBy: completion.approved_by || '--',
                approvedDate: completion.approved_date ? new Date(completion.approved_date).toLocaleDateString() : '--',
                rejectionReason: completion.rejection_reason || '--',
                completion_id: completion.id
            };
        });
    }, [selectedSubjectId, completions, completionListStatusFilter]);

    const CHAPTER_STATUS_COLORS = { Pending: 'warning', OnHold: 'primary', Approved: 'success', Rejected: 'danger' };
    const completionListFilterDefs = useMemo(() => ({
        status: [{ value: '', label: 'All Status' }, ...['Pending', 'OnHold', 'Approved', 'Rejected'].map((v) => ({ label: v, value: v }))]
    }), []);

    const handleStatusChange = useCallback(
        async (id, newStatus) => {
            if (!currentUserId) {
                alert('User information not found');
                return;
            }
            const completion = completions.find((c) => c.id === id);
            if (!completion) {
                alert('Record not found');
                return;
            }
            if (!adminIdSet.has(String(completion.institution_id))) {
                alert('You can only approve or reject records from your assigned institutions.');
                return;
            }
            const rejectionReason = newStatus === 'Rejected' ? prompt('Please enter rejection reason:') : null;
            if (newStatus === 'Rejected' && !rejectionReason) return;
            setLoading(true);
            const { error: err } = await updateCourseCompletionStatus(id, newStatus, currentUserId, rejectionReason);
            if (err) alert('Failed to update status: ' + err);
            else
                setCompletions((prev) =>
                    prev.map((c) =>
                        c.id === id
                            ? { ...c, status: newStatus, approved_by: currentUserId, approval_date: new Date().toISOString(), rejection_reason: rejectionReason }
                            : c
                    )
                );
            setLoading(false);
        },
        [currentUserId, completions, adminIdSet]
    );

    const handleHoldStatus = useCallback(
        async (rowOrId) => {
            const id = typeof rowOrId === 'object' ? rowOrId.id : rowOrId;
            const completion = completions.find((c) => c.id === id);
            if (completion && !adminIdSet.has(String(completion.institution_id))) {
                alert('You can only put on hold records from your assigned institutions.');
                return;
            }
            setLoading(true);
            const { error: err } = await updateCourseCompletionStatus(id, 'OnHold', currentUserId);
            if (err) alert('Failed to hold completion: ' + err);
            else setCompletions((prev) => prev.map((c) => (c.id === id ? { ...c, status: 'OnHold' } : c)));
            setLoading(false);
        },
        [currentUserId, completions, adminIdSet]
    );

    if (!loadingAdmin && adminInstitutionIds.length === 0) {
        return (
            <div className="CC_approval-dashboard">
                <div className="course-completion-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h1 className="CC_header">Course Completion Management</h1>
                </div>
                <p style={{ padding: '1rem', color: '#666' }}>No institutions assigned. Contact Super Admin to get access.</p>
            </div>
        );
    }

    if (loadingAdmin) {
        return (
            <div className="CC_approval-dashboard">
                <div className="course-completion-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h1 className="CC_header">Course Completion Management</h1>
                </div>
                <p>Loading course completions...</p>
            </div>
        );
    }

    if (loading && completions.length === 0 && !error) {
        return (
            <div className="CC_approval-dashboard">
                <div className="course-completion-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h1 className="CC_header">Course Completion Management</h1>
                </div>
                <p>Loading course completions...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="CC_approval-dashboard">
                <div className="course-completion-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h1 className="CC_header">Course Completion Management</h1>
                </div>
                <p style={{ color: 'red' }}>Error: {error}</p>
            </div>
        );
    }

    return (
        <div className="CC_approval-dashboard">
            <div className="course-completion-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h1 className="CC_header">Course Completion Management</h1>
            </div>

            <div className="course-completion-drill-down">
                {/* Table 1: Institutes, classes and individual subjects (assigned institutions only) */}
                <DynamicTable
                    data={subjectList}
                    columnOrder={['institution', 'course', 'level', 'programme', 'batch', 'class_name', 'subject', 'total_actual_hours', 'total_taken_hours', 'percent_completed', 'pending_requests', 'total_requests', 'approved_requests', 'rejected_requests']}
                    columnDisplayNameMap={{
                        institution: 'Institute', course: 'Course', level: 'Level', programme: 'Programme',
                        batch: 'Batch', class_name: 'Class', subject: 'Subject',
                        total_actual_hours: 'Estimated Hours', total_taken_hours: 'Completed Hours', percent_completed: '% Completed',
                        pending_requests: 'Pending', total_requests: 'Total', approved_requests: 'Approved', rejected_requests: 'Rejected'
                    }}
                    filterDefinitions={filterDefs}
                    activeFilters={activeFilters}
                    onFilterChange={handleFilterChange}
                    onRowClickable={true}
                    onRowClick={(id) => setSelectedSubjectId((prev) => (prev === id ? null : id))}
                    selectedRowId={selectedSubjectId}
                    onSearch={setSubjectSearchTerm}
                    userRole={userRole}
                    title="Institutes, Classes & Subjects"
                    customDescription="Your assigned institutions and their classes/subjects. Click a row to view and approve/reject completion records below."
                />

                {selectedSubjectId && (
                    <div style={{ marginTop: '1.5rem' }}>
                        <DynamicTable
                            data={completionList}
                            columnOrder={['chapterNo', 'chapterName', 'hoursTaken', 'status', 'submittedDate', 'approvedDate', 'rejectionReason']}
                            columnDisplayNameMap={{
                                chapterNo: 'Chapter No', chapterName: 'Chapter Name', hoursTaken: 'Hours Taken',
                                status: 'Status', submittedDate: 'Submitted On', approvedDate: 'Approved On', rejectionReason: 'Rejection Reason'
                            }}
                            filterDefinitions={completionListFilterDefs}
                            activeFilters={{ status: completionListStatusFilter }}
                            onFilterChange={(k, v) => setCompletionListStatusFilter(v)}
                            pillColumns={['status']}
                            statusColorMap={CHAPTER_STATUS_COLORS}
                            hasApprovalActions={true}
                            onStatusChange={handleStatusChange}
                            onHold={handleHoldStatus}
                            title="Course Completion Records"
                            customDescription="Approve or reject completion requests for this subject/class."
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

export default Ad_CourseCompletion;
