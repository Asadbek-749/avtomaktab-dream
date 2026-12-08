import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { IconBook, IconCalendarEvent, IconUsers } from '@tabler/icons-react';
import { StatCard } from '../../components/ui/StatCard';
import { useGroupStore } from '../../store/groupStore';
import { useAuthStore } from '../../store/authStore';
import { useStudentStore } from '../../store/studentStore';

// Date.getDay() tartibida: 0 = yakshanba
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export const TeacherDashboard = () => {
  const user = useAuthStore(state => state.user);
  const { groups, fetchGroups } = useGroupStore();
  const { students, fetchStudents } = useStudentStore();

  useEffect(() => {
    fetchGroups();
    fetchStudents();
  }, [fetchGroups, fetchStudents]);

  const myGroups = groups.filter(g => g.teacherId === user?.id);
  const myGroupIds = new Set(myGroups.map(g => g.id));
  const totalStudents = students.filter(s => s.groupId && myGroupIds.has(s.groupId)).length;

  const todayKey = DAY_KEYS[new Date().getDay()];
  const todayLessons = myGroups.reduce(
    (acc, g) => acc + g.schedule.filter(slot => slot.day === todayKey).length,
    0
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-text-primary">Xush kelibsiz, {user?.name}!</h2>
        <p className="text-text-muted">Sizning darslaringiz va o'quvchilaringiz statistikasi</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          title="Mening guruhlarim"
          value={myGroups.length}
          icon={IconBook}
        />
        <StatCard
          title="Jami O'quvchilar"
          value={totalStudents}
          icon={IconUsers}
        />
        <StatCard
          title="Bugungi darslar"
          value={todayLessons}
          icon={IconCalendarEvent}
        />
      </div>
      
      {/* Teacher specific quick actions could go here */}
    </motion.div>
  );
};

export default TeacherDashboard;
