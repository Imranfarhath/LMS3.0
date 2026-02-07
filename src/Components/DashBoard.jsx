// Dashboard.jsx
import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom"; // Import useNavigate
import {
  FiUsers,
  FiBookOpen,
  FiLayers,
  FiBarChart2,
  FiHome,
  FiMenu,
  FiX,
  FiClock,
  FiUpload,
  FiFileText,
  FiSearch,
  FiSettings,
  FiClipboard,
  FiCheckSquare,
  FiGrid,
  FiDollarSign,
  FiPackage,
  FiAward,
  FiUser,
} from "react-icons/fi";
import { 
  LuLayoutDashboard, 
  LuUsers, 
  LuLandmark, 
  LuBookOpen, 
  LuGraduationCap, 
  LuBoxes, 
  LuCalendarClock, 
  LuUserCheck, 
  LuClipboardList, 
  LuFileStack, 
  LuMedal, 
  LuReceipt,
  LuBarcode,
  LuUserRound, 
} from "react-icons/lu";
import { HiUserCircle } from "react-icons/hi";
import UserManagement from "./SuperAdmin/UserManagement";
import CourseAndMaterial from "./SuperAdmin/CourseAndManagement";
import ReportsAnalytics from "./SuperAdmin/ReportsAnalytics";
import "../Styles/DashBoard.css";
import TeacherManagement from "./SuperAdmin/TeacherManagement";
import Ad_TeacherManagement from "./Admin/Ad_TeacherManagement";
import StudentManagement from "./SuperAdmin/StudentManagement";
import AttendanceManagement from "./SuperAdmin/AttendanceManagement";
import Ad_AttendanceManagement from "./Admin/Ad_AttendanceManagement";
import Batches from "./SuperAdmin/Batches";
import Ad_Batches from "./Admin/Ad_Batches";
import MaterialManagement from "./SuperAdmin/MaterialsManagement";
import Ad_MaterialsManagement from "./Admin/Ad_MaterialsManagement";
import Assignments from "./SuperAdmin/Assignments/Assignment";
import Ad_CardSelection from "../Components/Admin/Ad_CardSelection";
import Ad_AssignmeentManagement from "../Components/Admin/Ad_AssignmentManagement";
import InstitutionsDashboard from "./SuperAdmin/InstitutionsDashboard";
import ExpenseApprovalDashboard from "./SuperAdmin/ExpenseApproval";
import TeacherBatches from "./SuperAdmin/TeacherBatches";
import MyBatches from "./Teacher/MyBatches";
import TeacherMaterials from "./Teacher/TeacherMaterial";
import TeacherReportsAnalytics from "./Teacher/TeacherReportsAndAnalytics";
import StudentBatches from "./Student/StudentBatches";
import StudentAttendance from "./Student/StudentAttendance";
import TeacherAttendanceManagement from "./Teacher/TeacherAttendanceManagement";
import TeacherTimetable from "./Teacher/TeacherTimetable";
import TeacherExpenseClaim from "./Teacher/TeacherExpenseClaim";
import StudentReportAnalytics from "./Student/StudentReportsAndAnalytics";
import Programme from "./SuperAdmin/PackageManagement";
import Ad_PackageManagement from "./Admin/Ad_PackageManagement";
import CourseCompletion from "./SuperAdmin/CourseCompletion";
import TeacherCourseCompletion from "./Teacher/TeacherCourseCompletion";
import Ad_CourseCompletion from "./Admin/Ad_CourseCompletion";
import CourseManagement from "./SuperAdmin/CourseAndManagement";
import Ad_CourseAndManagement from "./Admin/Ad_CourseAndManagement";
import AssignmentManagement from "./SuperAdmin/Assignments/Assignment";
import StudentMaterial from "./Student/StudentMaterial";
import DynamicProfile from "./Reusable/DynamicProfile";
import MarksManagement from "./SuperAdmin/MarksManagement";
import Ad_MarksManagement from "./Admin/Ad_MarksManagement";
import TimetablePage from "./SuperAdmin/Timetable";
import Ad_Timetable from "./Admin/Ad_Timetable";
import Ad_ExpenseApproval from "./Admin/Ad_ExpenseApproval";
import Ad_ReportsAnalytics from "./Admin/Ad_ReportsAnalytics";

const Dashboard = () => {
  const location = useLocation();
  const navigate = useNavigate(); // Initialize useNavigate
  
  // Define valid roles for checking
  const validRoles = ["Super Admin", "Admin", "Teacher", "Student"];

  // --- START NEW LOGIC FOR ROLE DETERMINATION ---
  let initialRole = location.state?.role || 
                    sessionStorage.getItem('userRole') || 
                    localStorage.getItem('userRole');

  let userData = location.state?.user;

if (!userData) {
    const sessionData = sessionStorage.getItem('userData');
    if (sessionData) {
        userData = JSON.parse(sessionData);
    } else {
        const localData = localStorage.getItem('userData');
        if (localData) {
            userData = JSON.parse(localData);
        }
    }
}

console.log("User Data in Dashboard:", userData);

  const userRole = validRoles.includes(initialRole) ? initialRole : undefined;
  
  // State declarations - must be before they're used (Student has no Dashboard tab; default to first menu item)
  const defaultMenu = userRole === "Student" ? "MyBatch" : "Dashboard";
  const [activeMenu, setActiveMenu] = useState(defaultMenu);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  useEffect(() => {
    if (!userRole) {
      console.log("No valid role or session found. Navigating to login page.");
      navigate("/", { replace: true }); // Navigate to the root path
    }
  }, [userRole, navigate]); // Depend on userRole and navigate

  // Handle logout
  const handleLogout = () => {
    const confirmLogout = window.confirm('Are you sure you want to logout?');
    
    if (confirmLogout) {
      // Clear all session storage
      sessionStorage.clear();
      
      // Clear all local storage
      localStorage.clear();
      
      // Clear all cookies
      document.cookie.split(";").forEach((c) => {
        document.cookie = c
          .replace(/^ +/, "")
          .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
      });
      
      // Close dropdown
      setProfileDropdownOpen(false);
      
      // Navigate to login page
      navigate("/", { replace: true });
    } else {
      // User cancelled, just close dropdown
      setProfileDropdownOpen(false);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownOpen && !event.target.closest('.user-profile')) {
        setProfileDropdownOpen(false);
      }
    };

    if (profileDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [profileDropdownOpen]);

  const roleBasedMenus = {
 "Super Admin": [
    { id: "Dashboard", label: "Dashboard", icon: LuLayoutDashboard }, // Better than Home for apps
    { id: "Users", label: "User Management", icon: LuUsers},
    { id: "Institutions", label: "Institutions", icon: LuLandmark }, // Represents a building/authority
    { id: "Batches", label: "Batches", icon: LuBoxes}, // Represents groups/collections
    { id: "Courses", label: "Courses & Subjects", icon: LuBookOpen }, // Specific to learning
    { id: "Programme", label: "Programme", icon: LuGraduationCap }, // Specific to degrees
    { id: "TimeTable", label: "Timetable", icon: LuCalendarClock }, // Visualizes Time + Date
    { id: "Attendance", label: "Attendance", icon: LuUserCheck}, // Visualizes checking a person
    { id: "Marks", label: "Marks", icon: LuClipboardList }, // Visualizes a grade sheet
    { id: "Reports & Analytics", label: "Reports & Analytics", icon: LuBarcode },
    { id: "Materials", label: "Materials", icon: LuFileStack }, // Represents multiple files
    { id: "Course Completion", label: "Course Completion", icon: LuMedal },
    { id: "ExpenseApprovals", label: "Expense Approvals", icon: LuReceipt }, // Better than Dollar for general expenses
    { id: "Profile", label: "Profile", icon: LuUserRound},
],
    Admin: [
      { id: "Dashboard", label: "Dashboard", icon: FiHome },
      { id: "Teachers", label: "Teachers", icon: FiUsers },
      { id: "Students", label: "Students", icon: FiUsers },
      { id: "Batches", label: "Batches", icon: FiLayers },
      { id: "Courses", label: "Courses & Subjects", icon: LuBookOpen },
      { id: "Programme", label: "Programme", icon: FiPackage },
      { id: "Marks", label: "Marks", icon: FiUser },
     { id: "Attendance", label: "Attendance", icon: FiCheckSquare },
     { id: "Materials", label: "Materials", icon: FiClipboard },
     { id: "TimeTable", label: "Timetable", icon: FiLayers },
      { id: "Course Completion", label: "Course Completion", icon: FiAward },
      { id: "ExpenseApprovals", label: "Expense Approvals", icon: FiDollarSign },
      { id: "Reports & Analytics", label: "Reports (Limited Scope)", icon: FiBarChart2 },
       { id: "Profile", label: "Profile", icon: FiUser },
    ],
    Teacher: [
      { id: "Dashboard", label: "Dashboard", icon: FiHome },
      { id: "MyBatches", label: "My Batches", icon: FiLayers },
      { id: "Attendance", label: "Attendance", icon: FiCheckSquare },
      { id: "Materials", label: "Materials", icon: FiClipboard },
      { id: "TimeTable", label: "Timetable", icon: FiLayers },
      { id: "Course Completions", label: "Course Completions", icon: FiAward },
      { id: "Reports", label: "Reports (Batch-level)", icon: FiBarChart2 },
      { id: "ExpenseClaim", label: "Expense Claim", icon: FiDollarSign },
       { id: "Profile", label: "Profile", icon: FiUser },
    ],
    Student: [
      { id: "MyBatch", label: "My Batch", icon: FiLayers },
      { id: "Notes", label: "Notes", icon: FiClipboard },
      { id: "Attendances", label: "Attendance", icon: FiCheckSquare },
      { id: "GradesReports", label: "Grades & Reports", icon: FiBarChart2 },
      { id: "Profile", label: "Profile", icon: FiUser },
    ],
  };

  const menuItems = userRole ? roleBasedMenus[userRole] : []; 
  
  if (!userRole) {
    return null; // Don't render anything while redirecting
  }

  const renderContent = () => {
    switch (activeMenu) {
      case "UserManagement":
      case "Users":
        return <UserManagement />;
      case "Teachers":
        return userRole === "Admin" ? <Ad_TeacherManagement /> : <TeacherManagement />;
      case "ExpenseApprovals":
        return userRole === "Admin" ? <Ad_ExpenseApproval userRole={userRole} /> : <ExpenseApprovalDashboard userRole={userRole} />;
      case "ExpenseClaim":
        return <TeacherExpenseClaim userRole={userRole} />;
      case "Students":
        // return <StudentManagement />;
        return <Ad_CardSelection/>;
      case "Materials":
        if (userRole === "Teacher") {
          return <TeacherMaterials userRole={userRole} />;
        }
        if (userRole === "Admin") {
          return <Ad_MaterialsManagement userRole={userRole} />;
        }
        if (userRole === "Super Admin") {
          return <MaterialManagement userRole={userRole} />;
        }
        return null;
      case "Material":
         return <AssignmentManagement/>;
      case "StudyMaterials":
        return <TeacherMaterials />;
      case "Attendance":
        if (userRole === "Admin") return <Ad_AttendanceManagement userRole={userRole} />;
        if (userRole === "Teacher") return <TeacherAttendanceManagement userRole={userRole} />;
        return <AttendanceManagement userRole={userRole} />;
      case "Attendances":
        return <StudentAttendance />;
      case "Programme":
        return userRole === "Admin" ? <Ad_PackageManagement userRole={userRole} /> : <Programme userRole={userRole} />;
      case "Assignment":
        return <AssignmentManagement/>;
      case "Notes":
        return <StudentMaterial/>;
      case "Courses":
        return userRole === "Admin" ? <Ad_CourseAndManagement userRole={userRole} /> : <CourseManagement userRole={userRole} />;
      case "Course Completion":
        if (userRole === 'Teacher') return <TeacherCourseCompletion userRole={userRole} />;
        if (userRole === 'Admin') return <Ad_CourseCompletion userRole={userRole} />;
        return <CourseCompletion userRole={userRole} />;
      case "Course Completions":
        if (userRole === 'Teacher') return <TeacherCourseCompletion userRole={userRole} />;
        if (userRole === 'Admin') return <Ad_CourseCompletion userRole={userRole} />;
        return <CourseCompletion userRole={userRole} />;
      case "CourseMaterial":
        return <CourseAndMaterial />;
      case "TimeTable":
        if (userRole === "Admin") return <Ad_Timetable userRole={userRole} />;
        if (userRole === "Teacher") return <TeacherTimetable userRole={userRole} />;
        return <TimetablePage userRole={userRole} />;

      case "GradesReports":
        return <StudentReportAnalytics />;
      case "Assignments":
         return <Assignments userRole={userRole} />;
      case "BatchEnrollment":
      case "Batches":
        return userRole === "Admin" ? <Ad_Batches userRole={userRole} /> : <Batches userRole={userRole} />;
      case "MyBatches":
        return <MyBatches/>;
      case "MyBatch":
        return <StudentBatches/>;
      case "Reports":
        return <TeacherReportsAnalytics/>;
      case "Marks":
        return userRole === "Admin" ? <Ad_MarksManagement userRole={userRole} /> : <MarksManagement userRole={userRole} />;
      case "Reports & Analytics":
        return userRole === "Admin" ? <Ad_ReportsAnalytics userRole={userRole} /> : <ReportsAnalytics userRole={userRole} />;
        
      case "Institutions":
        return <InstitutionsDashboard  userRole={userRole}/>;
      case "Profile":
        return <DynamicProfile userRole={userRole}/>;
      case "Dashboard":
        return <DashboardOverview userRole={userRole} userData={userData} setActiveMenu={setActiveMenu} />;
      default:
        return <PlaceholderContent title={activeMenu} />;
    }
  };

  return (
    <div className="dashboard-container">

      <nav className="top-navbar">
        <div className="navbar-left">
          <button
            className="mobile-menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle menu"
          >
            {sidebarOpen ? <FiX /> : <FiMenu />}
          </button>

          <div className="navbar-logo-wrapper">
            <img
              src="/logo/logo.jpg"
              alt="My Career Point Logo"
              className="navbar-logo"
              onError={(e) => {
                e.target.src =
                  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="18" fill="%23E91E63"/></svg>';
              }}
            />
          </div>
          <h1 className="navbar-title">My Career Point</h1>
        </div>

        <div className="navbar-right">
          <div className="user-profile" style={{ position: 'relative' }}>
            <div 
              className="user-profile-trigger"
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '8px', 
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: '4px',
                transition: 'background-color 0.2s'
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.05)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            >
              <span className="user-role">{userData?.username}</span>
              <div className="user-avatar">
                <HiUserCircle />
              </div>
            </div>
            
            {profileDropdownOpen && (
              <>
                <div 
                  className="dropdown-overlay"
                  onClick={() => setProfileDropdownOpen(false)}
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 998
                  }}
                />
                <div 
                  className="profile-dropdown"
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '8px',
                    backgroundColor: '#fff',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    minWidth: '160px',
                    zIndex: 999,
                    overflow: 'hidden'
                  }}
                >
                  <button
                    onClick={handleLogout}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      border: 'none',
                      backgroundColor: 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '14px',
                      color: '#e91e63',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.target.style.backgroundColor = '#f5f5f5'}
                    onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                  >
                    <FiX style={{ fontSize: '16px' }} />
                    Logout
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <nav className="sidebar-nav">
          <h3 className="sidebar-role-title">{userRole}</h3>
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`sidebar-item ${
                  activeMenu === item.id ? "active" : ""
                }`}
                onClick={() => {
                  setActiveMenu(item.id);
                  setSidebarOpen(false);
                }}
              >
                <Icon className="sidebar-icon" />
                <span className="sidebar-text">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="main-content">{renderContent()}</main>
    </div>
  );
};

// ===================== Dashboard Overview =====================
const DashboardOverview = ({ userRole, userData, setActiveMenu }) => {
  const [stats, setStats] = useState({ totalStudents: 0, totalBatches: 0, totalTeachers: 0, pendingRequests: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userRole || userRole === "Student") {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { getDashboardStats } = await import("../api/dashboardApi");
      const data = await getDashboardStats(userRole, userData);
      if (!cancelled) {
        setStats(data);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [userRole, userData]);

  const showTeachers = userRole !== "Teacher";
  const kpis = [
    { label: "Total Students", value: stats.totalStudents, icon: <FiUsers />, color: "stat-icon-pink" },
    { label: "Total Batches", value: stats.totalBatches, icon: <FiLayers />, color: "stat-icon-orange" },
    ...(showTeachers ? [{ label: "Total Teachers", value: stats.totalTeachers, icon: <FiBookOpen />, color: "stat-icon-success" }] : []),
    { label: "Pending Requests", value: stats.pendingRequests, icon: <FiClock />, color: "stat-icon-info" },
  ];

  const quickLinks = [
    { label: "Create User", icon: <FiUsers />, menu: "UserManagement" },
    { label: "Create Batch", icon: <FiLayers />, menu: "BatchEnrollment" },
    { label: "Upload Material", icon: <FiUpload />, menu: "CourseMaterial" },
  ];

  return (
    <div className="dashboard-overview">
      <h2 className="page-title">Dashboard Overview</h2>

      {loading ? (
        <p className="text-center text-muted">Loading stats...</p>
      ) : (
        <>
          <div className="stats-grid">
            {kpis.map((kpi, i) => (
              <div key={i} className="stat-card">
                <div className={`stat-icon ${kpi.color}`}>{kpi.icon}</div>
                <div className="stat-content">
                  <p className="stat-label">{kpi.label}</p>
                  <h3 className="stat-value">{kpi.value}</h3>
                  <p className="stat-change positive">Updated recently</p>
                </div>
              </div>
            ))}
          </div>

          <div className="dashboard-content-grid">
            <div className="dashboard-card">
              <h3 className="card-title">Quick Links</h3>
              <div className="quick-actions">
                {quickLinks.map((q, i) => (
                  <button
                    key={i}
                    className="quick-action-btn"
                    onClick={() => setActiveMenu(q.menu)}
                  >
                    {q.icon}
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const PlaceholderContent = ({ title }) => (
  <div className="placeholder-content">
    <h2 className="page-title">{title}</h2>
    <div className="placeholder-card">
      <p>This section is under development.</p>
      <p>Content will be added soon.</p>
    </div>
  </div>
);

export default Dashboard;