import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { FaEye, FaDownload } from 'react-icons/fa';
import DynamicTable from "../Reusable/DynamicTable";
import '../../Styles/SuperAdmin/ExpenseApprovalForm.css';

import {
    getAllExpenses,
    updateExpenseStatus,
    downloadExpenseDocument
} from '../../api/expensesApi';
import { getAllInstitutions } from '../../api/institutionsApi';
import { getAllCourses } from '../../api/coursesApi';
import { getAllLevels } from '../../api/levelsApi';
import { getAllProgrammes } from '../../api/programmesApi';
import { getAllBatches } from '../../api/batchesApi';
import { getAllClasses } from '../../api/classesApi';
import { getAllTeachers, getAdminInstitutionIds } from '../../api/usersApi';

const EXPENSE_COLUMN_ORDER = [
    'id',
    'teacherName',
    'institution',
    'course',
    'batch',
    'lineItemPurposes',
    'submittedDate',
    'status',
    'totalAmount',
    'Document',
];

const columnDisplayNameMap = {
    id: 'ID',
    teacherName: 'Teacher',
    institution: 'Institution',
    course: 'Course',
    batch: 'Batch',
    lineItemPurposes: 'Details',
    submittedDate: 'Submitted',
    status: 'Status',
    totalAmount: 'Total (₹)',
    Document: 'Proof',
};

const Ad_ExpenseApproval = ({ userRole }) => {
    const currentUserData = JSON.parse(sessionStorage.getItem('userData') || localStorage.getItem('userData') || '{}');
    const currentUserId = currentUserData?.user_id;

    const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
    const [loadingAdmin, setLoadingAdmin] = useState(true);

    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchText, setSearchText] = useState('');

    const [institutions, setInstitutions] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);
    const [classes, setClasses] = useState([]);
    const [teachers, setTeachers] = useState([]);

    const [activeFilters, setActiveFilters] = useState({ status: 'All' });
    const [selectedDateFilter, setSelectedDateFilter] = useState('');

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
        const idSet = new Set(adminInstitutionIds);
        const fetchHierarchy = async () => {
            const [insRes, coursesRes, levelsRes, programmesRes, batchesRes, classesRes, teachersRes] = await Promise.all([
                getAllInstitutions(),
                getAllCourses(),
                getAllLevels(),
                getAllProgrammes(),
                getAllBatches(),
                getAllClasses(),
                getAllTeachers()
            ]);
            setInstitutions((insRes.data || []).filter((i) => idSet.has(i.id)));
            setCourses(coursesRes.data || []);
            setLevels(levelsRes.data || []);
            setProgrammes(programmesRes.data || []);
            setBatches(batchesRes.data || []);
            setClasses(classesRes.data || []);
            setTeachers(teachersRes.data || []);
        };
        fetchHierarchy();
    }, [loadingAdmin, adminInstitutionIds]);

    useEffect(() => {
        if (loadingAdmin || adminInstitutionIds.length === 0) {
            setExpenses([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        const idSet = new Set(adminInstitutionIds);
        getAllExpenses()
            .then((result) => {
                if (result.error) {
                    setError(result.error);
                    setExpenses([]);
                } else {
                    const list = (result.data || []).filter((e) => e.institution_id && idSet.has(e.institution_id));
                    setExpenses(list);
                }
            })
            .catch((err) => {
                setError(err?.message || 'Failed to load expenses');
                setExpenses([]);
            })
            .finally(() => setLoading(false));
    }, [loadingAdmin, adminInstitutionIds]);

    const adminIdSet = useMemo(() => new Set(adminInstitutionIds), [adminInstitutionIds]);

    const institutionMap = useMemo(() => {
        const map = {};
        institutions.forEach((i) => {
            map[i.id || i.institution_id] = i.institution_name || i.institute_name || i.name;
        });
        return map;
    }, [institutions]);

    const courseMap = useMemo(() => {
        const map = {};
        courses.forEach((c) => {
            map[c.id || c.course_id] = c.course_name || c.name;
        });
        return map;
    }, [courses]);

    const levelMap = useMemo(() => {
        const map = {};
        levels.forEach((l) => {
            map[l.id || l.level_id] = l.level_name || l.name;
        });
        return map;
    }, [levels]);

    const programmeMap = useMemo(() => {
        const map = {};
        programmes.forEach((p) => {
            map[p.id || p.programme_id] = p.programme_name || p.name;
        });
        return map;
    }, [programmes]);

    const batchMap = useMemo(() => {
        const map = {};
        batches.forEach((b) => {
            map[b.id || b.batch_id] = b.batch_name || b.name;
        });
        return map;
    }, [batches]);

    const classMap = useMemo(() => {
        const map = {};
        classes.forEach((c) => {
            map[c.id || c.class_id] = c.class_name || c.name;
        });
        return map;
    }, [classes]);

    const teacherMap = useMemo(() => {
        const map = {};
        teachers.forEach((t) => {
            const name = t.full_name || t.name || 'Unknown';
            map[t.id] = name;
            if (t.user_id) map[t.user_id] = name;
        });
        return map;
    }, [teachers]);

    const handleFilterChange = useCallback((column, value) => {
        setActiveFilters((prev) => ({ ...prev, [column]: value }));
    }, []);

    const handleDownloadDocument = useCallback(async (filePath, fileName) => {
        if (!filePath) {
            alert('No document available');
            return;
        }
        const { error: err } = await downloadExpenseDocument(filePath, fileName);
        if (err) alert('Failed to download document: ' + err);
    }, []);

    const handleStatusChange = useCallback(
        async (id, newStatus) => {
            if (!currentUserId) {
                alert('User information not found');
                return;
            }
            const expense = expenses.find((e) => e.id === id);
            if (expense && !adminIdSet.has(expense.institution_id)) {
                alert('You can only approve or reject expenses from your assigned institutions.');
                return;
            }
            const rejectionReason = newStatus === 'Rejected' ? prompt('Please enter rejection reason:') : null;
            if (newStatus === 'Rejected' && !rejectionReason) return;

            setLoading(true);
            const { error: err } = await updateExpenseStatus(id, newStatus, currentUserId, rejectionReason);
            if (err) {
                alert('Failed to update status: ' + err);
            } else {
                alert(`Expense has been ${newStatus}.`);
                setExpenses((prev) =>
                    prev.map((exp) =>
                        exp.id === id
                            ? {
                                  ...exp,
                                  status: newStatus,
                                  approved_by: currentUserId,
                                  approval_date: new Date().toISOString(),
                                  rejection_reason: rejectionReason
                              }
                            : exp
                    )
                );
            }
            setLoading(false);
        },
        [currentUserId, expenses, adminIdSet]
    );

    const handleHoldStatus = useCallback(
        async (rowOrId) => {
            const id = typeof rowOrId === 'object' ? rowOrId.id : rowOrId;
            const expense = expenses.find((e) => e.id === id);
            if (expense && !adminIdSet.has(expense.institution_id)) {
                alert('You can only put on hold expenses from your assigned institutions.');
                return;
            }
            setLoading(true);
            const { error: err } = await updateExpenseStatus(id, 'OnHold', currentUserId);
            if (err) alert('Failed to hold expense: ' + err);
            else setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, status: 'OnHold' } : e)));
            setLoading(false);
        },
        [currentUserId, expenses, adminIdSet]
    );

    const filteredExpensesRaw = useMemo(() => {
        let filtered = [...expenses];
        if (activeFilters.status && activeFilters.status !== 'All') {
            filtered = filtered.filter((item) => item.status === activeFilters.status);
        }
        if (selectedDateFilter) {
            filtered = filtered.filter((expense) => {
                if (!expense.submitted_date) return false;
                const d = new Date(expense.submitted_date).toISOString().split('T')[0];
                return d === selectedDateFilter;
            });
        }
        if (searchText) {
            const q = searchText.toLowerCase();
            filtered = filtered.filter((expense) => {
                const teacherName = teacherMap[expense.teacher_id] || '';
                const institutionName = institutionMap[expense.institution_id] || '';
                return (
                    teacherName.toLowerCase().includes(q) ||
                    institutionName.toLowerCase().includes(q) ||
                    expense.description?.toLowerCase().includes(q)
                );
            });
        }
        return filtered;
    }, [expenses, activeFilters, selectedDateFilter, searchText, teacherMap, institutionMap]);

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
                teacherName: teacherMap[expense.teacher_id] || 'Unknown',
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
                            title="Preview Document"
                            style={{ color: '#2196F3' }}
                            onClick={() => window.open(expense.file_url, '_blank')}
                        >
                            <FaEye size={16} />
                        </button>
                        <button
                            className="DT_action-btn DT_download-doc"
                            title="Download Document"
                            style={{ color: '#4CAF50' }}
                            onClick={() => handleDownloadDocument(expense.file_path, expense.file_name)}
                        >
                            <FaDownload size={16} />
                        </button>
                    </div>
                ) : '-',
                approved_status: expense.status
            };
        });
    }, [filteredExpensesRaw, teacherMap, institutionMap, courseMap, batchMap, handleDownloadDocument]);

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

    if (!loadingAdmin && adminInstitutionIds.length === 0) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">Expense Approvals</h1>
                <p style={{ padding: '1rem', color: '#666' }}>No institutions assigned. Contact Super Admin to get access.</p>
            </div>
        );
    }

    if (loadingAdmin) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">Expense Approvals</h1>
                <p>Loading...</p>
            </div>
        );
    }

    if (loading && expenses.length === 0 && !error) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">Expense Approvals</h1>
                <p>Loading expenses...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="EXP_approval-dashboard">
                <h1 className="EXP_header">Expense Approvals</h1>
                <p style={{ color: 'red' }}>Error: {error}</p>
            </div>
        );
    }

    return (
        <div className="EXP_approval-dashboard">
            <h1 className="EXP_header">Expense Approvals</h1>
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
                onStatusChange={handleStatusChange}
                onHold={handleHoldStatus}
                onSearch={setSearchText}
                filterDefinitions={expenseFilterDefinitions}
                activeFilters={activeFilters}
                onFilterChange={handleFilterChange}
                showDateFilter={true}
                activeDateFilter={selectedDateFilter}
                onDateChange={setSelectedDateFilter}
                customDescription="Approve or reject expense requests for your assigned institutions only."
                pillColumns={['status']}
            />
        </div>
    );
};

export default Ad_ExpenseApproval;
