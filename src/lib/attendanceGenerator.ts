import { SeatingArrangement, AttendanceSheet } from '@/types';

export const generateAttendanceSheets = (
  arrangements: SeatingArrangement[]
): AttendanceSheet[] => {
  const sheets: AttendanceSheet[] = [];

  arrangements.forEach(arrangement => {
    const classroomHasBothSets = (() => {
      const sets = new Set(arrangement.seats.flat().map(seat => seat.setName || 'Set A'));
      return sets.has('Set A') && sets.has('Set B');
    })();
    // Group students by branch
    const branchGroups: Record<string, typeof arrangement.seats[0]> = {};

    arrangement.seats.forEach(row => {
      row.forEach(seat => {
        if (!branchGroups[seat.branch]) {
          branchGroups[seat.branch] = [];
        }
        branchGroups[seat.branch].push(seat);
      });
    });

    // Create attendance sheet for each branch
    Object.entries(branchGroups).forEach(([branch, students]) => {
      // Sort by PRN
      const sortedStudents = students.sort((a, b) => a.prn.localeCompare(b.prn));

      sheets.push({
        classroom: arrangement.classroom,
        date: arrangement.date,
        time: arrangement.time,
        branch,
        courseName: '',
        subjectName: sortedStudents[0]?.subjectName || '',
        courseCode: sortedStudents[0]?.courseCode || '',
        includeSetNameColumn: classroomHasBothSets,
        students: sortedStudents.map((student, index) => ({
          srNo: index + 1,
          prn: student.prn,
          name: student.name,
          setName: student.setName,
        })),
      });
    });
  });

  return sheets;
};

