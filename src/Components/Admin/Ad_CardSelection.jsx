import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
    FiSearch, FiPlus, FiEdit2, FiTrash2,
    FiX, FiAlertTriangle, FiCheckCircle,
} from "react-icons/fi";
import { CheckCircle } from "lucide-react"; 
import { RiUserForbidFill } from "react-icons/ri"; 
import DynamicTable from "../Reusable/DynamicTable";
import "../../Styles/Admin/Ad_CardSelection.css";
import { getAllInstitutions } from "../../api/institutionsApi";
import { getCoursesByInstitution } from "../../api/coursesApi";
import { getLevelsByCourse } from "../../api/levelsApi";
import { getProgrammesByCourseLevel } from "../../api/programmesApi";
import { getAllBatches } from "../../api/batchesApi";
import { getAllClasses } from "../../api/classesApi";
import { getAdminInstitutionIds, getStudentsByFilters } from "../../api/usersApi";

// --- NEW HELPER FUNCTIONS (Copied from TeacherManagement) ---
// Helper function to format date as YYYY-MM-DD
const formatDate = (date) => date.toISOString().split('T')[0];

// Helper function to calculate date one week from now
const getOneWeekFromNow = (startDate = new Date()) => {
    const nextWeek = new Date(startDate);
    nextWeek.setDate(startDate.getDate() + 7);
    return formatDate(nextWeek);
};

// --- COLUMN DEFINITIONS (Updated to include suspension dates) ---
const STUDENT_COLUMN_ORDER = [
    'fullName', 'rollNumber', 'instituteName', 'program', 'level', 'package', 'class', 
    'courses', 'admissionDate', 'suspensionStart', 'suspensionEnd', 'status', 'email', 'phone'
];

// --- Main Component ---
const Ad_CardSelection = () => {
    const currentUserData = JSON.parse(sessionStorage.getItem("userData") || "{}");
    const currentUserId = currentUserData.user_id;

    // --- State Management for Students (same pattern as Teacher Management) ---
    const [students, setStudents] = useState([]);
    const [adminInstitutionIds, setAdminInstitutionIds] = useState([]);
    const [loadingAdmin, setLoadingAdmin] = useState(true);
    const [loadingStudents, setLoadingStudents] = useState(false);
    const [studentSearchTerm, setStudentSearchTerm] = useState("");
    const [activeFilters, setActiveFilters] = useState({
        institution: "",
        course: "",
        level: "",
        programme: "",
        batch: "",
        class: "",
        status: "",
    });

    const [institutions, setInstitutions] = useState([]);
    const [courses, setCourses] = useState([]);
    const [levels, setLevels] = useState([]);
    const [programmes, setProgrammes] = useState([]);
    const [batches, setBatches] = useState([]);
    const [classes, setClasses] = useState([]);

    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(null);

    // 1. Load admin's institution IDs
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
                    console.error("Error loading admin institutions:", e);
                    setAdminInstitutionIds([]);
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingAdmin(false);
            });
        return () => { cancelled = true; };
    }, [currentUserId]);

    // 2. Load all institutions (filter by admin's for dropdown)
    useEffect(() => {
        getAllInstitutions().then(({ data }) => setInstitutions(data || []));
    }, []);

    useEffect(() => {
        if (!activeFilters.institution) {
            setCourses([]);
            return;
        }
        getCoursesByInstitution(activeFilters.institution).then(({ data }) =>
            setCourses(data || [])
        );
    }, [activeFilters.institution]);

    useEffect(() => {
        if (!activeFilters.course) {
            setLevels([]);
            return;
        }
        getLevelsByCourse(activeFilters.course).then(({ data }) =>
            setLevels(data || [])
        );
    }, [activeFilters.course]);

    useEffect(() => {
        if (!activeFilters.course || !activeFilters.level) {
            setProgrammes([]);
            return;
        }
        getProgrammesByCourseLevel(activeFilters.course, activeFilters.level).then(
            ({ data }) => setProgrammes(data || [])
        );
    }, [activeFilters.course, activeFilters.level]);

    useEffect(() => {
        getAllBatches().then(({ data, error: err }) => {
            if (err) {
                setBatches([]);
                return;
            }
            let list = data || [];
            if (activeFilters.institution)
                list = list.filter((b) => b.institute_id === activeFilters.institution);
            if (activeFilters.programme)
                list = list.filter((b) => b.programme_id === activeFilters.programme);
            setBatches(list);
        });
    }, [activeFilters.institution, activeFilters.programme]);

    useEffect(() => {
        if (!activeFilters.batch) {
            setClasses([]);
            return;
        }
        getAllClasses().then(({ data, error: err }) => {
            if (err) setClasses([]);
            else setClasses((data || []).filter((c) => c.batch_id === activeFilters.batch));
        });
    }, [activeFilters.batch]);

    // 3. Fetch students by filters (same as Teacher Management)
    useEffect(() => {
        if (loadingAdmin) return;
        if (adminInstitutionIds.length === 0) {
            setStudents([]);
            return;
        }
        let cancelled = false;
        setLoadingStudents(true);
        getStudentsByFilters(
            {
                institution_id: activeFilters.institution || undefined,
                course_id: activeFilters.course || undefined,
                level_id: activeFilters.level || undefined,
                programme_id: activeFilters.programme || undefined,
                batch_id: activeFilters.batch || undefined,
                class_id: activeFilters.class || undefined,
            },
            adminInstitutionIds
        )
            .then(({ data, error: err }) => {
                if (cancelled) return;
                if (err) {
                    setError(err?.message || "Failed to load students.");
                    setStudents([]);
                    return;
                }
                setError(null);
                setStudents(data || []);
            })
            .finally(() => {
                if (!cancelled) setLoadingStudents(false);
            });
        return () => { cancelled = true; };
    }, [
        loadingAdmin,
        adminInstitutionIds,
        activeFilters.institution,
        activeFilters.course,
        activeFilters.level,
        activeFilters.programme,
        activeFilters.batch,
        activeFilters.class,
    ]);
    
    // --- SUSPENSION STATE (Copied from TeacherManagement) ---
    const [suspendPopup, setSuspendPopup] = useState({ 
        open: false, 
        student: null, // Changed from 'teacher' to 'student'
        reason: '', 
        status: 'Suspended',
        start_date: formatDate(new Date()),
        end_date: getOneWeekFromNow(new Date()) 
    }); 

    // Institutions for dropdown (only admin's assigned)
    const institutionsForFilter = useMemo(() => {
        if (loadingAdmin || adminInstitutionIds.length === 0) return [];
        return institutions.filter((i) => adminInstitutionIds.includes(i.id));
    }, [institutions, adminInstitutionIds, loadingAdmin]);

    // Filter definitions (same structure as Teacher Management: API-driven dropdowns)
    const filterDefinitions = useMemo(() => {
        const instOptions = [
            { value: "", label: loadingAdmin ? "Loading…" : "All Institutions" },
            ...institutionsForFilter.map((i) => ({
                value: i.id,
                label: i.institute_name || i.name || i.id,
            })),
        ];
        const courseOptions = [
            { value: "", label: "All Courses" },
            ...courses.map((c) => ({
                value: c.id,
                label: c.course_name || c.name || c.id,
            })),
        ];
        const levelOptions = [
            { value: "", label: "All Levels" },
            ...levels.map((l) => ({
                value: l.id,
                label: l.level_name || l.name || l.id,
            })),
        ];
        const programmeOptions = [
            { value: "", label: "All Programmes" },
            ...programmes.map((p) => ({
                value: p.id,
                label: p.programme_name || p.name || p.id,
            })),
        ];
        const batchOptions = [
            { value: "", label: "All Batches" },
            ...batches.map((b) => ({
                value: b.id,
                label: b.batch_name || b.name || b.id,
            })),
        ];
        const classOptions = [
            { value: "", label: "All Classes" },
            ...classes.map((c) => ({
                value: c.id,
                label: c.class_name || c.name || c.id,
            })),
        ];
        const statusOptions = [
            { value: "", label: "All Status" },
            { value: "Active", label: "Active" },
            { value: "Suspended", label: "Suspended" },
        ];
        return {
            institution: instOptions,
            course: courseOptions,
            level: levelOptions,
            programme: programmeOptions,
            batch: batchOptions,
            class: classOptions,
            status: statusOptions,
        };
    }, [
        institutionsForFilter,
        courses,
        levels,
        programmes,
        batches,
        classes,
        loadingAdmin,
    ]);

    // Table rows: filter by search + status only (institution/course/level/etc. applied via API)
    const filteredStudents = useMemo(() => {
        let data = [...students];
        if (studentSearchTerm) {
            const q = studentSearchTerm.toLowerCase();
            data = data.filter(
                (d) =>
                    (d.fullName || "").toLowerCase().includes(q) ||
                    (d.rollNumber || "").toLowerCase().includes(q) ||
                    (d.email || "").toLowerCase().includes(q)
            );
        }
        if (activeFilters.status) {
            data = data.filter((d) => (d.status || "Active") === activeFilters.status);
        }
        return data;
    }, [students, studentSearchTerm, activeFilters.status]);

    // Filter change with cascade clear (same as Teacher Management)
    const handleStudentFilterChange = useCallback((column, value) => {
        setActiveFilters((prev) => {
            const next = { ...prev, [column]: value };
            if (column === "institution") {
                next.course = "";
                next.level = "";
                next.programme = "";
                next.batch = "";
                next.class = "";
            } else if (column === "course") {
                next.level = "";
                next.programme = "";
                next.batch = "";
                next.class = "";
            } else if (column === "level") {
                next.programme = "";
                next.batch = "";
                next.class = "";
            } else if (column === "programme") {
                next.batch = "";
                next.class = "";
            } else if (column === "batch") {
                next.class = "";
            }
            return next;
        });
    }, []);
    
    const handleStudentEdit = useCallback((student) => { alert(`Edit Student: ${student.fullName}`); }, []);
    const handleStudentDelete = useCallback((student) => { 
        if (window.confirm(`Are you sure you want to delete student: "${student.fullName}"?`)) {
            setStudents(prev => prev.filter(s => s.id !== student.id));
            alert(`Student ${student.fullName} deleted.`);
        }
    }, [setStudents]);
    const handleStudentAddNew = () => { alert("Opening form to enroll new student..."); }
    
    // --- SUSPEND / REACTIVATE HANDLERS (Adapted from TeacherManagement) ---
    const handleStudentSuspendReactivate = useCallback((student) => { 
        const isSuspended = student.status === 'Suspended';
        const today = formatDate(new Date());

        setSuspendPopup({ 
            open: true, 
            student: student, 
            reason: student.suspensionReason || '', 
            status: isSuspended ? 'Active' : 'Suspended', 
            start_date: isSuspended ? '' : (student.suspensionStart || today), 
            end_date: isSuspended ? '' : (student.suspensionEnd || getOneWeekFromNow(new Date())) 
        });
    }, []);

    const handleStudentSuspendConfirm = (e) => {
        e.preventDefault();
        const isSuspending = suspendPopup.status === 'Suspended';
        let finalStart = suspendPopup.start_date;
        let finalEnd = suspendPopup.end_date;
        
        if (isSuspending) {
            if (!finalStart) finalStart = formatDate(new Date());
            if (!finalEnd || new Date(finalEnd) < new Date(finalStart)) { 
                finalEnd = getOneWeekFromNow(new Date(finalStart));
            }
        } else {
            finalStart = '';
            finalEnd = '';
        }

        setStudents(prev => prev.map(s => 
            s.id === suspendPopup.student.id 
            ? { 
                ...s, 
                status: suspendPopup.status, 
                suspensionReason: isSuspending ? suspendPopup.reason : '',
                suspensionStart: finalStart,
                suspensionEnd: finalEnd
              }
            : s
        ));
        
        setSuspendPopup({ open: false, student: null, reason: '', status: 'Suspended', start_date: formatDate(new Date()), end_date: getOneWeekFromNow(new Date()) });
        setSuccess(isSuspending ? `Student ${suspendPopup.student.fullName} suspended successfully.` : `Student ${suspendPopup.student.fullName} reactivated.`);
        setTimeout(() => setSuccess(null), 3000); 
    };

    // --- MAIN RENDER ---
    return (
        <div className="ad_cs_batch-pro-wrapper">
            
            <div className="ad_cs_batch-pro-header-main">
                <h1 className="ad_cs_page-title">Student Management</h1>
            </div>
            
            {/* Feedback Messages (Simplified) */}
            {error && <div className="ad_cs_batch-pro-message ad_cs_error"><FiAlertTriangle size={16} /> {error}</div>}
            {success && <div className="ad_cs_batch-pro-message ad_cs_success"><FiCheckCircle size={16} /> {success}</div>}
            
         
            <DynamicTable
                data={filteredStudents}
                columnOrder={STUDENT_COLUMN_ORDER}
                title="Students"
                onEdit={handleStudentEdit}
                onDelete={handleStudentDelete}
                onSuspendReactivate={handleStudentSuspendReactivate}
                filterDefinitions={filterDefinitions}
                activeFilters={activeFilters}
                onFilterChange={handleStudentFilterChange}
                onSearch={setStudentSearchTerm}
                pillColumns={['courses']}
                customDescription={
                    loadingAdmin || loadingStudents
                        ? "Loading students…"
                        : adminInstitutionIds.length === 0
                            ? "No institutions assigned. Contact your administrator."
                            : "Manage enrolled students in your institutions. Use filters to narrow the list."
                }
            />
            
            {/* ==================================
               SUSPEND/REACTIVATE MODAL (Copied & Adapted)
               ================================== */}
            {suspendPopup.open && (
                <div className="tm_modal-overlay fade-in">
                    <div className="tm_success-modal" style={{ maxWidth: '500px' }}>
                        {suspendPopup.status === 'Suspended' ? (
                            <RiUserForbidFill size={48} style={{color: 'var(--brand-orange)'}} className="tm_success-icon" />
                        ) : (
                            <CheckCircle size={48} className="tm_success-icon" />
                        )}
                        
                        <h3 className="tm_success-title" style={{color: suspendPopup.status === 'Suspended' ? 'var(--brand-orange-dark)' : 'var(--color-success-dark)'}}>
                            {suspendPopup.status === 'Suspended' ? 'Confirm Suspension' : 'Confirm Reactivation'}
                        </h3>
                        
                        <p className="tm_success-message" style={{marginBottom: 'var(--space-4)'}}>
                            {suspendPopup.status === 'Suspended' ? 
                                `Apply suspension for ${suspendPopup.student.fullName}.` : 
                                `Reactivate ${suspendPopup.student.fullName}. Suspension reason/dates will be cleared.`
                            }
                        </p>

                        <form onSubmit={handleStudentSuspendConfirm} style={{width: '100%'}}>
                          <div className="tm_form-group">
                            <label style={{textAlign: 'left'}}>Status<span className="tm_required">*</span></label>
                            <select 
                              name="status" 
                              value={suspendPopup.status} 
                              onChange={(e) => {
                                  setSuspendPopup(prev => ({ 
                                      ...prev, 
                                      status: e.target.value,
                                  }));
                              }}
                              required
                              className="tm_search-input" 
                              style={{paddingLeft: 'var(--space-4)', minWidth: 'unset'}}
                            >
                              <option value="Active">Active</option>
                              <option value="Suspended">Suspended</option>
                            </select>
                          </div>

                          {suspendPopup.status === 'Suspended' && (
                            <>
                              {/* Reason for Suspension */}
                              <div className="tm_form-group" style={{marginBottom: 'var(--space-4)'}}>
                                  <label style={{textAlign: 'left'}}>Reason for Suspension<span className="tm_required">*</span></label>
                                  <input 
                                      name="reason" 
                                      placeholder="Enter reason..." 
                                      value={suspendPopup.reason} 
                                      onChange={(e) => setSuspendPopup(prev => ({ ...prev, reason: e.target.value }))}
                                      required
                                      className="tm_search-input" 
                                      style={{paddingLeft: 'var(--space-4)', minWidth: 'unset'}}
                                  />
                              </div>
                              
                              {/* Suspension Timeline (Date Range) */}
                              <div className="tm_form-group">
                                  <label style={{textAlign: 'left'}}>Suspension Timeline (Start to End)</label>
                                  <div className="tm_form-row" style={{gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)'}}>
                                      <input 
                                          type="date"
                                          name="start_date" 
                                          value={suspendPopup.start_date} 
                                          onChange={(e) => {
                                              let end = suspendPopup.end_date;
                                              if (!end || new Date(end) <= new Date(e.target.value)) {
                                                  end = getOneWeekFromNow(new Date(e.target.value || formatDate(new Date())));
                                              }
                                              setSuspendPopup(prev => ({ ...prev, start_date: e.target.value, end_date: end }));
                                          }}
                                          className="tm_search-input" 
                                          style={{paddingLeft: 'var(--space-4)', minWidth: 'unset'}}
                                      />
                                      <input 
                                          type="date"
                                          name="end_date" 
                                          value={suspendPopup.end_date} 
                                          onChange={(e) => setSuspendPopup(prev => ({ ...prev, end_date: e.target.value }))}
                                          min={suspendPopup.start_date || formatDate(new Date())} 
                                          className="tm_search-input" 
                                          style={{paddingLeft: 'var(--space-4)', minWidth: 'unset'}}
                                      />
                                  </div>
                                  <small style={{textAlign: 'left', marginTop: '5px', color: 'var(--color-gray-600)'}}>
                                      *Default end date is 1 week from start date if left empty.
                                  </small>
                              </div>
                            </>
                          )}

                          <button 
                            type="submit"
                            className="btn btn-primary" 
                            style={{backgroundColor: suspendPopup.status === 'Suspended' ? 'var(--brand-orange)' : 'var(--color-success)', width: '100%', marginTop: 'var(--space-6)', marginBottom: '10px'}}
                          >
                            {suspendPopup.status === 'Suspended' ? 'Confirm Suspend' : 'Confirm Reactivate'}
                          </button>
                          <button 
                            type="button"
                            className="btn btn-secondary" 
                            onClick={() => setSuspendPopup({open: false, student: null, reason: '', status: 'Suspended', start_date: formatDate(new Date()), end_date: getOneWeekFromNow(new Date())})}
                            style={{width: '100%', color: 'var(--color-gray-700)', borderColor: 'var(--color-gray-300)'}}
                          >
                            Cancel
                          </button>
                        </form>
                    </div>
                </div>
            )}

        </div>
    );
};

export default Ad_CardSelection;