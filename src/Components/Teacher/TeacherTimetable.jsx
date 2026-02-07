import React, { useState, useMemo, useCallback, useEffect } from 'react';
import DynamicTable from '../Reusable/DynamicTable';
import '../../Styles/SuperAdmin/AttendanceManagement.css';
import { FiDownload, FiEye, FiX } from 'react-icons/fi';

import { getAllInstitutions } from '../../api/institutionsApi';
import { getCoursesByInstitution, getAllCourses } from '../../api/coursesApi';
import { getLevelsByCourse, getAllLevels } from '../../api/levelsApi';
import { getProgrammesByCourseLevel, getAllProgrammes } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { getAllClasses, getClassesByTeacher } from '../../api/classesApi';
import { getAllTimetables, downloadTimetable } from '../../api/timetablesApi';

const TimetablePreview = ({ timetable, onClose }) => {
    const isPDF = timetable.file_type === 'pdf';
    const isImage = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(timetable.file_type);

    return (
        <div className="batch_modal" style={{ zIndex: 1000 }}>
            <div className="batch_modal-content" style={{ maxWidth: '90vw', maxHeight: '90vh', width: '900px' }}>
                <div className="batch_modal-header">
                    <h3><FiEye /> Preview: {timetable.timetable_name}</h3>
                    <FiX onClick={onClose} className="batch_close-modal" style={{ cursor: 'pointer' }} />
                </div>
                <div style={{ padding: '20px', maxHeight: '75vh', overflow: 'auto' }}>
                    {isPDF && (
                        <iframe
                            src={timetable.file_url}
                            style={{ width: '100%', height: '70vh', border: 'none' }}
                            title="Timetable PDF Preview"
                        />
                    )}
                    {isImage && (
                        <img
                            src={timetable.file_url}
                            alt={timetable.timetable_name}
                            style={{ width: '100%', height: 'auto', objectFit: 'contain' }}
                        />
                    )}
                    {!isPDF && !isImage && (
                        <div style={{ textAlign: 'center', padding: '40px' }}>
                            <p>Preview not available for {timetable.file_type?.toUpperCase()} files.</p>
                            <button
                                className="batch_btn-primary"
                                onClick={() => downloadTimetable(timetable.file_path, timetable.file_name)}
                                style={{ marginTop: '20px' }}
                            >
                                <FiDownload /> Download File
                            </button>
                        </div>
                    )}
                </div>
                <div className="batch_modal-actions">
                    <button className="batch_btn-secondary" onClick={onClose}>Close</button>
                    <button
                        className="batch_btn-primary"
                        onClick={() => downloadTimetable(timetable.file_path, timetable.file_name)}
                    >
                        <FiDownload /> Download
                    </button>
                </div>
            </div>
        </div>
    );
};

const TeacherTimetable = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData?.user_id;

    const [teacherClasses, setTeacherClasses] = useState([]);
    const [loadingTeacher, setLoadingTeacher] = useState(true);

    const [timetables, setTimetables] = useState([]);
    const [institutions, setInstitutions] = useState([]);
    const [allCourses, setAllCourses] = useState([]);
    const [allLevels, setAllLevels] = useState([]);
    const [allProgrammes, setAllProgrammes] = useState([]);
    const [allBatches, setAllBatches] = useState([]);
    const [allClasses, setAllClasses] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [previewTimetable, setPreviewTimetable] = useState(null);

    const [activeFilters, setActiveFilters] = useState({
        institution: '',
        course: '',
        level: '',
        programme: '',
        batch: '',
        class: ''
    });

    const teacherClassIds = useMemo(() => new Set((teacherClasses || []).map((c) => c.id)), [teacherClasses]);
    const teacherBatchIds = useMemo(() => new Set((teacherClasses || []).map((c) => c.batch_id).filter(Boolean)), [teacherClasses]);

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

    const fetchInitialData = useCallback(async () => {
        if (teacherClasses.length === 0) {
            setTimetables([]);
            setInstitutions([]);
            return;
        }
        setLoading(true);
        try {
            const [insData, timetableData, coursesData, levelsData, programmesData, batchesData, classesData] = await Promise.all([
                getAllInstitutions(),
                getAllTimetables({}),
                getAllCourses(),
                getAllLevels(),
                getAllProgrammes(),
                getAllBatches(),
                getAllClasses()
            ]);
            if (insData.error) throw new Error(insData.error?.message);
            if (timetableData.error) throw new Error(timetableData.error?.message);

            const allTt = timetableData.data || [];
            const filtered = allTt.filter(
                (t) =>
                    (t.class_id && teacherClassIds.has(t.class_id)) ||
                    (t.batch_id && teacherBatchIds.has(t.batch_id))
            );
            setTimetables(filtered);

            const instIds = [...new Set(teacherClasses.map((c) => c.institute_id).filter(Boolean))];
            setInstitutions((insData.data || []).filter((i) => instIds.includes(i.id)));
            setAllCourses(coursesData?.data ?? []);
            setAllLevels(levelsData?.data ?? []);
            setAllProgrammes(programmesData?.data ?? []);
            setAllBatches(batchesData?.data ?? []);
            setAllClasses(classesData?.data ?? []);
        } catch (err) {
            console.error('Error fetching data:', err.message);
            setTimetables([]);
        } finally {
            setLoading(false);
        }
    }, [teacherClasses, teacherClassIds, teacherBatchIds]);

    useEffect(() => {
        if (loadingTeacher || teacherClasses.length === 0) {
            if (!loadingTeacher) {
                setTimetables([]);
                setInstitutions([]);
            }
            return;
        }
        fetchInitialData();
    }, [loadingTeacher, teacherClasses, fetchInitialData]);

    useEffect(() => {
        if (!activeFilters.institution || teacherClasses.length === 0) {
            setCourses([]);
            return;
        }
        const classCourseIds = [...new Set(teacherClasses.filter((c) => c.institute_id === activeFilters.institution).map((c) => c.course_id).filter(Boolean))];
        if (classCourseIds.length === 0) {
            setCourses([]);
            return;
        }
        getCoursesByInstitution(activeFilters.institution).then(({ data, error }) => {
            if (error) setCourses([]);
            else setCourses((data || []).filter((c) => classCourseIds.includes(c.id)));
        });
    }, [activeFilters.institution, teacherClasses]);

    useEffect(() => {
        if (!activeFilters.course || teacherClasses.length === 0) {
            setLevels([]);
            return;
        }
        const classLevelIds = [...new Set(teacherClasses.filter((c) => c.course_id === activeFilters.course).map((c) => c.level_id).filter(Boolean))];
        if (classLevelIds.length === 0) {
            setLevels([]);
            return;
        }
        getLevelsByCourse(activeFilters.course).then(({ data, error }) => {
            if (error) setLevels([]);
            else setLevels((data || []).filter((l) => classLevelIds.includes(l.id)));
        });
    }, [activeFilters.course, teacherClasses]);

    useEffect(() => {
        if (!activeFilters.course || !activeFilters.level || teacherClasses.length === 0) {
            setProgrammes([]);
            return;
        }
        getProgrammesByCourseLevel(activeFilters.course, activeFilters.level).then(({ data, error }) => {
            if (error) {
                setProgrammes([]);
                return;
            }
            const classProgrammeIds = [...new Set(teacherClasses.filter((c) => c.course_id === activeFilters.course && c.level_id === activeFilters.level).map((c) => c.programme_id).filter(Boolean))];
            setProgrammes((data || []).filter((p) => classProgrammeIds.includes(p.id)));
        });
    }, [activeFilters.course, activeFilters.level, teacherClasses]);

    useEffect(() => {
        getAllBatches().then(({ data, error }) => {
            if (error) {
                setBatches([]);
                return;
            }
            let list = (data || []).filter((b) => teacherBatchIds.has(b.id));
            if (activeFilters.programme && programmes.length > 0) {
                list = list.filter((b) => b.programme_id === activeFilters.programme);
            }
            setBatches(list);
        });
    }, [activeFilters.programme, programmes, teacherBatchIds]);

    useEffect(() => {
        if (!activeFilters.batch || teacherClasses.length === 0) {
            setClasses([]);
            return;
        }
        setClasses(teacherClasses.filter((c) => c.batch_id === activeFilters.batch));
    }, [activeFilters.batch, teacherClasses]);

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

    const timetableFilterDefinitions = useMemo(() => {
        return {
            institution: [
                { value: '', label: 'All Institute' },
                ...institutions.map((inst) => ({ value: inst.id, label: inst.institute_name }))
            ],
            course: [
                { value: '', label: 'All Course' },
                ...courses.map((c) => ({ value: c.id, label: c.course_name }))
            ],
            level: [
                { value: '', label: 'All Level' },
                ...levels.map((l) => ({ value: l.id, label: l.level_name }))
            ],
            programme: [
                { value: '', label: 'All Programme' },
                ...programmes.map((p) => ({ value: p.id, label: p.programme_name }))
            ],
            batch: [
                { value: '', label: 'All Batch' },
                ...batches.map((b) => ({ value: b.id, label: b.batch_name }))
            ],
            class: [
                { value: '', label: 'All Class' },
                ...classes.map((c) => ({ value: c.id, label: c.class_name }))
            ]
        };
    }, [institutions, courses, levels, programmes, batches, classes]);

    const getFilteredTimetableData = useMemo(() => {
        let data = [...timetables];
        if (activeFilters.institution && activeFilters.institution !== '') {
            data = data.filter((t) => String(t.institute_id) === String(activeFilters.institution));
        }
        if (activeFilters.course && activeFilters.course !== '') {
            data = data.filter((t) => String(t.course_id) === String(activeFilters.course));
        }
        if (activeFilters.level && activeFilters.level !== '') {
            data = data.filter((t) => String(t.level_id) === String(activeFilters.level));
        }
        if (activeFilters.programme && activeFilters.programme !== '') {
            data = data.filter((t) => String(t.programme_id) === String(activeFilters.programme));
        }
        if (activeFilters.batch && activeFilters.batch !== '') {
            data = data.filter((t) => String(t.batch_id) === String(activeFilters.batch));
        }
        if (activeFilters.class && activeFilters.class !== '') {
            data = data.filter((t) => String(t.class_id) === String(activeFilters.class));
        }
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            data = data.filter(
                (t) =>
                    t.timetable_name?.toLowerCase().includes(q) ||
                    t.description?.toLowerCase().includes(q)
            );
        }
        return data.map((t) => {
            const institutionName = institutions.find((i) => String(i.id) === String(t.institute_id))?.institute_name || '';
            const courseName = (allCourses || []).find((c) => String(c.id) === String(t.course_id))?.course_name || '';
            const levelName = (allLevels || []).find((l) => String(l.id) === String(t.level_id))?.level_name || '';
            const programmeName = (allProgrammes || []).find((p) => String(p.id) === String(t.programme_id))?.programme_name || '';
            const batchName = (allBatches || []).find((b) => String(b.id) === String(t.batch_id))?.batch_name || '';
            const className = (allClasses || []).find((c) => String(c.id) === String(t.class_id))?.class_name || '';
            return {
                ...t,
                timetable_name: t.timetable_name || 'Untitled',
                institution: institutionName,
                course: courseName,
                level: levelName,
                programme: programmeName,
                batch: batchName,
                class: className,
                preview: (
                    <button
                        className="batch_btn-secondary"
                        style={{ padding: '5px 10px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                        onClick={(e) => {
                            e.stopPropagation();
                            setPreviewTimetable(t);
                        }}
                    >
                        <FiEye /> Preview
                    </button>
                ),
                download: (
                    <button
                        className="batch_btn-primary"
                        style={{ padding: '5px 10px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                        onClick={async (e) => {
                            e.stopPropagation();
                            try {
                                await downloadTimetable(t.file_path, t.file_name);
                            } catch (error) {
                                alert('Error downloading file: ' + error.message);
                            }
                        }}
                    >
                        <FiDownload /> Download
                    </button>
                )
            };
        });
    }, [timetables, activeFilters, searchQuery, institutions, allCourses, allLevels, allProgrammes, allBatches, allClasses]);

    const columnOrder = ['timetable_name', 'institution', 'course', 'level', 'programme', 'batch', 'class', 'preview', 'download'];
    const columnDisplayNames = {
        timetable_name: 'Timetable Name',
        institution: 'Institute',
        course: 'Course',
        level: 'Level',
        programme: 'Programme',
        batch: 'Batch',
        class: 'Class',
        preview: 'Preview',
        download: 'Download'
    };

    if (!loadingTeacher && teacherClasses.length === 0) {
        return (
            <div className="batches-wrapper">
                <h1 className="batch_title">Timetable (My Classes)</h1>
                <p style={{ padding: '1rem', color: '#666' }}>No classes assigned to you. Contact Admin to get class assignments.</p>
            </div>
        );
    }

    if (loadingTeacher) {
        return (
            <div className="batches-wrapper">
                <h1 className="batch_title">Timetable (My Classes)</h1>
                <p style={{ padding: '1rem' }}>Loading…</p>
            </div>
        );
    }

    return (
        <div className="batches-wrapper">
            <h1 className="batch_title">Timetable (My Classes)</h1>

            <DynamicTable
                title="Timetables"
                data={getFilteredTimetableData}
                columnOrder={columnOrder}
                columnDisplayNameMap={columnDisplayNames}
                filterDefinitions={timetableFilterDefinitions}
                activeFilters={activeFilters}
                onFilterChange={handleFilterChange}
                customDescription="View and download timetables for your assigned classes only."
                userRole={userRole}
                onSearch={handleSearchChange}
            />

            {previewTimetable && (
                <TimetablePreview
                    timetable={previewTimetable}
                    onClose={() => setPreviewTimetable(null)}
                />
            )}

            {loading && <div>Loading...</div>}
        </div>
    );
};

export default TeacherTimetable;
