import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { FaEye, FaDownload } from 'react-icons/fa';
import DynamicForm from '../Reusable/DynamicForm';
import DynamicTable from '../Reusable/DynamicTable';
import '../../Styles/SuperAdmin/ExpenseApprovalForm.css';

import {
    createExpense,
    getExpensesByTeacher,
    getExpenseById,
    updateExpense,
    deleteExpense,
    downloadExpenseDocument
} from '../../api/expensesApi';
import { getAllInstitutions } from '../../api/institutionsApi';
import { getAllCourses } from '../../api/coursesApi';
import { getAllLevels } from '../../api/levelsApi';
import { getAllProgrammes } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { getClassesByTeacher } from '../../api/classesApi';
import { getAllTeachers } from '../../api/usersApi';

const EXPENSE_COLUMN_ORDER = [
    'teacherName',
    'institution',
    'course',
    'batch',
    'lineItemPurposes',
    'submittedDate',
    'status',
    'totalAmount',
    'Document'
];

const columnDisplayNameMap = {
    teacherName: 'Teacher',
    institution: 'Institution',
    course: 'Course',
    batch: 'Batch',
    lineItemPurposes: 'Details',
    submittedDate: 'Submitted',
    status: 'Status',
    totalAmount: 'Total (₹)',
    Document: 'Proof'
};

const TeacherExpenseClaim = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData?.user_id;

    const [currentTeacher, setCurrentTeacher] = useState(null);
    const [teacherClasses, setTeacherClasses] = useState([]);
    const [loadingTeacher, setLoadingTeacher] = useState(true);

    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchText, setSearchText] = useState('');

    const [institutions, setInstitutions] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);

    const [activeFilters, setActiveFilters] = useState({ status: 'All' });
    const [selectedDateFilter, setSelectedDateFilter] = useState('');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formMode, setFormMode] = useState('creation');
    const [formInitialData, setFormInitialData] = useState({});
    const [editingExpenseId, setEditingExpenseId] = useState(null);
    // Cascade state for filtering dropdowns by selected institute → course → level → programme → batch → class
    const [formCascade, setFormCascade] = useState({
        institution_id: '',
        course_id: '',
        level_id: '',
        programme_id: '',
        batch_id: ''
    });

    // Load teacher and assigned classes (use user_id for getClassesByTeacher)
    useEffect(() => {
        let cancelled = false;
        setLoadingTeacher(true);
        Promise.all([getAllTeachers(), getClassesByTeacher(currentUserId)])
            .then(([teachersRes, classesRes]) => {
                if (cancelled) return;
                const teachersList = teachersRes?.data || [];
                const teacher = teachersList.find((t) => t.user_id === currentUserId);
                setCurrentTeacher(teacher || null);
                if (!classesRes?.error && Array.isArray(classesRes?.data)) {
                    setTeacherClasses(classesRes.data);
                } else {
                    setTeacherClasses([]);
                }
            })
            .catch((e) => {
                if (!cancelled) {
                    console.error('Error loading teacher data:', e);
                    setCurrentTeacher(null);
                    setTeacherClasses([]);
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingTeacher(false);
            });
        return () => { cancelled = true; };
    }, [currentUserId]);

    // Load hierarchy for form options (and for display maps)
    useEffect(() => {
        if (teacherClasses.length === 0) return;
        Promise.all([
            getAllInstitutions(),
            getAllCourses(),
            getAllLevels(),
            getAllProgrammes(),
            getAllBatches()
        ]).then(([insRes, coursesRes, levelsRes, programmesRes, batchesRes]) => {
            setInstitutions(insRes?.data || []);
            setCourses(coursesRes?.data || []);
            setLevels(levelsRes?.data || []);
            setProgrammes(programmesRes?.data || []);
            setBatches(batchesRes?.data || []);
        });
    }, [teacherClasses.length]);

    // Sync form cascade from initial data when form opens (edit or pre-filled)
    useEffect(() => {
        if (!isFormOpen) {
            setFormCascade({ institution_id: '', course_id: '', level_id: '', programme_id: '', batch_id: '' });
            return;
        }
        setFormCascade({
            institution_id: formInitialData.institution_id ?? '',
            course_id: formInitialData.course_id ?? '',
            level_id: formInitialData.level_id ?? '',
            programme_id: formInitialData.programme_id ?? '',
            batch_id: formInitialData.batch_id ?? ''
        });
    }, [isFormOpen, formInitialData.institution_id, formInitialData.course_id, formInitialData.level_id, formInitialData.programme_id, formInitialData.batch_id]);

    // Fetch teacher's expenses (need teacher table id)
    useEffect(() => {
        if (!currentTeacher) {
            setExpenses([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        getExpensesByTeacher(currentTeacher.id)
            .then((result) => {
                if (result.error) {
                    setError(result.error);
                    setExpenses([]);
                } else {
                    setExpenses(result.data || []);
                }
            })
            .catch((err) => {
                setError(err?.message || 'Failed to load expenses');
                setExpenses([]);
            })
            .finally(() => setLoading(false));
    }, [currentTeacher]);

    const institutionMap = useMemo(() => {
        const map = {};
        (institutions || []).forEach((i) => {
            map[i.id || i.institution_id] = i.institution_name || i.institute_name || i.name;
        });
        return map;
    }, [institutions]);

    const courseMap = useMemo(() => {
        const map = {};
        (courses || []).forEach((c) => {
            map[c.id || c.course_id] = c.course_name || c.name;
        });
        return map;
    }, [courses]);

    const levelMap = useMemo(() => {
        const map = {};
        (levels || []).forEach((l) => {
            map[l.id || l.level_id] = l.level_name || l.name;
        });
        return map;
    }, [levels]);

    const programmeMap = useMemo(() => {
        const map = {};
        (programmes || []).forEach((p) => {
            map[p.id || p.programme_id] = p.programme_name || p.name;
        });
        return map;
    }, [programmes]);

    const batchMap = useMemo(() => {
        const map = {};
        (batches || []).forEach((b) => {
            map[b.id || b.batch_id] = b.batch_name || b.name;
        });
        return map;
    }, [batches]);

    const handleOpenAddModal = useCallback(() => {
        if (!currentTeacher) {
            alert('Teacher information not found. Please try logging in again.');
            return;
        }
        if (teacherClasses.length === 0) {
            alert('No classes assigned to you. Please contact admin to assign classes before submitting expenses.');
            return;
        }
        setFormInitialData({ lineItems: [] });
        setFormMode('creation');
        setEditingExpenseId(null);
        setIsFormOpen(true);
    }, [currentTeacher, teacherClasses.length]);

    const handleEditExpense = useCallback(async (row) => {
        if (row.status !== 'Pending') {
            alert("Only 'Pending' requests can be edited.");
            return;
        }
        const { data: fullExpense, error: err } = await getExpenseById(row.id);
        if (err) {
            alert('Failed to load expense details: ' + err);
            return;
        }
        setFormInitialData(fullExpense);
        setEditingExpenseId(row.id);
        setFormMode('edition');
        setIsFormOpen(true);
    }, []);

    const handleFormSubmit = useCallback(
        async (formData, mode) => {
            let calculatedTotal = 0;
            if (formData.lineItems && Array.isArray(formData.lineItems)) {
                calculatedTotal = formData.lineItems.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
            }
            if (calculatedTotal <= 0) {
                alert('Total amount must be greater than 0');
                return;
            }

            const selectedClass = teacherClasses.find((c) => (c.id || c.class_id) === formData.class_id) || teacherClasses.find((c) => c.id === formData.class_id);
            if (!selectedClass && mode === 'creation') {
                alert('Please select a class from your assigned classes.');
                return;
            }
            const classObj = selectedClass?.class || selectedClass;

            const expenseData = {
                teacher_id: currentTeacher.id,
                institution_id: formData.institution_id || classObj?.institute_id || classObj?.institution_id,
                course_id: formData.course_id || classObj?.course_id,
                level_id: formData.level_id || classObj?.level_id,
                programme_id: formData.programme_id || classObj?.programme_id,
                batch_id: formData.batch_id || classObj?.batch_id,
                class_id: formData.class_id || classObj?.id,
                expense_date: formData.expense_date,
                total_amount: calculatedTotal,
                description: formData.description || null
            };

            setLoading(true);
            try {
                if (mode === 'creation') {
                    const result = await createExpense(expenseData, formData.lineItems, formData.file);
                    if (result.error) throw new Error(result.error);
                    alert('Expense created successfully!');
                } else {
                    const result = await updateExpense(editingExpenseId, expenseData, formData.lineItems, formData.file);
                    if (result.error) throw new Error(result.error);
                    alert('Expense updated successfully!');
                }
                setIsFormOpen(false);
                setEditingExpenseId(null);
                setFormInitialData({});
                const { data } = await getExpensesByTeacher(currentTeacher.id);
                setExpenses(data || []);
            } catch (err) {
                alert('Error: ' + (err.message || 'Failed to save expense'));
            } finally {
                setLoading(false);
            }
        },
        [currentTeacher, teacherClasses, editingExpenseId]
    );

    const handleDeleteExpense = useCallback(async (row) => {
        const status = row?.status ?? row?.approved_status;
        if (status !== 'Pending') {
            alert("Only 'Pending' requests can be deleted.");
            return;
        }
        if (!window.confirm('Are you sure you want to delete this expense request?')) return;
        setLoading(true);
        try {
            const { error: err } = await deleteExpense(row.id);
            if (err) alert('Failed to delete: ' + err);
            else {
                setExpenses((prev) => prev.filter((e) => e.id !== row.id));
                alert('Expense deleted successfully!');
            }
        } finally {
            setLoading(false);
        }
    }, []);

    const handleFilterChange = useCallback((column, value) => {
        setActiveFilters((prev) => ({ ...prev, [column]: value }));
    }, []);

    // When user changes a hierarchy field, update cascade state and clear dependent fields so dropdowns filter correctly
    const handleFormFieldChange = useCallback((name, value) => {
        const clearChildren = (clears) => {
            setFormCascade((prev) => ({ ...prev, [name]: value ?? '', ...Object.fromEntries(clears.map((c) => [c, ''])) }));
            setFormInitialData((prev) => ({ ...prev, [name]: value ?? '', ...Object.fromEntries(clears.map((c) => [c, ''])) }));
        };
        if (name === 'institution_id') clearChildren(['course_id', 'level_id', 'programme_id', 'batch_id', 'class_id']);
        else if (name === 'course_id') clearChildren(['level_id', 'programme_id', 'batch_id', 'class_id']);
        else if (name === 'level_id') clearChildren(['programme_id', 'batch_id', 'class_id']);
        else if (name === 'programme_id') clearChildren(['batch_id', 'class_id']);
        else if (name === 'batch_id') clearChildren(['class_id']);
    }, []);

    const handleDownloadDocument = useCallback(async (filePath, fileName) => {
        if (!filePath) {
            alert('No document available');
            return;
        }
        const { error: err } = await downloadExpenseDocument(filePath, fileName);
        if (err) alert('Failed to download: ' + err);
    }, []);

    const filteredExpensesRaw = useMemo(() => {
        let filtered = [...expenses];
        if (activeFilters.status && activeFilters.status !== 'All') {
            filtered = filtered.filter((item) => item.status === activeFilters.status);
        }
        if (selectedDateFilter) {
            filtered = filtered.filter((exp) => {
                if (!exp.submitted_date) return false;
                return new Date(exp.submitted_date).toISOString().split('T')[0] === selectedDateFilter;
            });
        }
        if (searchText) {
            const q = searchText.toLowerCase();
            filtered = filtered.filter(
                (exp) =>
                    ((currentTeacher?.full_name || currentTeacher?.name) || '').toLowerCase().includes(q) ||
                    (institutionMap[exp.institution_id] || '').toLowerCase().includes(q) ||
                    (exp.description || '').toLowerCase().includes(q)
            );
        }
        return filtered;
    }, [expenses, activeFilters, selectedDateFilter, searchText, currentTeacher, institutionMap]);

    const transformedTableData = useMemo(() => {
        return filteredExpensesRaw.map((expense) => {
            const lineItemPurposes = expense.lineItems?.length ? (
                <div className="EXP_line-items-cell">
                    {expense.lineItems.map((item, index) => (
                        <div key={index} className="EXP_line-item-row" style={{ padding: '2px 0', fontSize: '12px' }}>
                            {item.purpose || 'Item'} (₹{Number(item.amount || 0).toLocaleString()})
                        </div>
                    ))}
                </div>
            ) : '-';
            return {
                ...expense,
                id: expense.id,
                teacherName: currentTeacher?.full_name || currentTeacher?.name || 'Unknown',
                institution: institutionMap[expense.institution_id] || '-',
                course: courseMap[expense.course_id] || '-',
                batch: batchMap[expense.batch_id] || '-',
                lineItemPurposes,
                submittedDate: expense.submitted_date ? new Date(expense.submitted_date).toLocaleDateString('en-GB') : '-',
                totalAmount: `₹${Number(expense.total_amount || 0).toLocaleString()}`,
                Document: expense.file_url ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                            className="DT_action-btn DT_view-doc"
                            title="Preview"
                            style={{ color: '#2196F3' }}
                            onClick={() => window.open(expense.file_url, '_blank')}
                        >
                            <FaEye size={16} />
                        </button>
                        <button
                            className="DT_action-btn DT_download-doc"
                            title="Download"
                            style={{ color: '#4CAF50' }}
                            onClick={() => handleDownloadDocument(expense.file_path, expense.file_name)}
                        >
                            <FaDownload size={16} />
                        </button>
                    </div>
                ) : '-',
                status: expense.status
            };
        });
    }, [filteredExpensesRaw, currentTeacher, institutionMap, courseMap, batchMap, handleDownloadDocument]);

    const getFormFields = useCallback(() => {
        const fields = [];
        const instId = formCascade.institution_id;
        const courseId = formCascade.course_id;
        const levelId = formCascade.level_id;
        const programmeId = formCascade.programme_id;
        const batchId = formCascade.batch_id;

        // Filter teacher classes by selected hierarchy so dropdowns show only valid options
        const byInst = instId ? teacherClasses.filter((c) => (c.institute_id || c.institution_id) === instId) : teacherClasses;
        const byCourse = courseId ? byInst.filter((c) => c.course_id === courseId) : byInst;
        const byLevel = levelId ? byCourse.filter((c) => c.level_id === levelId) : byCourse;
        const byProgramme = programmeId ? byLevel.filter((c) => c.programme_id === programmeId) : byLevel;
        const byBatch = batchId ? byProgramme.filter((c) => c.batch_id === batchId) : byProgramme;

        const allInstitutionIds = [...new Set(teacherClasses.map((c) => c.institute_id || c.institution_id).filter(Boolean))];
        const institutionOptions = institutions.filter((i) => allInstitutionIds.includes(i.id || i.institution_id));
        const courseIds = [...new Set(byInst.map((c) => c.course_id).filter(Boolean))];
        const courseOptions = courses.filter((c) => courseIds.includes(c.id || c.course_id));
        const levelIds = [...new Set(byCourse.map((c) => c.level_id).filter(Boolean))];
        const levelOptions = levels.filter((l) => levelIds.includes(l.id || l.level_id));
        const programmeIds = [...new Set(byLevel.map((c) => c.programme_id).filter(Boolean))];
        const programmeOptions = programmes.filter((p) => programmeIds.includes(p.id || p.programme_id));
        const batchIds = [...new Set(byProgramme.map((c) => c.batch_id).filter(Boolean))];
        const batchOptions = batches.filter((b) => batchIds.includes(b.id || b.batch_id));
        const classOptions = byBatch;

        if (institutionOptions.length > 0) {
            fields.push({
                name: 'institution_id',
                label: 'Institution',
                type: 'single-select',
                options: institutionOptions.map((i) => ({
                    label: i.institute_name || i.institution_name || i.name || 'Unknown',
                    value: i.id || i.institution_id
                })),
                required: true,
                fullWidth: true
            });
        }
        if (courseOptions.length > 0) {
            fields.push({
                name: 'course_id',
                label: 'Course',
                type: 'single-select',
                options: courseOptions.map((c) => ({ label: c.course_name || c.name || 'Unknown', value: c.id || c.course_id })),
                required: true,
                fullWidth: true
            });
        }
        if (levelOptions.length > 0) {
            fields.push({
                name: 'level_id',
                label: 'Level',
                type: 'single-select',
                options: levelOptions.map((l) => ({ label: l.level_name || l.name || 'Unknown', value: l.id || l.level_id })),
                required: true,
                fullWidth: true
            });
        }
        if (programmeOptions.length > 0) {
            fields.push({
                name: 'programme_id',
                label: 'Programme',
                type: 'single-select',
                options: programmeOptions.map((p) => ({ label: p.programme_name || p.name || 'Unknown', value: p.id || p.programme_id })),
                required: true,
                fullWidth: true
            });
        }
        if (batchOptions.length > 0) {
            fields.push({
                name: 'batch_id',
                label: 'Batch',
                type: 'single-select',
                options: batchOptions.map((b) => ({ label: b.batch_name || b.name || 'Unknown', value: b.id || b.batch_id })),
                required: true,
                fullWidth: true
            });
        }
        if (classOptions.length > 0) {
            fields.push({
                name: 'class_id',
                label: 'Class',
                type: 'single-select',
                options: classOptions.map((c) => ({
                    label: c.class_name || c.name || 'Unknown',
                    value: c.id || c.class_id
                })),
                required: true,
                fullWidth: true
            });
        }

        fields.push(
            { name: 'expense_date', label: 'Expense Date', type: 'date-start', required: true, fullWidth: false },
            {
                name: 'lineItems',
                label: 'Expense Line Items',
                type: 'repeater-group',
                fullWidth: true,
                required: true,
                descriptionText: 'Add specific expense items (Travel, Training, etc.)',
                subFields: [
                    { name: 'expense_type', label: 'Type', type: 'single-select', options: ['Travel', 'Training', 'Accommodation', 'Materials', 'Other'].map((t) => ({ label: t, value: t })), placeholder: 'Select', width: '25%', required: true },
                    { name: 'purpose', label: 'Purpose', type: 'text-enter', placeholder: 'Purpose', width: '25%', required: true },
                    { name: 'start_date', label: 'Start Date', type: 'date', placeholder: 'Date', width: '20%', required: true },
                    { name: 'end_date', label: 'End Date', type: 'date', placeholder: 'Date', width: '20%', required: true },
                    { name: 'amount', label: 'Amount (₹)', type: 'number', placeholder: '0', width: '10%', required: true }
                ]
            },
            { name: 'description', label: 'Description / Notes', type: 'textarea', fullWidth: true },
            {
                name: 'file',
                label: 'Supporting Document (PDF/Image)',
                type: 'file-upload',
                required: formMode === 'creation',
                fullWidth: true,
                fileUploadLimit: 5 * 1024 * 1024,
                hintText: 'Upload PDF, PNG, JPG. Max 5MB.',
                acceptedFileTypes: '.pdf,.png,.jpg,.jpeg'
            }
        );
        return fields;
    }, [teacherClasses, institutions, courses, levels, programmes, batches, formMode, formCascade]);

    const expenseFilterDefinitions = {
        status: [
            { value: 'All', label: 'All Statuses' },
            { value: 'Pending', label: 'Pending' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Rejected', label: 'Rejected' },
            { value: 'OnHold', label: 'On Hold' }
        ]
    };

    const summaryData = useMemo(() => {
        const pendingCount = expenses.filter((e) => e.status === 'Pending').length;
        const approvedCount = expenses.filter((e) => e.status === 'Approved').length;
        const totalApprovedAmount = expenses
            .filter((e) => e.status === 'Approved')
            .reduce((total, e) => total + parseFloat(e.total_amount || 0), 0);
        return {
            pendingCount,
            approvedCount,
            totalApprovedAmount: `₹${totalApprovedAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
            totalRequests: expenses.length
        };
    }, [expenses]);

    if (!loadingTeacher && (!currentTeacher || teacherClasses.length === 0)) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">My Expense Claims</h1>
                <p style={{ padding: '1rem', color: '#666' }}>
                    {!currentTeacher ? 'Teacher profile not found.' : 'No classes assigned to you. Contact admin to assign classes before submitting expenses.'}
                </p>
            </div>
        );
    }

    if (loadingTeacher) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">My Expense Claims</h1>
                <p>Loading…</p>
            </div>
        );
    }

    if (loading && expenses.length === 0 && !error) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">My Expense Claims</h1>
                <p>Loading expenses…</p>
            </div>
        );
    }

    if (error && expenses.length === 0) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">My Expense Claims</h1>
                <p style={{ color: 'red' }}>Error: {error}</p>
            </div>
        );
    }

    return (
        <div className="EXP_approval-dashboard">
            <h1 className="EXP_header">My Expense Claims</h1>
            <div className="EXP_summary-cards-row">
                <div className="EXP_summary-card EXP_pending-card">
                    <div className="EXP_card-title">Pending Requests</div>
                    <div className="EXP_card-value EXP_pending-value">{summaryData.pendingCount}</div>
                </div>
                <div className="EXP_summary-card EXP_approved-card">
                    <div className="EXP_card-title">Approved Expenses</div>
                    <div className="EXP_card-value EXP_approved-value">{summaryData.approvedCount}</div>
                </div>
                <div className="EXP_summary-card EXP_total-card">
                    <div className="EXP_card-title">Total Approved Amount</div>
                    <div className="EXP_card-value EXP_total-value">{summaryData.totalApprovedAmount}</div>
                </div>
            </div>
            <hr className="EXP_summary-separator" />
            <DynamicTable
                data={transformedTableData}
                columnOrder={EXPENSE_COLUMN_ORDER}
                columnDisplayNameMap={columnDisplayNameMap}
                title="Expense Requests"
                userRole={userRole}
                onEditRow={handleEditExpense}
                onDelete={handleDeleteExpense}
                onSearch={setSearchText}
                filterDefinitions={expenseFilterDefinitions}
                activeFilters={activeFilters}
                onFilterChange={handleFilterChange}
                showDateFilter={true}
                activeDateFilter={selectedDateFilter}
                onDateChange={setSelectedDateFilter}
                onAddNew={handleOpenAddModal}
                add_new_button_label="Add Expense Request"
                customDescription="Create and manage expense claims for your assigned classes. Admin/Super Admin will approve or reject."
                pillColumns={['status']}
            />
            <DynamicForm
                isOpen={isFormOpen}
                mode={formMode}
                fieldsConfig={getFormFields()}
                initialData={formInitialData}
                onFieldChange={handleFormFieldChange}
                onClose={() => {
                    setIsFormOpen(false);
                    setEditingExpenseId(null);
                    setFormInitialData({});
                }}
                onSubmit={handleFormSubmit}
            />
        </div>
    );
};

export default TeacherExpenseClaim;
