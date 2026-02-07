import { supabase } from '../config/supabaseClient';
import { getAdminInstitutionIds } from './usersApi';
import { getClassesByTeacher } from './classesApi';
import { getExpenseStatistics } from './expensesApi';

/**
 * Get dashboard stats for Super Admin (all data).
 */
async function getSuperAdminStats() {
  const [studentsRes, batchesRes, teachersRes, expenseRes] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }),
    supabase.from('batches').select('id', { count: 'exact', head: true }),
    supabase.from('teachers').select('id', { count: 'exact', head: true }),
    getExpenseStatistics({}),
  ]);

  return {
    totalStudents: studentsRes.count ?? 0,
    totalBatches: batchesRes.count ?? 0,
    totalTeachers: teachersRes.count ?? 0,
    pendingRequests: expenseRes.data?.pendingCount ?? 0,
  };
}

/**
 * Get dashboard stats for Admin (assigned institutions only).
 */
async function getAdminStats(userId) {
  const { data: institutionIds, error: instError } = await getAdminInstitutionIds(userId);
  if (instError || !institutionIds?.length) {
    return { totalStudents: 0, totalBatches: 0, totalTeachers: 0, pendingRequests: 0 };
  }

  const [studentsRes, batchesRes, expenseRes] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).in('institute_id', institutionIds),
    supabase.from('batches').select('id', { count: 'exact', head: true }).in('institute_id', institutionIds),
    Promise.all(institutionIds.map((id) => getExpenseStatistics({ institution_id: id }))),
  ]);

  let pendingRequests = 0;
  if (Array.isArray(expenseRes)) {
    expenseRes.forEach((r) => {
      if (r.data?.pendingCount) pendingRequests += r.data.pendingCount;
    });
  }

  // Teachers: count distinct teachers assigned to classes in these institutions
  const { data: classes, error: classesErr } = await supabase
    .from('classes')
    .select('id')
    .in('institute_id', institutionIds)
    .eq('is_active', true);
  if (classesErr || !classes?.length) {
    return {
      totalStudents: studentsRes.count ?? 0,
      totalBatches: batchesRes.count ?? 0,
      totalTeachers: 0,
      pendingRequests,
    };
  }
  const classIds = classes.map((c) => c.id);
  const { data: assignments } = await supabase
    .from('class_teachers')
    .select('teacher_id')
    .in('class_id', classIds)
    .eq('is_active', true);
  const uniqueTeacherIds = new Set((assignments || []).map((a) => a.teacher_id));

  return {
    totalStudents: studentsRes.count ?? 0,
    totalBatches: batchesRes.count ?? 0,
    totalTeachers: uniqueTeacherIds.size,
    pendingRequests,
  };
}

/**
 * Get dashboard stats for Teacher (assigned class(es) only).
 */
async function getTeacherStats(userId) {
  const { data: classes, error: classesErr } = await getClassesByTeacher(userId);
  if (classesErr || !classes?.length) {
    const teacherRow = await supabase.from('teachers').select('id').eq('user_id', userId).single();
    const pending = teacherRow.data
      ? (await getExpenseStatistics({ teacher_id: teacherRow.data.id })).data?.pendingCount ?? 0
      : 0;
    return { totalStudents: 0, totalBatches: 0, pendingRequests: pending };
  }

  const classIds = classes.map((c) => c.id);
  const batchIds = [...new Set(classes.map((c) => c.batch_id).filter(Boolean))];

  const [{ count: studentCount }, expenseRes] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).in('class_id', classIds),
    (async () => {
      const { data: teacherRow } = await supabase.from('teachers').select('id').eq('user_id', userId).single();
      if (!teacherRow?.id) return { data: { pendingCount: 0 } };
      return getExpenseStatistics({ teacher_id: teacherRow.id });
    })(),
  ]);

  return {
    totalStudents: studentCount ?? 0,
    totalBatches: batchIds.length,
    pendingRequests: expenseRes.data?.pendingCount ?? 0,
  };
}

/**
 * Get dashboard statistics for the current user by role.
 * @param {string} role - 'Super Admin' | 'Admin' | 'Teacher'
 * @param {Object} userData - { user_id }
 * @returns {Promise<{ totalStudents: number, totalBatches: number, totalTeachers?: number, pendingRequests: number }>}
 */
export async function getDashboardStats(role, userData) {
  const userId = userData?.user_id;
  try {
    if (role === 'Super Admin') return await getSuperAdminStats();
    if (role === 'Admin' && userId) return await getAdminStats(userId);
    if (role === 'Teacher' && userId) return await getTeacherStats(userId);
    return { totalStudents: 0, totalBatches: 0, totalTeachers: 0, pendingRequests: 0 };
  } catch (err) {
    console.error('getDashboardStats error:', err);
    return { totalStudents: 0, totalBatches: 0, totalTeachers: 0, pendingRequests: 0 };
  }
}
