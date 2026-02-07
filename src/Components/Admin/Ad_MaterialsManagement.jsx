import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { FaDownload } from 'react-icons/fa';
import DynamicForm from "../Reusable/DynamicForm";
import DynamicTable from "../Reusable/DynamicTable";
import CardSlider from "../Reusable/CardSlider";
import '../../Styles/SuperAdmin/MaterialsManagement.css';

// API Imports
import {
    createMaterial,
    getAllMaterials,
    getMaterialById,
    updateMaterialStatus,
    updateMaterial,
    deleteMaterial,
    downloadMaterialDocument
} from '../../api/materialsApi';
import { getAllInstitutions } from '../../api/institutionsApi';
import { getCoursesByInstitution } from '../../api/coursesApi';
import { getAllLevels } from '../../api/levelsApi';
import { getAllProgrammes } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { getAllClasses } from '../../api/classesApi';
import { getAllSubjects } from '../../api/subjectsApi';
import { getAdminInstitutionIds } from '../../api/usersApi';

// Material Type Cards – Admin can only create MCP Materials and MCP Notes for assigned institutions' courses
const MATERIAL_TYPES = [
    { id: 'MCP-Materials', label: 'MCP Materials', description: 'Course materials for your institutions', canCreate: true },
    { id: 'MCP-Notes', label: 'MCP Notes', description: 'Course notes for your institutions', canCreate: true },
    { id: 'Class-Notes', label: 'Class Notes', description: 'Class-specific notes (View Only)', canCreate: false },
    { id: 'Tasks', label: 'Tasks', description: 'Student assignments (View Only)', canCreate: false }
];

const MATERIAL_COLUMN_ORDER = [
    'material_name',
    'material_type',
    'subject',
    'course',
    'level',
    'institution',
    'uploaded_by_name',
    'uploaded_date',
    'file_size_kb',
    'Document'
];

const columnDisplayNameMap = {
    material_name: 'Material Name',
    material_type: 'Type',
    subject: 'Subject',
    course: 'Course',
    level: 'Level',
    institution: 'Institution',
    uploaded_by_name: 'Uploaded By',
    uploaded_date: 'Uploaded',
    file_size_kb: 'Size (KB)',
    Document: 'File'
};

const Ad_MaterialsManagement = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData.user_id;
    const isAdminRole = userRole?.toLowerCase().trim() === 'admin';

    const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
    const [loadingAdmin, setLoadingAdmin] = useState(true);
    const [coursesByInstitution, setCoursesByInstitution] = useState({});

    const [institutions, setInstitutions] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);
    const [classes, setClasses] = useState([]);
    const [subjects, setSubjects] = useState([]);

    const [materials, setMaterials] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchText, setSearchText] = useState('');
    const [selectedCourseInForm, setSelectedCourseInForm] = useState(null);
    const [selectedLevelInForm, setSelectedLevelInForm] = useState(null);
    const [selectedMaterialType, setSelectedMaterialType] = useState(null);

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formMode, setFormMode] = useState('creation');
    const [formInitialData, setFormInitialData] = useState({});
    const [editingMaterialId, setEditingMaterialId] = useState(null);

    const [activeFilters, setActiveFilters] = useState({
        status: '',
        course_id: '',
        level_id: '',
        subject_id: '',
        institution_id: '',
        programme_id: '',
        batch_id: '',
        class_id: ''
    });

    // Load admin's assigned institution IDs
    useEffect(() => {
        if (!isAdminRole) {
            setLoadingAdmin(false);
            return;
        }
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
    }, [currentUserId, isAdminRole]);

    // Fetch hierarchy: for Admin use only assigned institutions and their courses
    useEffect(() => {
        if (isAdminRole && loadingAdmin) return;
        if (isAdminRole && adminInstitutionIds.length === 0) {
            setInstitutions([]);
            setCourses([]);
            setCoursesByInstitution({});
            setLevels([]);
            setProgrammes([]);
            setBatches([]);
            setClasses([]);
            setSubjects([]);
            return;
        }

        const fetchHierarchyData = async () => {
            if (isAdminRole && adminInstitutionIds.length > 0) {
                const [instRes, levelsRes, programmesRes, batchesRes, classesRes, subjectsRes] = await Promise.all([
                    getAllInstitutions(),
                    getAllLevels(),
                    getAllProgrammes(),
                    getAllBatches(),
                    getAllClasses(),
                    getAllSubjects()
                ]);
                const allInst = instRes.data || [];
                const idSet = new Set(adminInstitutionIds);
                setInstitutions(allInst.filter((i) => idSet.has(i.id)));

                const courseMap = {};
                const mergedCourses = [];
                for (const instId of adminInstitutionIds) {
                    const { data: instCourses } = await getCoursesByInstitution(instId);
                    const list = instCourses || [];
                    courseMap[instId] = list;
                    list.forEach((c) => {
                        if (!mergedCourses.find((x) => x.id === c.id)) mergedCourses.push(c);
                    });
                }
                setCoursesByInstitution(courseMap);
                setCourses(mergedCourses);

                setLevels(levelsRes.data || []);
                setProgrammes(programmesRes.data || []);
                const batchList = (batchesRes.data || []).filter((b) => b.institute_id && idSet.has(b.institute_id));
                const classList = (classesRes.data || []).filter((c) => c.institute_id && idSet.has(c.institute_id));
                setBatches(batchList);
                setClasses(classList);
                setSubjects(subjectsRes.data || []);
            }
        };

        fetchHierarchyData();
    }, [isAdminRole, loadingAdmin, adminInstitutionIds]);

    // Fetch materials; for Admin filter by assigned institutions (client-side)
    useEffect(() => {
        if (!selectedMaterialType) {
            setMaterials([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        const filters = {
            material_type: selectedMaterialType,
            ...Object.fromEntries(Object.entries(activeFilters).filter(([, v]) => v !== ''))
        };

        getAllMaterials(filters)
            .then(({ data, error: err }) => {
                if (err) {
                    setError(err.message || 'Failed to fetch materials');
                    setMaterials([]);
                } else {
                    let list = data || [];
                    if (isAdminRole && adminInstitutionIds.length > 0) {
                        const idSet = new Set(adminInstitutionIds);
                        list = list.filter((m) => m.institution_id && idSet.has(m.institution_id));
                    }
                    setMaterials(list);
                }
            })
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, [selectedMaterialType, activeFilters, isAdminRole, adminInstitutionIds]);

    const handleMaterialTypeSelect = (typeId) => {
        setSelectedMaterialType(typeId);
        setActiveFilters({
            status: '',
            course_id: '',
            level_id: '',
            subject_id: '',
            institution_id: '',
            programme_id: '',
            batch_id: '',
            class_id: ''
        });
    };

    const handleFilterChange = useCallback((column, value) => {
        setActiveFilters((prev) => ({ ...prev, [column]: value }));
    }, []);

    const handleOpenAddModal = () => {
        const selectedType = MATERIAL_TYPES.find((t) => t.id === selectedMaterialType);
        if (!selectedType?.canCreate) {
            alert(`${selectedType?.label || 'This material type'} can only be created by Teachers.`);
            return;
        }
        setFormInitialData({});
        setEditingMaterialId(null);
        setSelectedCourseInForm(null);
        setSelectedLevelInForm(null);
        setFormMode('creation');
        setIsFormOpen(true);
    };

    const handleEditMaterial = useCallback(async (row) => {
        if (row.material_type === 'Class-Notes' || row.material_type === 'Tasks') {
            alert('Class Notes and Tasks can only be edited by Teachers.');
            return;
        }
        if (row.status && row.status !== 'Pending') {
            alert(`Cannot edit material. Only 'Pending' materials can be edited. Current status: ${row.status}`);
            return;
        }
        const { data: fullMaterial, error: err } = await getMaterialById(row.id);
        if (err) {
            alert('Failed to load material details: ' + err);
            return;
        }
        setFormInitialData(fullMaterial);
        setSelectedCourseInForm(fullMaterial.course_id || null);
        setSelectedLevelInForm(fullMaterial.level_id || null);
        setEditingMaterialId(row.id);
        setFormMode('edition');
        setIsFormOpen(true);
    }, []);

    const handleFormSubmit = async (formData, mode) => {
        setLoading(true);
        try {
            const file = formData.file;
            delete formData.file;
            const materialData = {
                ...formData,
                material_type: selectedMaterialType,
                uploaded_by: currentUserId,
                user_role: userRole
            };
            if (isAdminRole && (selectedMaterialType === 'MCP-Materials' || selectedMaterialType === 'MCP-Notes')) {
                if (mode === 'creation') {
                    materialData.institution_id = courseIdToInstitutionId[formData.course_id] ?? adminInstitutionIds[0];
                } else {
                    materialData.institution_id = formInitialData.institution_id ?? formData.institution_id;
                }
            }

            if (mode === 'creation') {
                const { data, error: err } = await createMaterial(materialData, file);
                if (err) throw err;
                setMaterials((prev) => [data, ...prev]);
                alert('Material created successfully!');
            } else {
                const { data, error: err } = await updateMaterial(editingMaterialId, materialData, file);
                if (err) throw err;
                setMaterials((prev) => prev.map((m) => (m.id === editingMaterialId ? data : m)));
                alert('Material updated successfully!');
            }
            setIsFormOpen(false);
            setFormInitialData({});
            setEditingMaterialId(null);
            setSelectedCourseInForm(null);
            setSelectedLevelInForm(null);
        } catch (err) {
            alert('Error: ' + (err.message || 'Failed to save material'));
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteMaterial = useCallback(async (row) => {
        if (row.material_type === 'Class-Notes' || row.material_type === 'Tasks') {
            alert('Class Notes and Tasks can only be deleted by Teachers.');
            return;
        }
        if (row.status && row.status !== 'Pending') {
            alert('Only Pending materials can be deleted.');
            return;
        }
        if (!window.confirm(`Delete material "${row.material_name}"?`)) return;
        const { error: err } = await deleteMaterial(row.id);
        if (err) alert('Failed to delete material: ' + err);
        else {
            setMaterials((prev) => prev.filter((m) => m.id !== row.id));
            alert('Material deleted successfully!');
        }
    }, []);

    const handleApproveMaterial = useCallback(async (id) => {
        const { error: err } = await updateMaterialStatus(id, 'Approved', currentUserId);
        if (err) alert('Failed to approve material: ' + err);
        else setMaterials((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'Approved' } : m)));
    }, [currentUserId]);

    const handleRejectMaterial = useCallback(async (id) => {
        const { error: err } = await updateMaterialStatus(id, 'Rejected', currentUserId);
        if (err) alert('Failed to reject material: ' + err);
        else setMaterials((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'Rejected' } : m)));
    }, [currentUserId]);

    const handleDownloadDocument = useCallback(async (filePath, fileName) => {
        if (!filePath) {
            alert('No document available');
            return;
        }
        const { error: err } = await downloadMaterialDocument(filePath, fileName);
        if (err) alert('Failed to download document: ' + err);
    }, []);

    const transformedTableData = useMemo(() => {
        return materials.map((material) => ({
            ...material,
            id: material.id,
            subject: material.subjects ? `${material.subjects.subject_code} - ${material.subjects.subject_name}` : '-',
            course: material.courses ? material.courses.course_name : '-',
            level: material.levels ? material.levels.level_name : '-',
            institution: material.institutions ? material.institutions.institute_name : 'Global',
            uploaded_by_name: 'User',
            uploaded_date: material.uploaded_date ? new Date(material.uploaded_date).toLocaleDateString('en-GB') : '-',
            Document: material.file_url ? (
                <button
                    className="DT_action-btn DT_view-doc"
                    title="Download Document"
                    style={{ color: '#2196F3' }}
                    onClick={() => handleDownloadDocument(material.file_path, material.file_name)}
                >
                    <FaDownload size={16} />
                </button>
            ) : '-'
        }));
    }, [materials, handleDownloadDocument]);

    const filteredMaterials = useMemo(() => {
        if (!searchText) return transformedTableData;
        const searchLower = searchText.toLowerCase();
        return transformedTableData.filter(
            (material) =>
                material.material_name?.toLowerCase().includes(searchLower) ||
                material.description?.toLowerCase().includes(searchLower) ||
                material.subject?.toLowerCase().includes(searchLower)
        );
    }, [transformedTableData, searchText]);

    // Map course_id -> first assigned institution that has that course (for setting institution_id on create)
    const courseIdToInstitutionId = useMemo(() => {
        const map = {};
        if (!isAdminRole || !coursesByInstitution) return map;
        for (const instId of Object.keys(coursesByInstitution)) {
            const list = coursesByInstitution[instId] || [];
            for (const c of list) {
                if (c.id && map[c.id] === undefined) map[c.id] = instId;
            }
        }
        return map;
    }, [isAdminRole, coursesByInstitution]);

    const getFormFields = () => {
        const isMCPType = selectedMaterialType === 'MCP-Materials' || selectedMaterialType === 'MCP-Notes';
        // Admin MCP form: show all courses linked to assigned institutions (no institution dropdown)
        const formCourses = courses;

        const fields = [
            { name: 'material_name', label: 'Material Name', type: 'text-enter', required: true, fullWidth: true, placeholder: 'e.g., Financial Accounting Chapter 1' },
            { name: 'description', label: 'Description', type: 'textarea', required: false, fullWidth: true, placeholder: 'Brief description of the material' }
        ];

        fields.push({
            name: 'course_id',
            label: 'Course',
            type: 'single-select',
            options: formCourses.map((c) => ({ label: c.course_name || c.name, value: c.id })),
            required: true,
            fullWidth: true
        });

        if (selectedCourseInForm || formInitialData.course_id) {
            const courseId = selectedCourseInForm || formInitialData.course_id;
            const filteredLevels = levels.filter((l) => l.course_id === courseId);
            fields.push({
                name: 'level_id',
                label: 'Level',
                type: 'single-select',
                options: filteredLevels.map((l) => ({ label: l.level_name || l.name, value: l.id })),
                required: true,
                fullWidth: true
            });
        }

        if (selectedLevelInForm || formInitialData.level_id) {
            const levelId = selectedLevelInForm || formInitialData.level_id;
            const filteredSubjects = subjects.filter((s) => s.level_id === levelId);
            fields.push({
                name: 'subject_id',
                label: 'Subject',
                type: 'single-select',
                options: filteredSubjects.map((s) => ({ label: `${s.subject_code} - ${s.subject_name}`, value: s.id })),
                required: true,
                fullWidth: true
            });
        }

        if (!isMCPType) {
            fields.push(
                { name: 'institution_id', label: 'Institution', type: 'single-select', options: institutions.map((i) => ({ label: i.institute_name, value: i.id })), required: true, fullWidth: true },
                { name: 'programme_id', label: 'Programme', type: 'single-select', options: programmes.map((p) => ({ label: p.programme_name, value: p.id })), required: true, fullWidth: true },
                { name: 'batch_id', label: 'Batch', type: 'single-select', options: batches.map((b) => ({ label: b.batch_name, value: b.id })), required: true, fullWidth: true },
                { name: 'class_id', label: 'Class', type: 'single-select', options: classes.map((c) => ({ label: c.class_name, value: c.id })), required: true, fullWidth: true }
            );
        }

        fields.push(
            { name: 'start_date', label: 'Available From', type: 'date-start', required: false, fullWidth: false },
            { name: 'end_date', label: 'Available Until', type: 'date-start', required: false, fullWidth: false },
            { name: 'is_downloadable', label: 'Downloadable', type: 'single-select', options: [{ label: 'Yes', value: true }, { label: 'No', value: false }], required: true, fullWidth: false },
            { name: 'file', label: 'Upload Document', type: 'file-upload', required: formMode === 'creation', fullWidth: true, fileUploadLimit: 10 * 1024 * 1024, hintText: 'Upload PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX. Max size 10MB.', acceptedFileTypes: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx' }
        );
        return fields;
    };

    const filterDefinitions = useMemo(() => {
        const defs = {
            status: [
                { value: '', label: 'All Statuses' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Approved', label: 'Approved' },
                { value: 'Rejected', label: 'Rejected' }
            ]
        };
        if (isAdminRole && institutions.length > 0) {
            defs.institution_id = [
                { value: '', label: 'All Institutions' },
                ...institutions.map((i) => ({ value: i.id, label: i.institute_name }))
            ];
        }
        if (courses.length > 0) {
            defs.course_id = [{ value: '', label: 'All Courses' }, ...courses.map((c) => ({ value: c.id, label: c.course_name || c.name }))];
        }
        if (levels.length > 0) {
            defs.level_id = [{ value: '', label: 'All Levels' }, ...levels.map((l) => ({ value: l.id, label: l.level_name || l.name }))];
        }
        if (subjects.length > 0) {
            defs.subject_id = [{ value: '', label: 'All Subjects' }, ...subjects.map((s) => ({ value: s.id, label: `${s.subject_code} - ${s.subject_name}` }))];
        }
        return defs;
    }, [courses, levels, subjects, isAdminRole, institutions]);

    const actionProps = {};
    const canEditDelete = selectedMaterialType === 'MCP-Materials' || selectedMaterialType === 'MCP-Notes';
    if (canEditDelete) {
        actionProps.onEdit = handleEditMaterial;
        actionProps.onDelete = handleDeleteMaterial;
    }
    const canApproveReject = selectedMaterialType === 'Class-Notes' || selectedMaterialType === 'Tasks';
    if (canApproveReject) {
        actionProps.onApprove = handleApproveMaterial;
        actionProps.onReject = handleRejectMaterial;
    }

    if (isAdminRole && !loadingAdmin && adminInstitutionIds.length === 0) {
        return (
            <div className="MM_materials-management">
                <h1 className="MM_header">Materials Management</h1>
                <p style={{ padding: '1rem', color: '#666' }}>No institutions assigned. Contact Super Admin to get access.</p>
            </div>
        );
    }

    if (isAdminRole && loadingAdmin) {
        return (
            <div className="MM_materials-management">
                <h1 className="MM_header">Materials Management</h1>
                <p style={{ padding: '1rem' }}>Loading…</p>
            </div>
        );
    }

    if (loading && !selectedMaterialType) {
        return <div className="MM_materials-management"><p>Select a material type to begin...</p></div>;
    }

    return (
        <div className="MM_materials-management">
            <h1 className="MM_header">Materials Management</h1>
            <CardSlider
                institutes={new Map(MATERIAL_TYPES.map((type) => [type.id, { name: `${type.label}${type.canCreate ? '' : ' (View Only)'}`, image: null }]))}
                title="Material Types"
                icon_title="Materials"
                onSelectInstitute={handleMaterialTypeSelect}
                fromTabOf="Materials"
            />
            {selectedMaterialType && (
                <>
                    <hr className="MM_separator" />
                    {error && <div className="MM_error-message">{error}</div>}
                    <DynamicTable
                        data={filteredMaterials}
                        columnOrder={MATERIAL_COLUMN_ORDER}
                        columnDisplayNameMap={columnDisplayNameMap}
                        title={`${selectedMaterialType} Records`}
                        userRole={userRole}
                        {...actionProps}
                        onSearch={setSearchText}
                        filterDefinitions={filterDefinitions}
                        activeFilters={activeFilters}
                        onFilterChange={handleFilterChange}
                        onAddNew={MATERIAL_TYPES.find((t) => t.id === selectedMaterialType)?.canCreate ? handleOpenAddModal : undefined}
                        add_new_button_label={`Upload ${selectedMaterialType}`}
                        customDescription={
                            MATERIAL_TYPES.find((t) => t.id === selectedMaterialType)?.canCreate
                                ? `Upload and manage ${selectedMaterialType} for your institutions' courses`
                                : `View ${selectedMaterialType} created by Teachers`
                        }
                    />
                    <DynamicForm
                        key={`form-${isFormOpen}`}
                        isOpen={isFormOpen}
                        mode={formMode}
                        fieldsConfig={getFormFields()}
                        initialData={formInitialData}
                        onClose={() => {
                            setIsFormOpen(false);
                            setEditingMaterialId(null);
                            setFormInitialData({});
                        }}
                        onSubmit={handleFormSubmit}
                        onFieldChange={(fieldName, value) => {
                            if (fieldName === 'course_id') {
                                setSelectedCourseInForm(value);
                                setFormInitialData((prev) => ({ ...prev, course_id: value, level_id: null, subject_id: null }));
                            } else if (fieldName === 'level_id') {
                                setSelectedLevelInForm(value);
                                setFormInitialData((prev) => ({ ...prev, level_id: value, subject_id: null }));
                            }
                        }}
                    />
                </>
            )}
        </div>
    );
};

export default Ad_MaterialsManagement;
