import React, { useState, useEffect, useMemo, useCallback } from "react";
import { PlusCircle, X, CheckCircle, Pencil, Trash2, Save } from "lucide-react";
import DynamicTable from "../Reusable/DynamicTable";
import "../../Styles/SuperAdmin/TeacherManagement.css";
import { getAllInstitutions } from "../../api/institutionsApi";
import { getCoursesByInstitution } from "../../api/coursesApi";
import { getLevelsByCourse } from "../../api/levelsApi";
import { getProgrammesByCourseLevel } from "../../api/programmesApi";
import { getAllBatches } from "../../api/batchesApi";
import { getAllClasses } from "../../api/classesApi";
import { getAdminInstitutionIds, getTeachersByFilters, createTeacher, updateTeacher } from "../../api/usersApi";

// Column order: full name, employee Id, Email, institute name, courses, level, programme, batch, class (Actions added by DynamicTable)
const AD_TEACHER_COLUMN_ORDER = [
  "fullName",
  "employeeId",
  "email",
  "instituteName",
  "courses",
  "level",
  "programme",
  "batch",
  "class",
];

const initialNewTeacherState = {
  fullName: "",
  employeeId: "",
  email: "",
  phone: "",
  username: "",
  password: "",
  instituteName: "",
  institutionId: "",
  courseId: "",
  levelId: "",
  programmeId: "",
  batchId: "",
  classId: "",
  courses: [],
  level: "",
  programme: "",
  batch: "",
  class: "",
};

const Ad_TeacherManagement = () => {
  const currentUserData = JSON.parse(sessionStorage.getItem("userData") || "{}");
  const currentUserId = currentUserData.user_id;

  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilters, setActiveFilters] = useState({
    institution: "",
    course: "",
    level: "",
    programme: "",
    batch: "",
    class: "",
  });

  const [institutions, setInstitutions] = useState([]);
  const [adminInstitutionIds, setAdminInstitutionIds] = useState([]); // admin's institution UUIDs (institutions.id)
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [courses, setCourses] = useState([]);
  const [levels, setLevels] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [batches, setBatches] = useState([]);
  const [classes, setClasses] = useState([]);

  const [teachers, setTeachers] = useState([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [updateError, setUpdateError] = useState(null);

  const [newTeacher, setNewTeacher] = useState(initialNewTeacherState);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [editTeacher, setEditTeacher] = useState(null);
  const [deletePopup, setDeletePopup] = useState({ open: false, teacher: null });

  // 1. Load admin's institution UUIDs (admin_institutions.institute_id = institutions.id)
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

  // 2. Load all institutions (then we filter by admin's institute_id for dropdown)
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
    getAllBatches().then(({ data, error }) => {
      if (error) {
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
    getAllClasses().then(({ data, error }) => {
      if (error) setClasses([]);
      else
        setClasses(
          (data || []).filter((c) => c.batch_id === activeFilters.batch)
        );
    });
  }, [activeFilters.batch]);

  // Fetch teachers: when "All Institutions" (no institution selected) use adminInstitutionIds so we show all teachers in admin's institutions
  useEffect(() => {
    if (loadingAdmin) return;
    if (adminInstitutionIds.length === 0) {
      setTeachers([]);
      return;
    }
    let cancelled = false;
    setLoadingTeachers(true);
    getTeachersByFilters(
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
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setTeachers([]);
          return;
        }
        setTeachers(data || []);
      })
      .finally(() => {
        if (!cancelled) setLoadingTeachers(false);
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

  // Only show institutions that belong to current admin (institutions.id = admin's institute UUIDs)
  const institutionsForFilter = useMemo(() => {
    if (loadingAdmin || adminInstitutionIds.length === 0) return [];
    return institutions.filter((i) => adminInstitutionIds.includes(i.id));
  }, [institutions, adminInstitutionIds, loadingAdmin]);

  const handleFilterChange = useCallback((column, value) => {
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
    return {
      institution: instOptions,
      course: courseOptions,
      level: levelOptions,
      programme: programmeOptions,
      batch: batchOptions,
      class: classOptions,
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

  // Table rows: teachers from API already have instituteName, level, programme, batch, class per row; apply search only
  const filteredTeachers = useMemo(() => {
    let data = [...teachers];
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      data = data.filter(
        (t) =>
          (t.fullName || "").toLowerCase().includes(q) ||
          (t.email || "").toLowerCase().includes(q) ||
          (t.employeeId || "").toLowerCase().includes(q)
      );
    }
    return data;
  }, [teachers, searchTerm]);

  const handleCloseForm = () => {
    setNewTeacher(initialNewTeacherState);
    setEditTeacher(null);
    setCreateError(null);
    setUpdateError(null);
    setShowForm(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewTeacher((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (e, key) => {
    const { value, checked } = e.target;
    setNewTeacher((prev) => {
      const current = prev[key] || [];
      if (checked) return { ...prev, [key]: [...current, value] };
      return { ...prev, [key]: current.filter((v) => v !== value) };
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);
    try {
      const userData = {
        full_name: newTeacher.fullName.trim(),
        email: newTeacher.email.trim(),
        username: (newTeacher.username || "").trim() || null,
        password: newTeacher.password,
        is_active: true,
      };
      const teacherData = {
        employee_id: (newTeacher.employeeId || "").trim(),
      };
      const { data, error } = await createTeacher(
        userData,
        teacherData,
        [],
        []
      );
      if (error) {
        const msg = error?.message || (typeof error === "string" ? error : "Failed to create teacher.");
        setCreateError(msg);
        setCreateLoading(false);
        return;
      }
      handleCloseForm();
      setShowSuccessPopup(true);
      setTimeout(() => setShowSuccessPopup(false), 3000);
      // Refetch teachers so the new one appears from DB
      const { data: refreshed } = await getTeachersByFilters(
        {
          institution_id: activeFilters.institution || undefined,
          course_id: activeFilters.course || undefined,
          level_id: activeFilters.level || undefined,
          programme_id: activeFilters.programme || undefined,
          batch_id: activeFilters.batch || undefined,
          class_id: activeFilters.class || undefined,
        },
        adminInstitutionIds
      );
      setTeachers(refreshed || []);
    } catch (err) {
      console.error("Create teacher error:", err);
      setCreateError(err?.message || "Failed to create teacher.");
    } finally {
      setCreateLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editTeacher?.user_id) return;
    setUpdateError(null);
    setUpdateLoading(true);
    try {
      const userData = {
        full_name: newTeacher.fullName?.trim() || editTeacher.fullName,
        email: newTeacher.email?.trim() || editTeacher.email,
        phone: newTeacher.phone?.trim() ?? "",
      };
      const teacherData = { employee_id: newTeacher.employeeId?.trim() || editTeacher.employeeId };
      const { data, error } = await updateTeacher(editTeacher.user_id, userData, teacherData);
      if (error) throw error;
      const updated = {
        ...editTeacher,
        ...newTeacher,
        fullName: userData.full_name,
        email: userData.email,
        phone: userData.phone,
        employeeId: teacherData.employee_id,
      };
      setTeachers((prev) =>
        prev.map((t) => (t.id === editTeacher.id ? updated : t))
      );
      setEditTeacher(null);
      setShowSuccessPopup(true);
      setTimeout(() => setShowSuccessPopup(false), 3000);
    } catch (err) {
      console.error("Update teacher error:", err);
      setUpdateError(err?.message || "Failed to update teacher.");
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleEdit = useCallback((teacher) => {
    setEditTeacher(teacher);
    setShowForm(true);
  }, []);

  const handleDelete = useCallback((teacher) => {
    setDeletePopup({ open: true, teacher });
  }, []);

  useEffect(() => {
    if (editTeacher) {
      setNewTeacher({
        ...initialNewTeacherState,
        ...editTeacher,
        courses: editTeacher.courses || [],
      });
    } else {
      setNewTeacher(initialNewTeacherState);
    }
  }, [editTeacher]);

  const courseLabels = useMemo(
    () =>
      courses.map((c) => ({
        id: c.id,
        label: c.course_name || c.name || c.id,
      })),
    [courses]
  );

  return (
    <div className="tm_user-management">
      <div className="tm_um-header">
        <h2 className="page-title">Teacher Management</h2>
      </div>

      {showForm && !editTeacher && (
        <div className="tm_user-form-card fade-in">
          <div className="tm_form-header">
            <h3>Create New Teacher</h3>
            <button
              type="button"
              className="tm_form-close-btn"
              onClick={handleCloseForm}
            >
              <X size={20} />
            </button>
          </div>
          <form className="tm_user-form" onSubmit={handleCreate}>
            <div className="tm_form-row">
              <div className="tm_form-group">
                <label>Full Name<span className="tm_required">*</span></label>
                <input
                  name="fullName"
                  placeholder="Full Name"
                  value={newTeacher.fullName}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="tm_form-group">
                <label>Employee ID<span className="tm_required">*</span></label>
                <input
                  name="employeeId"
                  placeholder="Employee ID"
                  value={newTeacher.employeeId}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
            <div className="tm_form-row">
              <div className="tm_form-group">
                <label>Email<span className="tm_required">*</span></label>
                <input
                  type="email"
                  name="email"
                  placeholder="Email"
                  value={newTeacher.email}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="tm_form-group">
                <label>Password<span className="tm_required">*</span></label>
                <input
                  type="password"
                  name="password"
                  placeholder="Password"
                  value={newTeacher.password}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
            <div className="tm_form-row">
              <div className="tm_form-group">
                <label>Username</label>
                <input
                  name="username"
                  placeholder="Username"
                  value={newTeacher.username}
                  onChange={handleChange}
                />
              </div>
              <div className="tm_form-group">
                <label>Phone</label>
                <input
                  name="phone"
                  placeholder="Phone"
                  value={newTeacher.phone}
                  onChange={handleChange}
                />
              </div>
            </div>
            {createError && (
              <div className="tm_form-row" style={{ color: "var(--color-error)" }}>
                <div className="tm_form-group" style={{ gridColumn: "span 2" }}>
                  {createError}
                </div>
              </div>
            )}
            <div className="tm_form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={createLoading}
              >
                <Save size={20} style={{ marginRight: "8px" }} />
                {createLoading ? "Saving…" : "Save Teacher"}
              </button>
            </div>
          </form>
        </div>
      )}

      <DynamicTable
        data={filteredTeachers}
        userRole="Admin"
        columnOrder={AD_TEACHER_COLUMN_ORDER}
        title="Teachers"
        filterDefinitions={filterDefinitions}
        activeFilters={activeFilters}
        onFilterChange={handleFilterChange}
        onSearch={setSearchTerm}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onAddNew={() => {
          setNewTeacher(initialNewTeacherState);
          setShowForm(true);
        }}
        add_new_button_label="Create Teacher"
        pillColumns={["courses", "instituteName", "level", "programme", "batch", "class"]}
        customDescription={
          loadingTeachers
            ? "Loading teachers…"
            : "Use filters to narrow the list. Click Create Teacher to add a new teacher."
        }
      />

      {editTeacher && (
        <div className="tm_modal-overlay fade-in">
          <div className="tm_success-modal tm_modal-content-form">
            <div
              className="tm_form-header"
              style={{ border: "none", paddingBottom: 0 }}
            >
              <h3 style={{ fontSize: "var(--font-size-xl)" }}>
                Edit Teacher: {editTeacher.fullName}
              </h3>
              <button
                type="button"
                className="tm_form-close-btn"
                onClick={handleCloseForm}
              >
                <X size={20} />
              </button>
            </div>
            <form className="tm_user-form" onSubmit={handleUpdate}>
              <div className="tm_form-row">
                <div className="tm_form-group">
                  <label>Full Name<span className="tm_required">*</span></label>
                  <input
                    name="fullName"
                    value={newTeacher.fullName}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="tm_form-group">
                  <label>Employee ID<span className="tm_required">*</span></label>
                  <input
                    name="employeeId"
                    value={newTeacher.employeeId}
                    onChange={handleChange}
                    disabled
                  />
                </div>
              </div>
              <div className="tm_form-row">
                <div className="tm_form-group">
                  <label>Email<span className="tm_required">*</span></label>
                  <input
                    type="email"
                    name="email"
                    value={newTeacher.email}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="tm_form-group">
                  <label>Phone</label>
                  <input
                    name="phone"
                    value={newTeacher.phone}
                    onChange={handleChange}
                  />
                </div>
              </div>
              {courseLabels.length > 0 && (
                <div className="tm_form-row">
                  <div className="tm_form-group" style={{ gridColumn: "span 2" }}>
                    <label>Courses</label>
                    <div className="tm_checkbox-group">
                      {courseLabels.map((c) => (
                        <label key={c.id} className="tm_checkbox-label">
                          <input
                            type="checkbox"
                            value={c.label}
                            checked={(newTeacher.courses || []).includes(c.label)}
                            onChange={(e) => handleCheckboxChange(e, "courses")}
                          />
                          {c.label}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {updateError && (
                <div className="tm_form-row" style={{ color: "var(--color-error)" }}>
                  <div className="tm_form-group" style={{ gridColumn: "span 2" }}>
                    {updateError}
                  </div>
                </div>
              )}
              <div className="tm_form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={updateLoading}
                >
                  <Save size={20} style={{ marginRight: "8px" }} />
                  {updateLoading ? "Updating…" : "Update Teacher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSuccessPopup && (
        <div className="tm_modal-overlay fade-in">
          <div className="tm_success-modal">
            <CheckCircle size={48} className="tm_success-icon" />
            <h3 className="tm_success-title">Success!</h3>
            <p className="tm_success-message">Teacher saved successfully!</p>
            <button
              className="btn btn-primary"
              onClick={() => setShowSuccessPopup(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {deletePopup.open && (
        <div className="tm_modal-overlay fade-in">
          <div
            className="tm_success-modal"
            style={{ background: "var(--color-white)" }}
          >
            <Trash2
              size={48}
              style={{ color: "var(--color-error)" }}
              className="tm_success-icon"
            />
            <h3
              className="tm_success-title"
              style={{ color: "var(--color-error-dark)" }}
            >
              Confirm Deletion
            </h3>
            <p className="tm_success-message">
              Are you sure you want to delete **{deletePopup.teacher?.fullName}
              **?
            </p>
            <button
              className="btn btn-primary"
              style={{
                backgroundColor: "var(--color-error)",
                width: "100%",
                marginBottom: "10px",
              }}
              onClick={() => {
                setTeachers((prev) =>
                  prev.filter((t) => t.id !== deletePopup.teacher.id)
                );
                setDeletePopup({ open: false, teacher: null });
                setShowSuccessPopup(true);
                setTimeout(() => setShowSuccessPopup(false), 3000);
              }}
            >
              Confirm Delete
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => setDeletePopup({ open: false, teacher: null })}
              style={{ width: "100%" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Ad_TeacherManagement;
