import React, { useState, useMemo, useCallback, useEffect } from 'react';
import DynamicTable from "../Reusable/DynamicTable";
import DynamicForm from "../Reusable/DynamicForm";
import "../../Styles/SuperAdmin/AttendanceManagement.css";
import { FiDownload, FiEye, FiX } from "react-icons/fi";

import { getAllInstitutions } from '../../api/institutionsApi';
import { getCoursesByInstitution, getAllCourses } from '../../api/coursesApi';
import { getLevelsByCourse, getAllLevels } from '../../api/levelsApi';
import { getProgrammesByCourseLevel, getAllProgrammes } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { getAllClasses } from '../../api/classesApi';
import { uploadTimetable, getAllTimetables, downloadTimetable, deleteTimetable } from '../../api/timetablesApi';
import { getAdminInstitutionIds } from '../../api/usersApi';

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

const Ad_Timetable = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData?.user_id;

    const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
    const [loadingAdmin, setLoadingAdmin] = useState(true);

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
    const [uploadFormOpen, setUploadFormOpen] = useState(false);

    const [activeFilters, setActiveFilters] = useState({
        institution: '',
        course: '',
        level: '',
        programme: '',
        batch: '',
        class: ''
    });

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
        if (adminInstitutionIds.length === 0 && !loadingAdmin) {
            setInstitutions([]);
            setTimetables([]);
            setCourses([]);
            setLevels([]);
            setProgrammes([]);
            setBatches([]);
            setClasses([]);
            return;
        }
        if (loadingAdmin) return;
        fetchInitialData();
    }, [loadingAdmin, adminInstitutionIds]);

    const fetchInitialData = async () => {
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

            const allInst = insData.data || [];
            const idSet = new Set(adminInstitutionIds);
            setInstitutions(allInst.filter((i) => idSet.has(i.id)));

            const allTimetables = timetableData.data || [];
            setTimetables(allTimetables.filter((t) => t.institute_id && idSet.has(t.institute_id)));

            setAllCourses(coursesData?.data ?? []);
            setAllLevels(levelsData?.data ?? []);
            setAllProgrammes(programmesData?.data ?? []);
            setAllBatches(batchesData?.data ?? []);
            setAllClasses(classesData?.data ?? []);
        } catch (err) {
            console.error('Error fetching data:', err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (activeFilters.institution && institutions.length > 0) {
            getCoursesByInstitution(activeFilters.institution).then(({ data, error }) => {
                if (error) setCourses([]);
                else setCourses(data || []);
            });
        } else {
            setCourses([]);
        }
    }, [activeFilters.institution, institutions]);

    useEffect(() => {
        if (activeFilters.course && courses.length > 0) {
            getLevelsByCourse(activeFilters.course).then(({ data, error }) => {
                if (error) setLevels([]);
                else setLevels(data || []);
            });
        } else {
            setLevels([]);
        }
    }, [activeFilters.course, courses]);

    useEffect(() => {
        if (activeFilters.level && activeFilters.course && levels.length > 0 && courses.length > 0) {
            getProgrammesByCourseLevel(activeFilters.course, activeFilters.level).then(({ data, error }) => {
                if (error) setProgrammes([]);
                else setProgrammes(data || []);
            });
        } else {
            setProgrammes([]);
        }
    }, [activeFilters.level, activeFilters.course, levels, courses]);

    useEffect(() => {
        getAllBatches().then(({ data, error }) => {
            if (error) setBatches([]);
            else {
                let list = data || [];
                if (adminInstitutionIds.length > 0) {
                    const idSet = new Set(adminInstitutionIds);
                    list = list.filter((b) => b.institute_id && idSet.has(b.institute_id));
                }
                if (activeFilters.programme && programmes.length > 0) {
                    list = list.filter((b) => b.programme_id === activeFilters.programme);
                }
                setBatches(list);
            }
        });
    }, [activeFilters.programme, programmes, adminInstitutionIds]);

    useEffect(() => {
        if (activeFilters.batch && batches.length > 0) {
            getAllClasses().then(({ data, error }) => {
                if (error) setClasses([]);
                else {
                    let list = data || [];
                    if (adminInstitutionIds.length > 0) {
                        const idSet = new Set(adminInstitutionIds);
                        list = list.filter((c) => c.institute_id && idSet.has(c.institute_id));
                    }
                    setClasses(list.filter((c) => c.batch_id === activeFilters.batch));
                }
            });
        } else {
            setClasses([]);
        }
    }, [activeFilters.batch, batches, adminInstitutionIds]);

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

    const handleSearchChange = useCallback((query) => setSearchQuery(query), []);

    const showUpload = useMemo(() => {
        const keys = ['institution', 'course', 'level', 'programme', 'batch', 'class'];
        return keys.every((k) => activeFilters[k] !== '');
    }, [activeFilters]);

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

    const handleDelete = async (timetableRow) => {
        if (!window.confirm('Are you sure you want to delete this timetable?')) return;
        const { error } = await deleteTimetable(timetableRow.id);
        if (error) {
            alert('Error deleting timetable: ' + error.message);
        } else {
            setTimetables((prev) => prev.filter((t) => t.id !== timetableRow.id));
            alert('Timetable deleted successfully!');
        }
    };

    const handleUploadClick = () => {
        if (!showUpload) {
            alert('Please select all filters (Institution, Course, Level, Programme, Batch, Class) before uploading.');
            return;
        }
        setUploadFormOpen(true);
    };

    const getTimetableFormConfig = useMemo(() => [
        { name: 'institution', label: 'Institution', type: 'text-enter', readOnly: true, fullWidth: true },
        { name: 'course', label: 'Course', type: 'text-enter', readOnly: true },
        { name: 'level', label: 'Level', type: 'text-enter', readOnly: true },
        { name: 'programme', label: 'Programme', type: 'text-enter', readOnly: true, fullWidth: true },
        { name: 'batch', label: 'Batch', type: 'text-enter', readOnly: true },
        { name: 'class', label: 'Class', type: 'text-enter', readOnly: true, fullWidth: true },
        { name: 'timetable_name', label: 'Timetable Name', type: 'text-enter', required: true, fullWidth: true, hintText: 'Enter a descriptive name for this timetable' },
        { name: 'description', label: 'Description', type: 'textarea', required: false, fullWidth: true, rows: 3, hintText: 'Optional description or notes about this timetable' },
        { name: 'start_date', label: 'Start Date', type: 'date-start', required: true, hintText: 'When does this timetable become effective?' },
        { name: 'end_date', label: 'End Date', type: 'date-end', required: false, hintText: 'When does this timetable expire? (Must be after start date)' },
        { name: 'timetable_file', label: 'Upload Timetable (PDF)', type: 'file-upload', required: true, fullWidth: true, acceptedFileTypes: '.pdf', hintText: 'Upload a PDF file for the timetable' }
    ], []);

    const handleTimetableFormSubmit = async (formData) => {
        if (!showUpload) {
            alert('Please select all filters before uploading');
            return;
        }
        setLoading(true);
        try {
            const selectedInst = institutions.find((i) => i.id === activeFilters.institution);
            const selectedCourse = courses.find((c) => c.id === activeFilters.course);
            const selectedLevel = levels.find((l) => l.id === activeFilters.level);
            const selectedProgramme = programmes.find((p) => p.id === activeFilters.programme);
            const selectedBatch = batches.find((b) => b.id === activeFilters.batch);
            const selectedClass = classes.find((c) => c.id === activeFilters.class);

            if (!selectedInst || !selectedCourse || !selectedLevel || !selectedProgramme || !selectedBatch || !selectedClass) {
                alert('Error: Could not find selected values. Please try selecting filters again.');
                setLoading(false);
                return;
            }
            if (!formData.timetable_file || !(formData.timetable_file instanceof File)) {
                alert('Please upload a PDF file.');
                setLoading(false);
                return;
            }
            const fileExt = formData.timetable_file.name.split('.').pop().toLowerCase();
            if (fileExt !== 'pdf') {
                alert('Please upload a PDF file only.');
                setLoading(false);
                return;
            }
            if (formData.end_date && formData.start_date) {
                const startDate = new Date(formData.start_date);
                const endDate = new Date(formData.end_date);
                if (endDate <= startDate) {
                    alert('End date must be after start date.');
                    setLoading(false);
                    return;
                }
            }

            const metadata = {
                timetable_name: formData.timetable_name || `${selectedClass.class_name} - Timetable`,
                description: formData.description || 'Uploaded via Timetable Management',
                institution_id: selectedInst.id,
                course_id: selectedCourse.id,
                level_id: selectedLevel.id,
                programme_id: selectedProgramme.id,
                batch_id: selectedBatch.id,
                class_id: selectedClass.id,
                start_date: formData.start_date || new Date().toISOString().split('T')[0],
                end_date: formData.end_date || null,
                uploaded_by: currentUserId
            };

            const { data, error } = await uploadTimetable(metadata, formData.timetable_file);
            if (error) throw error;
            alert('Timetable uploaded successfully!');
            setUploadFormOpen(false);
            await fetchInitialData();
        } catch (error) {
            console.error('Upload error:', error);
            alert('Error uploading timetable: ' + (error?.message || 'Unknown error'));
        } finally {
            setLoading(false);
        }
    };

    const columnOrder = ['timetable_name', 'institution', 'course', 'level', 'programme', 'batch', 'class', 'preview', 'download'];
    const columnDisplayNames = {
        timetable_name: 'Timetable Name',
        institution: 'Institute',
        course: 'Course',
        level: 'Level',
        programme: 'Programme',
        batch: 'Batch',
        class: 'Class',
        uploaded_at: 'Uploaded On',
        preview: 'Preview',
        download: 'Download'
    };

    if (!loadingAdmin && adminInstitutionIds.length === 0) {
        return (
            <div className="batches-wrapper">
                <h1 className="batch_title">Timetable Management</h1>
                <p style={{ padding: '1rem', color: '#666' }}>No institutions assigned. Contact Super Admin to get access.</p>
            </div>
        );
    }

    if (loadingAdmin) {
        return (
            <div className="batches-wrapper">
                <h1 className="batch_title">Timetable Management</h1>
                <p style={{ padding: '1rem' }}>Loading…</p>
            </div>
        );
    }

    return (
        <div className="batches-wrapper">
            <h1 className="batch_title">Timetable Management</h1>

            <DynamicTable
                title="Timetables"
                data={getFilteredTimetableData}
                columnOrder={columnOrder}
                columnDisplayNameMap={columnDisplayNames}
                filterDefinitions={timetableFilterDefinitions}
                activeFilters={activeFilters}
                onFilterChange={handleFilterChange}
                customDescription="Select all filters to upload timetables. Use Preview button to view files before downloading."
                onAddNew={showUpload ? handleUploadClick : null}
                add_new_button_label="Upload Timetable"
                onDelete={handleDelete}
                unfilteredData={timetables}
                userRole={userRole}
                onSearch={handleSearchChange}
            />

            {previewTimetable && (
                <TimetablePreview
                    timetable={previewTimetable}
                    onClose={() => setPreviewTimetable(null)}
                />
            )}

            {uploadFormOpen && (() => {
                const selectedInst = institutions.find((i) => i.id === activeFilters.institution);
                const selectedCourse = courses.find((c) => c.id === activeFilters.course);
                const selectedLevel = levels.find((l) => l.id === activeFilters.level);
                const selectedProgramme = programmes.find((p) => p.id === activeFilters.programme);
                const selectedBatch = batches.find((b) => b.id === activeFilters.batch);
                const selectedClass = classes.find((c) => c.id === activeFilters.class);

                return (
                    <DynamicForm
                        isOpen={uploadFormOpen}
                        mode="creation"
                        fieldsConfig={getTimetableFormConfig}
                        initialData={{
                            institution: selectedInst?.institute_name || 'N/A',
                            course: selectedCourse?.course_name || 'N/A',
                            level: selectedLevel?.level_name || 'N/A',
                            programme: selectedProgramme?.programme_name || 'N/A',
                            batch: selectedBatch?.batch_name || 'N/A',
                            class: selectedClass?.class_name || 'N/A',
                            timetable_name: selectedClass ? `${selectedClass.class_name} - Timetable` : '',
                            description: '',
                            start_date: new Date().toISOString().split('T')[0],
                            end_date: '',
                            timetable_file: null
                        }}
                        onClose={() => setUploadFormOpen(false)}
                        onSubmit={handleTimetableFormSubmit}
                    />
                );
            })()}

            {loading && <div>Loading...</div>}
        </div>
    );
};

export default Ad_Timetable;
