import CardSlider from '../Reusable/CardSlider';
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
    FiSearch, FiX, FiEdit2, FiPlus, FiTrash2, FiAlertTriangle,
    FiHome, FiStar, FiLayers, FiBookOpen
} from "react-icons/fi";
import DynamicTable from '../Reusable/DynamicTable';
import DynamicForm from "../Reusable/DynamicForm";

import { getCoursesByInstitution } from '../../api/coursesApi';
import { getLevelsByCourse } from '../../api/levelsApi';
import { getProgrammesByCourseLevel, createProgramme, updateProgramme, updateProgrammeSubjects, getProgrammeSubjects } from '../../api/programmesApi';
import { getSubjectsByLevel } from '../../api/subjectsApi';
import { getAdminInstitutionIds } from '../../api/usersApi';

import '../../Styles/SuperAdmin/Packagemanagement.css';

// =======================================================
// === DYNAMIC FORM CONFIGURATION ===
// =======================================================
const getProgrammeFormConfig = (availableSubjects = []) => {
    return [
        { name: 'course', label: 'Selected Course', type: 'text-enter', readOnly: true, fullWidth: true },
        { name: 'level', label: 'Selected Level', type: 'text-enter', readOnly: true, fullWidth: true },
        { name: 'name', label: 'Programme Name', type: 'text-enter', required: true, fullWidth: true, hintText: "e.g., Sure Pass 2026" },
        { name: 'id', label: 'Programme ID', type: 'text-enter', required: false, hintText: "Optional unique identifier" },
        {
            name: 'subjects',
            label: 'Select Subjects',
            type: 'multi-select',
            required: true,
            fullWidth: true,
            options: availableSubjects.map(sub => ({
                label: `${sub.subject_code} - ${sub.subject_name}`,
                value: sub.id
            })),
            hintText: "Select subjects that belong to this programme"
        },
        { name: 'description', label: 'Description', type: 'text-enter', required: false, fullWidth: true, hintText: "Brief details about this programme" }
    ];
};

// --- Admin Programme Component (only courses assigned to admin's institutions) ---
const Ad_PackageManagement = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem("userData") || "{}");
    const currentUserId = currentUserData.user_id;

    const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
    const [loadingAdmin, setLoadingAdmin] = useState(true);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [subjects, setSubjects] = useState([]);
    const [activeCourseId, setActiveCourseId] = useState(null);
    const [activeLevelId, setActiveLevelId] = useState(null);
    const [programmes, setProgrammes] = useState([]);

    const [formModalState, setFormModalState] = useState({
        isOpen: false,
        mode: 'creation',
        data: null,
        oldName: null
    });

    const [ProgrammeearchTerm, setProgrammeearchTerm] = useState("");

    // 1. Load admin's institution IDs
    useEffect(() => {
        let cancelled = false;
        setLoadingAdmin(true);
        getAdminInstitutionIds(currentUserId)
            .then(({ data, error }) => {
                if (cancelled) return;
                if (!error && Array.isArray(data)) setAdminInstitutionIds(data);
                else setAdminInstitutionIds([]);
            })
            .catch((e) => {
                if (!cancelled) {
                    console.error("Error loading admin institutions:", e);
                    setAdminInstitutionIds([]);
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingAdmin(false);
            });
        return () => { cancelled = true; };
    }, [currentUserId]);

    // 2. Fetch courses only for admin's assigned institutions (merge and dedupe by course id)
    useEffect(() => {
        if (loadingAdmin || adminInstitutionIds.length === 0) {
            setCourses([]);
            return;
        }
        let cancelled = false;
        const fetchCoursesForAdminInstitutions = async () => {
            const seen = new Set();
            const merged = [];
            for (const instId of adminInstitutionIds) {
                const { data, error } = await getCoursesByInstitution(instId);
                if (cancelled) return;
                if (error || !data) continue;
                for (const c of data) {
                    if (!seen.has(c.id)) {
                        seen.add(c.id);
                        merged.push(c);
                    }
                }
            }
            if (!cancelled) setCourses(merged);
        };
        fetchCoursesForAdminInstitutions();
        return () => { cancelled = true; };
    }, [loadingAdmin, adminInstitutionIds]);

    useEffect(() => {
        if (!activeCourseId) return;
        const fetchLevels = async () => {
            const { data, error } = await getLevelsByCourse(activeCourseId);
            if (!error && data) setLevels(data);
        };
        fetchLevels();
    }, [activeCourseId]);

    useEffect(() => {
        if (!activeCourseId || !activeLevelId) return;
        const fetchProgrammes = async () => {
            const { data, error } = await getProgrammesByCourseLevel(activeCourseId, activeLevelId);
            if (!error && data) setProgrammes(data);
        };
        fetchProgrammes();
    }, [activeCourseId, activeLevelId]);

    useEffect(() => {
        if (!activeLevelId) return;
        const fetchSubjects = async () => {
            const { data, error } = await getSubjectsByLevel(activeLevelId);
            if (!error && data) setSubjects(data);
        };
        fetchSubjects();
    }, [activeLevelId]);

    const coursesRef = useRef(null);
    const levelsRef = useRef(null);
    const ProgrammeRef = useRef(null);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, []);

    const courseMap = useMemo(() => new Map(courses.map(course => [course.id, course.course_name])), [courses]);
    const levelMap = useMemo(() => new Map(levels.map(level => [level.id, level.level_name])), [levels]);

    const ProgrammeForSelectedLevel = useMemo(() => {
        return programmes
            .filter(pkg => pkg.programme_name.toLowerCase().includes(ProgrammeearchTerm.toLowerCase()))
            .map((pkg, idx) => ({
                s_no: idx + 1,
                name: pkg.programme_name,
                id: pkg.programme_id,
                description: pkg.description,
                course: pkg.course_id,
                level: pkg.level_id
            }));
    }, [programmes, ProgrammeearchTerm]);

    const scrollToRef = (ref) => {
        if (ref.current) ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const handleCourseCategorySelect = (courseId) => {
        setActiveCourseId(courseId);
        setActiveLevelId(null);
        if (courseId) setTimeout(() => scrollToRef(levelsRef), 100);
    };

    const handleLevelCategorySelect = (levelId) => {
        setActiveLevelId(levelId);
        if (levelId) setTimeout(() => scrollToRef(ProgrammeRef), 100);
    };

    const handleAddPackageClick = () => {
        setFormModalState({
            isOpen: true,
            mode: 'creation',
            data: {
                course: courseMap.get(activeCourseId) || '',
                level: levelMap.get(activeLevelId) || '',
                name: '',
                id: '',
                subjects: [],
                description: ''
            },
            oldName: null
        });
    };

    const handleEditPackageClick = async (pkgRow) => {
        const programme = programmes.find(p => p.programme_id === pkgRow.id);
        let existingSubjects = [];
        if (programme && programme.id) {
            const { data: programmeSubjects } = await getProgrammeSubjects(programme.id);
            if (programmeSubjects) existingSubjects = programmeSubjects.map(ps => ps.subject_id);
        }
        setFormModalState({
            isOpen: true,
            mode: 'edition',
            data: {
                course: courseMap.get(activeCourseId) || '',
                level: levelMap.get(activeLevelId) || '',
                name: pkgRow.name,
                id: pkgRow.id || '',
                subjects: existingSubjects,
                description: pkgRow.description || ''
            },
            oldName: pkgRow.name
        });
    };

    const handleProgrammeSubmit = async (formData, mode) => {
        if (!activeCourseId || !activeLevelId) {
            console.error("Selection incomplete.");
            return;
        }
        if (!formData.subjects || formData.subjects.length === 0) {
            alert('Please select at least one subject for this programme.');
            return;
        }
        const programmeData = {
            course_id: activeCourseId,
            level_id: activeLevelId,
            programme_name: formData.name.trim(),
            programme_id: formData.id || `PROG_${Date.now()}`,
            description: formData.description || ''
        };
        try {
            if (mode === 'edition') {
                const programmeToUpdate = programmes.find(p => p.programme_id === formData.id);
                if (!programmeToUpdate) throw new Error('Programme not found for update.');
                const { error: updateError } = await updateProgramme(programmeToUpdate.id, programmeData);
                if (updateError) throw updateError;
                const { error: subjectsError } = await updateProgrammeSubjects(programmeToUpdate.id, formData.subjects);
                if (subjectsError) throw subjectsError;
                alert('Programme updated successfully!');
            } else {
                const { data: newProgramme, error } = await createProgramme(programmeData, formData.subjects);
                if (error) throw error;
                alert('Programme saved successfully!');
            }
            const { data } = await getProgrammesByCourseLevel(activeCourseId, activeLevelId);
            if (data) setProgrammes(data);
            setFormModalState({ isOpen: false, mode: 'creation', data: null, oldName: null });
        } catch (error) {
            console.error('Error in handleProgrammeSubmit:', error);
            alert('Error saving programme: ' + (error?.message || error));
        }
    };

    const renderCourseSelection = () => (
        <div ref={coursesRef}>
            {loadingAdmin ? (
                <p className="PM_batch_title" style={{ marginTop: 'var(--space-4)' }}>Loading your institutions…</p>
            ) : adminInstitutionIds.length === 0 ? (
                <p className="PM_batch_title" style={{ marginTop: 'var(--space-4)', color: 'var(--color-error)' }}>No institutions assigned. Contact your administrator.</p>
            ) : (
                <CardSlider
                    institutes={courseMap}
                    title="Courses"
                    icon_title="Courses"
                    onSelectInstitute={handleCourseCategorySelect}
                />
            )}
        </div>
    );

    const renderLevelSelection = () => activeCourseId && (
        <div ref={levelsRef}>
            <CardSlider
                institutes={levelMap}
                title="Levels"
                icon_title="Levels"
                fromTabOf="Programme"
                onSelectInstitute={handleLevelCategorySelect}
            />
        </div>
    );

    const renderProgrammeTable = () => activeLevelId && (
        <div ref={ProgrammeRef}>
            <DynamicTable
                data={ProgrammeForSelectedLevel}
                columnOrder={['s_no', 'name', 'id', 'description']}
                onEdit={handleEditPackageClick}
                onAddNew={handleAddPackageClick}
                onSearch={setProgrammeearchTerm}
                title="Programme"
                userRole={userRole}
            />
        </div>
    );

    return (
        <div className="PM_batch_wrapper">
            <h1 className="PM_batch_title">Programme Management Panel</h1>

            {renderCourseSelection()}
            {renderLevelSelection()}
            {(activeCourseId && activeLevelId) && renderProgrammeTable()}

            {formModalState.isOpen && (
                <DynamicForm
                    isOpen={formModalState.isOpen}
                    mode={formModalState.mode}
                    fieldsConfig={getProgrammeFormConfig(subjects)}
                    initialData={formModalState.data}
                    onClose={() => setFormModalState(prev => ({ ...prev, isOpen: false }))}
                    onSubmit={handleProgrammeSubmit}
                />
            )}
        </div>
    );
};

export default Ad_PackageManagement;
