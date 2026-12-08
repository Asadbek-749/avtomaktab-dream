import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { IconCheck, IconFileCheck, IconFileX, IconPhone, IconX } from '@tabler/icons-react';
import { useStudentStore } from '../../../store/studentStore';
import { useGroupStore } from '../../../store/groupStore';
import { Button, cn } from '../../../components/ui/Button';

type DocKey = 'photo' | 'form083' | 'passport';
const DOCS: { key: DocKey; label: string; full: string }[] = [
  { key: 'photo', label: '3x4 rasm', full: '3x4 rasm' },
  { key: 'form083', label: '083/h', full: '083/h tibbiy ma\'lumotnoma' },
  { key: 'passport', label: 'Pasport', full: 'Pasport nusxasi' },
];

export const DocumentsPage = () => {
  const { students, fetchStudents, updateStudent } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();

  const [selectedGroupId, setSelectedGroupId] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    fetchStudents();
    fetchGroups();
  }, [fetchStudents, fetchGroups]);

  const docsOf = (s: any): Record<DocKey, boolean> => ({ photo: false, form083: false, passport: false, ...(s.providedDocuments || {}) });

  const getGroupName = (id: string) => groups.find(g => g.id === id)?.name || 'Guruhsiz';

  const missingDocsList = students
    .filter(s => s.status === 'active')
    .filter(s => {
      const d = docsOf(s);
      return (!d.photo || !d.form083 || !d.passport) && (selectedGroupId === 'all' || s.groupId === selectedGroupId);
    })
    // Barqaror tartib: chip bosilib ma'lumot qayta yuklanganda kartochkalar joyidan sakramasin
    .sort((a, b) =>
      getGroupName(a.groupId).localeCompare(getGroupName(b.groupId), 'uz', { numeric: true }) ||
      `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, 'uz', { numeric: true }) ||
      a.id.localeCompare(b.id));

  const itemsPerPage = 10;
  const totalPages = Math.ceil(missingDocsList.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentItems = missingDocsList.slice(startIndex, startIndex + itemsPerPage);

  // Hujjat belgilanib ro'yxat qisqarsa, bo'sh sahifada qolib ketmaslik uchun
  useEffect(() => {
    if (currentPage > 1 && currentPage > totalPages) setCurrentPage(Math.max(1, totalPages));
  }, [currentPage, totalPages]);


  /** Hujjat holatini almashtiradi (topshirdi / topshirmadi) */
  const toggleDoc = async (student: any, key: DocKey) => {
    const id = `${student.id}:${key}`;
    if (savingKey) return;
    setSavingKey(id);
    try {
      const docs = docsOf(student);
      await updateStudent(student.id, { providedDocuments: { ...docs, [key]: !docs[key] } } as any);
    } catch {
      alert("Saqlashda xatolik yuz berdi");
    } finally {
      setSavingKey(null);
    }
  };

  const DocChip = ({ student, doc }: { student: any; doc: typeof DOCS[number] }) => {
    const done = docsOf(student)[doc.key];
    const busy = savingKey === `${student.id}:${doc.key}`;
    return (
      <button
        type="button"
        onClick={() => toggleDoc(student, doc.key)}
        disabled={busy}
        title={`${doc.full}: ${done ? 'topshirilgan' : 'topshirilmagan'} (bosib o'zgartiring)`}
        className={cn(
          'press inline-flex items-center justify-center gap-1 h-9 px-3 rounded-full text-xs font-semibold border whitespace-nowrap',
          done ? 'bg-success/10 text-success border-success/20' : 'bg-danger/10 text-danger border-danger/20',
          busy && 'opacity-50'
        )}
      >
        {done ? <IconCheck size={14} /> : <IconX size={14} />}
        {doc.label}
      </button>
    );
  };

  const pagination = totalPages > 1 && (
    <div className="flex justify-between items-center gap-2 px-4 py-3 border-t border-border">
      <p className="text-sm text-text-muted">{currentPage} / {totalPages}</p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}>Oldingi</Button>
        <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}>Keyingi</Button>
      </div>
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-text-primary">Hujjatlar nazorati</h2>
          <p className="text-sm text-text-secondary">Hujjati to'liq bo'lmagan o'quvchilar</p>
        </div>
        <select
          value={selectedGroupId}
          onChange={(e) => { setSelectedGroupId(e.target.value); setCurrentPage(1); }}
          className="w-full md:w-64 h-11 bg-bg-card border border-border rounded-[10px] px-3 text-base md:text-sm text-text-primary focus:outline-none focus:border-accent cursor-pointer"
        >
          <option value="all">Barcha guruhlar</option>
          {groups.map(g => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
      </div>

      <div className="rise bg-danger/5 border border-danger/20 rounded-2xl p-4 flex items-center gap-4">
        <span className="w-12 h-12 rounded-xl bg-danger/10 text-danger flex items-center justify-center flex-shrink-0">
          <IconFileX size={24} />
        </span>
        <div className="min-w-0">
          <div className="text-2xl font-extrabold text-danger tabular leading-tight">{missingDocsList.length} ta o'quvchi</div>
          <p className="text-sm text-text-secondary">Hujjat topshirilganda chipni bosing: ro'yxatdan avtomatik chiqib ketadi.</p>
        </div>
      </div>

      {missingDocsList.length === 0 ? (
        <div className="bg-bg-card border border-border rounded-2xl py-12 flex flex-col items-center text-center text-text-secondary px-4">
          <IconFileCheck size={44} className="text-success mb-2" />
          Barcha o'quvchilarning hujjatlari to'liq topshirilgan
        </div>
      ) : (
        <>
          {/* Telefon: kartochkalar */}
          <div className="stagger md:hidden flex flex-col gap-2.5">
            {currentItems.map(student => (
              <div key={student.id} className="bg-bg-card border border-border rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{student.firstName} {student.lastName}</div>
                    <div className="text-sm text-text-secondary truncate">{getGroupName(student.groupId)}</div>
                  </div>
                  <a href={`tel:${student.phone}`} className="w-11 h-11 rounded-[10px] border border-border flex items-center justify-center text-text-secondary flex-shrink-0" aria-label="Qo'ng'iroq qilish">
                    <IconPhone size={20} />
                  </a>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {DOCS.map(doc => <DocChip key={doc.key} student={student} doc={doc} />)}
                </div>
              </div>
            ))}
            {pagination && <div className="bg-bg-card border border-border rounded-2xl">{pagination}</div>}
          </div>

          {/* Kompyuter: jadval */}
          <div className="hidden md:block bg-bg-card border border-border rounded-2xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-bg-base">
                <tr>
                  <th className="py-3 px-4 text-sm font-semibold text-text-secondary">O'quvchi</th>
                  <th className="py-3 px-4 text-sm font-semibold text-text-secondary">Telefon</th>
                  <th className="py-3 px-4 text-sm font-semibold text-text-secondary">Guruh</th>
                  <th className="py-3 px-4 text-sm font-semibold text-text-secondary">Hujjatlar (bosib belgilang)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {currentItems.map(student => (
                  <tr key={student.id} className="hover:bg-bg-hover/60">
                    <td className="py-3 px-4 font-medium">{student.firstName} {student.lastName}</td>
                    <td className="py-3 px-4 text-text-secondary">{student.phone}</td>
                    <td className="py-3 px-4 text-text-secondary">{getGroupName(student.groupId)}</td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        {DOCS.map(doc => <DocChip key={doc.key} student={student} doc={doc} />)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination}
          </div>
        </>
      )}
    </motion.div>
  );
};

export default DocumentsPage;
